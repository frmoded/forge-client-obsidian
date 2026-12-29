#!/usr/bin/env node
// 2026-12-29-1320e (goal h, stage h6): builds the SLIM plugin "Music widgets" (id `music-widgets`): src/widgets-plugin.ts -> main.js, widgets-plugin/manifest.json, and a styles.css with the renderer's own rules taken from the full client's styles.css.
// One renderer, two builds: the modules are the full client's. What is left out is the bundled copy of the notes and pages (the slim plugin reads them from its vault).
//   npm run build:widgets                        -> dist/music-widgets/
//   node scripts/build-widgets.mjs --out <dir>   (FORGE_BUILD_SHA / FORGE_BUILD_TREE: the commit to stamp, as in install-local.sh)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { editionPlugin, stubInlinedAssetsPlugin } from "./build-main.mjs";
import { readGitStamp } from "./inline-plugin-version.mjs";
import { isMain } from "./dev/is-main.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/** What the renderer puts in a note, or finds there (Obsidian's own picture embeds and edit buttons): a rule of styles.css whose selector names one of these belongs to it. */
export const RENDERER_CLASSES = ["forge-html-embed", "forge-embed-figure", "forge-fig-caption", "forge-has-fig-caption", "image-embed", "cm-html-embed", "lang-html-embed", "language-html-embed"];

/** The rules of a stylesheet that name one of the renderer's classes, word for word; of a selector list only the selectors that do. */
export function widgetStyles(css) {
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, ""), out = []; let depth = 0, from = 0, open = 0;
  for (let i = 0; i < flat.length; i++) {
    if (flat[i] === "{" && depth++ === 0) open = i;
    if (flat[i] !== "}" || --depth) continue;
    const selectors = flat.slice(from, open).trim().split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => !s.startsWith("@") && RENDERER_CLASSES.some((c) => s.includes(c)));
    if (selectors.length) out.push(`${selectors.join(",\n")} ${flat.slice(open, i + 1)}`); from = i + 1;
  }
  if (!out.length) throw new Error("build-widgets: no rule of the renderer in this stylesheet");
  return `/* Music widgets: the renderer's rules, taken from the full client's styles.css by scripts/build-widgets.mjs. Edit them there. */\n${out.join("\n")}\n`;
}

export async function buildWidgets({ outdir = path.join(ROOT, "dist/music-widgets"), stamp } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "widgets-plugin/manifest.json"), "utf8")), of = stamp ?? readGitStamp(ROOT); fs.mkdirSync(outdir, { recursive: true });
  const made = await build({
    absWorkingDir: ROOT, entryPoints: ["src/widgets-plugin.ts"], bundle: true, platform: "node", external: ["obsidian"], format: "cjs", outfile: path.join(outdir, "main.js"), metafile: true, logLevel: "error",
    banner: { js: `/* ${manifest.id} ${manifest.version}; sha: ${of.sha}; tree: ${of.dirty ? "dirty" : "clean"} */` }, plugins: [editionPlugin("music"), stubInlinedAssetsPlugin()],
  });
  fs.copyFileSync(path.join(ROOT, "widgets-plugin/manifest.json"), path.join(outdir, "manifest.json")); fs.writeFileSync(path.join(outdir, "styles.css"), widgetStyles(fs.readFileSync(path.join(ROOT, "styles.css"), "utf8")));
  return { outdir, id: manifest.id, stamp: of, inputs: Object.keys(made.metafile.inputs), sizes: Object.fromEntries(["main.js", "manifest.json", "styles.css"].map((f) => [f, fs.statSync(path.join(outdir, f)).size])) };
}

if (isMain(import.meta.url)) {
  const i = process.argv.indexOf("--out");
  buildWidgets(i > 0 ? { outdir: path.resolve(process.argv[i + 1]) } : {}).then((r) => console.log(`[build-widgets] ${r.outdir}: ${Object.entries(r.sizes).map(([f, n]) => `${f} ${n}`).join(", ")} bytes (sha ${r.stamp.sha}, tree ${r.stamp.dirty ? "dirty" : "clean"})`), (e) => { console.error(String(e?.message ?? e)); process.exit(1); });
}
