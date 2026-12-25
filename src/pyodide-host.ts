// V1 Phase 1: plugin hosts Pyodide for engine-compute paths.
//
// Lazy-loads Pyodide from the plugin's bundled assets (NOT a CDN —
// V1 works offline after install). Mounts the curated engine
// (forge.core.* + forge.moda.types) and curated forge-moda vault
// content into Pyodide's MEMFS so `from forge.core.snippet_registry
// import SnippetRegistry` works and the resolver can find moda
// snippets. Exposes `computeViaEngine(snippet_id, args)` (v0.2.9
// for the plugin's existing engine-compute call sites to invoke
// instead of HTTP-to-localhost:8000.
//
// Architecture decision per V1 prompt 0700: plugin hosts Pyodide,
// NOT the iframe. Same WASM core that the moda + music spikes proved
// works at ~1.2-1.4× native speed. This module is the plugin-side
// foundation; Phase 2 routes the iframe's HTTP calls through here,
// Phase 3 adds music21.
//
// Asset URL resolution: uses Obsidian's `app.vault.adapter.
// getResourcePath(...)` for paths under the installed plugin
// directory. The Obsidian plugin convention exposes plugin files
// at `app://<random-hash>/<vault-relative-path>` and getResourcePath
// returns that URL. Pyodide's `loadPyodide({indexURL})` accepts any
// URL the browser can fetch, so this works for the WASM/JS/stdlib
// load. Untested in Obsidian (live smoke deferred per prompt) —
// flagged in the report.
//
// Vault resolution caveat: V1 Phase 1 resolves snippets ONLY
// against the bundled forge-moda library (mounted at
// /bundle/vaults/forge-moda). User-vault shadowing and user-authored
// snippets in the user's vault root do NOT work in V1 Phase 1.
// This is a deliberate scope cut (see report); the alternative would
// require streaming the user's vault into MEMFS at every compute,
// which is a significant follow-up.

import { EDITION_PYTHON_LIBRARIES } from './edition-core.ts';
import { EDITION } from './edition-selected.ts';
import type { App, FileSystemAdapter } from "obsidian";
import { requestUrl } from "obsidian";
import { parseSnapshotState } from "./snapshot-state-core";
import { parseLocalImports, resolveImportHostPath, shouldMountImportFile } from "./vault-imports-local-core.ts";
import {
  wheelMountClaim,
  parseWheelExtractFailures,
  deriveRuntimeHealth,
  wheelExtractPanelEntry,
  corruptWheelCachePath,
  type WheelExtractFailure,
  type RuntimeHealth,
} from "./wheel-health-core.ts";
import { OUTPUT_VIEW_TYPE, ForgeOutputView } from "./output-view.ts";
import type { RegistryInventoryDump } from "./registry-inventory-core.ts";
// Drain 2026-08-23-1400 — the plugin must not hand the engine files the
// engine's own scan would have skipped. Mirrored from the vendored
// engine source, drift-tested.
import { isExcludedFromVaultMount } from "./vault-mount-exclusions-core.ts";
import type { VaultNoteInput } from "./callable-inventory-core.ts";

// V1 user-vault mount: bundled-library subdirectory names. Files
// under these top-level directories in the user's vault are SKIPPED
// when mounting into MEMFS — the plugin ships its own trusted copy
// of each library, and the user's local install (e.g., a stale
// version from a prior `Forge: install …`) is intentionally
// ignored. Bundled wins. Add new libraries here when Phase 3+ ship
// (forge-music is next).
// v0.2.15: forge-music joins forge-moda as a bundled library. Both
// ship as plugin assets and resolve via the same A4 / A5.1 path; no
// install step needed. Keep this set in sync with the Python-side
// _BUNDLED_LIBRARIES_V1 list (around line ~344) AND with
// forge-action.ts:installVault's BUNDLED set — three copies, all
// load-bearing. v1.0 audit (task #19 in v1-deployment-plan) collapses
// them into one shared constant.
// v0.2.333 Phase 5 two-vault split — forge-music renamed music-theory;
// music-core added. 'forge-music' and 'forge-music.bak.legacy' stay in
// THIS set as mount-skip-only entries (they are NOT bundled vaults):
// they keep a stale pre-rename forge-music/ dir, or the parked
// forge-music.bak.legacy/ copy, out of the user-vault MEMFS mount so
// its notes can't shadow or duplicate the music-theory bundle. Do NOT
// add them to _BUNDLED_LIBRARIES_V1 (resolution order — real bundles
// only).
// Drain 2026-08-08-1200 — 'forge-music.legacy' joins as a third
// mount-skip-only entry: the driver's manual mid-migration rename
// lacks the `.bak.` segment, so the engine's _BAK_DIR_PATTERN does
// NOT exclude it and its notes collided with the music-theory bundle
// (AmbiguousSnippetResolutionError). welcome.ts parks it to
// forge-music.bak.legacy/ on load; this entry covers vaults where the
// park can't fire (backup slot already taken).
const BUNDLED_LIBRARY_NAMES = new Set<string>([
  "forge-moda", "music-theory", "music-core",
  "forge-music", "forge-music.bak.legacy", "forge-music.legacy",
]);

// Frontmatter `type:` values that mark a file as a Forge snippet
// rather than a plain note. The resolver only registers files whose
// type is one of these; we mirror that filter at mount time to
// avoid uselessly streaming plain notes into MEMFS.
const FORGE_SNIPPET_TYPES = new Set<string>(["action", "data", "snapshot"]);

// Pyodide's runtime type isn't exported as a clean public type; the
// loader returns an object whose real shape TypeScript can't see. We
// narrow what we touch — `unknown` on the two Python-result-bearing
// members below, so every call site narrows explicitly rather than
// inheriting `any`'s blanket bypass.
export interface PyodideInstance {
  runPython: (code: string) => unknown;
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackage: (packages: string | string[]) => Promise<void>;
  FS: {
    mkdir: (path: string) => void;
    writeFile: (path: string, data: string | Uint8Array) => void;
    readFile: (path: string, opts: { encoding: 'utf8' }) => string;
  };
  // `.set(key, value)` and `.get(key)` are the only members called on
  // this — see the many `pyodide.globals.set(...)` sites below and
  // `_readPyStringList`'s `.get(name)`.
  globals: {
    set: (key: string, value: unknown) => void;
    get: (key: string) => PyProxyLike | undefined;
  };
}

/** Structural shape of a Pyodide PyProxy, narrowed to exactly the
 *  members this file calls on one (`.get(index)` to read a tuple
 *  element, `.toJs()` to convert to a plain JS value, `.destroy()` to
 *  release it). Pyodide doesn't ship a usable public type for this. */
export interface PyProxyLike {
  get?: (key: number | string) => unknown;
  toJs?: (opts?: { dict_converter?: (entries: Iterable<[string, unknown]>) => unknown }) => unknown;
  destroy?: () => void;
}

/** The subset of PyProxyLike actually needed for reading a Python
 *  tuple's positional elements — `_forge_compute` and its siblings
 *  always return a real tuple, so `.get`/`.destroy` are non-optional
 *  here (unlike PyProxyLike's duck-typed usage in `_readPyStringList`). */
export interface PyProxyTuple {
  get: (index: number) => unknown;
  destroy: () => void;
}

export interface ComputeResult {
  // Whatever the snippet's compute() returned, after Pyodide → JS conversion.
  result: unknown;
  // Captured stdout from print() calls inside the snippet (or its callees).
  stdout: string;
}

/** Wire shape returned by moda init / compute — matches the existing
 *  /moda/init and /moda/compute HTTP responses so the iframe's adapter
 *  consumers don't need to change. The simState carries the per-row
 *  particle list (id/type/x/y/mass); headings/speeds stay internal in
 *  the Python-side ParticleState. */
export interface ModaInitResult {
  sessionId: string;
  state: { tick: number; particles: Array<{ id: number; type: string; x: number; y: number; mass: string }> };
  config: { width: number; height: number; temperatureLevels: ["zero", "low", "medium", "high"] };
  stdout: string;
}

export interface ModaComputeResult {
  state: { tick: number; particles: Array<{ id: number; type: string; x: number; y: number; mass: string }> };
  stdout: string;
}

export interface ModaClickResult {
  ack: true;
  stdout: string;
}

interface AssetManifest {
  pyodide: string[];
  wheels: string[];
  engine: string[];
  vaults: string[];
}

/** Singleton manager. Lazy-loads on first `getInstance()` call; subsequent
 *  calls return the cached handle for the session. The instance lives
 *  as long as the plugin process — re-loading the plugin re-initializes. */
export class PyodideHost {
  private instance: PyodideHostInstance | null = null;
  private loading: Promise<PyodideHostInstance> | null = null;
  private app: App;
  private pluginId: string;
  private pluginVersion: string;

  /** BRAT Phase 1b (drain 2026-08-20-1200) — set by main.ts's onload
   *  from the hydration outcome. False means the binary runtime is
   *  absent or failed sha256 verification, and `_init` must refuse to
   *  boot rather than load a partial runtime (§8). Defaults TRUE so
   *  every non-onload construction path (tests, direct use) behaves
   *  exactly as before this drain.
   */
  private _runtimeHydrated = true;

  /** Drain 2026-08-21-2310 (c) — last computed runtime health. A
   *  damaged wheel must not leave the engine indistinguishable from a
   *  healthy one; callers can ask instead of assuming. */
  private _health: RuntimeHealth = { status: 'ready', missing: [], summary: 'engine ready' };

  /** Runtime health as of the last _init. 'degraded' names the
   *  capabilities that failed to load. */
  getRuntimeHealth(): RuntimeHealth {
    return this._health;
  }

  setRuntimeHydrated(ready: boolean): void {
    this._runtimeHydrated = ready;
  }

  constructor(app: App, pluginId: string, pluginVersion: string) {
    this.app = app;
    this.pluginId = pluginId;
    this.pluginVersion = pluginVersion;
  }

  /** v0.2.44: sync accessor for the loaded Pyodide handle, returning
   *  null when Pyodide hasn't initialized yet. Used by the right-click
   *  freeze menu to decide enabled/disabled state at menu-build time
   *  (sync — `editor-menu` doesn't allow awaits). Null fallback shows
   *  both items enabled, matching pre-v0.2.44 behavior. */
  tryGetInstance(): PyodideHostInstance | null {
    return this.instance;
  }

  /** 2026-12-24-1286a — has the engine started, or is it starting? False: nothing asked for it yet, and it will read the vault as it is then. */
  isStarted(): boolean {
    return this.instance !== null || this.loading !== null;
  }

  /** Resolve a plugin asset path (relative to assets/) to a URL the
   *  browser can fetch. Uses Obsidian's `getResourcePath`, with the
   *  cache-busting query string stripped.
   *
   *  Why strip the query: Obsidian's `getResourcePath` appends
   *  `?<timestamp>` for cache invalidation. That's fine for one-shot
   *  fetches, but Pyodide's `loadPyodide({indexURL})` concatenates
   *  the indexURL with subsequent filenames (e.g.,
   *  `pyodide-lock.json`, `pyodide.asm.wasm`). The result becomes
   *  `assets/pyodide/?TIMESTAMP/pyodide-lock.json` — and Obsidian's
   *  URL resolver treats everything after `?` as the query string,
   *  so the actual fetched path becomes `assets/pyodide/` (a
   *  directory), returning 404. Pyodide can't load its lockfile,
   *  stdlib, or wasm.
   *
   *  Solution: strip the query. Pyodide's URL concatenation then
   *  produces clean paths like `assets/pyodide/pyodide-lock.json`.
   *  The cache-buster's only job was cache invalidation; for our
   *  static read-only assets that's not needed (plugin reload
   *  rebuilds the bundle anyway). */
  private pluginAssetUrl(relpath: string): string {
    // Plugin install location: <vault>/.obsidian/plugins/<plugin-id>/
    // assets/ sits next to main.js inside that directory.
    const vaultPath = `.obsidian/plugins/${this.pluginId}/assets/${relpath}`;
    const fullUrl: string = this.app.vault.adapter.getResourcePath(vaultPath);
    // Strip everything from the first `?` onward — the cache-buster.
    const q = fullUrl.indexOf("?");
    return q >= 0 ? fullUrl.slice(0, q) : fullUrl;
  }

  /** Initialize Pyodide if not already done, then return the host handle. */
  async getInstance(): Promise<PyodideHostInstance> {
    if (this.instance) return this.instance;
    if (this.loading) return this.loading;
    this.loading = this._init();
    try {
      this.instance = await this.loading;
      return this.instance;
    } finally {
      this.loading = null;
    }
  }

