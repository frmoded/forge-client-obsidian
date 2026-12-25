// Package the plugin into a versioned zip students can download,
// unzip into their vault's .obsidian/plugins/ directory, and enable.
//
// Why: BRAT only ships main.js + manifest.json + styles.css; it
// can't deliver the assets/ subdirectory (Pyodide + engine +
// iframe + vaults) we need at runtime. V1 closed beta uses the
// "Option B" distribution path: a single zip students drag-and-drop.
//
// Prerequisites (the script fails fast with clear errors if missing):
//   1. `npm run build` — produces main.js next to package.json.
//   2. `cd ../forge-moda-client/forge-moda-web && npx vite build`
//      — produces the iframe bundle in assets/iframe/.
//   3. `npm run setup-assets` — populates assets/pyodide/ if not
//      already committed.
//
// Run order for a release:
//   npm run build && npm run release-zip
//
// Output: dist/forge-client-obsidian-v<version>.zip
// (version comes from manifest.json; never bumped here.)
//
// The zip's internal structure puts everything under a top-level
// `forge/` directory (the Obsidian plugin id — see PLUGIN_ID below;
// distinct from PLUGIN_DIR_NAME, which names the zip FILE itself and
// stays "forge-client-obsidian", the unrenamed GitHub repo slug).
// Students unzip into `.obsidian/plugins/` → the result is
// `.obsidian/plugins/forge/main.js` with sibling files. No manual
// subdirectory shuffling.

import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { checkVersionStamp } from "./version-stamp-check.mjs";
import { editionConfig, assetInEdition } from "./editions.mjs";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import {
  interpretCheckResult,
  resolveInterpreter,
} from "./inputs-drift-core.mjs";
import { snapshotVaultHead } from "./vault-head-snapshot.mjs";

// archiver v8 exposes named exports (ZipArchive, TarArchive, …)
// rather than the v7 `archiver(format, opts)` factory. Reach via
// createRequire so the import works regardless of whether the
// installed version exposes ESM bindings.
const require = createRequire(import.meta.url);
const { ZipArchive } = require("archiver");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

// 2026-09-14 — plugin id rename split this in two. `PLUGIN_DIR_NAME`
// drives the EXTERNAL zip filename + release URL, which explicitly
// stays "forge-client-obsidian" (the GitHub repo slug, unaffected by
// the Obsidian plugin id rename — see manifest.json's `id` field and
// the CW drain that renamed it). `PLUGIN_ID` drives the INTERNAL
// archive folder structure (what install-latest.sh's `unzip -d
// .../plugins/` actually produces), which MUST match manifest.json's
// `id` — a zip whose internal folder doesn't match `id` would unzip
// into a directory Obsidian never looks for.
const PLUGIN_DIR_NAME = "forge-client-obsidian";
const PLUGIN_ID = "forge";

// Files that MUST exist before we can package a release. Preflight
// fails with a clear message if any are missing — much easier to
// diagnose than discovering a missing asset post-install.
const REQUIRED_FILES = [
  { path: "main.js",                                          hint: "Run `npm run build` first." },
  { path: "manifest.json",                                    hint: "Repo is missing manifest.json — unexpected." },
  { path: "assets/iframe/index.html",                         hint: "Run `cd ../forge-moda-client/forge-moda-web && npx vite build` first." },
  { path: "assets/pyodide/pyodide.asm.wasm",                  hint: "Run `npm run setup-assets` first." },
  { path: "assets/pyodide/python_stdlib.zip",                 hint: "Run `npm run setup-assets` first." },
  { path: "assets/engine/forge/core/executor.py",             hint: "Repo is missing the engine bundle — unexpected." },
  { path: "assets/vaults/forge-moda/forge.toml",              hint: "Repo is missing the forge-moda vault bundle — unexpected." },
  // v0.2.333 Phase 5 two-vault split — forge-music renamed music-theory;
  // music-core added.
  // v0.8.0 — `blues/` renamed to `slow_burn/` (drain 2026-07-02-1800).
  // Progression data note now lives at slow_burn/twelve_bar_blues_progression.md.
  // v0.2.76: Tier 1 tutorial bundle. Source at ~/projects/forge-tutorial/.
  { path: "assets/vaults/forge-tutorial/forge.toml",          hint: "forge-tutorial bundle missing — run `node scripts/sync-bundled-vault.mjs forge-tutorial`." },
  { path: "assets/vaults/forge-tutorial/README.md",           hint: "forge-tutorial bundle missing README — re-sync." },
  { path: "assets/vaults/forge-tutorial/01-hello/Hello.md",   hint: "forge-tutorial bundle missing 01-hello/Hello.md — re-sync." },
  { path: "assets/vaults/forge-tutorial/09-slots/Slots.md",   hint: "forge-tutorial bundle missing 09-slots/Slots.md (final chapter) — re-sync." },
];

