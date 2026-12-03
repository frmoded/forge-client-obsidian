import { requestUrl } from 'obsidian';
import type { CallableEntry } from './callable-inventory-core.ts';
import { extractPythonSection } from './v2-note-core.ts';
import type { PyodideHost } from './pyodide-host.ts';

// V1: plugin-side Pyodide host for engine-compute paths.
// Set once at plugin init (main.ts wires it). When non-null, the
// engine-compute path (`computeSnippet` below) routes every snippet
// resolution through Pyodide against the mounted user-vault. The
// resolver's A4 + A5.1 handles user shadows vs. bundled libraries.
// HTTP fallback remains in place for the case where Pyodide isn't
// wired yet (defensive) and for endpoints we haven't migrated:
// LLM-driven (/generate, /canonicalize), freeze/sync_dependencies/
// connect — those stay on uvicorn until follow-up prompts.
let _pyodideHost: PyodideHost | null = null;

/** 2026-12-03-1093: the HTTP engine's address (the setting `Server URL` is gone). The in-process engine is always wired, so this is only the dev fallback of the operations below when no Pyodide host is set, and the name in their messages. */
export const ENGINE_URL = 'http://localhost:8000';

export function setPyodideHost(host: PyodideHost | null): void {
  _pyodideHost = host;
}

export interface ConnectResponse {
  status: string;
  vault_path: string;
  warnings: string[];
  // The snippets payload is intentionally untyped here — its shape (a
  // map of vault → list of {id, type}) is consumed by several call sites
  // that still treat it as Record<string, string[]>. Tightening it is a
  // separate cleanup.
  snippets: any;
  // Backend-supplied list of content_types accepted by deserialize_from_wire.
  // Optional so the plugin remains compatible with older backends — callers
  // should fall back to a hardcoded default when missing.
  content_types?: string[];
}

export async function connectVault(serverUrl: string, vaultPath: string): Promise<ConnectResponse> {
  // V1: when Pyodide is wired, build the inventory from the in-process
  // resolver instead of round-tripping through uvicorn. Matches the
  // computeSnippet pattern (same _pyodideHost module-level var). Closed
  // beta needs this because the only HTTP endpoint reachable for those
  // users is the hosted α (which exposes /health + /generate only —
  // no /connect). Without this route the pre-compute handshake 404s.
  //
  // Drain 2026-10-22-1930 — with the in-process engine wired, connecting is LOCAL and nothing else: no request goes to `serverUrl`. Drain 2450 used to add a best-effort HTTP /connect here
  // "so the engine's VaultSessionManager knows the vault", on the belief that /sync_dependencies, /canonicalize and /freeze needed it. None does any more (sync_dependencies went local in
  // drain 2026-08-27-1500, /canonicalize was retired in 2026-08-27-1310, freezeEdge has routed through Pyodide since v0.2.30), so the request only produced a refused connection and a line
  // nobody could act on, at every start and before every Run. The HTTP engine is a dev-mode route (constitution I2) and is reached below, lazily, when no in-process engine is wired.
  if (_pyodideHost) {
    const host = await _pyodideHost.getInstance();
    const inv = await host.getConnectInventory(vaultPath);
    if (inv.warnings?.length) {
      console.warn('Forge Connect warnings:', inv.warnings);
    }
    return inv as ConnectResponse;
  }

  // HTTP fallback — pre-V1 / no-Pyodide path. Kept defensively so a
  // future regression in main.ts's Pyodide wiring doesn't immediately
  // break local-uvicorn dev workflows.
  const res = await requestUrl({
    url: `${serverUrl}/connect`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vault_path: vaultPath, force: true }),
  });
  if (res.json?.warnings?.length) {
    console.warn('Forge Connect warnings:', res.json.warnings);
  }
  return res.json as ConnectResponse;
}

/** Is the in-process engine (Pyodide) wired? When it is not, the only engine there is is the HTTP one (a dev workflow), and it is contacted when an operation first needs it — never at start. */
export function hasInProcessEngine(): boolean {
  return _pyodideHost !== null && _pyodideHost !== undefined;
}