  private async _init(): Promise<PyodideHostInstance> {
    if (!this._runtimeHydrated) {
      // Drain 2026-08-20-1200. Booting here would mount whatever
      // fraction of the wheels happened to verify — the partial
      // runtime that produces NameErrors with no hint that a download
      // failed. Hydration retries idempotently on the next launch.
      throw new Error(
        'Forge runtime is not hydrated: the binary assets are missing or '
        + 'failed verification. Reopen Obsidian while online to finish the '
        + 'one-time download.',
      );
    }

    const t0 = performance.now();
    console.log("Forge: initializing Pyodide…");

    // Obsidian's Electron renderer exposes `process.versions.node`
    // (Node integration is enabled), which trips Pyodide's
    // environment detection — Pyodide's check is
    //   typeof process.versions.node == "string" && !process.browser
    // and it then tries `await import("node:url")` to load Node's
    // filesystem helpers. The renderer's CORS layer blocks `node:`
    // URLs ("only chrome, chrome-extension, data, http, https
    // schemes are supported"), so the load fails.
    //
    // Fix: set `process.browser = true` for the duration of the
    // Pyodide module evaluation. That flips Pyodide's IN_NODE
    // constant to false → it takes the browser code path (MEMFS,
    // fetch-based asset loading) — exactly what we want anyway,
    // since we mount everything via FS.writeFile after init.
    //
    // IN_NODE is computed once at module evaluation, so we only
    // need `process.browser` truthy during the import + loadPyodide
    // call. We restore the original value in finally so unrelated
    // code that inspects `process.browser` isn't affected.
    const proc = globalThis.process as { browser?: boolean } | undefined;
    const hadBrowser = proc && Object.prototype.hasOwnProperty.call(proc, "browser");
    const prevBrowser = proc?.browser;
    if (proc) proc.browser = true;

    let pyodide: PyodideInstance;
    try {
      // v0.2.91 — local-or-CDN fallback. The dev workflow places
      // assets/pyodide/ on disk; BRAT installs don't (the 16 MB
      // Pyodide bundle is too large to inline into main.js). At runtime
      // check for the local bootstrap; fall back to jsdelivr's
      // public Pyodide CDN when absent.
      const adapter = this.app.vault.adapter;
      const localPyodideMjs = `.obsidian/plugins/${this.pluginId}/assets/pyodide/pyodide.mjs`;
      const hasLocalPyodide = await adapter.exists(localPyodideMjs);

      // The CDN version must match the npm `pyodide` package version
      // — Pyodide's runtime and its bundled stdlib are tightly coupled.
      // If the npm dep bumps, this URL must too.
      const PYODIDE_VERSION = '0.29.4';
      const CDN_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

      let pyodideJsUrl: string;
      let indexURL: string;
      if (hasLocalPyodide) {
        pyodideJsUrl = this.pluginAssetUrl("pyodide/pyodide.mjs");
        indexURL = this.pluginAssetUrl("pyodide/");
      } else {
        // v0.2.180 — log only; no more downloading-Pyodide Notice per
        // driver. The console.log records the same fact for support.
        console.log(`Forge: Pyodide local assets absent; falling back to CDN (${CDN_BASE}) — first download ~15 MB`);
        pyodideJsUrl = `${CDN_BASE}pyodide.mjs`;
        indexURL = CDN_BASE;
      }

      // pyodideJsUrl is either a CDN template literal or an Obsidian-generated
      // app://<hash>/... resource URL from getResourcePath() (see the
      // pluginAssetUrl() doc comment above); no static/literal rewrite can
      // express the latter, and it is not user- or network-controlled input
      // (it's derived from this plugin's own bundled asset path). Investigated
      // 2026-09-23, drain 2026-09-23-1042 FEEDBACK §3. The directive below
      // must stay on the line directly above the import() — disable-next-line
      // only reaches the very next line, not past intervening comments.
      // eslint-disable-next-line no-unsanitized/method -- runtime app:// resource URL from getResourcePath(), not user/network input; see comment above
      const pyodideModule = await import(/* @vite-ignore */ pyodideJsUrl) as {
        loadPyodide: (opts: { indexURL: string }) => Promise<PyodideInstance>;
      };
      const loadPyodide = pyodideModule.loadPyodide;

      pyodide = await loadPyodide({ indexURL });
    } finally {
      if (proc) {
        if (hadBrowser) proc.browser = prevBrowser;
        else delete proc.browser;
      }
    }
    console.log(`Forge: Pyodide loaded in ${(performance.now() - t0).toFixed(0)}ms`);

    // Fetch the asset manifest to know what to mount. v0.2.91 —
    // post-restoreInlinedAssets the manifest is on disk for both dev
    // and BRAT installs.
    const manifestUrl = this.pluginAssetUrl("manifest.json");
    const manifestRes = await fetch(manifestUrl);
    const manifest: AssetManifest = await manifestRes.json();

    // Load stock packages. numpy + pyyaml are Pyodide-stock; they
    // resolve from the indexURL we set above (which points at our
    // local pyodide/ directory). v0.2.27 dropped micropip — we used
    // to load it for future-proofing, but the music21-bundling work
    // proved micropip pulls transitive deps via loadPackage (calling
    // out to indexURL → the CDN in dev, 404 in production-no-network)
    // even with deps=False. We vendor wheels directly under
    // assets/wheels/ and extract them via stdlib zipfile in the
    // runPython block below.
    await pyodide.loadPackage(["numpy", "pyyaml"]);
    console.log(`Forge: stock packages loaded in ${(performance.now() - t0).toFixed(0)}ms`);

    // Mount the engine + user vault + bundled libraries into MEMFS.
    //
    // V1 layout (post-shadow-fix):
    //   /bundle/engine/                  forge.core.* + forge.moda.types
    //   /bundle/user-vault/              user's active vault (root only)
    //     forge.toml                     user's deps declaration
    //     <user shadows>.md              user's authoring snippets at root
    //     forge-moda/                    BUNDLED library (NOT user's local copy)
    //       setup.md, go.md, ...
    //
    // The user-vault is the resolver's authoring vault. A4 + A5.1
    // resolve shadows naturally: a user's root-level shadow takes
    // precedence over the bundled library subdirectory copy. The
    // user's OWN forge-moda/ subdir (if they have one from a stale
    // /install) is intentionally skipped — V1 ships self-contained.
    pyodide.FS.mkdir("/bundle");
    pyodide.FS.mkdir("/bundle/engine");
    pyodide.FS.mkdir("/bundle/user-vault");
    for (const relpath of manifest.engine) {
      // relpath is e.g. "engine/forge/core/executor.py"
      const url = this.pluginAssetUrl(relpath);
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      this._mkdirP(pyodide, "/bundle/" + relpath);
      pyodide.FS.writeFile("/bundle/" + relpath, bytes);
    }

    // v0.2.27: mount vendored wheels (music21 + minimum deps) into
    // /bundle/wheels/. The runPython block below extracts them into
    // /bundle/site-packages/ via stdlib zipfile. No micropip; no
    // network. See music21-bundle.test.ts for the verification harness.
    //
    // v0.2.91 — wheels are NOT inlined (23 MB). For BRAT installs
    // the local wheels/ directory is absent; we probe each wheel
    // and silently skip mounting if missing. Music-domain snippets
    // will fail with a clear error when they try to import music21
    // (until v0.2.92's CDN-fallback for wheels lands). forge-tutorial
    // chapters 1-9 are pure Python — unaffected by the skipped mount.
    // Drain 2026-08-21-2310 (a) — this message used to assert onload
    // sha256 verification of every wheel. Nothing is hashed at this
    // point: the onload check is byte-length presence
    // (drain 1200's accepted trade), which a length-preserving
    // corruption passes. Say what was actually checked.
    console.log(
      wheelMountClaim({
        wheelCount: manifest.wheels?.length ?? 0,
        pluginVersion: this.pluginVersion,
      }),
    );
    if (manifest.wheels && manifest.wheels.length > 0) {
      const adapter = this.app.vault.adapter;
      const mounted: string[] = [];
      const skipped: string[] = [];
      pyodide.FS.mkdir("/bundle/wheels");
      pyodide.FS.mkdir("/bundle/site-packages");
      // Wheels are mounted from disk only. The v0.2.173-v0.2.174
      // per-wheel GitHub fetch that used to live here was RETIRED by
      // drain 2026-08-20-1200: it mounted bytes with no integrity
      // check. brat-hydration.ts now fetches and sha256-verifies every
      // wheel at onload, before Pyodide is allowed to boot, so by this
      // point a wheel is either present-and-verified or the boot was
      // refused.
      for (const relpath of manifest.wheels) {
        // relpath is e.g. "wheels/music21-8.3.0-py3-none-any.whl"
        const localPath = `.obsidian/plugins/${this.pluginId}/assets/${relpath}`;
        let bytes: Uint8Array | null = null;
        if (await adapter.exists(localPath)) {
          try {
            const url = this.pluginAssetUrl(relpath);
            bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
          } catch (e) {
            console.warn(`Forge: local wheel ${relpath} read failed`, e);
          }
        }
        if (!bytes) {
          // Drain 2026-08-20-1200 — the v0.2.173 unverified CDN
          // fallback that lived here is RETIRED, not disabled.
          //
          // It fetched each wheel from this version's GitHub release
          // and mounted the bytes with no integrity check of any kind
          // — the last unverified-artifact route in the plugin. BRAT
          // Phase 1b moves that fetch to brat-hydration.ts, which
          // verifies every artifact against the sha256 manifest baked
          // into main.js before it is ever written to disk.
          //
          // So by the time execution reaches here, hydration has
          // already run and either placed a VERIFIED wheel at
          // localPath or refused to let Pyodide boot at all. A miss is
          // now a real inconsistency worth surfacing, not a routine
          // BRAT case to paper over with a second download path.
          console.error(
            `Forge wheel-mount: ${relpath} absent after hydration reported `
            + `ready — the runtime is inconsistent. Music-domain snippets `
            + `will fail. (Hydration verifies + caches wheels at onload; `
            + `see brat-hydration.ts.)`,
          );
        }
        if (!bytes) {
          skipped.push(relpath);
          continue;
        }
        this._mkdirP(pyodide, "/bundle/" + relpath);
        pyodide.FS.writeFile("/bundle/" + relpath, bytes);
        mounted.push(relpath);
      }
      console.log(
        `Forge wheel-mount summary: mounted=${mounted.length} skipped=${skipped.length}`,
      );
      if (mounted.length > 0) {
        console.log(`Forge: ${mounted.length} wheels mounted.`);
      }
      if (skipped.length > 0) {
        console.warn(
          `Forge: ${skipped.length} wheels could not be loaded (neither local nor CDN). ` +
          `Music-domain snippets will fail. Missing: ${skipped.slice(0, 3).join(', ')}` +
          (skipped.length > 3 ? `…` : '')
        );
      }
    }

    // Step 1: walk the user's active vault. Filter to Forge-shaped
    // markdown files (frontmatter `type: action | data | snapshot`).
    // Skip files under bundled-library subdirs — those would shadow
    // the trusted bundled copy below.
    //
    // The metadata cache is populated by the time the first compute
    // request fires (this _init is lazy; plugin onload + layout-ready
    // settle long before the user clicks anything). If a stragglers
    // file's frontmatter isn't yet in the cache it gets skipped this
    // session; iframe reload picks it up next time.
    const userFiles = this.app.vault.getMarkdownFiles();
    let userMounted = 0;
    for (const file of userFiles) {
      const topDir = file.path.split("/")[0];
      if (BUNDLED_LIBRARY_NAMES.has(topDir)) continue;
      // Forge-managed state (`.forge/edges/**` snapshots, `.obsidian`,
      // `.git`, `<lib>.bak.<ver>/`) is not vault content. Mounting it
      // let snapshot notes be indexed as snippets.
      if (isExcludedFromVaultMount(file.path)) continue;
      const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
      if (!fm || !FORGE_SNIPPET_TYPES.has(fm.type)) continue;
      const content = await this.app.vault.read(file);
      const target = "/bundle/user-vault/" + file.path;
      this._mkdirP(pyodide, target);
      pyodide.FS.writeFile(target, content);
      userMounted++;
    }

    // Step 2: mount user's forge.toml if present. The resolver reads
    // this for `domains` declarations, which gate which prompt-
    // fragment library is available to snippet generation. Optional —
    // missing forge.toml is fine for compute-only V1 paths.
    try {
      const adapter = this.app.vault.adapter;
      if (await adapter.exists("forge.toml")) {
        const toml = await adapter.read("forge.toml");
        pyodide.FS.writeFile("/bundle/user-vault/forge.toml", toml);
      }
    } catch (e) {
      console.error("PyodideHost._init: could not read forge.toml from user vault", e);
    }

    // Step 2b (drain 2026-08-10-1430, Phase 4b) — mount [imports]-
    // declared vaults as SIBLINGS of user-vault so the engine's
    // _scan_declared_imports (forge 0.1.6+) resolves them: the
    // manifest's `{ local = "../music-core" }` resolves inside MEMFS
    // as /bundle/user-vault/../music-core → /bundle/music-core, which
    // is exactly where this block copies the imported vault's
    // forge.toml + .md files. Copy-in (writeFile), matching every
    // other mount here — no NODEFS. One-shot at init per the drain's
    // option (a): edits to an IMPORTED vault need a close-and-reopen
    // of the active vault (same contract as the "edits require iframe
    // reload" note above, one vault over). Desktop-only: reading the
    // import's on-disk tree needs node fs, absent on mobile —
    // log-and-skip, engine then degrades to single-vault scan.
    try {
      const adapterForImports = this.app.vault.adapter as FileSystemAdapter;
      const vaultBasePath: string = adapterForImports.getBasePath();
      let activeToml: string | null = null;
      if (await adapterForImports.exists?.("forge.toml")) {
        activeToml = await adapterForImports.read("forge.toml");
      }
      const importDecls = activeToml ? parseLocalImports(activeToml) : [];
      if (importDecls.length > 0 && vaultBasePath) {
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- desktop-only Node builtin, loaded via require so bundlers don't try to resolve it for non-desktop targets.
        const nodeFs = require("fs");
        for (const decl of importDecls) {
          try {
            const hostRoot = resolveImportHostPath(vaultBasePath, decl.local);
            if (!nodeFs.existsSync(hostRoot)) {
              console.warn(
                `Forge: import '${decl.name}' → ${hostRoot} not found on disk; skipping mount`,
              );
              continue;
            }
            let mounted = 0;
            const walk = (dir: string, rel: string) => {
              for (const entry of nodeFs.readdirSync(dir, { withFileTypes: true })) {
                const childRel = rel === "" ? entry.name : `${rel}/${entry.name}`;
                if (entry.isDirectory()) {
                  walk(`${dir}/${entry.name}`, childRel);
                  continue;
                }
                if (!shouldMountImportFile(childRel)) continue;
                const content = nodeFs.readFileSync(`${dir}/${entry.name}`, "utf8");
                const target = `/bundle/${decl.name}/${childRel}`;
                this._mkdirP(pyodide, target);
                pyodide.FS.writeFile(target, content);
                mounted++;
              }
            };
            walk(hostRoot, "");
            console.log(
              `Forge: imported vault '${decl.name}' mounted (${mounted} files from ${hostRoot}; edits require vault reopen).`,
            );
          } catch (e) {
            console.warn(`Forge: import '${decl.name}' mount failed; skipping`, e);
          }
        }
      }
    } catch (e) {
      console.warn("Forge: [imports] mount skipped", e);
    }

    // Step 3: mount bundled libraries (forge-moda for V1) as
    // subdirectories of the user-vault. Each `manifest.vaults` entry
    // is "vaults/<lib>/<file>"; we rewrite to "user-vault/<lib>/<file>"
    // so A5.1's library-subdir convention finds them under the
    // authoring vault root.
    for (const relpath of manifest.vaults) {
      const targetRel = relpath.replace(/^vaults\//, "user-vault/");
      const url = this.pluginAssetUrl(relpath);
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      this._mkdirP(pyodide, "/bundle/" + targetRel);
      pyodide.FS.writeFile("/bundle/" + targetRel, bytes);
    }
    console.log(`Forge: user vault mounted (${userMounted} files; edits require iframe reload).`);
    console.log(`Forge: bundle mounted in ${(performance.now() - t0).toFixed(0)}ms`);

    // Engine on sys.path; build the resolver per bundled vault.
    // Also inject the moda-specific helpers that maintain ParticleState
    // in Python globals between engine-request round-trips (Phase 2):
    // state never crosses the JS↔Python boundary; only its wire
    // serialization (the per-row Particle list) does.
    //
    // _PYTHON_BLOCK_BEGIN
    // v0.2.23: src/compute-kwargs.test.ts extracts the inline Python
    // between the BEGIN/END markers and runs it inside Pyodide-in-Node
    // so the suite exercises the same helpers production loads. This
    // closes the v0.2.22 drift trap (test fixture mirrored a fixed
    // version while production stayed broken). Don't add Python that
    // depends on JS-side prep above this marker, and don't remove
    // these markers unless the dynamic-load fixture in
    // compute-kwargs.test.ts is updated to match.
    pyodide.runPython(`
import sys
sys.path.insert(0, "/bundle/engine")

# Which edition this runtime belongs to ("lean" | "music"). The engine reads it at CALL time
# (forge.music.lib._require_music21) to tell "this edition does not include music21" (Lean: the wheel
# never loads, so "wait a few seconds" would be a dead end) from "music21 is still loading". Set before the
# engine imports below; the value is the same EDITION constant that picks the library order further down.
import os as _forge_os
_forge_os.environ["FORGE_EDITION"] = ${JSON.stringify(EDITION)}

# v0.2.27: extract vendored wheels (music21 + minimum deps) into a
# site-packages dir and put it on sys.path. No micropip — see the
# JS-side comment above the wheel mount for why. The wheels mount is
# optional (older builds don't have manifest.wheels); guard the
# directory existence.
import os
# Drain 2026-08-21-2310 — the extract stage's failures used to exist
# only as printed lines. They are collected here so the JS side can
# surface them in the Forge panel, drop the damaged cache
# entry, and refuse to report a plain "ready".
_forge_wheel_extract_failures = []
_forge_wheel_import_failures = []
if os.path.isdir("/bundle/wheels"):
    import zipfile
    SITE = "/bundle/site-packages"
    if SITE not in sys.path:
        sys.path.insert(0, SITE)
    _wheel_files = sorted(os.listdir("/bundle/wheels"))
    print(f"Forge wheel-extract: /bundle/wheels has {len(_wheel_files)} entries: {_wheel_files[:3]}{'...' if len(_wheel_files) > 3 else ''}")
    _extracted = 0
    for fname in _wheel_files:
        if fname.endswith(".whl"):
            try:
                with zipfile.ZipFile(os.path.join("/bundle/wheels", fname)) as zf:
                    zf.extractall(SITE)
                _extracted += 1
            except Exception as _e:
                print(f"Forge wheel-extract FAILED {fname}: {type(_e).__name__}: {_e}")
                _forge_wheel_extract_failures.append(
                    f"{fname}: {type(_e).__name__}: {_e}"
                )
    print(f"Forge wheel-extract: extracted {_extracted} wheels into {SITE}")
    # Quick probe of music21 importability post-extract — informational only.
    try:
        import music21 as _m21_probe
        print(f"Forge wheel-extract: music21 import OK (version={getattr(_m21_probe, 'VERSION_STR', '?')})")
    except Exception as _e:
        print(f"Forge wheel-extract: music21 import FAILED — {type(_e).__name__}: {_e}")
        _forge_wheel_import_failures.append("music21")
else:
    print("Forge wheel-extract: /bundle/wheels does not exist — wheels skipped")

import io
import uuid
import re as _forge_re
from forge.core.snippet_registry import SnippetRegistry
from forge.core.graph_resolver import GraphResolver
from forge.core.executor import extract_python, exec_python, extract_section, resolve_action_code
from forge.core.serialization import serialize_result

# Forge import-status probe — surfaces whether the eager music + moda
# chip dicts populated at executor module-load time. If music chips
# are empty here, lazy hydration on first chip call will retry.
from forge.core.executor import _FORGE_MUSIC_LIB_NAMES, _FORGE_MODA_LIB_NAMES
print(f"Forge executor-load: music chips={len(_FORGE_MUSIC_LIB_NAMES)} moda chips={len(_FORGE_MODA_LIB_NAMES)}")

# V1 user-vault model: single registry against /bundle/user-vault/.
# That directory holds the user's authoring snippets at the root +
# bundled libraries (forge-moda for V1) as subdirectories. A4 + A5.1
# handle shadow resolution: user's root-level overrides bundled
# library subdir; bundled subdir is the fall-through for anything
# the user didn't shadow.
_forge_user_vault = "/bundle/user-vault"
_forge_registry = SnippetRegistry()
_forge_registry.scan(_forge_user_vault)

# Ensure bundled-library subdirs are reachable via bare-snippet
# resolution. The registry's _scan_library_vault DOES register
# bundled-library snippets under their own vault name, but
# _auto_set_resolution_order reads the AUTHORING vault's forge.toml
# to populate the search order — and when that's absent (a brand-new
# user vault with no declared deps), the order falls back to
# [authoring, forge (built-in)] and the library subdirs are
# unreachable for bare lookups.
#
# This list mirrors the JS-side BUNDLED_LIBRARY_NAMES (kept
# hand-synced; one source of truth per language — MINUS the JS side's
# mount-skip-only legacy entries, which are not real bundles).
# v0.2.15: forge-music joined the bundle alongside forge-moda.
# v0.2.333: two-vault split — forge-music renamed music-theory;
# music-core added. v1.0 audit (task #19) collapses the JS-side +
# Python-side + forge-action.ts copies into one shared constant.
_BUNDLED_LIBRARIES_V1 = ${JSON.stringify(EDITION_PYTHON_LIBRARIES[EDITION])}
_existing_order = [v for v in _forge_registry.resolution_order() if v != "forge"]
for _lib in _BUNDLED_LIBRARIES_V1:
    if _lib not in _existing_order:
        _existing_order.append(_lib)
_forge_registry.set_resolution_order(_existing_order)

_forge_resolver = GraphResolver(_forge_registry)

# V1 α: hosted /generate inventory helper. The hosted transpile service
# is stateless — the plugin posts a materialized snippet inventory so
# the service builds the same prompt the engine's _build_prompt would
# construct locally. This mirror lives close to the resolver because
# it needs the same registry the engine compute path uses.
#
# Source of truth on the JS side: forge.core.llm._find_deps + _build_prompt
# in the engine repo. anthropic_client.build_user_prompt in the
# forge-transpile repo consumes the resulting payload. Re-vendor when
# any of those drift.
# NOTE: every regex backslash below is intentionally doubled. This
# Python source lives inside a JS template literal — V8 strips
# unrecognized escape sequences (backslash-w to w, backslash-[ to [,
# backslash-quote to plain quote), which both corrupts regex metachars
# silently AND prematurely terminates f-strings whose escaped quote
# vanishes. Fix is JS-side: write two backslashes in the source so
# Python receives one. Keep every metachar double-escaped if you edit.
_FORGE_ID_CHARS = r"[\\w./-]+"

def _forge_find_deps(body: str):
    """Mirror of forge.core.llm._find_deps. Walks the snippet body for
    [[wikilinks]] and context.compute("id") calls, returns the deduped
    list of referenced snippet IDs in first-seen order."""
    deps = []
    seen = set()
    for m in _forge_re.finditer(
        rf'\\[\\[({_FORGE_ID_CHARS})(?:\\|[^\\]]*)?\\]\\]', body or ""
    ):
        dep = m.group(1).strip()
        if dep and dep not in seen:
            deps.append(dep); seen.add(dep)
    for m in _forge_re.finditer(
        rf'context\\.compute\\(\\s*["\\']({_FORGE_ID_CHARS})["\\']', body or ""
    ):
        dep = m.group(1).strip()
        if dep and dep not in seen:
            deps.append(dep); seen.add(dep)
    return deps

# Drain 2026-08-23-2100 — the fresh-note Description placeholder.
#
# Written as LITERAL Python, not interpolated from
# description-placeholder-core.ts, even though interpolation would make
# drift impossible. Several tests extract this block from the source
# file with a regex and feed the raw text to Pyodide (the documented
# drift-protection harness); an unexpanded JS interpolation is a Python
# SyntaxError there and takes 45 tests down with it. (Writing that
# interpolation syntax even inside THIS comment breaks the build for
# the same reason -- the comment lives inside the template literal.)
# So this uses the
# protocol's sanctioned option (b): a literal copy plus an explicit
# comparison test that fails the suite the moment the two diverge --
# see description-placeholder-core.test.ts. The line list below mirrors
# the TS array element-for-element on purpose, so the comparison can be
# mechanical rather than eyeballed.
_FORGE_DESCRIPTION_PLACEHOLDER = "\\n".join([
    'Describe what this note should do, in plain English.',
    'Name any inputs it takes and what they mean — e.g. "...multiplied by an input scale (a number, default 1)".',
    'Forge turns this into a runnable Recipe with typed inputs.',
])

def _forge_is_description_placeholder(text: str) -> bool:
    """Mirror of isDescriptionPlaceholder in the same core module."""
    return (text or "").strip() == _FORGE_DESCRIPTION_PLACEHOLDER.strip()

def _forge_get_generate_inventory(snippet_id: str):
    """Materialize the inventory α's POST /generate consumes. Plain-dict
    return shape — structured-clone-safe across the JS↔Python bridge.

    Field-by-field parity with what the engine's _build_prompt would
    assemble from its own VaultSessionManager:
      - snippet_id, description, inputs, generation_notes: from meta
      - english: from the snippet body's '# English' section (mirror of
        forge.core.executor.extract_section, which lives in the bundled
        engine and is imported above)
      - deps: extracted from the existing body via _forge_find_deps,
        then each dep's description + inputs read from the resolver
    active_domains is populated JS-side (from settings/forge.toml) and
    appended to the payload before POST; not included here."""
    snip = _forge_resolver.resolve(snippet_id)
    meta = snip.get("meta") or {}
    body = snip.get("body", "") or ""
    dep_ids = _forge_find_deps(body)
    dep_infos = []
    for dep_id in dep_ids:
        try:
            dep_snip = _forge_resolver.resolve(dep_id)
        except Exception:
            # Dangling ref — skip rather than fail the whole request.
            continue
        dep_meta = dep_snip.get("meta") or {}
        dep_infos.append({
            "snippet_id": dep_id,
            "description": (dep_meta.get("description") or "").strip(),
            "inputs": [str(i) for i in (dep_meta.get("inputs") or [])],
        })
    # v0.2.279 CW-2200 established that V2 notes carry cohort intent
    # in the H1 Description body section, not the YAML description
    # frontmatter field — but kept YAML-first precedence.
    # v0.2.329 [test3-fresh-note-description-shadowed-by-yaml] inverts
    # it: the note-creation dialog stamps 'description: <title>' into
    # YAML, so on every dialog-created note the title permanently
    # shadowed the body and /generate was asked to write a Recipe for
    # e.g. "test3" (LLM answered 'Return None.', which parses and so
    # passes the drain-1700 validation). Body wins when non-empty;
    # YAML remains the fallback, which preserves V1 notes — they have
    # no # Description section.
    #
    # Drain 2026-08-23-2100 — an UNTOUCHED placeholder is not intent.
    # The fresh-note template seeds the Description with an authoring
    # hint; sending it would ask the model to write a Recipe for the
    # sentence "Describe what this note should do", which is the same
    # defect class as the YAML-title shadowing above. It resolves to
    # empty and deliberately does NOT fall through to the YAML
    # description: on a dialog-created note that field holds the title,
    # so the fallback would swap one wrong intent for another. Empty
    # reaches the service's CANNOT_INTERPRET path, which is the honest
    # answer for a note nobody has described yet.
    description = (extract_section(body, "description") or "").strip()
    if _forge_is_description_placeholder(description):
        description = ""
    elif not description:
        description = (meta.get("description") or "").strip()
    return {
        "snippet_id": snippet_id,
        "description": description,
        "english": extract_section(body, "english") or "",
        "inputs": [str(i) for i in (meta.get("inputs") or [])],
        "generation_notes": (meta.get("generation_notes") or "").strip(),
        "deps": dep_infos,
    }

def _forge_get_input_names(snippet_id: str):
    """v0.2.20: derive the inputs to request from the user by
    parsing the Python facet's compute() signature, then unioning
    with the frontmatter-declared inputs list.

    The Python signature is the source of truth for what compute()
    actually needs — the LLM may write a signature with params not
    declared in frontmatter (the Greet bug — empty frontmatter
    inputs + def compute(context, name)), and the modal must still
    surface those so the user can supply values.

    Ordering: declared inputs first (preserves user-intended UI
    order), then any signature-only params appended at the end.

    Defensive fallbacks:
      - malformed Python (SyntaxError): return declared.
      - missing/empty Python facet: return declared.
      - missing compute() function: return declared.
      - 'context' param is always filtered (engine implicitly
        passes it; user never supplies via the modal).

    v0.2.21: race fix. The registry caches snippet bodies at scan
    time; if the user edited the file after plugin load and the
    modify-hook hasn't completed, resolve() returns stale content.
    Refreshing from MEMFS here makes the helper race-proof from any
    caller's perspective — runSnippet doesn't need to remember to
    pre-flight, mirroring v0.2.19's preflightThenInventory pattern."""
    import ast as _forge_ast
    relpath = f"/bundle/user-vault/{snippet_id}.md"
    try:
        _forge_registry.refresh_file(relpath)
    except Exception:
        # Path may not exist (bundle-only snippet, etc.). Let
        # resolve() raise its own error in that case.
        pass
    snip = _forge_resolver.resolve(snippet_id)
    meta = snip.get("meta") or {}
    declared = [str(i) for i in (meta.get("inputs") or [])]

    body = snip.get("body") or ""
    code = _forge_signature_source(snippet_id, body)
    if not code or not code.strip():
        return declared

    try:
        tree = _forge_ast.parse(code)
    except SyntaxError:
        return declared

    sig_args = None
    for node in _forge_ast.walk(tree):
        if isinstance(node, _forge_ast.FunctionDef) and node.name == "compute":
            sig_args = (
                [a.arg for a in node.args.args]
                + [a.arg for a in node.args.kwonlyargs]
            )
            break
    if sig_args is None:
        return declared

    sig_args = [a for a in sig_args if a != "context"]

    out = list(declared)
    for a in sig_args:
        if a not in out:
            out.append(a)
    return out

def _forge_signature_source(snippet_id: str, body: str):
    """The Python whose compute() signature describes this note's inputs.

    Drain 2026-08-16-1200. Prefers the RESOLVED action code — the
    transpiled Recipe for a canonical note, the cached facet otherwise —
    because that is by construction the code the executor binds against.

    The cached '# Python' facet alone is not enough, and the gap was
    driver-visible: a Recipe-canonical note has no cached Python until
    something transpiles it, so a hand-authored note that has never been
    opened in a plugin-loaded vault reported NO inputs. runSnippet then
    skipped the Run dialog entirely and computed with an empty kwargs
    dict, never asking for inputs the note plainly declares. The bundled
    tutorial notes only escaped it because drain 2230 stamped their
    frontmatter; a cohort member authoring their own note got silence.

    Falls back to the cached facet when resolution fails — an unparseable
    Recipe mid-keystroke, an unresolved slot. That costs the resolved
    read, never the dialog: degrading to the pre-drain answer is the same
    posture drain 1900 established for defaults.
    """
    try:
        code = _forge_resolve_action_code(snippet_id)
        if code and isinstance(code, str) and code.strip():
            return code
    except Exception:
        pass  # mid-edit Recipe, unresolved slot — fall through
    try:
        return extract_python(body)
    except Exception:
        return None


def _forge_get_input_enums(snippet_id: str):
    """Drain 2026-08-16-1700 — the allowed values for each input whose
    type is an enum literal, read off the RESOLVED compute() signature.

    'Input mood: happy | sad | grumpy.' transpiles to an annotation of
    Literal['happy', 'sad', 'grumpy'], so the type already IS the option
    list. Before this the Run dialog only made a dropdown when the note
    ALSO carried input_enums: frontmatter — a parallel declaration of the
    same fact, and one no wizard tool can write, so an enum note authored
    over MCP could not get the dropdown at all.

    Only all-string Literals are reported. A mixed or non-string Literal
    has no honest dropdown form, so it is omitted and that input keeps
    its text field. Same defensive posture as the sibling readers: every
    failure path returns {}, which is exactly the pre-drain behaviour.
    """
    import ast as _forge_ast
    try:
        snip = _forge_resolver.resolve(snippet_id)
        body = snip.get("body") or ""
    except Exception:
        body = ""
    code = _forge_signature_source(snippet_id, body)
    if not code or not isinstance(code, str) or not code.strip():
        return {}
    try:
        tree = _forge_ast.parse(code)
    except SyntaxError:
        return {}

    fn = None
    for node in _forge_ast.walk(tree):
        if isinstance(node, _forge_ast.FunctionDef) and node.name == "compute":
            fn = node
            break
    if fn is None:
        return {}

    def _literal_options(annotation):
        # Literal['a', 'b'] parses as a Subscript whose slice is a Tuple
        # of Constants; a single-option Literal['a'] has a bare Constant.
        if not isinstance(annotation, _forge_ast.Subscript):
            return None
        target = annotation.value
        name = getattr(target, "id", None) or getattr(target, "attr", None)
        if name != "Literal":
            return None
        sl = annotation.slice
        items = sl.elts if isinstance(sl, _forge_ast.Tuple) else [sl]
        out = []
        for it in items:
            if not isinstance(it, _forge_ast.Constant) or not isinstance(it.value, str):
                return None  # mixed or non-string — no honest dropdown
            out.append(it.value)
        return out or None

    found = {}
    a = fn.args
    for param in list(a.args) + list(a.kwonlyargs):
        if param.arg == "context" or param.annotation is None:
            continue
        opts = _literal_options(param.annotation)
        if opts:
            found[param.arg] = opts
    return found


def _forge_get_input_defaults(snippet_id: str):
    """Drain 2026-08-15-1900 — the DEFAULT declared for each input,
    as the JSON text a user would type into the Run dialog's field.

    Companion to _forge_get_input_names, which answers 'which inputs'
    but not 'what happens if the user supplies nothing'. Without this
    the dialog submitted a literal empty string for a blank field:
    'Input word: str = "hooray"' returned '!' and 'Input n: int = 5'
    crashed on "'' <= 1" (CCQA 2026-08-15-1842).

    Source is the RESOLVED compute() signature — the transpiled
    Recipe for a canonical note, the cached '# Python' facet
    otherwise. That is deliberately the same code the executor binds
    against, so a default reported here is by construction the
    default that would apply. It also means one mechanism covers both
    declaration styles: 'Input n: int = 5.' and the legacy leading
    typed-'Let' form transpile to the same signature.

    Only literal defaults are reported (ast.literal_eval + json).
    A computed default has no honest text-box representation, so it
    is omitted and that input keeps today's behaviour exactly.

    Defensive throughout: an unresolvable snippet, a Recipe that
    doesn't transpile, unparseable Python, no compute() — all return
    {} rather than raising. An empty answer degrades to pre-drain
    behaviour, which is the right failure direction for a dialog."""
    import ast as _forge_ast
    import json as _forge_json
    # Drain 2026-08-16-1200 — shared with _forge_get_input_names, so the
    # dialog can never ask for one set of inputs and bind another.
    try:
        snip = _forge_resolver.resolve(snippet_id)
        body = snip.get("body") or ""
    except Exception:
        body = ""
    code = _forge_signature_source(snippet_id, body)
    if not code or not isinstance(code, str) or not code.strip():
        return {}
    try:
        tree = _forge_ast.parse(code)
    except SyntaxError:
        return {}

    fn = None
    for node in _forge_ast.walk(tree):
        if isinstance(node, _forge_ast.FunctionDef) and node.name == "compute":
            fn = node
            break
    if fn is None:
        return {}

    out = {}
    # Positional params with defaults are the LAST len(defaults) of them.
    a = fn.args
    if a.defaults:
        for param, expr in zip(a.args[len(a.args) - len(a.defaults):], a.defaults):
            if param.arg == "context":
                continue
            try:
                out[param.arg] = _forge_json.dumps(_forge_ast.literal_eval(expr))
            except Exception:
                pass  # computed default — no text-box form; leave it out
    # Keyword-only params pair positionally with kw_defaults, where a
    # None entry means 'no default'.
    for param, expr in zip(a.kwonlyargs, a.kw_defaults):
        if expr is None or param.arg == "context":
            continue
        try:
            out[param.arg] = _forge_json.dumps(_forge_ast.literal_eval(expr))
        except Exception:
            pass
    return out

def _forge_preflight_then_inventory(snippet_id: str):
    """v0.2.19: pre-flight inventory helper. Refreshes the registry's
    cached entry for this snippet from current MEMFS state, then
    returns the inventory.

    Called from JS-side forgeSnippet BEFORE /generate to close the
    race between async vault.on('modify') and synchronous Forge-
    click. The JS caller is responsible for syncing fresh disk
    content INTO MEMFS first (via syncUserVaultFile); this helper
    handles the registry-refresh + inventory step in one atomic
    call.

    Path inference: V1 single-vault convention is that snippet_id
    maps to a relative path of "<snippet_id>.md". Qualified IDs
    like "forge-moda/setup" become "forge-moda/setup.md". For the
    user's authoring vault, snippets live at the root, so
    unqualified IDs work directly. For bundled libraries
    (forge-moda, forge-music), the qualified prefix matches the
    library subdir.

    Unknown / non-existent paths silently no-op the refresh, then
    let _forge_get_generate_inventory's own resolve() raise the
    canonical SnippetResolutionError. Matches the contract test
    (d) asserts."""
    relpath = f"/bundle/user-vault/{snippet_id}.md"
    try:
        _forge_registry.refresh_file(relpath)
    except Exception:
        # Path may not exist (bundle-only snippet, qualified-id
        # edge case). Defer to resolve()'s canonical error.
        pass
    return _forge_get_generate_inventory(snippet_id)

def _forge_resolve_action_code(snippet_id: str, force: bool = False,
                               canonical_layer=None, slot_resolutions=None):
    """v0.2.101 — return the action's Python source WITHOUT executing it.

    For facet_form: canonical snippets, this is the freshly transpiled
    E-- output. For legacy free-English snippets, it's the cached
    Python facet body.

    Used by the plugin's canonical-mode forgeSnippet branch to write
    the transpiled Python back to the file Python section so the
    user-visible facet reflects what the engine actually ran. Pre-
    v0.2.101 the canonical branch skipped the /generate call (no LLM
    cost) but ALSO skipped the python-write-back, leaving the file
    Python facet permanently stale relative to its English. Cohort
    smoke on hello_world: changed English literal, output reflected
    the change, but the on-disk Python facet did not revise.

    Refreshes the registry's cached entry from MEMFS first so the
    just-edited English is the one transpiled (same race-fix as
    _forge_preflight_then_inventory).

    v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — canonical_layer
    threads through to resolve_action_code for its short-circuit
    handling of python-canonical + description-canonical notes.

    Drain 2026-08-30-0945 — slot_resolutions (a cache_key-to-
    python_expr dict, or None) forwarded to resolve_action_code's own
    long-standing parameter of the same name. Without it, a value slot
    with no cache entry raises SlotCacheMissError on every call from
    this function — the transpile-only write-back path had no way to
    supply a second-pass resolution the way computeViaEngineWithPython
    already can via its own slot_resolutions argument.
    """
    relpath = f"/bundle/user-vault/{snippet_id}.md"
    try:
        _forge_registry.refresh_file(relpath)
    except Exception:
        # Defer to resolve()'s canonical error.
        pass
    resolver = GraphResolver(_forge_registry)
    snip = resolver.resolve(snippet_id)
    return resolve_action_code(snip, slot_resolutions=slot_resolutions,
                               force=force, canonical_layer=canonical_layer)

def _forge_derive_typed_lets_input_names(recipe_body: str):
    """Drain 2026-08-10-1900 — names of the leading typed-Let input
    declarations in a Recipe body, for the reactive frontmatter
    inputs stamper. Thin wrapper over the engine's
    derive_inputs_from_recipe (drain 1610) — the stamper only needs
    names (reconcileInputs's existing contract is Promise<string[]>,
    matching v0.2.20's getInputNames); type hints + defaults stay in
    the Recipe body itself, not duplicated into frontmatter.
    Malformed Recipe (ParseError) returns [] — the pure-core
    hasTypedLetsInRecipe pre-filter already gates the call site on
    'looks like it has typed Lets', so a parse failure here means a
    transient edit mid-typing; the caller's reconcileInputs then
    no-ops rather than clobbering frontmatter mid-edit."""
    from forge.recipe import derive_inputs_from_recipe
    try:
        decls = derive_inputs_from_recipe(recipe_body)
    except Exception:
        return []
    return [d.name for d in decls]

def _forge_sync_user_file(relpath: str, new_body: str):
    """v0.2.17 — sync a single user-vault file change into MEMFS AND
    refresh the SnippetRegistry's cached entry for it. Called from JS
    after writeGeneratedCode writes to disk via Obsidian's vault API.

    Without this, Pyodide compute reads from the MEMFS snapshot taken
    at plugin init — disk and MEMFS diverge silently and the user sees
    stale results. v0.2.16's diagnostic surfaced the issue;
    v0.2.17 closes it.

    relpath is relative to the user-vault root (e.g. "Greet.md",
    "forge-moda/setup.md"). Frontmatter strip + body re-parse happen
    inside SnippetRegistry.refresh_file. ~1ms per call — surgical, no
    full vault rescan.
    """
    import os as _forge_os
    target = f"/bundle/user-vault/{relpath}"
    parent = _forge_os.path.dirname(target)
    if parent:
        _forge_os.makedirs(parent, exist_ok=True)
    with open(target, "w") as f:
        f.write(new_body)
    _forge_registry.refresh_file(target)

def _forge_forget_user_file(relpath: str):
    """2026-12-24-1286a: a user-vault note is gone (deleted, or renamed): its
    copy in MEMFS and its entry in the registry go too, so a call of it
    fails instead of playing the old text. When another note of the same
    name stands elsewhere in the vault, that one takes its place."""
    import os as _forge_os
    target = f"/bundle/user-vault/{relpath}"
    if _forge_os.path.isfile(target):
        _forge_os.remove(target)
    for vault_name, entries in list(_forge_registry._vaults.items()):
        for name in [k for k, e in entries.items() if e.get("path") == target]:
            del entries[name]
            twins = _forge_registry._collisions.get(vault_name, {}).get(name) or {}
            for twin in sorted(p for p in twins if _forge_os.path.isfile(p)):
                _forge_registry.refresh_file(twin)

def _forge_qualify_snippet_id(snippet_id: str) -> str:
    """v0.2.40: bare → qualified ID via registry lookup. The capture
    path writes snapshots keyed by qualified IDs ({vault}/{bare}, set
    in snippet_registry.py:213-220), so freeze requests that pass bare
    IDs (the natural user-facing form, and what ForgeFreezeModal
    collects) miss the file by walking the wrong path.

    Already-qualified IDs ('/' in id) pass through unchanged.
    Bare IDs that don't resolve in the registry pass through unchanged
    too — downstream raises the appropriate FileNotFoundError per F5.

    v0.2.78 — switched from get_bare (resolution-order direct-key
    only) to find_qualified_by_bare (also scans sub-path keys + non-
    resolution-order vaults). Pre-v0.2.78, freeze on a library
    wikilink like [[chorus]] from inside forge-music/blues/song.md
    would call get_bare('chorus') which missed the sub-path entry
    _vaults['forge-music']['blues/chorus'], returned None, and the
    qualifier fell through to bare. set_snapshot_state then looked
    at .forge/edges/chorus/song.md (doesn't exist) instead of
    .forge/edges/forge-music/blues/song/forge-music/blues/chorus.md
    where compute had captured it. FileNotFoundError on freeze.
    """
    if '/' in snippet_id:
        return snippet_id
    snip = _forge_registry.find_qualified_by_bare(snippet_id)
    if snip:
        return snip['snippet_id']
    return snippet_id

def _forge_sync_dependencies(python_source: str, body: str) -> str:
    """Drain 2026-08-27-1500 (Gate Z, re-adjudicated) — B7 dependency
    sync, in-process.

    This was an HTTP round-trip to a local engine at localhost:8000 for
    eight releases, on the strength of a server.ts comment claiming a
    Pyodide port "requires mirroring the engine's full body-rewrite
    logic". It does not: the logic is two pure string functions in
    forge.core.dependencies, and that module has been vendored into this
    bundle the whole time. Same situation freeze was in before v0.2.30.

    Pure string in, pure string out -- no vault access, no registry, no
    network. The client reads the note and writes the result, which is the
    read-transform-write shape every facet write here already uses.
    """
    from forge.core.dependencies import (
        extract_dependencies,
        apply_dependencies_to_body,
    )
    import json as _json
    deps = extract_dependencies(python_source)
    return _json.dumps({
        "dependencies": deps,
        "body": apply_dependencies_to_body(body, deps),
    })

def _forge_set_edge_state(caller_id: str, callee_id: str, state: str, vault_name: str = ""):
    """v0.2.30: flip an edge's snapshot state (live ↔ frozen) by
    calling the engine's set_snapshot_state directly. Routes the
    /freeze HTTP path through Pyodide so closed-beta users (no
    uvicorn) can actually freeze edges. Per constitution F4, F5, F6:
    freeze is a user gesture; this helper is the JS-callable entry
    point.

    state must be 'live' or 'frozen'. Raises FileNotFoundError if
    the snapshot doesn't exist (edge hasn't been traversed yet;
    can't freeze what hasn't been captured per F5).

    v0.2.40: bare IDs supplied by ForgeFreezeModal (e.g. 'hello_random'
    not 'authoring/hello_random') auto-qualify via the registry before
    routing to set_snapshot_state. Previously, bare IDs threaded
    through unchanged and missed the capture-written qualified path,
    producing the URGENT 2026-06-03-0000 FileNotFoundError.

    vault_name kept vestigial-but-accepted for symmetry with the
    other _forge_* helpers (the single-user-vault model resolves
    everything against _forge_user_vault).
    """
    _ = vault_name
    from forge.core.snapshots import set_snapshot_state
    caller_id = _forge_qualify_snippet_id(caller_id)
    callee_id = _forge_qualify_snippet_id(callee_id)
    set_snapshot_state(_forge_user_vault, caller_id, callee_id, state)

def _forge_list_snippets():
    """v0.2.6 — serve connectVault from Pyodide. Returns the engine's
    /connect inventory shape: {vault_name: [{id, type, inputs}, ...]}
    sorted by id. SnippetRegistry.list_snippets() already produces
    exactly this shape (engine source: forge/core/snippet_registry.py
    line ~96), so we delegate. Structured-clone-safe — plain dict,
    plain lists, plain strings."""
    return _forge_registry.list_snippets()

def _forge_callable_inventory():
    """Drain 2026-08-24-1000 — every vault note the model may Call, with
    its declared inputs and a one-line summary.

    Derived from the live registry, never hand-listed: a note added
    today is vocabulary today. Only 'type: action' entries are
    callable, so only those are returned.

    The summary is the note's '# Description' first sentence, trimmed
    JS-side. An untouched fresh-note placeholder yields NO summary
    (drain 2026-08-23-2100): that text is instructions to the author,
    and shipping it would tell the model the note's purpose is
    "Describe what this note should do".

    Body reads are best-effort — a note that fails to resolve still
    appears with its name and inputs, which are the load-bearing parts.
    Structured-clone-safe: plain dicts, lists, strings."""
    out = []
    try:
        inventory = _forge_registry.list_snippets()
    except Exception:
        return out
    for vault_name, entries in inventory.items():
        for entry in entries:
            note_id = entry.get("id") or ""
            if not note_id or entry.get("type") != "action":
                continue
            summary = ""
            try:
                snip = _forge_resolver.resolve(note_id)
                body = snip.get("body", "") or ""
                desc = (extract_section(body, "description") or "").strip()
                if not _forge_is_description_placeholder(desc):
                    summary = desc
            except Exception:
                summary = ""
            out.append({
                "id": note_id,
                "type": "action",
                "inputs": [str(i) for i in (entry.get("inputs") or [])],
                "summary": summary,
            })
    return out

def _forge_registry_inventory():
    """Drain 2026-08-23-0900 — read-only registry dump for the debug
    command. Everything here is derived from the live objects, never
    hand-listed: the chip names come from the executor's own
    _DOMAIN_GLOBALS, so a chip added tomorrow shows up without a plugin
    change. Structured-clone-safe — plain dicts, lists, strings."""
    from forge.core import executor as _ex
    reg, _resolver = _forge_get_resolver(None)
    inventory = reg.list_snippets()
    domain_globals = getattr(_ex, "_DOMAIN_GLOBALS", {})
    chip_names = sorted({name for bundle in domain_globals.values() for name in bundle})
    return {
        "snippets": inventory,
        "resolutionOrder": list(getattr(reg, "_order", [])),
        # _vaults is the registry's own key set. It can differ from
        # both list_snippets() and _order — a vault mounted but never
        # scanned appears in one and not the others, which is exactly
        # the forge-tutorial / authoring question drain 1600 raised.
        "vaultKeys": sorted(getattr(reg, "_vaults", {}).keys()),
        "chipNames": chip_names,
        "domains": sorted(domain_globals.keys()),
    }

def _forge_get_resolver(vault_name=None):
    """vault_name is vestigial — kept for backward compat in
    moda-view.ts's engine-request dispatch, but V1's single
    user-vault registry handles everything. A4 resolves qualified
    ('forge-moda/setup') and unqualified ('setup') snippet IDs
    naturally; we always return the same registry+resolver pair."""
    _ = vault_name
    return _forge_registry, _forge_resolver

# v0.2.121 — _forge_facet_form_warning_set + the v0.2.81 strip-trap
# emit-side-effect block were removed. With facet_form retired
# engine-side (Option C plugin-side routing), the trap no longer
# exists and the warning is dead.

def _forge_run_snippet(snippet_id: str, args, inputs=None, vault_name=None,
                       slot_resolutions=None, canonical_layer=None):
    """Run a snippet and return (stdout, result). Action and data
    snippets dispatch via the same path the engine's /compute endpoint
    uses internally.

    v0.2.23: 'inputs' parameter added.
    v0.2.72: 'slot_resolutions' parameter added — passed through to
    resolve_action_code so the engine can satisfy {{ }} slot lookups
    on the plugin's second pass after /resolve-slot.
    v0.2.121: facet_form strip-trap warning removed.
    v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — 'canonical_layer'
    parameter added; threads through to resolve_action_code so the
    engine short-circuits Recipe parse when the plugin has already
    declared Python canonical (or Description-canonical → None)."""
    if inputs is None:
        inputs = {}
    reg, resolver = _forge_get_resolver(vault_name)
    snip = resolver.resolve(snippet_id)
    snippet_type = snip.get("meta", {}).get("type")
    if snippet_type == "action":
        # v0.2.55: resolve_action_code returns either the cached
        # Python facet OR transpiles via E-- for facet_form: canonical
        # snippets. v0.2.72: also accepts slot_resolutions for the
        # second-pass cache populate.
        code = resolve_action_code(
            snip, slot_resolutions=slot_resolutions,
            canonical_layer=canonical_layer,
        )
        # v0.2.178: removed v0.2.16 per-call debug print (was useful
        # during the May-2026 greet-empty-stdout investigation but is
        # now permanent console noise for normal Forge-clicks).
        # Drain 2026-08-10-1830 — thread slot_resolutions into
        # exec_python too (previously only resolve_action_code got it
        # above), so a TRANSITIVE Call [[x]] to a slot-bearing sibling
        # inside this snippet's own body also resolves on the second
        # pass. See ForgeContext.compute in executor.py for the
        # propagation to arbitrary call-graph depth.
        stdout, result = exec_python(
            code, inputs, resolver, args=tuple(args),
            vault_path=_forge_user_vault,
            registry=reg, snippet_id=snip["snippet_id"],
            slot_resolutions=slot_resolutions,
        )
        # v0.2.72 — return the transpiled Python alongside result so
        # the plugin can write the Python heading + english_hash back
        # to disk. For legacy free-English snippets that just used
        # the cached Python heading, code is the same value the
        # engine returned; the plugin writes it back idempotently.
        return stdout, result, code
    elif snippet_type in ("data", "snapshot"):
        from forge.core.executor import read_data_snippet
        result = read_data_snippet(snip)
        stdout = ""
        return stdout, result, None
    else:
        raise ValueError(f"unknown snippet type '{snippet_type}' for {snippet_id!r}")

def _forge_compute(snippet_id: str, args, inputs, vault_name: str,
                   slot_resolutions=None, canonical_layer=None):
    """v0.2.72 — Phase 1 entry point. inputs threads modal kwargs.
    slot_resolutions threads the v0.2.72 cache-miss second-pass
    resolutions back into resolve_action_code.

    v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — canonical_layer
    threads plugin's routing decision into engine's short-circuit
    handling of python-canonical + description-canonical notes.

    Returns (result, stdout). The transpiled Python is captured
    transparently inside _forge_run_snippet's return tuple but is
    not surfaced through the JS boundary on this code path —
    the plugin reads it via a separate helper after a cache-miss
    round-trip (see _forge_compute_with_python below)."""
    reg, resolver = _forge_get_resolver(vault_name)
    snip = resolver.resolve(snippet_id)
    stdout, raw_result, _code = _forge_run_snippet(
        snippet_id, args, inputs, vault_name,
        slot_resolutions=slot_resolutions,
        canonical_layer=canonical_layer,
    )
    result = serialize_result(raw_result, snip)
    return result, stdout

def _forge_compute_with_python(snippet_id: str, args, inputs, vault_name: str, slot_resolutions=None):
    """v0.2.72 — variant of _forge_compute used by the plugin's
    handleSlotCacheMiss after /resolve-slot returns. Identical to
    _forge_compute except the transpiled Python source is returned
    as a third tuple element so the plugin can write it to the
    Python heading on disk."""
    reg, resolver = _forge_get_resolver(vault_name)
    snip = resolver.resolve(snippet_id)
    stdout, raw_result, code = _forge_run_snippet(
        snippet_id, args, inputs, vault_name,
        slot_resolutions=slot_resolutions,
    )
    result = serialize_result(raw_result, snip)
    return result, stdout, code

def _forge_rhythm_score_payload(data_json: str, title: str):
    """Beat-as-data Phase 6 — rhythm data JSON -> tagged MusicXML payload (the dual multi-staff + kit shape for percussion).

    Plugin-side glue, NOT an engine function: it only composes two existing engine entry points, rhythm_data_to_stream and
    serialize_result (the serializer _forge_compute uses for a music21 Score). Never touches the vault: the data comes in as a
    string, the payload goes out as a dict. Raises on invalid data (rhythm_data_to_stream's own ValueError naming the channel
    and step) so the plugin can show it."""
    import json as _json
    from forge.music.lib import rhythm_data_to_stream
    data = _json.loads(data_json)
    score = rhythm_data_to_stream(data)
    return serialize_result(score, {"snippet_id": title, "meta": {"title": title}})

def _forge_mix_path(a, b, weight, order, seed):
    """A mix in PATH mode (2026-10-26-0900): the ONE bar that is state k of the morph from bar a to bar b, k = round-half-up((1 - weight) * d) single-hit changes
    applied (weight 1 = bar a, weight 0 = bar b), asked of the SAME engine entry points the morph uses (morph_rhythm with bars = 1 and position = k; d from
    morph_rhythm_info). Plugin-side glue, NOT an engine function: no second copy of the morph's rules. The weight is taken in millionths as an integer, so a
    weight like 0.45 is exact (the TypeScript side computes the same rule: pathStopOf in phrase-core.ts). Returns (the bar, morph_rhythm_info's answer, k)."""
    from forge.music.lib import morph_rhythm, morph_rhythm_info
    info = morph_rhythm_info(a, b, order=order, seed=seed)
    d = info["d"]
    k = ((1000000 - int(round(weight * 1000000))) * d + 500000) // 1000000
    k = max(0, min(d, k))
    return morph_rhythm(a, b, bars=1, order=order, seed=seed, position=k), info, k

def _forge_run_custom_bars(python_text: str, snippet_id: str, seconds):
    """M16b (2026-11-02-1155) - run the Python of a CUSTOM score-first note and give back the bars it returns, as json text. The other notes it
    calls by name (phrase_003(), bar_005()) are the engine's own snippet shims, as for every note. A trace function stops a run that goes on
    longer than 'seconds' (a BaseException, so no except Exception inside the person's code or the executor swallows it). The person's mistakes
    come back as a plain dict (ok False, the error line, the line of the Python it stopped at); nothing is raised."""
    import sys as _sys, time as _time, json as _json, traceback as _tb
    state = {'timed_out': False}
    deadline = _time.monotonic() + float(seconds)
    class _TimeLimit(BaseException):
        pass
    def _tracer(frame, event, arg):
        if _time.monotonic() > deadline:
            state['timed_out'] = True
            raise _TimeLimit()
        return _tracer
    reg, resolver = _forge_get_resolver(None)
    _sys.settrace(_tracer)
    try:
        stdout, result = exec_python(python_text, {}, resolver, args=(), vault_path=_forge_user_vault, registry=reg, snippet_id=snippet_id)
    except _TimeLimit:
        return {'ok': False, 'timed_out': True, 'error': '', 'line': 0}
    except BaseException as e:
        if state['timed_out']:
            return {'ok': False, 'timed_out': True, 'error': '', 'line': 0}
        root = e.__cause__ if e.__cause__ is not None else e
        line = 0
        for fs in _tb.extract_tb(root.__traceback__):
            if fs.filename == '<snippet>':
                line = fs.lineno
        return {'ok': False, 'timed_out': False, 'error': type(root).__name__ + ': ' + str(root), 'line': line}
    finally:
        _sys.settrace(None)
    try:
        text = _json.dumps(result)
    except Exception as e:
        return {'ok': False, 'timed_out': False, 'error': 'ValueError: the result is not plain data (' + str(e) + ')', 'line': 0}
    return {'ok': True, 'bars_json': text}

def _forge_rhythm_phrase_payload(data_json: str, params_json: str, title: str):
    """M5 (phrases) - a PHRASE: the bar data + the phrase's parameters -> tagged MusicXML payload of the phrase's bars.

    Plugin-side glue, NOT an engine function: it only composes existing engine entry points. An EXTEND phrase (data is one bar's rhythm data):
    extend_rhythm (the bar stretched into bars bars in the given style, with the tempo stepping by tempo_change_pct over the run). A MIX
    phrase (M7, data is an object holding the two bars as a and b): mix_rhythm (one bar that is a weighted mix of them). A TRANSFORM phrase (M14, data holds the bars of another phrase as bars): thin_out_bars / double_up_bars over a region. A MORPH phrase (M7c,
    data holds the two bars as a and b): morph_rhythm (bars bars along an ordered path of single-hit edits from a to b; bars = 1 takes a
    position). Then rhythm_bars_to_stream (the bars joined, each bar keeping its own tempo mark) and serialize_result. Never touches the
    vault: both inputs come in as strings, the payload goes out as a dict. Raises on data the engine refuses (extend_rhythm's, mix_rhythm's or
    morph_rhythm's own ValueError) so the plugin can show it."""
    import json as _json
    from forge.music.lib import extend_rhythm, mix_rhythm, morph_rhythm, morph_rhythm_info, rhythm_bars_to_stream, thin_out_bars, double_up_bars, combine_tracks, combine_tracks_lineage, compose_sections, compose_sections_lineage
    data = _json.loads(data_json)
    p = _json.loads(params_json)
    if p.get("kind") == "mix" and p.get("mode") == "path":
        # 2026-10-26-0900: the Weight walks the morph's single-hit steps (threshold and ghost are ignored): one bar, state k of the path
        path_bar, path_info, path_k = _forge_mix_path(data["a"], data["b"], p["weight"], p.get("order", "musical"), p.get("seed", 0))
        bars = [path_bar]
    elif p.get("kind") == "mix":
        bars = [mix_rhythm(data["a"], data["b"], weight=p["weight"], threshold=p["threshold"], ghost=p["ghost"])]
    elif p.get("kind") == "morph":
        made = morph_rhythm(data["a"], data["b"], bars=p["bars"], order=p["order"], seed=p["seed"], position=p.get("position"))
        bars = [made] if p["bars"] == 1 else made
        # M7c Phase B (fork on edit): a bar the person edited is its own note; its data stands in for the generated bar of that number (the TS side has already checked its grid). Its tempo is its own.
        generated = list(bars)
        for number, forked in p.get("override_bars", {}).items():
            bars[int(number) - 1] = forked
    elif p.get("kind") == "transform":
        # 2026-10-27-1030 (M14 slice 1): a TRANSFORM of another phrase. data holds the bars that phrase made as bars; each op changes a region of them (thin_out_bars / double_up_bars: a
        # 1-based inclusive range and an optional row), in order. Forks lie over the result as an extend's do (the TS side has already checked their grid).
        bars = list(data["bars"])
        for op in p["ops"]:
            if op["op"] == "thin_out":
                bars = thin_out_bars(bars, op["first"], op["last"], row=op.get("row"), keep=op.get("keep", "downbeat"), amount=op["amount"], seed=op.get("seed", 0))
            else:
                bars = double_up_bars(bars, op["first"], op["last"], row=op.get("row"), grid=op.get("grid", 16))
        generated = list(bars)
        for number, forked in p.get("override_bars", {}).items():
            bars[int(number) - 1] = forked
    elif p.get("kind") == "arrangement":
        # 2026-10-29-0820 (M10 slice 1): an ARRANGEMENT. data holds the tracks as tracks (each one: the kit's name and channels, and the bars of the phrase played on it, already drawn by the TS side); combine_tracks merges them
        # channel by channel into one list of bars, drawn like any phrase (a track plays only its kit's channels and plays at the FIRST track's tempo; two kits with one channel, or another meter, is combine_tracks's own ValueError).
        # 2026-10-29-0910 (slice 2): a track may carry mute, solo and volume, which combine_tracks applies; combine_tracks_lineage says, per bar, which phrase and kit each channel group came from (the bars are not touched by it).
        bars = combine_tracks(data["tracks"])
        arrangement_lineage = combine_tracks_lineage(data["tracks"])
    elif p.get("kind") == "composition":
        # 2026-10-31-1100 (M17b): a COMPOSITION. data holds the sections as sections (each one: the note it came from as source, the bars that note made, already drawn by the TS side, and how many bars the section fills as length when it says);
        # compose_sections repeats or cuts each to its length and joins them in order (every bar keeps its own tempo; another meter is compose_sections's own ValueError); compose_sections_lineage says, per bar, which section and which bar of its note it is.
        bars = compose_sections(data["sections"])
        composition_lineage = compose_sections_lineage(data["sections"])
    elif p.get("kind") == "custom":
        # 2026-11-02-1155 (M16b): a CUSTOM note. data holds the bars its own Python returned; rhythm_bars_to_stream below checks them (its ValueError names the bar and the field) and draws them like any phrase
        bars = list(data["bars"])
    else:
        bars = extend_rhythm(data, bars=p["bars"], style=p["style"], tempo_change_pct=p["tempo_change_pct"])
        # M9 (fork on edit): a bar the person edited is its own note; its data stands in for the generated bar of that number (the TS side has already checked its grid). Its tempo is its own.
        for number, forked in p.get("override_bars", {}).items():
            bars[int(number) - 1] = forked
    score = rhythm_bars_to_stream(bars)
    out = serialize_result(score, {"snippet_id": title, "meta": {"title": title}})
    if p.get("kind") == "mix":
        # M8: the engine's own mixed bar rides along, so the plugin ties each engraved hit to what the ENGINE returned (never to a copy of the rule)
        out["mixed_bar"] = bars[0]
        if p.get("mode") == "path":
            # the path's own facts: how many changes lie between the bars (d), the edits in order, and which state this bar is (k): the Inspector ties each hit to the change that adds or removes it
            out["morph_info"] = {"d": path_info["d"], "edits": path_info["edits"], "bars": 1}
            out["path_state"] = {"d": path_info["d"], "k": path_k}
    elif p.get("kind") == "morph":
        # M7c: the number of single-hit changes (d), the edits in the order they are applied, and how many bars were drawn (the plugin's evidence line and, in the next prompt, the Inspector read them)
        info = morph_rhythm_info(data["a"], data["b"], order=p["order"], seed=p["seed"])
        out["morph_info"] = {"d": info["d"], "edits": info["edits"], "bars": len(bars)}
        # the bars as they are in the Score (forks laid in): the Inspector ties every bar and hit to what the ENGINE returned, and "Edit this bar" writes exactly the generated bar into its own note
        out["bars_data"] = bars
        if p.get("override_bars"):
            # the bars the morph drew BEFORE the forks were laid in: a forked slot keeps its place on the path, so its neighbours' "the change that made this bar" stays what it was
            out["morph_generated"] = generated
    elif p.get("kind") == "transform":
        # the bars as they are in the Score (forks laid in), and the bars the ops made BEFORE the forks went in
        out["bars_data"] = bars
        out["transform_generated"] = generated
    elif p.get("kind") == "arrangement":
        out["bars_data"] = bars
        out["arrangement_lineage"] = arrangement_lineage
    elif p.get("kind") == "composition":
        out["bars_data"] = bars
        out["composition_lineage"] = composition_lineage
    else:
        # M9: the bars as they are in the Score, so "Edit this bar" writes exactly the generated bar into its own note
        out["bars_data"] = bars
    return out

def _forge_morph_changes(data_json: str, order: str, seed: int):
    """Turn this mix into a morph (2026-10-25-1000) - how many single-hit changes lie between two bars: the ENGINE's own count (morph_rhythm_info's d)
    for the bars a and b (data holds them as a and b), in the given order and seed. Plugin-side glue, NOT an engine function: it only asks one existing
    entry point, so the plugin never keeps a second copy of the rule. Raises the engine's own ValueError for bars on different grids."""
    import json as _json
    from forge.music.lib import morph_rhythm_info
    data = _json.loads(data_json)
    return int(morph_rhythm_info(data["a"], data["b"], order=order, seed=seed)["d"])

# ---- Moda live-loop helpers (Phase 2) ---------------------------
# State lives in Python globals between engine-request calls.
#
# Transplanted 2026-08-13 (drain 0445) from
# forge.api.moda._serialize_particles, which was RETIRED in that same
# drain. These comments used to cite that function as the reference
# implementation; the behavior is recorded here so the citation does not
# point at a deleted file.
#
#   _serialize_particles(particle_state) -> list[Particle]
#     Materializes ONE wire-shape Particle per row of the state's
#     parallel numpy arrays (ids, types, xs, ys, masses). Since Phase 7
#     ParticleState stores per-particle fields as parallel arrays rather
#     than a list[Particle], and this is the SINGLE place the array ->
#     per-row-dataclass boundary is crossed — the rest of the per-tick
#     pipeline never iterates particles.
#     Field coercion is explicit: id=int, type=str, x=float, y=float,
#     mass=str. The heading and speed fields remain internal-only and are
#     INTENTIONALLY absent from the wire view.
#
#   /moda/init temperature convention (drain 0150 flagged this as worth
#   preserving): the setup block is the state origin and takes an initial
#   temperature (create water -> set_water_speed with temperature ->
#   set_water_mass). The wire carried NO temperature on /moda/init, so
#   the server hardcoded "medium" and the slider's value took over on
#   the first /moda/compute. Anything reproducing the init path needs
#   that same seed value, or the first tick runs at a different
#   temperature than the UI shows.

_forge_moda_state = None      # ParticleState dataclass instance, or None until init
_forge_moda_session_id = None

def _forge_moda_state_to_wire(state):
    """Mirror of forge.api.moda._serialize_particles."""
    ids = state.ids
    types = state.types
    xs = state.xs
    ys = state.ys
    masses = state.masses
    particles = [
        {
            "id": int(ids[i]),
            "type": str(types[i]),
            "x": float(xs[i]),
            "y": float(ys[i]),
            "mass": str(masses[i]),
        }
        for i in range(int(ids.shape[0]))
    ]
    return {"tick": int(state.tick), "particles": particles}

def _forge_moda_init():
    """Run setup("medium") to produce the initial ParticleState. Same
    initial-temperature convention as forge.api.moda._init's hardcoded
    "medium" (the slider's value takes over on the first compute).

    Resolves 'setup' via A4 against /bundle/user-vault/ — finds the
    bundled forge-moda copy, OR a user shadow at vault root if the
    student has authored one."""
    global _forge_moda_state, _forge_moda_session_id
    # v0.2.95 — _forge_run_snippet returns (stdout, result, code) per
    # v0.2.77; this and the other two moda bridges were unpacking 2-
    # tuples and silently breaking moda startup. Cohort smoke (Tamar)
    # surfaced as "moda init failed: too many values to unpack
    # (expected 2)" — the chain works end-to-end up to here.
    stdout, state, _ = _forge_run_snippet("setup", ("medium",))
    _forge_moda_state = state
    _forge_moda_session_id = uuid.uuid4().hex
    return {
        "sessionId": _forge_moda_session_id,
        "state": _forge_moda_state_to_wire(state),
        "config": {
            "width": int(state.width),
            "height": int(state.height),
            "temperatureLevels": ["zero", "low", "medium", "high"],
        },
        "stdout": stdout,
    }

def _forge_moda_compute(dt, temperature):
    """Run go(state, dt, temperature). Mirrors forge.api.moda.compute."""
    global _forge_moda_state
    if _forge_moda_state is None:
        raise RuntimeError("moda-compute called before moda-init")
    # v0.2.95 — 3-tuple return per v0.2.77.
    stdout, new_state, _ = _forge_run_snippet(
        "go", (_forge_moda_state, dt, temperature),
    )
    _forge_moda_state = new_state
    return {
        "state": _forge_moda_state_to_wire(new_state),
        "stdout": stdout,
    }

def _forge_moda_click(x, y):
    """Run on_mouse_click(state, x, y). Mirrors forge.api.moda.click."""
    global _forge_moda_state
    if _forge_moda_state is None:
        raise RuntimeError("moda-click called before moda-init")
    # v0.2.95 — 3-tuple return per v0.2.77.
    stdout, new_state, _ = _forge_run_snippet(
        "on_mouse_click", (_forge_moda_state, x, y),
    )
    _forge_moda_state = new_state
    return {"ack": True, "stdout": stdout}
`);
    // _PYTHON_BLOCK_END

    // Drain 2026-08-21-2310 (b)+(c) — the wheel-extract stage catches
    // a damaged wheel and degrades gracefully, which is right. What
    // was wrong: the failure never left the console, and the engine
    // still announced a plain "ready" while music21 was unimportable.
    const extractFailures = parseWheelExtractFailures(
      this._readPyStringList(pyodide, "_forge_wheel_extract_failures"),
    );
    const importFailures = this._readPyStringList(
      pyodide, "_forge_wheel_import_failures",
    );
    const health = deriveRuntimeHealth({ extractFailures, importFailures });
    if (extractFailures.length > 0) {
      const deleted = await this._dropDamagedWheels(extractFailures);
      const entry = wheelExtractPanelEntry(extractFailures, {
        deleted,
        wheelsDir: corruptWheelCachePath(this.pluginId, ''),
      });
      console.error(`Forge: ${entry.title}`, entry.lines);
      await this._appendToOutputPanel(entry.title, entry.lines);
    } else if (health.status === "degraded") {
      // Import failed without an extract failure — still load-bearing.
      console.error(`Forge: ${health.summary}`);
      await this._appendToOutputPanel(
        "⚠  Some Python features are unavailable",
        [health.summary, "Restart Obsidian; if it persists, reinstall Forge."],
      );
    }
    this._health = health;
    console.log(
      `Forge: ${health.summary} in ${(performance.now() - t0).toFixed(0)}ms`,
    );

    return new PyodideHostInstanceImpl(pyodide);
  }

  /** Read a Python list-of-str global as a JS string[]. Returns [] for
   *  anything unexpected — a health probe must never be the thing that
   *  breaks the boot. */
  private _readPyStringList(pyodide: PyodideInstance, name: string): string[] {
    try {
      const proxy = pyodide.globals?.get?.(name);
      if (!proxy) return [];
      const arr = typeof proxy.toJs === "function" ? proxy.toJs() : proxy;
      if (typeof proxy.destroy === "function") proxy.destroy();
      return Array.isArray(arr) ? arr.map((x: unknown) => String(x)) : [];
    } catch (e) {
      console.error(`Forge: could not read ${name} from the runtime`, e);
      return [];
    }
  }

  /** Delete the cached copy of every wheel that failed to extract, so
   *  the next launch's hydration plan sees it missing and refetches it
   *  WITH sha256 verification. Turns a damaged cache into a
   *  self-healing one; returns the wheels actually removed so the
   *  panel message can promise only what happened. */
  private async _dropDamagedWheels(
    failures: readonly WheelExtractFailure[],
  ): Promise<string[]> {
    const adapter = this.app.vault.adapter;
    const deleted: string[] = [];
    for (const f of failures) {
      const path = corruptWheelCachePath(this.pluginId, f.wheel);
      try {
        if (await adapter.exists(path)) {
          await adapter.remove(path);
          deleted.push(f.wheel);
        }
      } catch (e) {
        console.error(`Forge: could not remove damaged wheel ${path}`, e);
      }
    }
    return deleted;
  }

  /** Write a load-bearing diagnostic to the Forge Output panel. The
   *  standing rule: console is redundancy, the panel is the surface a
   *  real user sees. Never opens/steals focus on its own — appends to
   *  an existing panel, and falls back to a Notice-free console line
   *  when no panel is open (the entry is repeated next launch anyway,
   *  since the condition is persistent). */
  private async _appendToOutputPanel(title: string, lines: string[]): Promise<void> {
    try {
      const leaf = this.app.workspace.getLeavesOfType(OUTPUT_VIEW_TYPE)[0];
      if (!leaf) return;
      if (!(leaf.view instanceof ForgeOutputView)) {
        await leaf.setViewState({ type: OUTPUT_VIEW_TYPE });
      }
      const view = leaf.view as ForgeOutputView;
      if (typeof view.appendMessage !== "function") return;
      view.appendMessage("forge-runtime", [title, ...lines].join("\n"), "error");
    } catch (e) {
      console.error("Forge: could not write runtime health to the output panel", e);
    }
  }

  /** Create all parent directories for a target file path in Pyodide's MEMFS.
   *  Walks parents and calls FS.mkdir for any that don't yet exist. */
  private _mkdirP(pyodide: PyodideInstance, target: string): void {
    const parts = target.split("/").filter((p) => p.length > 0);
    parts.pop(); // drop the file name; we just want directories
    let cursor = "";
    for (const part of parts) {
      cursor += "/" + part;
      try {
        pyodide.FS.mkdir(cursor);
      } catch {
        // Already exists — Pyodide's FS.mkdir throws on duplicate.
      }
    }
  }
}

/** Materialized inventory the hosted α `/generate` consumes. Plugin
 *  builds this from the local Pyodide registry; service uses it to
 *  construct the same prompt the engine's _build_prompt would. */
export interface GenerateInventory {
  snippet_id: string;
  description: string;
  english: string;
  inputs: string[];
  generation_notes: string;
  deps: Array<{ snippet_id: string; description: string; inputs: string[] }>;
}

/** v0.2.6 connect-handshake inventory shape. Mirrors what the engine's
 *  `/connect` returned so server.ts:connectVault's callers don't change.
 *  `snippets` is keyed by vault name; each entry's shape matches
 *  SnippetRegistry.list_snippets() in the engine. */
export interface ConnectInventory {
  status: string;
  vault_path: string;
  warnings: string[];
  snippets: Record<string, Array<{ id: string; type: string; inputs: string[] }>>;
}

/** The handle returned by `PyodideHost.getInstance()`. Generic compute
 *  + the moda fast-path live here; Phase 2 added the moda methods;
 *  v0.2.4 added `getGenerateInventory` for the hosted /generate swap. */
export interface PyodideHostInstance {
  // v0.2.9: vault_name dropped from the JS surface. Single-user-vault
  // model makes it vestigial — A4 + A5.1 resolve qualified and bare
  // ids against the same registry regardless. Python side still
  // accepts `vault_name=None` on its compute helpers (see
  // pyodide-host.ts Python block, "vestigial" comment); the JS↔Python
  // boundary call below feeds it `""` rather than dropping it
  // entirely, to keep the engine signature stable for a follow-up
  // server-side cleanup prompt.
  // v0.2.22: `inputs` (optional) carries modal-supplied kwargs across
  // the JS↔Python boundary. Pre-v0.2.22 dropped them silently — the
  // latent Greet TypeError. Existing callers that don't pass kwargs
  // (the moda fast-path, iframe protocol) still work via the default.
  computeViaEngine(
    snippet_id: string,
    args: unknown[],
    inputs?: Record<string, unknown>,
    slotResolutions?: Record<string, string>,
    /** v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — plugin's
     *  canonical-layer decision from `whichLayerIsSource`. Threads
     *  to engine.resolve_action_code so it short-circuits Recipe
     *  parse on python-canonical (or returns None on
     *  description-canonical). Undefined preserves pre-v0.2.252
     *  behavior. */
    sourceLayer?: 'description' | 'recipe' | 'python' | 'synced',
  ): Promise<ComputeResult>;
  /** v0.2.72 — variant that also returns the transpiled Python
   *  source so the plugin can write `# Python` back to disk after
   *  a /resolve-slot round-trip. */
  computeViaEngineWithPython(
    snippet_id: string,
    args: unknown[],
    inputs?: Record<string, unknown>,
    slotResolutions?: Record<string, string>,
  ): Promise<ComputeResult & { python?: string }>;
  /** v0.2.101 — return the action's Python source WITHOUT executing.
   *  For facet_form: canonical snippets this is the fresh E-- output;
   *  for legacy snippets it's the cached # Python facet. Used by the
   *  canonical-mode forgeSnippet branch to persist the transpiled
   *  Python back to disk after a successful runSnippet. */
  resolveActionCode(
    snippet_id: string,
    opts?: {
      force?: boolean;
      /** v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — plugin's
       *  routing signal. When 'python' the engine skips the V2 parse
       *  and returns extracted Python directly; when 'description'
       *  the engine returns null so the caller routes to /generate.
       *  Undefined preserves pre-v0.2.252 behavior for callers that
       *  haven't been updated. */
      sourceLayer?: 'description' | 'recipe' | 'python' | 'synced';
      /** Drain 2026-08-30-0945 — second-pass slot resolutions for a
       *  retry after SlotCacheMissError. See the implementation's own
       *  comment for the full rationale. */
      slotResolutions?: Record<string, string>;
    },
  ): Promise<string>;
  modaInit(): Promise<ModaInitResult>;
  modaCompute(dt: number, temperature: string): Promise<ModaComputeResult>;
  modaClick(x: number, y: number): Promise<ModaClickResult>;
  /** Materialize the per-snippet inventory the hosted α service needs.
   *  Resolves the snippet via the in-Pyodide engine resolver — same
   *  A4 shadow + A5.1 library-subdir rules as the local compute path. */
  getGenerateInventory(snippet_id: string): Promise<GenerateInventory>;
  /** v0.2.6: serve the connect-handshake from the in-Pyodide registry.
   *  Replaces the engine's HTTP `/connect` for V1 closed-beta, where
   *  no uvicorn is running. Caller passes the vault path it would have
   *  POSTed; we echo it back for the response envelope. */
  getConnectInventory(vault_path: string): Promise<ConnectInventory>;
  getCallableInventory(): Promise<VaultNoteInput[]>;
  /** Beat-as-data Phase 6: the engine's Score (tagged MusicXML payload) for a rhythm data note's JSON. Pure compute, writes nothing. */
  computeRhythmScore(data: unknown, title: string): Promise<unknown>;
  /** score_first M5: the Score of a phrase (a bar's data + `{bars, style, tempo_change_pct}`), extended by the engine. Pure compute, writes nothing. */
  computePhraseScore(data: unknown, params: unknown, title: string): Promise<unknown>;
  /** 2026-11-02-1155 (M16b): run the Python of a custom note with a time limit (the run is stopped, not waited for); the bars it returned, or why not. Writes nothing. */
  runCustomPython(python: string, snippetId: string, seconds: number): Promise<{ ok: true; bars: unknown } | { ok: false; timedOut: boolean; error: string; line: number }>;
  /** 2026-10-25-1000: the engine's count of single-hit changes between two bars (`morph_rhythm_info`'s d), for "Turn this mix into a morph". */
  morphChanges(a: unknown, b: unknown, order: string, seed: number): Promise<number>;
  /** v0.2.17: sync a single user-vault file change into MEMFS so the
   *  next compute sees the new content. Call after every disk write
   *  to a user-vault file (writeGeneratedCode, manual editor saves
   *  caught via file-modify event, etc.). `relPath` is vault-relative
   *  (no leading slash); content is the full file body including
   *  frontmatter. */
  syncUserVaultFile(relPath: string, content: string): Promise<void>;
  /** 2026-12-24-1286a — the opposite: the note is gone (deleted, or it has another name now). */
  forgetUserVaultFile(relPath: string): Promise<void>;
  /** v0.2.30: flip an edge's snapshot state via Pyodide (closes the
   *  HTTP-only gap for `/freeze`). `state` is `'live'` or `'frozen'`.
   *  Raises if the snapshot file at `.forge/edges/<caller>/<callee>.md`
   *  doesn't exist (per constitution F5 — can't freeze what hasn't
   *  been captured). */
  setEdgeState(callerId: string, calleeId: string, state: 'live' | 'frozen'): Promise<void>;
  /** Drain 2026-08-27-1500 — B7 dep-sync, local. Content in, content out. */
  syncDependencies(
    pythonSource: string,
    body: string,
  ): Promise<{ dependencies: string[]; body: string }>;
  /** v0.2.44: synchronous read of the snapshot file's `state:` field
   *  from MEMFS for the (caller, callee) edge. Used by the right-click
   *  freeze menu to decide which item to gray out at menu-build time.
   *  Bare IDs auto-qualify via `_forge_qualify_snippet_id` (the same
   *  helper `_forge_set_edge_state` uses). Returns `'no-snapshot'` if
   *  the file is absent, malformed, or the state field can't be read.
   *
   *  Why sync: `editor-menu` event handlers can't await before adding
   *  items. Pyodide's `FS.readFile` is sync (Emscripten contract), and
   *  the YAML parse is pure-text — fits the constraint.
   *
   *  Capture path writes to MEMFS only (the persistence-to-host-disk
   *  gap is a separately-flagged audit item); this reader honors the
   *  actual write target. */
  readSnapshotStateSync(callerId: string, calleeId: string): 'frozen' | 'live' | 'no-snapshot';
  /** v0.2.19: synchronous pre-flight inventory. Refreshes the
   *  registry's cached entry for the snippet from current MEMFS
   *  state, then returns the inventory. Use after `syncUserVaultFile`
   *  to bypass the async `vault.on('modify')` race during fast
   *  Forge-clicks (Cmd-S → immediate Forge-click within ~100ms). */
  preflightThenInventory(snippetId: string): Promise<GenerateInventory>;
  /** v0.2.20: derive the inputs to request from the user by parsing
   *  the Python facet's compute() signature, unioned with the
   *  frontmatter-declared inputs list. Used by the Forge-click
   *  modal-open path to decide which inputs to ask for — the Python
   *  signature is the source of truth, so LLM-generated signatures
   *  with params not declared in frontmatter still surface to the
   *  user. */
  getInputNames(snippetId: string): Promise<string[]>;
  /** Drain 2026-08-15-1900: the declared default for each input, as
   *  the JSON text a user would type into the Run dialog. Lets a
   *  blank field mean "use the declared default" instead of the
   *  empty string it used to submit. Inputs without a literal
   *  default are absent from the map. */
  getInputDefaults(snippetId: string): Promise<Record<string, string>>;
  /** Drain 2026-08-16-1700: allowed values for each input whose type is
   *  an enum literal, so the Run dialog can render a dropdown without
   *  needing parallel `input_enums:` frontmatter. */
  getInputEnums(snippetId: string): Promise<Record<string, string[]>>;
  /** Drain 2026-08-23-0900 — read-only registry dump for the debug
   *  command. Reads; never mutates. */
  getRegistryInventory(): Promise<RegistryInventoryDump>;
  /** Drain 2026-08-10-1900: typed-Let input names from a Recipe body
   *  string directly (no prior transpile required). */
  getTypedLetsInputNames(recipeBody: string): Promise<string[]>;
}

/** Exported for the tests that put the real plugin over the real engine (2026-12-24-1281): the calls the app makes, not copies of them. */
export class PyodideHostInstanceImpl implements PyodideHostInstance {
  private pyodide: PyodideInstance;