// Music-edition Phase 2: what a MUSIC zip additionally requires (these were unconditional before the
// lean strip). v0.2.27: vendored music21 + minimum deps so the music domain works in Pyodide; the
// wheel set is fetched + hash-verified by `npm run fetch-music-wheels` (scripts/music-wheels.json).
// v0.8.0: `blues/` renamed to `slow_burn/` (drain 2026-07-02-1800).
const MUSIC_REQUIRED_FILES = [
  { path: "assets/vaults/music-theory/forge.toml", hint: "Music edition: music-theory bundle missing — run `FORGE_EDITION=music node scripts/sync-bundled-vault.mjs music-theory`." },
  // 2026-12-18-1189: this entry used to be slow_burn/twelve_bar_blues_progression.md, a note Forge removal step 3b deletes (scripts/removed-notes.txt); a note that stays does the same job (a half-synced bundle lacks it). 1290: it was rhythm_data/rhythm_pattern_tresillo.md, which leaves too; now the teaching note of the same rhythm.
  { path: "assets/vaults/music-theory/percussion/rhythms/tresillo.md", hint: "music-theory bundle missing percussion/rhythms/tresillo.md — re-sync." },
  { path: "assets/vaults/music-core/forge.toml", hint: "Music edition: music-core bundle missing — run `FORGE_EDITION=music node scripts/sync-bundled-vault.mjs music-core`." },
  { path: "assets/wheels/music21-8.3.0-py3-none-any.whl", hint: "Music edition: music21 wheel missing — run `npm run fetch-music-wheels`." },
  { path: "assets/engine/forge/music/lib.py", hint: "forge.music.lib missing from engine bundle — run `npm run sync-engine-bundle`." },
];

const EDITION_CFG = editionConfig();
if (EDITION_CFG.edition === "music") REQUIRED_FILES.push(...MUSIC_REQUIRED_FILES);

async function exists(p) {
  try { await fs.access(p); return true; } catch { return false; }
}

// In-scope predicate for the engine-bundle drift check. Mirrors
// src/engine-bundle-drift-core.ts's `isInScope`. Both files own the
// same rule; if you change one, change the other. (Tests in
// src/engine-bundle-drift.test.ts verify the helper-side; the
// hand-mirror here is unavoidable because the preflight runs in a
// pure-node CJS-via-mjs context that can't import .ts.)
const ENGINE_EXCLUDED_TOP_LEVEL_DIRS = new Set([
  "api", "installer", "sdk", "builtins", "__pycache__", "tests",
]);
const ENGINE_EXCLUDED_TOP_LEVEL_FILES = new Set(["config.py"]);

function engineIsInScope(relPath) {
  if (!relPath.endsWith(".py")) return false;
  const parts = relPath.split(path.sep);
  const top = parts[0];
  if (parts.length === 1) {
    if (ENGINE_EXCLUDED_TOP_LEVEL_FILES.has(top)) return false;
    return top === "__init__.py";
  }
  if (ENGINE_EXCLUDED_TOP_LEVEL_DIRS.has(top)) return false;
  if (parts.includes("__pycache__")) return false;
  return true;
}

function engineWalk(dir, base = "") {
  const fsSync = require("node:fs");
  const out = [];
  if (!fsSync.existsSync(dir)) return out;
  for (const entry of fsSync.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? path.join(base, entry.name) : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...engineWalk(abs, rel));
    else out.push(rel.split(path.sep).join("/"));
  }
  return out;
}

// v0.2.76 — known bundled vaults that ship under assets/vaults/.
// Drift detection iterates this list; each vault is checked against
// ../<name>/.
//
// CW-release-prep-improvements (drain 2026-07-29-2300) Change 3: the
// list now lives in scripts/vaults.txt, shared with release-prep.sh +
// sync-bundled-vault.mjs. Still must be kept in sync BY HAND with
// welcome.ts + chips.ts's KNOWN_BUNDLED_LIBRARIES (bundled into
// main.js; can't read a build-time file).
import { BUNDLED_VAULTS } from "./vaults.mjs";