// Drain 2026-08-27-1500 (Gate Z, re-adjudicated) — B7 dep-sync is LOCAL.
//
// This was an HTTP POST to a local engine at localhost:8000 for eight
// releases, deferred on the strength of a comment claiming a Pyodide port
// "requires mirroring the engine's full body-rewrite logic". It does not:
// the logic is two pure string functions in forge.core.dependencies, and
// that module has been vendored into the bundle the whole time. Same
// situation freeze was in before v0.2.30 moved it local.
//
// Content in, content out. The caller reads the note and writes the
// result — the read-transform-write shape every facet write already uses.
export async function syncDependencies(
  body: string,
): Promise<{ status: number; json: { dependencies: string[]; body: string } }> {
  if (!_pyodideHost) {
    return { status: 503, json: { dependencies: [], body } };
  }
  try {
    const host = await _pyodideHost.getInstance();
    const python = extractPythonSection(body) ?? '';
    const out = await host.syncDependencies(python, body);
    return { status: 200, json: out };
  } catch (e) {
    console.error('Forge sync_dependencies failed:', e);
    return { status: 500, json: { dependencies: [], body } };
  }
}

// Drain 2026-08-27-1310 (Gate Z, option a) — `canonicalizeSnippet` was
// retired here. It POSTed to the local engine's /canonicalize, an endpoint
// the hosted service never exposed, and it had ZERO call sites: imported
// once in main.ts and never invoked. Drain 1000 found it; this drain
// removed it. Tombstoned rather than silently deleted, per drain 1600.

// v0.2.30: freezeEdge routes through Pyodide. The engine's
// snapshots.py:set_snapshot_state has the right function; HTTP was
// just the legacy delivery path. Closed beta has no uvicorn, so the
// HTTP fallback effectively dead-codes for production — kept only for
// dev mode where uvicorn IS running. Pre-v0.2.30 closed-beta users
// who hit Freeze got a silent localhost:8000 failure; now they hit
// the in-Pyodide path that mirrors the engine's HTTP /freeze
// handler. Status-200 envelope mirrors what /freeze returns so
// main.ts callers branch on `status` unchanged.
export async function freezeEdge(
  serverUrl: string,
  vaultPath: string,
  caller: string,
  callee: string,
  state: 'frozen' | 'live',
): Promise<{ status: number; json: any }> {
  if (_pyodideHost) {
    try {
      const host = await _pyodideHost.getInstance();
      await host.setEdgeState(caller, callee, state);
      return {
        status: 200,
        json: { status: 'ok', caller, callee, state },
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error('Forge freeze failed:', e);
      return { status: 500, json: { detail: msg } };
    }
  }

  // HTTP fallback — dev mode only.
  const res = await requestUrl({
    url: `${serverUrl}/freeze`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vault_path: vaultPath, caller, callee, state }),
    throw: false,
  });
  return { status: res.status, json: res.json };
}

// v0.2.4 α swap: /generate moves from the local engine
// (vault_path-based, server-side registry walk) to the hosted
// service (stateless, client materializes the inventory). The
// request shape mirrors forge-transpile/main.py's GenerateRequest.
export interface AlphaDependencyInfo {
  snippet_id: string;
  description: string;
  inputs: string[];
}

export interface AlphaGenerateRequest {
  snippet_id: string;
  description: string;
  english: string;
  inputs: string[];
  generation_notes: string;
  deps: AlphaDependencyInfo[];
  active_domains: string[] | null;
  // Drain 2026-08-24-1000 — the resolvable universe: the vault's own
  // action notes plus the engine chips, one compact entry each. The
  // server renders these into the prompt; the plugin's closure check
  // validates against the SAME array (§8, one fact one definition).
  // Optional so an older service ignoring it is a no-op, and so a
  // caller that has not been updated still type-checks.
  callables?: CallableEntry[];
  // v0.2.182 — V2 /generate Phase 2. Optional; service defaults to
  // "python" when absent (back-compat with all V1 callers). Set
  // "emm" to ask for V2 E-- recipe output instead of Python source.
  // v0.2.192 — "recipe" is the canonical V2 dialect. "emm" remains as
  // back-compat alias for one release; the service maps both to the
  // same V2 prompt path.
  dialect?: 'python' | 'recipe' | 'emm';
  // Drain 2026-09-09-0930 (BYOK Phase 1). When present, the hosted
  // service uses this key instead of its own shared secret for this
  // one request — see forge-transpile's anthropic_client._client_for.
  // Never persisted; the caller sends it only when the BYOK toggle is
  // on AND the key field is non-empty (main.ts's payload construction
  // sends undefined otherwise, matching the service's own "absent =
  // no key" handling).
  user_anthropic_key?: string;
}

/** The α /generate response envelope. Drain 2026-09-21-1756 typed this
 *  from every field actually read off it in main.ts's two
 *  generateSnippetAlpha call sites — `detail` stays `unknown` since it
 *  is itself either a plain string or an {error, retryable, kind}
 *  object depending on status (see formatAlphaErrorNotice). The index
 *  signature keeps this assignable into forgeErrorFromGenerateRefusal's
 *  structural parameter type. */
