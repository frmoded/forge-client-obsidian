#!/usr/bin/env node
// 2026-12-29-1320e (goal h, stage h6): builds the slim plugin "Music widgets" from a clean COMMIT (like install-local.sh: origin/main after a fetch, or --ref) and puts its three files into a vault.
//   node scripts/install-widgets.mjs --trial <new folder> [--from <a clone of the theory vault>]     makes a scratch copy of the vault (git clone: committed files only) with only this plugin on; the default --from is ../music-theory
//   node scripts/install-widgets.mjs --vault <vault>                                                 into a vault that is there; its settings are not touched: switch the plugin on in Settings, Community plugins
//   --ref <sha-or-branch>  another commit;  --worktree  the working tree, on purpose;  INSTALL_LOCAL_NO_FETCH=1  no fetch
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { prepareSource } from "./install-source.mjs";

const ROOT = path.resolve(import.meta.dirname, ".."), ID = "music-widgets", arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const enabledIn = (vault) => { try { return JSON.parse(fs.readFileSync(path.join(vault, ".obsidian/community-plugins.json"), "utf8")); } catch { return []; } };
async function main() {
  const trial = arg("--trial"), into = arg("--vault"); if (!trial === !into) throw new Error("give --trial <new folder> or --vault <vault>");
  const vault = path.resolve(trial ?? into), from = path.resolve(arg("--from") ?? path.join(ROOT, "../music-theory"));
  if (trial && fs.existsSync(vault)) throw new Error(`${vault} is already there; give a new folder`);
  if (trial && !fs.existsSync(path.join(from, ".git"))) throw new Error(`${from} is not a git clone; give --from <a clone of the theory vault>`);
  if (into && !fs.existsSync(path.join(vault, ".obsidian"))) throw new Error(`${vault} is not an Obsidian vault (it has no .obsidian folder)`);
  const src = await prepareSource({ repo: ROOT, ref: arg("--ref"), worktree: process.argv.includes("--worktree") }); if (src.loud) console.log(src.loud.replace("install-local", "install-widgets"));
  try {
    if (!fs.existsSync(path.join(src.dir, "scripts/build-widgets.mjs"))) throw new Error(`the commit ${src.sha} (${src.ref}) has no slim plugin yet`);
    if (trial) { execFileSync("git", ["clone", "--quiet", from, vault]); fs.mkdirSync(path.join(vault, ".obsidian"), { recursive: true }); fs.writeFileSync(path.join(vault, ".obsidian/community-plugins.json"), `${JSON.stringify([ID])}\n`); }
    const to = path.join(vault, ".obsidian/plugins", ID); console.log(execFileSync("node", [path.join(src.dir, "scripts/build-widgets.mjs"), "--out", to], { encoding: "utf8", env: { ...process.env, FORGE_BUILD_SHA: src.sha, FORGE_BUILD_TREE: src.tree } }).trim());
    if (!fs.readFileSync(path.join(to, "main.js"), "utf8").startsWith(`/* ${ID} `) || !fs.readFileSync(path.join(to, "main.js"), "utf8").split("\n")[0].includes(`sha: ${src.sha};`)) throw new Error("the installed main.js is not the one just built");
  } finally { src.cleanup(); }
  console.log(`install-widgets: installed into ${vault}`);
  if (trial) console.log('Open that folder in Obsidian as a vault and answer "Trust author and enable plugins". To end the trial, close it and delete the folder.');
  else console.log(enabledIn(vault).includes("forge-actions") ? "Forge Actions is on in this vault, so Music widgets stands aside. To use it: Settings, Community plugins, switch Forge Actions off and Music widgets on, then restart Obsidian." : "Switch it on in Settings, Community plugins.");
}
main().catch((e) => { console.error(`install-widgets: ${String(e?.message ?? e)}`); process.exit(1); });