// CW-plugin-shared-exclusion-module (drain 2026-07-29-1610): the
// exclusion policy (EXCLUDED_NAMES + spike-file prefixes + .pyc)
// lives in scripts/exclusions.mjs shared with sync-bundled-vault.mjs.
// Extend there, not here.
import { isExcludedName as _isExcludedName } from "./exclusions.mjs";

function vaultIsInScope(relPath) {
  const parts = relPath.split("/");
  for (const p of parts) {
    if (_isExcludedName(p)) return false;
  }
  return true;
}

function vaultWalk(dir, base = "") {
  const fsSync = require("node:fs");
  const out = [];
  if (!fsSync.existsSync(dir)) return out;
  for (const entry of fsSync.readdirSync(dir, { withFileTypes: true })) {
    if (_isExcludedName(entry.name)) continue;
    const rel = base ? path.join(base, entry.name) : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...vaultWalk(abs, rel));
    else out.push(rel.split(path.sep).join("/"));
  }
  return out;
}

// Drain 2026-08-16-0910 — `inputs:` frontmatter drift.
//
// A note whose `inputs:` disagrees with its own Recipe is shipping stale
// metadata, exactly like a drifted bundled file — it just had no gate.
// `forge/scripts/stamp_inputs.py --check` already knew how to answer the
// question (drain 2230 built it with the mode); nothing called it.
//
// A SUBPROCESS, not a JS port. The derivation rule is
// `derive_inputs_from_recipe`, in Python. Mirroring it here would create a
// second answer to "what counts as an input", which is the duplicate-
// implementation pattern several recent drains existed to remove. One
// implementation, one boundary.
//
// Checks the BUNDLE (assets/vaults/<name>), not the source sibling: the
// bundle is what ships, and it is present in every environment that can
// build a zip. Bundle-vs-source is a separate question, already answered
// by assertNoBundledVaultDrift above.
async function assertNoInputsFrontmatterDrift() {
  const stampScript = path.resolve(ROOT, "..", "forge", "scripts", "stamp_inputs.py");
  if (!existsSync(stampScript)) {
    // Same posture as the bundled-vault check's no-sibling-repo case, and
    // announced for the same reason: a check that doesn't run must not
    // read like a check that passed.
    console.log(
      `\nInputs-frontmatter drift check: skipped (no forge sibling repo at ${stampScript}).`);
    return true;
  }

  const interpreter = resolveInterpreter(
    path.resolve(ROOT, "..", "forge", ".venv", "bin", "python"), existsSync);

  let allOk = true;
  for (const vaultName of BUNDLED_VAULTS) {
    const vaultPath = path.resolve(ROOT, "assets", "vaults", vaultName);
    const r = spawnSync(interpreter, [stampScript, "--check", vaultPath], {
      encoding: "utf-8",
    });
    const verdict = interpretCheckResult({
      vaultName,
      vaultPath,
      status: r.status,
      error: r.error,
      stdout: r.stdout,
      stderr: r.stderr,
    });
    if (verdict.ok) {
      console.log(`\n${verdict.message}`);
    } else {
      console.error(`\n${verdict.message}`);
      allOk = false;
    }
  }
  return allOk;
}