  constructor(pyodide: PyodideInstance) {
    this.pyodide = pyodide;
  }

  /** Generic compute via the engine's resolver + executor. Used by
   *  the plugin's Forge-click paths (Phase 1) and the iframe's
   *  featured-button via engine-request op="compute" (Phase 2). */
  async computeViaEngine(
    snippet_id: string,
    args: unknown[],
    inputs: Record<string, unknown> = {},
    slotResolutions?: Record<string, string>,
    sourceLayer?: 'description' | 'recipe' | 'python' | 'synced',
  ): Promise<ComputeResult> {
    this.pyodide.globals.set("_forge_args_in", args);
    this.pyodide.globals.set("_forge_snippet_id", snippet_id);
    // v0.2.22: thread modal-supplied kwargs to the Python side.
    this.pyodide.globals.set("_forge_inputs_in", inputs);
    this.pyodide.globals.set("_forge_vault_name", "");
    // v0.2.72 — slotResolutions: dict of cache_key → python_expr
    // supplied by the plugin on second pass after /resolve-slot
    // round-trip. None on first pass.
    this.pyodide.globals.set("_forge_slot_resolutions", slotResolutions ?? null);
    // v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — plugin's
    // canonical-layer decision threaded to engine; short-circuits
    // Recipe parse on python-canonical, routes to None on
    // description-canonical.
    this.pyodide.globals.set(
      "_forge_canonical_layer",
      sourceLayer ?? null,
    );
    const tuple = this.pyodide.runPython(`
_forge_compute(
    _forge_snippet_id,
    list(_forge_args_in or []),
    _forge_inputs_in.to_py() if _forge_inputs_in else {},
    _forge_vault_name,
    (_forge_slot_resolutions.to_py() if _forge_slot_resolutions else None),
    canonical_layer=_forge_canonical_layer,
)
`) as PyProxyTuple;
    const result = tuple.get(0);
    const stdout = tuple.get(1);
    const resultJs = this._unwrap(result);
    tuple.destroy();
    return { result: resultJs, stdout: String(stdout ?? "") };
  }