export interface GenerateResponseJson {
  code?: string;
  snippet_id?: string;
  parsed_ok?: boolean;
  attempts?: number;
  detail?: unknown;
  pushback?: { proceduralness?: unknown } | null;
  [k: string]: unknown;
}

export interface GenerateResponse {
  status: number;
  json: GenerateResponseJson;
}

/** POST the materialized snippet inventory to the hosted α service.
 *  Auth via Authorization: Bearer <token>; token comes from settings.
 *
 *  Returns the same {status, json} envelope the engine's /generate
 *  did so callers can keep their existing status-branch handling.
 *  Empty token short-circuits to status=0 with an actionable detail
 *  — caller surfaces it as a Notice without hitting the network. */
export async function generateSnippetAlpha(
  serviceUrl: string,
  token: string,
  payload: AlphaGenerateRequest,
): Promise<GenerateResponse> {
  if (!token) {
    return {
      status: 0,
      json: {
        detail: 'Set your transpile token in Settings → Forge Actions (Beta) → Transpile token before using /generate.',
      },
    };
  }
  const res = await requestUrl({
    url: `${serviceUrl}/generate`,
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    throw: false,
  });
  return { status: res.status, json: res.json };
}

/** 2026-10-27-1015 — POST /plan (forge-transpile 0.2.39+): one sentence plus the names of the vault's bars and phrases; the service answers ONE validated phrase plan or a one-sentence reason (see sentence-plan-core.ts
 *  interpretPlanResponse). `user_anthropic_key` (BYOK) rides in this payload only, as for /generate. Empty token short-circuits with status 0 and the same wording /generate uses, so the caller shows a Notice without the network. */
export async function planPhraseAlpha(
  serviceUrl: string,
  token: string,
  payload: { sentence: string; bars: string[]; phrases: string[]; user_anthropic_key?: string; selection?: { phrase: string; first: number; last: number; row?: string } },
): Promise<{ status: number; json: unknown }> {
  if (!token) {
    return { status: 0, json: { detail: 'Set your transpile token in Settings → Forge Actions (Beta) → Transpile token before using /generate.' } };
  }
  const res = await requestUrl({
    url: `${serviceUrl}/plan`,
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    throw: false,
  });
  let json: unknown = null;
  try { json = res.json; } catch { json = null; }
  return { status: res.status, json };
}

/** 2026-10-27-0720 — the service's version from GET /health (unauthenticated), or null when it cannot be read. Asked only by the notebook's typed request, and only when an answer is one an OLD service (no `selection` support, before 0.2.41) could also
 *  give: it decides between "your sentence" and "your service is too old", never the happy path. Never throws. */
export async function fetchServiceVersion(serviceUrl: string): Promise<string | null> {
  try {
    const res = await requestUrl({ url: `${serviceUrl}/health`, method: 'GET', throw: false });
    if (res.status !== 200) return null;
    const v = (res.json as { version?: unknown } | null)?.version;
    return typeof v === 'string' && v !== '' ? v : null;
  } catch {
    return null;
  }
}

/** v0.2.70 Phase 2 §1.3 — try to extract a SlotCacheMissError payload
 *  from a Python-via-Pyodide exception message. The Python exception
 *  encodes its missing list as JSON; if msg parses cleanly and
 *  contains a `slot_cache_miss` key, returns the array. Otherwise
 *  returns null (treat as a normal compute error). Tolerant of extra
 *  prefix/suffix text Pyodide may prepend to the error.
 *
 *  Exported for testing (slot-cache-miss-extract.test.ts). */
export function _maybeExtractSlotCacheMiss(msg: string): any[] | null {
  // Pyodide's error message often looks like:
  //   "SlotCacheMissError: {\"slot_cache_miss\": [...]}"
  // OR raw "{...}" depending on the call path.
  // Find the first `{` and try to parse from there to end.
  const open = msg.indexOf('{');
  if (open < 0) return null;
  // Try parsing different suffixes (some Pyodide error strings have
  // trailing context). Walk from the end backwards looking for a `}`.
  for (let end = msg.length; end > open; end--) {
    if (msg[end - 1] !== '}') continue;
    const candidate = msg.slice(open, end);
    try {
      const obj = JSON.parse(candidate);
      if (obj && Array.isArray(obj.slot_cache_miss)) {
        return obj.slot_cache_miss;
      }
    } catch {
      // try next suffix
    }
  }
  return null;
}

// v0.2.70 Phase 2 §1.3 — slot resolution hosted endpoint caller.
// Mirrors generateSnippetAlpha's bearer-token plumbing.

export interface SlotRequestPayload {
  slot_text: string;
  snippet_id: string;
  surrounding_context: string;
  domain_hints: string[];
}