async function assertNoBundledVaultDrift() {
  let anyDrift = false;
  for (const vaultName of BUNDLED_VAULTS) {
    const vaultPath = path.resolve(ROOT, "..", vaultName);
    const bundleRoot = path.resolve(ROOT, "assets", "vaults", vaultName);

    // Informational skip if source isn't a sibling (e.g. CI build with
    // only the plugin checked out).
    if (!(await exists(vaultPath))) {
      console.log(
        `\nBundled-vault drift check (${vaultName}): skipped (no sibling repo).`);
      continue;
    }

    // Drain 2026-08-16-1100 — compare against the source vault's HEAD, not
    // its working tree. A sibling repo mid-edit no longer blocks a release,
    // and the bundle can only ever hold committed, reproducible content.
    // See scripts/vault-head-snapshot.mjs for why this is shared with the
    // sync rather than reimplemented here.
    let snapshot;
    try {
      snapshot = snapshotVaultHead(vaultPath);
    } catch (e) {
      console.error(`\nBUNDLED-VAULT CHECK FAILED (${vaultName}):`);
      console.error(`  ${e.message}`);
      anyDrift = true;
      continue;
    }
    const sourceRoot = snapshot.root;

    try {
    const sourceFiles = new Set(vaultWalk(sourceRoot).filter(vaultIsInScope));
    const bundleFiles = new Set(vaultWalk(bundleRoot).filter(vaultIsInScope));
    const drift = [];
    for (const rel of [...sourceFiles].sort()) {
      if (!bundleFiles.has(rel)) {
        drift.push({ relPath: rel, status: "missing-in-bundle" });
        continue;
      }
      const a = await fs.readFile(path.join(sourceRoot, rel));
      const b = await fs.readFile(path.join(bundleRoot, rel));
      if (!a.equals(b)) drift.push({ relPath: rel, status: "content-mismatch" });
    }
    for (const rel of [...bundleFiles].sort()) {
      if (!sourceFiles.has(rel)) drift.push({ relPath: rel, status: "orphaned-in-bundle" });
    }
    drift.sort((a, b) => a.relPath.localeCompare(b.relPath));

    if (drift.length === 0) {
      console.log(`\nBundled-vault drift check (${vaultName}): clean.`);
      continue;
    }

    anyDrift = true;
    console.error(`\nBUNDLED-VAULT DRIFT DETECTED (${vaultName}):`);
    for (const { relPath, status } of drift) {
      console.error(`  ✗ ${vaultName}/${relPath}  [${status}]`);
    }
    // Drain 2026-08-03-1335 — release.sh now auto-syncs the bundled
    // vaults as its first preflight, so reaching this point during a
    // normal release means the auto-sync did not run or did not take.
    // The manual command is still correct for direct
    // `npm run release-zip` invocations, which have no auto-sync.
    console.error(
      `\nIf you ran release.sh: its auto-sync step should have resolved this.`
      + `\n  - With --dry-run, auto-sync is skipped by design; this is expected.`
      + `\n  - Otherwise the sync ran but left drift — check for a failed`
      + `\n    sync, a git conflict, or a source vault that moved mid-run,`
      + `\n    then re-run 'bash scripts/release.sh' fresh.`
      + `\n\nIf you ran this script directly, resolve it by hand:`
      + `\n  node scripts/sync-bundled-vault.mjs ${vaultName}`);
    } finally {
      // Runs on the `continue` above too, so the temp tree never leaks.
      snapshot.dispose();
    }
  }
  // Drain 2026-08-14-0240 — report, don't exit. See runPreflightChecks().
  return !anyDrift;
}

async function assertNoEngineBundleDrift() {
  const sourceRoot = path.resolve(ROOT, "..", "forge", "forge");
  const bundleRoot = path.resolve(ROOT, "assets", "engine", "forge");

  // The drift check is informational if the source repo isn't on
  // disk (e.g. CI build that only has the plugin clone). Don't gate
  // the release on a missing sibling — just log and proceed.
  if (!(await exists(sourceRoot))) {
    console.log("\nEngine-bundle drift check: skipped (no sibling forge repo).");
    return true;
  }

  const sourceFiles = new Set(engineWalk(sourceRoot).filter(engineIsInScope));
  const bundleFiles = new Set(engineWalk(bundleRoot).filter(engineIsInScope));
  const drift = [];
  for (const rel of [...sourceFiles].sort()) {
    if (!bundleFiles.has(rel)) {
      drift.push({ relPath: rel, status: "missing-in-bundle" });
      continue;
    }
    const a = await fs.readFile(path.join(sourceRoot, rel));
    const b = await fs.readFile(path.join(bundleRoot, rel));
    if (!a.equals(b)) drift.push({ relPath: rel, status: "content-mismatch" });
  }
  for (const rel of [...bundleFiles].sort()) {
    if (!sourceFiles.has(rel)) drift.push({ relPath: rel, status: "orphaned-in-bundle" });
  }
  drift.sort((a, b) => a.relPath.localeCompare(b.relPath));

  if (drift.length === 0) {
    console.log("\nEngine-bundle drift check: clean.");
    return true;
  }

  console.error("\nENGINE-BUNDLE DRIFT DETECTED:");
  for (const { relPath, status } of drift) {
    console.error(`  ✗ forge/${relPath}  [${status}]`);
  }
  console.error("\nRun 'npm run sync-engine-bundle' to resolve.");
  // Drain 2026-08-14-0240 — report, don't exit. See runPreflightChecks().
  return false;
}