  /** v0.2.72 — variant that runs _forge_compute_with_python and
   *  surfaces the transpiled Python source as part of the result. */
  async computeViaEngineWithPython(
    snippet_id: string,
    args: unknown[],
    inputs: Record<string, unknown> = {},
    slotResolutions?: Record<string, string>,
  ): Promise<ComputeResult & { python?: string }> {
    this.pyodide.globals.set("_forge_args_in", args);
    this.pyodide.globals.set("_forge_snippet_id", snippet_id);
    this.pyodide.globals.set("_forge_inputs_in", inputs);
    this.pyodide.globals.set("_forge_vault_name", "");
    this.pyodide.globals.set("_forge_slot_resolutions", slotResolutions ?? null);
    const tuple = this.pyodide.runPython(`
_forge_compute_with_python(
    _forge_snippet_id,
    list(_forge_args_in or []),
    _forge_inputs_in.to_py() if _forge_inputs_in else {},
    _forge_vault_name,
    (_forge_slot_resolutions.to_py() if _forge_slot_resolutions else None),
)
`) as PyProxyTuple;
    const result = tuple.get(0);
    const stdout = tuple.get(1);
    const python = tuple.get(2);
    const resultJs = this._unwrap(result);
    tuple.destroy();
    return {
      result: resultJs,
      stdout: String(stdout ?? ""),
      python: python === null || python === undefined ? undefined : String(python),
    };
  }

