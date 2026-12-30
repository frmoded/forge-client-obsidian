// 2026-12-24-1281: the REAL plugin (its Forge press and its Run) over the REAL engine (Pyodide with the bundled engine), in a vault with one bar and four chord lanes. Used by lane-sentence-1281.test.ts and by scripts/dev/measure-lane-score-1281.ts.
import { createDeletionTracker } from '../frontmatter-write-guard-core.ts';
import { laneNote } from '../lane-clipboard-core.ts';
import { musicTabsWorld, realMusicPlugin, type MusicTabsWorld } from './music-tabs-world.ts';
import { engine } from './real-rhythm-engine.ts';

const BAR = `---\ntype: data\ncontent_type: json\ndescription: "a bar"\n---\n\n\`\`\`json\n${JSON.stringify({ time_signature: '4/4', steps: 16, group_size: 4, swing_pct: 0, tempo_bpm: 118, channels: { kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0].map(Boolean), snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0].map(Boolean), hihat: Array.from({ length: 16 }, (_, i) => i % 2 === 0) } })}\n\`\`\`\n`;
const lane = (name: string, key: string, tempo: number, chords: Array<[string, number]>): string => laneNote(name, { kind: 'chord_lane', key, tempo_bpm: tempo, chords: chords.map(([chord, beats]) => ({ chord, beats })) } as any);
export const LANES = {
  lane_001: lane('lane_001', 'C major', 90, [['C', 4], ['F', 4], ['G', 4], ['C', 4]]),
  lane_002: lane('lane_002', 'Gb major', 72, [['Gb', 1], ['Cb', 4], ['Abm', 2], ['Db', 1], ['Ebm', 4], ['Bbm', 4], ['Fdim', 1], ['Gb', 2]]),
  lane_003: lane('lane_003', 'A minor', 100, [['Am', 3]]),
  lane_004: lane('lane_001', 'C major', 90, [['C', 4], ['F', 4]]).replace('"F"', '"C7"'),
};
export const said = (sentence: string, front = 'type: action'): string => `---\n${front}\n---\n\n# Description\n\n${sentence}\n`;
export const SENTENCE = 'Make a score of [[lane_001]] with [[bar_001]] as the drums, four times.';

export interface Rig { w: MusicTabsWorld; host: any; asked: string[]; shown: any[][]; opened: string[]; forge(path: string): Promise<void>; run(path: string): Promise<any[]> }
/** The world with the real engine behind the plugin's own handle, and every way out of the plugin counted. */
export async function rig(toml?: string): Promise<Rig> {
  const w = await musicTabsWorld(await realMusicPlugin(), {}, toml === undefined ? {} : { toml }), py = await engine(), host = new w.real.PyodideHostInstanceImpl(py), asked: string[] = [], shown: any[][] = [], opened: string[] = [];
  const manager = { getInstance: async () => host }; w.real.setPyodideHostSingleton(manager); w.real.setPyodideHost(manager as any);
  const t = w.plugin.target; Object.assign(t, { _facetHashCache: new Map(), _programmaticWriteInFlight: new Set(), _sourceUpdateInFlight: new Set(), deletionTracker: createDeletionTracker() });
  t.settings = { ...t.settings, transpileServiceToken: '', transpileServiceUrl: 'http://127.0.0.1:9' };
  const llm = Object.getPrototypeOf(t)._llmGenerateRecipe; t._llmGenerateRecipe = async (...a: unknown[]) => { asked.push('model'); return llm.apply(w.plugin.self, a); };
  t.app.vault.adapter.getBasePath = () => '/vault'; t.app.metadataCache.getFirstLinkpathDest = (link: string) => { const p = [...w.store.keys()].find((k) => k === `${link}.md` || k.endsWith(`/${link}.md`)); return p ? w.tf(p) : null; };
  const panel = new Proxy({}, { get: (_t, k) => (k === 'then' ? undefined : (...a: unknown[]) => { shown.push([String(k), ...a]); }) }); t.getOutputView = async (o?: { userInitiated?: boolean }) => { if (o?.userInitiated) opened.push('panel'); return panel; }; t.refreshForgePanelStrip = async () => {};
  const files: Record<string, string> = { 'bars/bar_001.md': BAR }; for (const [k, v] of Object.entries(LANES)) files[`progressions/${k}.md`] = v;
  for (const [p, text] of Object.entries(files)) { await t.app.vault.create(p, text); await host.syncUserVaultFile(p, text); }
  const open = async (p: string): Promise<void> => { await w.openFromList(p); w.active().view.save = async () => {}; };
  const log = console.log; console.log = () => {}; const done = w.done; w.done = () => { console.log = log; done(); };
  return { w, host, asked, shown, opened, forge: async (p) => { opened.length = 0; await open(p); const pressed = w.plugin.self.forgeSnippet(); await w.settle(400); await pressed; await w.settle(1500); }, run: async (p) => { shown.length = 0; const ran = w.plugin.self.runSnippet({}, undefined, undefined, w.tf(p)); await w.settle(400); await ran; await w.settle(400); return shown; } };
}