async function main() {
  console.log("=== forge-client-obsidian release zip ===\n");

  // 1. Read version from manifest.json.
  const manifestPath = path.join(ROOT, "manifest.json");
  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  const version = manifest.version;
  if (!version) {
    console.error("manifest.json has no `version` field. Cannot name the release.");
    process.exit(1);
  }
  console.log(`Plugin version: ${version}`);

  // 2. Preflight: verify all required files exist. Fail fast with
  //    the right hint per missing file.
  console.log("\nPreflight:");
  let missing = false;
  for (const { path: rel, hint } of REQUIRED_FILES) {
    const abs = path.join(ROOT, rel);
    if (await exists(abs)) {
      console.log(`  ✓ ${rel}`);
    } else {
      console.error(`  ✗ ${rel} — ${hint}`);
      missing = true;
    }
  }
  if (missing) {
    console.error("\nMissing required files. Run the suggested commands above and retry.");
    process.exit(1);
  }

  // 2a. Version-stamp preflight (drain 2026-08-14-0300). main.js carries a
  //     baked PLUGIN_VERSION_AT_BUILD constant; it must equal manifest.json's
  //     version. v0.2.357 shipped a main.js stamped 0.2.356 because the
  //     release sequence bumped the manifest without re-running `npm run
  //     build`, and nothing here noticed. Refuse to build rather than zip a
  //     mismatched artifact. Deliberately does NOT shell out to `npm run
  //     build` — auto-remediation adds its own failure surface (drain §4a).
  const mainJsSource = await fs.readFile(path.join(ROOT, "main.js"), "utf8");
  const stampCheck = checkVersionStamp({ manifestVersion: version, mainJsSource });
  if (!stampCheck.ok) {
    console.error(`  ✗ version stamp — ${stampCheck.message}`);
    console.error("\nRefusing to build a version-mismatched zip.");
    process.exit(1);
  }
  console.log(`  ✓ main.js version stamp (${stampCheck.stampedVersion})`);

  // 2b. Engine-bundle drift preflight. The plugin's bundled engine
  //     under assets/engine/forge/ must be byte-equal to the source
  //     of truth in ../forge/forge/ (excluding api/, installer/, sdk/,
  //     builtins/, config.py, __pycache__/, tests/). Drift would mean
  //     the user gets a different engine than the test suite verified.
  //     `npm run sync-engine-bundle` resolves drift; rerun release-zip.
  //
  //     The drift helper lives in src/engine-bundle-drift-core.ts and
  //     is exercised by src/engine-bundle-drift.test.ts. We invoke it
  //     here via a filesystem-backed adapter that matches the
  //     in-scope predicate.
  //
  // 2c. Bundled-vault drift preflight (v0.2.76). Same rationale as the
  //     engine-bundle check but for assets/vaults/<name>/ — the bundled
  //     forge-moda, forge-music, and forge-tutorial directories must
  //     match their sibling source repos. Drift = shipping different
  //     content than the source authors maintain. Resolved by
  //     `node scripts/sync-bundled-vault.mjs <name>` per vault, or
  //     `--all` to sync everything at once.
  //
  // Drain 2026-08-14-0240 — 2b and 2c BOTH RUN, ALWAYS. They used to
  // call process.exit(1) themselves, so 2b failing meant 2c never
  // executed: an entire class of protection was silently skipped for
  // days while the suite read as "two known failures" (drains 0200 /
  // 0230). Each check now returns a boolean and we exit once, after
  // both have reported — the way a test runner reports every failure
  // rather than stopping at the first.
  //
  // Drain 2026-08-16-0910 — the inputs-frontmatter gate joins on the same
  // terms: it runs unconditionally and reports, so adding a third check
  // can't reintroduce the very short-circuit 0240 removed.
  const engineOk = await assertNoEngineBundleDrift();
  const vaultsOk = await assertNoBundledVaultDrift();
  const inputsOk = await assertNoInputsFrontmatterDrift();

  if (!engineOk || !vaultsOk || !inputsOk) {
    console.error("\n─── release preflight FAILED ───");
    if (!engineOk) console.error("  ✗ engine-bundle drift  (see above)");
    if (!vaultsOk) console.error("  ✗ bundled-vault drift  (see above)");
    if (!inputsOk) console.error("  ✗ inputs-frontmatter drift  (see above)");
    console.error("Every check ran; every failure above is real and must be");
    console.error("resolved. Fixing only the first may not unblock the build.");
    process.exit(1);
  }

  // 3. Ensure dist/ exists. Clean any prior zip for this version
  //    so the run is reproducible (no leftover archiver state).
  await fs.mkdir(DIST, { recursive: true });
  const zipName = `${PLUGIN_DIR_NAME}-v${version}.zip`;
  const zipPath = path.join(DIST, zipName);
  if (await exists(zipPath)) {
    await fs.unlink(zipPath);
  }

  // 4. Bundle into zip. Top-level directory inside the zip is
  //    `forge/` (PLUGIN_ID) so the unzip-into-plugins flow produces
  //    `.obsidian/plugins/forge/` automatically — matching what
  //    Obsidian actually looks for (manifest.json's `id`).
  console.log(`\nBuilding ${zipName}…`);
  const tStart = performance.now();
  const output = createWriteStream(zipPath);
  const archive = new ZipArchive({ zlib: { level: 9 } });

  const finalized = new Promise((resolve, reject) => {
    output.on("close", resolve);
    archive.on("error", reject);
    archive.on("warning", (err) => {
      if (err.code === "ENOENT") console.warn(`  warning: ${err.message}`);
      else reject(err);
    });
  });

  archive.pipe(output);

  // Top-level plugin files. styles.css is optional — only include
  // if the repo has one. Other repos in this ecosystem don't.
  archive.file(path.join(ROOT, "main.js"),       { name: `${PLUGIN_ID}/main.js` });
  archive.file(path.join(ROOT, "manifest.json"), { name: `${PLUGIN_ID}/manifest.json` });
  if (await exists(path.join(ROOT, "styles.css"))) {
    archive.file(path.join(ROOT, "styles.css"),  { name: `${PLUGIN_ID}/styles.css` });
  }
  // All assets — Pyodide + engine + iframe + vaults. Raw file copy
  // (binary contents pass through unchanged at zlib level 9, which
  // doesn't shrink already-zipped wheels but doesn't hurt either).
  //
  // Drain 2026-08-25-0140 — FILTERED, and the bug it closes is worth
  // stating. This was a raw `archive.directory(...)` with no filter,
  // while `isExcludedName` governed only the bundle SYNC and the drift
  // CHECK. So the policy that says "`.forge/` never ships" was enforced
  // on the two paths that don't ship anything, and not on the one that
  // does: two `create_water_particles` edge snapshots (44 KB of one
  // user's runtime records) were in every release zip through v0.2.368.
  //
  // Verified before landing: `.forge` is the ONLY thing under assets/
  // that this filter drops, so the shipped tree is otherwise unchanged.
  archive.directory(path.join(ROOT, "assets"), `${PLUGIN_ID}/assets`,
    // Phase 2: also drop anything outside this edition (a lean zip must not carry music wheels/vaults
    // that merely sit in assets/ on the build machine).
    (entry) => (vaultIsInScope(entry.name) && assetInEdition(entry.name, EDITION_CFG) ? entry : false));

  await archive.finalize();
  await finalized;

  const elapsedMs = performance.now() - tStart;

  // 5. Report size + SHA-256.
  const buf = await fs.readFile(zipPath);
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  const sizeMB = (buf.length / 1024 / 1024).toFixed(2);

  console.log(`\n=== Release zip ready ===`);
  console.log(`  path:    ${zipPath}`);
  console.log(`  size:    ${sizeMB} MB`);
  console.log(`  SHA-256: ${sha}`);
  console.log(`  build:   ${(elapsedMs / 1000).toFixed(1)}s`);
  console.log(`\nNext step: upload ${zipName} to a new GitHub Release at`);
  console.log(`  https://github.com/frmoded/${PLUGIN_DIR_NAME}/releases/new`);
  console.log(`Then update INSTALL.md's download link if the URL pattern changed.`);
}

main().catch((e) => {
  console.error("\nRELEASE-ZIP FAILED:", e);
  process.exit(1);
});