  async resolveActionCode(
    snippet_id: string,
    opts?: {
      force?: boolean;
      sourceLayer?: 'description' | 'recipe' | 'python' | 'synced';
      // Drain 2026-08-30-0945 — second-pass slot resolutions, same
      // `{cache_key: python_expr}` shape computeViaEngineWithPython
      // already accepts. Lets a caller retry after a
      // SlotCacheMissError without switching to a full compute.
      slotResolutions?: Record<string, string>;
    },
  ): Promise<string> {
    // v0.2.128 — `force` opt bypasses the engine's legacy
    // `stored_hash is None → return cached` rule and the
    // `english_hash` cache-hit rule, always re-transpiling via E--.
    // Moda branch passes force=true on every Forge-click to ensure
    // English edits propagate on canonical moda snippets that lack
    // english_hash in cohort state. Other call sites omit the opt
    // (force defaults to false) and the existing behavior is
    // preserved.
    // v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — sourceLayer
    // routes to engine.resolve_action_code's new short-circuit paths.
    // Python-canonical → extract_python + return (no V2 parse).
    // Description-canonical → return None (caller routes /generate).
    this.pyodide.globals.set("_forge_resolve_target", snippet_id);
    this.pyodide.globals.set("_forge_resolve_force", !!opts?.force);
    this.pyodide.globals.set(
      "_forge_resolve_canonical_layer",
      opts?.sourceLayer ?? null,
    );
    this.pyodide.globals.set(
      "_forge_resolve_slot_resolutions",
      opts?.slotResolutions ?? null);
    const out = this.pyodide.runPython(`
_forge_resolve_action_code(
    _forge_resolve_target,
    force=_forge_resolve_force,
    canonical_layer=_forge_resolve_canonical_layer,
    slot_resolutions=(_forge_resolve_slot_resolutions.to_py() if _forge_resolve_slot_resolutions else None),
)
`);
    return String(out ?? "");
  }