export interface SlotResponsePayload {
  python_expr: string;
  cache_key: string;
}

export interface BatchedSlotResponse {
  status: number;
  json: {
    responses?: SlotResponsePayload[];
    detail?: any;
  };
}

/** POST a batch of slot requests to the hosted `/resolve-slot` endpoint.
 *  Single round-trip for N slots — the server resolves each via Anthropic
 *  haiku (model-pinned) and returns python_expr + cache_key for each in
 *  request order.
 *
 *  Empty token short-circuits with detail mirroring generateSnippetAlpha's
 *  shape — caller surfaces as a Notice without hitting the network. */
export async function resolveSlotsAlpha(
  serviceUrl: string,
  token: string,
  requests: SlotRequestPayload[],
): Promise<BatchedSlotResponse> {
  if (!token) {
    return {
      status: 0,
      json: {
        detail: 'Set your transpile token in Settings → Forge Actions (Beta) → Transpile token before resolving slots.',
      },
    };
  }
  const res = await requestUrl({
    url: `${serviceUrl}/resolve-slot`,
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ requests }),
    throw: false,
  });
  return { status: res.status, json: res.json };
}

export interface ComputeResponse {
  status: number;
  json: any;
}

export async function computeSnippet(
  serverUrl: string,
  vaultPath: string,
  snippetId: string,
  args: unknown[] = [],
  inputs: Record<string, unknown> = {},
  slotResolutions?: Record<string, string>,
  // v0.2.252 drain 2026-07-03-1000 §3.3 (L45 impl) — plugin's
  // canonical-layer decision passed through to engine so
  // resolve_action_code short-circuits the V2 parse chain when the
  // plugin has already declared Python canonical.
  canonicalLayer?: 'description' | 'recipe' | 'python' | 'synced',
): Promise<ComputeResponse> {
  // V1: every compute routes through Pyodide. The mounted user-vault
  // contains the user's authoring snippets + bundled libraries as
  // subdirectories, so A4 resolves shadows naturally. HTTP fallback
  // only fires when no Pyodide host is wired (defensive — main.ts
  // wires one on plugin onload).
  if (_pyodideHost) {
    try {
      const host = await _pyodideHost.getInstance();
      // v0.2.72 — slotResolutions: second-pass argument supplied by
      // the plugin's handleSlotCacheMiss after /resolve-slot returns.
      // Engine uses the dict to satisfy every slot lookup; misses
      // still raise SlotCacheMissError per B7.3.
      const out = await host.computeViaEngine(
        snippetId, args, inputs, slotResolutions, canonicalLayer);
      // Shape the response to match the existing /compute return
      // contract (status + json envelope, json carries result + stdout).
      return {
        status: 200,
        json: {
          type: 'action',
          result: out.result,
          stdout: out.stdout,
        },
      };
    } catch (e) {
      // v0.2.70 Phase 2 §1.3 — detect SlotCacheMissError surfaced
      // from the engine. The Python exception's str() is a JSON
      // payload `{"slot_cache_miss": [...]}` (encoded in
      // forge.core.slot_cache.SlotCacheMissError.__init__). Pyodide
      // surfaces it as the JS Error's message. Parse it; if it
      // matches the cache-miss shape, return a structured 409
      // envelope main.ts can route to /resolve-slot.
      const msg = e instanceof Error ? e.message : String(e);
      const cacheMiss = _maybeExtractSlotCacheMiss(msg);
      if (cacheMiss !== null) {
        return {
          status: 409,
          json: {
            slot_cache_miss: cacheMiss,
          },
        };
      }
      // Surface the Pyodide failure with the same envelope the HTTP
      // path uses for non-2xx responses. main.ts inspects status and
      // json.detail; we shape ours to match.
      console.error('Forge Pyodide compute failed:', e);
      return {
        status: 500,
        json: { detail: msg },
      };
    }
  }

  // HTTP fallback — fires when Pyodide isn't yet initialized.
  // Pre-V1 code path; rarely hit in production.
  const res = await requestUrl({
    url: `${serverUrl}/compute`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vault_path: vaultPath, snippet_id: snippetId, args, inputs }),
    throw: false,
  });
  return { status: res.status, json: res.json };
}

// v0.2.8: pingServer, ensureServerRunning, and spawnForgeServer were
// removed here. The auto-spawn path used a hardcoded venv path that
// only worked on the original dev machine and, after v0.2.6 routed
// connectVault through Pyodide + v0.2.7 silenced post-/generate
// dep-sync noise, the entire dev-convenience auto-spawn was dead
// code on the click path. The plugin now never invokes child_process;
// uvicorn is a hand-managed dev tool only.
