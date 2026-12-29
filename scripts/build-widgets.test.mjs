// 2026-12-29-1320e (goal h, stage h6): the slim plugin "Music widgets" is the full client's own renderer and nothing else. The real bundles are built and loaded with a fake Obsidian (scripts/dev/plugin-registrations.cjs). Real Chrome, both builds side by side: scripts/dev/measure-slim-plugin-1320e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildWidgets, widgetStyles, RENDERER_CLASSES } from "./build-widgets.mjs";
import { buildMain } from "./build-main.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "music-widgets-")), css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");
const registers = (main, ...enabled) => JSON.parse(execFileSync("node", [path.join(ROOT, "scripts/dev/plugin-registrations.cjs"), main, ...enabled], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n").pop());
const slimDir = tmp(), slim = await buildWidgets({ outdir: slimDir, stamp: { sha: "abc123def", dirty: false } }), MAIN = path.join(slimDir, "main.js"), js = fs.readFileSync(MAIN, "utf8");

test("1320e: three files, small, stamped with the commit; no engine, no bundled notes, no Node module", () => {
  assert.deepEqual(fs.readdirSync(slimDir).sort(), ["main.js", "manifest.json", "styles.css"]);
  const all = fs.readdirSync(slimDir).reduce((n, f) => n + fs.statSync(path.join(slimDir, f)).size, 0); assert.ok(all < 150_000, `${all} bytes`);
  assert.match(js.split("\n")[0], /^\/\* music-widgets 0\.1\.0; sha: abc123def; tree: clean \*\/$/);
  for (const word of ["pyodide", "verovio", "BUNDLED_ASSETS = {\"", "transpile", "addCommand", "addRibbonIcon", "addStatusBarItem", "addSettingTab", "registerView"]) assert.equal(js.toLowerCase().includes(word.toLowerCase()), false, word);
  assert.deepEqual([...new Set([...js.matchAll(/require\("([^"]+)"\)/g)].map((m) => m[1]))], ["obsidian"]);
  const m = JSON.parse(fs.readFileSync(path.join(slimDir, "manifest.json"), "utf8")); assert.deepEqual([m.id, m.name], ["music-widgets", "Music widgets"]);
});
test("1320e: loaded, it registers the html-embed block, its listeners and their cleanups: no view, command, ribbon icon, status text or settings", () => {
  const r = registers(MAIN); assert.equal(r.err, null); assert.deepEqual(r.list["code block"], ["html-embed"]); assert.deepEqual(Object.keys(r.counts).sort(), ["cleanup", "code block", "event"]);
  assert.deepEqual([...new Set(r.list.event)].sort(), ["workspace css-change", "workspace window-open"]); assert.match(r.bodyClass, /\bforge-music-edition\b/);
});
test("1320e: where the full client is enabled it stands aside and registers nothing", () => {
  const r = registers(MAIN, "forge-actions"); assert.equal(r.err, null); assert.deepEqual(r.counts, {}); assert.equal(r.bodyClass, "");
});
test("1320e: one renderer, two builds: every module of the slim plugin but its entry is a source file of the full client; the full client registers the same block and keeps all the rest", async () => {
  const dir = tmp(), main = path.join(dir, "main.js"); await buildMain({ edition: "music", outfile: main, stubInlinedAssets: true, stamp: null }); const text = fs.readFileSync(main, "utf8");
  const parts = slim.inputs.filter((f) => f !== "src/widgets-plugin.ts" && !f.includes(":")); assert.ok(parts.includes("src/html-embed-view.ts") && parts.includes("src/figure-captions-view.ts") && parts.length > 15, parts.join(" ")); for (const f of parts) assert.ok(text.includes(`\n// ${f}\n`), `${f} is not in the full client`);
  // esbuild numbers a name that is taken (`later2`, `{ trace: trace2 }`) and leaves out a function nobody calls; apart from that, every line of a module in the slim bundle is a line of that module in the full one
  const lines = (bundle, f) => (bundle.split(`\n// ${f}\n`)[1] ?? "").split(/\n\/\/ (?:src|node_modules|[a-z-]+:|\.\.)[^\n]*\n/)[0].replace(/([A-Za-z_$])\d+\b/g, "$1").replace(/\b(\w+): \1\b/g, "$1").split("\n").filter((l) => l.trim());
  let compared = 0; for (const f of parts) { const full = new Set(lines(text, f)); for (const l of lines(js, f)) { assert.ok(full.has(l), `${f}: ${l}`); compared++; } } assert.ok(compared > 500, `${compared} lines`);
  const r = registers(main); assert.equal(r.err, null); assert.ok(r.list["code block"].includes("html-embed")); assert.ok(r.counts.command >= 20 && r.counts.view >= 9 && r.counts["status text"] === 3 && r.counts["ribbon icon"] === 2 && r.counts["settings tab"] === 1, JSON.stringify(r.counts));
});
test("1320e: the stylesheet is taken from styles.css: every rule for the renderer's classes, word for word, and no other", () => {
  const out = widgetStyles(css); assert.equal(fs.readFileSync(path.join(slimDir, "styles.css"), "utf8"), out);
  const rules = [...out.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2].trim()]); assert.ok(rules.length >= 18, `${rules.length} rules`);
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, ""); for (const [, body] of rules) assert.ok(flat.includes(body), body); for (const [sel] of rules) assert.ok(RENDERER_CLASSES.some((c) => sel.includes(c)), sel);
  for (const c of RENDERER_CLASSES.filter((c) => flat.includes(c))) assert.ok(out.includes(c), c); assert.equal(/forge-rhythm|forge-scale|forge-panel/.test(out), false);
  const used = new Set([...js.matchAll(/["'`. ](forge-(?:html-embed|embed|fig|has-fig)[a-z-]*)/g)].map((m) => m[1])); for (const c of used) assert.ok(!flat.includes(`.${c}`) || out.includes(`.${c}`), `${c} has a rule in styles.css that is not taken`);
  for (const m of flat.matchAll(/@(?:media|supports|container)[^{]*\{((?:[^{}]*\{[^{}]*\})*)/g)) assert.equal(RENDERER_CLASSES.some((c) => m[1].includes(c)), false, "a rule of the renderer inside an at-rule is not taken: teach widgetStyles");
  assert.throws(() => widgetStyles(".x { color: red; }"), /no rule/);
});
test("1320e: the install script: a trial copy of a vault with only this plugin on; a real vault keeps its settings; a folder that is there is refused", () => {
  const dir = tmp(), from = path.join(dir, "vault"), trial = path.join(dir, "trial"), run = (...a) => spawnSync("node", [path.join(ROOT, "scripts/install-widgets.mjs"), "--worktree", ...a], { encoding: "utf8" }), git = (...a) => execFileSync("git", ["-C", from, "-c", "user.name=t", "-c", "user.email=t@t", ...a]);
  fs.mkdirSync(path.join(from, ".obsidian/plugins/forge-actions"), { recursive: true }); fs.writeFileSync(path.join(from, "a.md"), "a"); fs.writeFileSync(path.join(from, ".obsidian/community-plugins.json"), '["forge-actions"]'); fs.writeFileSync(path.join(from, ".gitignore"), ".obsidian/plugins/\n"); git("init", "-q"); git("add", "."); git("commit", "-qm", "x");
  let r = run("--trial", trial, "--from", from); assert.equal(r.status, 0, r.stderr); assert.deepEqual(fs.readdirSync(path.join(trial, ".obsidian/plugins")), ["music-widgets"]); assert.deepEqual(fs.readdirSync(path.join(trial, ".obsidian/plugins/music-widgets")).sort(), ["main.js", "manifest.json", "styles.css"]); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(trial, ".obsidian/community-plugins.json"), "utf8")), ["music-widgets"]); assert.ok(fs.existsSync(path.join(trial, "a.md")));
  r = run("--trial", trial, "--from", from); assert.equal(r.status, 1); assert.match(r.stderr, /is already there/);
  r = run("--vault", from); assert.equal(r.status, 0, r.stderr); assert.equal(fs.readFileSync(path.join(from, ".obsidian/community-plugins.json"), "utf8"), '["forge-actions"]'); assert.ok(fs.existsSync(path.join(from, ".obsidian/plugins/music-widgets/main.js"))); assert.match(r.stdout, /Forge Actions is on in this vault/);
  r = run("--vault", dir); assert.equal(r.status, 1); assert.match(r.stderr, /is not an Obsidian vault/); r = run(); assert.equal(r.status, 1); assert.match(r.stderr, /--trial|--vault/);
});