  /** Moda fast-path: setup → ParticleState stored in Python globals;
   *  return the wire-shape init response. Mirrors the existing
   *  /moda/init HTTP response so the iframe consumer doesn't change. */
  async modaInit(): Promise<ModaInitResult> {
    const proxy = this.pyodide.runPython(`_forge_moda_init()`);
    return this._unwrap(proxy) as ModaInitResult;
  }

  /** Moda fast-path: go(state, dt, temperature). State is read +
   *  updated in Python globals; only the wire-shape result crosses
   *  the JS boundary. */
  async modaCompute(dt: number, temperature: string): Promise<ModaComputeResult> {
    this.pyodide.globals.set("_forge_in_dt", dt);
    this.pyodide.globals.set("_forge_in_temperature", temperature);
    const proxy = this.pyodide.runPython(`_forge_moda_compute(_forge_in_dt, _forge_in_temperature)`);
    return this._unwrap(proxy) as ModaComputeResult;
  }

  /** Moda fast-path: on_mouse_click(state, x, y). Updates state in
   *  Python globals; returns the ack envelope. */
  async modaClick(x: number, y: number): Promise<ModaClickResult> {
    this.pyodide.globals.set("_forge_in_x", x);
    this.pyodide.globals.set("_forge_in_y", y);
    const proxy = this.pyodide.runPython(`_forge_moda_click(_forge_in_x, _forge_in_y)`);
    return this._unwrap(proxy) as ModaClickResult;
  }

  /** v0.2.4 α swap: materialize the snippet inventory the hosted
   *  /generate consumes. Goes through the same engine resolver the
   *  local compute path uses, so A4 shadows + A5.1 library subdirs
   *  resolve correctly. */
  async getGenerateInventory(snippet_id: string): Promise<GenerateInventory> {
    this.pyodide.globals.set("_forge_gen_id", snippet_id);
    const proxy = this.pyodide.runPython(`_forge_get_generate_inventory(_forge_gen_id)`);
    return this._unwrap(proxy) as GenerateInventory;
  }

  /** v0.2.6 — replace the HTTP /connect handshake. Engine-side warnings
   *  (registry load errors) would have surfaced at Pyodide init when
   *  the registry built; we return [] here rather than re-emitting them
   *  on every connect. content_types is intentionally omitted —
   *  ConnectResponse.content_types is optional and callers fall back to
   *  a hardcoded default (server.ts:32). */
  async getRegistryInventory(): Promise<RegistryInventoryDump> {
    // Same shape of call as getConnectInventory: run the helper, unwrap
    // the proxy. Read-only — this is why the drain shipped a scoped
    // command rather than an eval hook.
    const proxy = this.pyodide.runPython(`_forge_registry_inventory()`);
    return this._unwrap(proxy) as RegistryInventoryDump;
  }

  async getConnectInventory(vault_path: string): Promise<ConnectInventory> {
    const proxy = this.pyodide.runPython(`_forge_list_snippets()`);
    const snippets = this._unwrap(proxy) as Record<
      string,
      Array<{ id: string; type: string; inputs: string[] }>
    >;
    return {
      status: 'connected',
      vault_path,
      warnings: [],
      snippets,
    };
  }

  /** Drain 2026-08-24-1000 — the vault's action notes as callable
   *  vocabulary: id, declared inputs, and the Description's first
   *  sentence. Feeds `buildCallableInventory`, whose output is BOTH
   *  what /generate is shown and what the closure check validates
   *  against. */
  /** Beat-as-data Phase 6 — the engine's Score for a rhythm data note's JSON, as the tagged MusicXML payload Run output renders. Pure
   *  compute: nothing is written anywhere. Throws (with the engine's own message) on invalid data. */
  async computeRhythmScore(data: unknown, title: string): Promise<unknown> {
    this.pyodide.globals.set("_forge_rhythm_data_json", JSON.stringify(data));
    this.pyodide.globals.set("_forge_rhythm_title", title);
    const proxy = this.pyodide.runPython(`_forge_rhythm_score_payload(_forge_rhythm_data_json, _forge_rhythm_title)`);
    return this._unwrap(proxy);
  }

  /** score_first M5 — the engine's Score for a phrase: the source bar's data stretched by `extend_rhythm` and joined by `rhythm_bars_to_stream` (per-bar tempo). M7: for a mix, `data` is `{ a, b }` and the bar is
   *  `mix_rhythm`'s. Pure compute: nothing is written. Throws with the engine's own message. */
  async computePhraseScore(data: unknown, params: unknown, title: string): Promise<unknown> {
    this.pyodide.globals.set("_forge_phrase_data_json", JSON.stringify(data));
    this.pyodide.globals.set("_forge_phrase_params_json", JSON.stringify(params));
    this.pyodide.globals.set("_forge_phrase_title", title);
    const proxy = this.pyodide.runPython(`_forge_rhythm_phrase_payload(_forge_phrase_data_json, _forge_phrase_params_json, _forge_phrase_title)`);
    return this._unwrap(proxy);
  }

  async runCustomPython(python: string, snippetId: string, seconds: number): Promise<{ ok: true; bars: unknown } | { ok: false; timedOut: boolean; error: string; line: number }> {
    this.pyodide.globals.set("_forge_custom_python", python);
    this.pyodide.globals.set("_forge_custom_id", snippetId);
    this.pyodide.globals.set("_forge_custom_seconds", seconds);
    const proxy = this.pyodide.runPython(`_forge_run_custom_bars(_forge_custom_python, _forge_custom_id, _forge_custom_seconds)`);
    const out = this._unwrap(proxy) as { ok: boolean; timed_out?: boolean; error?: string; line?: number; bars_json?: string };
    if (out.ok) return { ok: true, bars: JSON.parse(String(out.bars_json)) };
    return { ok: false, timedOut: out.timed_out === true, error: String(out.error ?? ''), line: Number(out.line ?? 0) };
  }

  async morphChanges(a: unknown, b: unknown, order: string, seed: number): Promise<number> {
    this.pyodide.globals.set("_forge_morph_data_json", JSON.stringify({ a, b }));
    this.pyodide.globals.set("_forge_morph_order", order);
    this.pyodide.globals.set("_forge_morph_seed", seed);
    return Number(this.pyodide.runPython(`_forge_morph_changes(_forge_morph_data_json, _forge_morph_order, _forge_morph_seed)`));
  }

  async getCallableInventory(): Promise<VaultNoteInput[]> {
    const proxy = this.pyodide.runPython(`_forge_callable_inventory()`);
    return this._unwrap(proxy) as VaultNoteInput[];
  }

  /** v0.2.17 — push a single user-vault file's new body into MEMFS +
   *  refresh the SnippetRegistry's cached entry. After v0.2.16's
   *  diagnostic confirmed the MEMFS-staleness bug, the only path to
   *  next-compute correctness is calling this after every disk write
   *  on a user-vault file. The Python helper handles parent-dir
   *  creation + frontmatter re-parse via SnippetRegistry.refresh_file. */
  async syncUserVaultFile(relPath: string, content: string): Promise<void> {
    // Same rule as the mount above: the engine's `refresh_file` used to
    // index whatever path it was handed, so this door needed the guard
    // too. (The engine now refuses reserved paths itself; both halves
    // ship together and neither relies on the other.)
    if (isExcludedFromVaultMount(relPath)) return;
    this.pyodide.globals.set('_forge_sync_relpath', relPath);
    this.pyodide.globals.set('_forge_sync_body', content);
    this.pyodide.runPython(`_forge_sync_user_file(_forge_sync_relpath, _forge_sync_body)`);
  }

  async forgetUserVaultFile(relPath: string): Promise<void> {
    if (isExcludedFromVaultMount(relPath)) return;
    this.pyodide.globals.set('_forge_sync_relpath', relPath);
    this.pyodide.runPython(`_forge_forget_user_file(_forge_sync_relpath)`);
  }

  /** Drain 2026-08-27-1500 — B7 dependency sync, local. Mirrors
   *  setEdgeState's globals-then-runPython idiom (the freeze precedent).
   *  Returns the rewritten body; the caller owns the file write. */
  async syncDependencies(
    pythonSource: string,
    body: string,
  ): Promise<{ dependencies: string[]; body: string }> {
    this.pyodide.globals.set('_forge_deps_python', pythonSource);
    this.pyodide.globals.set('_forge_deps_body', body);
    const out = this.pyodide.runPython(
      `_forge_sync_dependencies(_forge_deps_python, _forge_deps_body)`,
    );
    return JSON.parse(String(out));
  }

  async setEdgeState(
    callerId: string,
    calleeId: string,
    state: 'live' | 'frozen',
  ): Promise<void> {
    this.pyodide.globals.set('_forge_freeze_caller', callerId);
    this.pyodide.globals.set('_forge_freeze_callee', calleeId);
    this.pyodide.globals.set('_forge_freeze_state', state);
    this.pyodide.runPython(
      `_forge_set_edge_state(_forge_freeze_caller, _forge_freeze_callee, _forge_freeze_state, "")`,
    );
  }

  /** v0.2.44 — see interface doc. Sync MEMFS read + pure-text parse.
   *  Bare IDs auto-qualify via the same Python helper
   *  `_forge_set_edge_state` uses (the v0.2.40 fix). Wrapped in try/
   *  catch because Pyodide's FS.readFile throws when the path is
   *  absent — that's the no-snapshot signal. */
  readSnapshotStateSync(
    callerId: string,
    calleeId: string,
  ): 'frozen' | 'live' | 'no-snapshot' {
    // Resolve bare → qualified the same way _forge_set_edge_state does.
    let qCaller: string;
    let qCallee: string;
    try {
      this.pyodide.globals.set('_forge_state_q_caller_in', callerId);
      this.pyodide.globals.set('_forge_state_q_callee_in', calleeId);
      qCaller = this.pyodide.runPython(
        '_forge_qualify_snippet_id(_forge_state_q_caller_in)',
      ) as string;
      qCallee = this.pyodide.runPython(
        '_forge_qualify_snippet_id(_forge_state_q_callee_in)',
      ) as string;
    } catch {
      // Pre-v0.2.40 engine bundle without the qualify helper — fall
      // back to bare IDs. The downstream FS read will then miss the
      // qualified-path file, returning no-snapshot.
      qCaller = callerId;
      qCallee = calleeId;
    }
    const path = `/bundle/user-vault/.forge/edges/${qCaller}/${qCallee}.md`;
    let body: string | null = null;
    try {
      body = this.pyodide.FS.readFile(path, { encoding: 'utf8' });
    } catch {
      body = null;
    }
    // Defer to the pure-core parser so the YAML grammar isn't duplicated.
    return parseSnapshotState(body);
  }

  /** v0.2.19 — see interface doc. Atomically refreshes the registry's
   *  cached entry for snippet_id from MEMFS, then materializes the
   *  inventory. The combo replaces the v0.2.17 + v0.2.18 two-step
   *  (syncUserVaultFile → getGenerateInventory) at the Forge-click
   *  hot path where the race matters; the two-step still exists for
   *  callers that DON'T need the race-fix semantics. */
  async preflightThenInventory(snippetId: string): Promise<GenerateInventory> {
    this.pyodide.globals.set('_forge_preflight_snippet_id', snippetId);
    const proxy = this.pyodide.runPython(`_forge_preflight_then_inventory(_forge_preflight_snippet_id)`);
    return this._unwrap(proxy) as GenerateInventory;
  }

  /** v0.2.20 — see interface doc. Routes through the Python helper
   *  which parses ast → unions with frontmatter declared inputs. */
  async getInputNames(snippetId: string): Promise<string[]> {
    this.pyodide.globals.set('_forge_input_names_snippet_id', snippetId);
    const proxy = this.pyodide.runPython(
      `list(_forge_get_input_names(_forge_input_names_snippet_id))`,
    );
    return this._unwrap(proxy) as string[];
  }

  /** Drain 2026-08-15-1900 — see interface doc. Reads the RESOLVED
   *  compute() signature, so the answer is the default the executor
   *  itself would bind. */
  async getInputDefaults(snippetId: string): Promise<Record<string, string>> {
    this.pyodide.globals.set('_forge_input_defaults_snippet_id', snippetId);
    const proxy = this.pyodide.runPython(
      `_forge_get_input_defaults(_forge_input_defaults_snippet_id)`,
    );
    return this._unwrap(proxy) as Record<string, string>;
  }

  /** Drain 2026-08-16-1700 — see interface doc. Same resolved-signature
   *  read as getInputDefaults, looking at the annotation instead of the
   *  default. */
  async getInputEnums(snippetId: string): Promise<Record<string, string[]>> {
    this.pyodide.globals.set('_forge_input_enums_snippet_id', snippetId);
    const proxy = this.pyodide.runPython(
      `_forge_get_input_enums(_forge_input_enums_snippet_id)`,
    );
    return this._unwrap(proxy) as Record<string, string[]>;
  }

  /** Drain 2026-08-10-1900 — typed-Let input names for the reactive
   *  frontmatter stamper. Reads the RECIPE body directly (not the
   *  transpiled `# Python` signature getInputNames uses), so it
   *  stays correct even before any forge-click has transpiled the
   *  note. */
  async getTypedLetsInputNames(recipeBody: string): Promise<string[]> {
    this.pyodide.globals.set('_forge_typed_lets_recipe_body', recipeBody);
    const proxy = this.pyodide.runPython(
      `list(_forge_derive_typed_lets_input_names(_forge_typed_lets_recipe_body))`,
    );
    return this._unwrap(proxy) as string[];
  }

  /** Convert a Pyodide PyProxy to a plain JS value, destroying the
   *  proxy to release the Python-side reference. Primitives pass
   *  through unchanged; dicts come out as plain Objects. */
  private _unwrap(value: unknown): unknown {
    const v = value as PyProxyLike | null | undefined;
    if (v && typeof v.toJs === "function") {
      const out = v.toJs({ dict_converter: Object.fromEntries });
      v.destroy?.();
      return out;
    }
    return value;
  }
}

// Module-level singleton accessor — mirror of the existing setter
// pattern in server.ts. main.ts constructs the host once on plugin
// onload and calls setPyodideHost; moda-view.ts reaches for it via
// getPyodideHost() rather than threading the plugin instance through
// the ItemView constructor.
let _moduleSingleton: PyodideHost | null = null;

export function setPyodideHostSingleton(host: PyodideHost | null): void {
  _moduleSingleton = host;
}

export function getPyodideHost(): PyodideHost | null {
  return _moduleSingleton;
}
