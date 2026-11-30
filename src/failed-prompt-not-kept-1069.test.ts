// 2026-11-30-1069 (driver 2026-11-30: "[2,3,4] accept recommendation"; stage 6, C0). (1) END TO END on the REAL music plugin (real onload from the real bundle): a script-mode reply that is a GAP reaches the failure
// list, and the command `Copy the failure list` puts it on the clipboard. Only the network, the vault's file adapter and the clipboard are stand-ins; the plugin's own wiring of the queue into the composer is what is
// tested (without `failedPrompts` in main.ts the first test fails). (2) A sentence or a gap that is shown and then NOT kept, because `Keep unprocessed sentences for review` is off, says so in the dialog.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';

import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';
import type { RealPlugin } from './test-support/bundle-real-plugin.ts';
import { BAR, rig } from './test-support/service-lines-rig.ts';
import { dialogEntries } from './test-support/dialog-view.ts';
import { createReview } from './failed-prompt-setup-core.ts';

const LINE = 'Not kept for review. Turn on "Keep unprocessed sentences for review" in Settings → Forge Actions (Beta) to keep it.';
const PATH = 'phrases/phrase_001.md';
const SENTENCE = 'make the third bar sound softer';
const GAP = { wanted: 'make bar 3 softer', closest: [], proposed: 'Make bar 3 softer.' };
const BASE = { ok: true, parsed_ok: true, plan: null, error: null, version: '0.3.1', lines: null, question: null, gap: null, simulated_order: null, card_version: 'card-c5b14ed461e7', model: 'test-model', model_calls: 1 };
const GAP_REPLY = { ...BASE, gap: GAP };
const REFUSAL = { ...BASE, ok: false, error: 'The grammar has no sentence for that.' };

let real: RealPlugin;
before(async () => { real = await realMusicPlugin(); });

interface Ran { sent: Array<{ url: string; body: any }>; copied: string[]; said: string; entries: string[]; before: string; after: string; records: any[]; errors: string[]; composer: boolean }
async function run(o: { keep: boolean; reply?: unknown; sentence?: string; toml?: string; token?: string; again?: { turnOn: boolean } }): Promise<Ran> {
  const sent: Ran['sent'] = [], copied: string[] = [];
  (globalThis as any).__shimFns = {
    requestUrl: async (req: { url: string; body?: unknown }) => {
      const url = String(req.url); if (!/\/(plan|health)$/.test(url)) return undefined;
      sent.push({ url, body: typeof req.body === 'string' ? JSON.parse(req.body) : null });
      return url.endsWith('/health') ? { status: 200, json: { version: '0.3.1' } } : { status: 200, json: o.reply ?? GAP_REPLY };
    },
  };
  const hadClipboard = Object.getOwnPropertyDescriptor(globalThis.navigator, 'clipboard');
  Object.defineProperty(globalThis.navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied.push(t); } } });
  const w = await musicTabsWorld(real, {}, o.toml === undefined ? {} : { toml: o.toml });
  try {
    const target = (w.plugin as any).target, files = new Map<string, string>(), adapter = target.app.vault.adapter, toml = adapter.read;
    adapter.read = async (p: string) => { if (p === 'forge.toml') return toml(p); if (files.has(p)) return files.get(p); throw new Error('ENOENT'); };
    adapter.write = async (p: string, t: string) => { files.set(p, t); };
    adapter.append = async (p: string, t: string) => { files.set(p, (files.get(p) ?? '') + t); };
    target.settings.dialogHistory = {};          // (the dialog's history is kept in the settings, which the runs of this file share: each starts with an empty one)
    Object.assign(target.settings, { transpileServiceUrl: 'https://svc.invalid', transpileServiceToken: o.token ?? 'test-not-a-token', useOwnAnthropicKey: false, ownAnthropicKey: '', keepUnprocessedSentences: o.keep, askServiceInScriptMode: true });
    const leaf = await w.restoreTab('forge-phrase', PATH);
    const view: any = w.viewOf(leaf), before = w.store.get(PATH)!;
    const composer = view.contentEl?.querySelector('.forge-prompt-box-text') != null;
    const send = async (): Promise<void> => { const field: any = w.field(view); field.value = o.sentence ?? SENTENCE; field.dispatchEvent(new (globalThis as any).window.Event('input', { bubbles: true })); await w.press(view, { key: 'Enter' }); await w.settle(800); };
    if (composer) await send();
    if (composer && o.again) { target.settings.keepUnprocessedSentences = o.again.turnOn; await send(); }
    const command = w.plugin.commands.get('copy-failure-list')!;
    assert.ok(command, 'the command is registered by the real onload'); assert.equal((command as any).name, 'Copy the failure list');
    (command as any).callback(); await w.settle(800);
    const key = [...files.keys()].find((k) => k.endsWith('failed-prompts.jsonl'));
    const records = key ? files.get(key)!.trim().split('\n').map((l) => JSON.parse(l)) : [];
    const entries = composer ? dialogEntries(view.contentEl).map((e) => e.text) : [];
    return { sent, copied, said: view.contentEl?.textContent ?? '', entries, before, after: w.store.get(PATH)!, records, errors: w.errors.map(String), composer };
  } finally {
    delete (globalThis as any).__shimFns; if (hadClipboard) Object.defineProperty(globalThis.navigator, 'clipboard', hadClipboard); else delete (globalThis.navigator as any).clipboard;
    w.done();
  }
}
const count = (r: Ran): number => r.entries.filter((t) => t === LINE).length;

// -- (1) end to end -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('E2E review on: a gap reaches the failure list, and `Copy the failure list` puts its wanted and proposed lines on the clipboard; the note is untouched', async () => {
  const r = await run({ keep: true });
  assert.ok(r.sent.some((s) => s.body?.mode === 'script'), `a script-mode request went out: ${JSON.stringify(r.sent.map((s) => s.body?.mode))}`);
  assert.equal(r.after, r.before);
  assert.equal(r.records.length, 1); assert.deepEqual(r.records[0].gap, GAP);
  assert.equal(r.copied.length, 1);
  assert.match(r.copied[0], /Proposals of the sentence service for what cannot be said yet \(1\):/);
  assert.match(r.copied[0], /\twanted: make bar 3 softer\n\tproposed: Make bar 3 softer\./);
  assert.match(r.said, /This cannot be said yet\./);
  assert.equal(count(r), 0, 'kept: nothing to announce');
});

// -- (2) the announcement -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
test('review off: the same command says `No failed sentences.`, and the dialog says the gap was not kept, once, after the gap', async () => {
  const r = await run({ keep: false });
  assert.deepEqual(r.copied, ['No failed sentences.']); assert.equal(r.records.length, 0);
  assert.equal(count(r), 1, r.entries.join(' / '));
  const gapAt = r.entries.findIndex((t) => t.includes('This cannot be said yet.'));
  assert.ok(gapAt >= 0 && r.entries.indexOf(LINE) > gapAt, r.entries.join(' / '));
  assert.equal(r.after, r.before);
  assert.deepEqual(r.errors.filter((e) => !e.includes('Verovio render failed')), [], 'no console error but the engraver\'s, which cannot load in this test world');
});

test('an unreadable sentence the service refuses: said when the setting is off, not when it is on', async () => {
  const off = await run({ keep: false, reply: REFUSAL, sentence: 'please make it sparkle' });
  assert.equal(count(off), 1, off.entries.join(' / '));
  assert.equal(off.entries.at(-1), LINE, 'after the refusal');
  const on = await run({ keep: true, reply: REFUSAL, sentence: 'please make it sparkle' });
  assert.equal(count(on), 0); assert.equal(on.records.length, 1, 'kept instead');
});

test('an unreadable sentence with no service set up: said when the setting is off', async () => {
  const r = await run({ keep: false, token: '', sentence: 'please make it sparkle' });
  assert.equal(count(r), 1, r.entries.join(' / ')); assert.equal(r.sent.filter((s) => s.url.endsWith('/plan')).length, 0);
});

test('a sentence the grammar reads is applied as ever: no line', async () => {
  const r = await run({ keep: false, sentence: 'Make it 20 percent slower.' });
  assert.equal(count(r), 0, r.entries.join(' / ')); assert.notEqual(r.after, r.before, 'it was written (non-vacuity)');
});

test('turned on after a sentence was not kept, the same sentence is kept (nothing remembers it as recorded)', async () => {
  const r = await run({ keep: false, again: { turnOn: true } });
  assert.equal(count(r), 1, 'said for the first try only'); assert.equal(r.records.length, 1); assert.match(r.copied[0], /wanted: make bar 3 softer/);
});

test('said again for a second try while the setting stays off', async () => {
  const r = await run({ keep: false, again: { turnOn: false } });
  assert.equal(count(r), 2, r.entries.join(' / '));
});

test('no byte of any service request depends on the announcement or the setting', async () => {
  const strip = (r: Ran): string => JSON.stringify(r.sent.map((s) => [s.url, s.body && { ...s.body, request_id: undefined }]));
  const off = await run({ keep: false }), on = await run({ keep: true });
  assert.ok(off.sent.length > 0); assert.equal(strip(off), strip(on));
});

test('P3: a vault that is not score-first has no composer and no line, whatever the setting', async () => {
  const toml = fs.readFileSync(path.join(process.cwd(), 'test/fixtures/score-first/music-playground.forge.toml'), 'utf8').replace('profile = "score_first"', '');
  assert.ok(!/^profile\s*=/m.test(toml), 'non-vacuity: the profile line is gone');
  const r = await run({ keep: false, toml });
  assert.equal(r.composer, false); assert.equal(r.sent.length, 0); assert.ok(!r.said.includes('Not kept for review')); assert.deepEqual(r.copied, ['No failed sentences.']);
});

test('a bar\'s sentence says it the same way', async () => {
  for (const keep of [false, true]) {
    const files = new Map<string, string>();
    const review = createReview({ adapter: { exists: async (p: string) => files.has(p), read: async (p: string) => files.get(p)!, write: async (p: string, t: string) => { files.set(p, t); }, append: async (p: string, t: string) => { files.set(p, (files.get(p) ?? '') + t); }, mkdir: async () => {} } as any,
      dir: 'plugin', enabled: () => keep, build: () => 'test', now: () => 1, rand: () => 0.5, warn: () => {}, vault: () => ({ bars: [], phrases: [], kits: [], arrangements: [], compositions: [] }) as any, active: () => null, applyLines: async () => ({ ok: true, message: '' }), copy: async () => {} });
    const r = rig({ path: BAR, service: async () => ({ status: 200, json: { ok: false, error: 'No.', lines: null, question: null } }), hooks: { failedPrompts: review.port } });
    await r.ready(); await r.say('please make it sparkle'); await review.settle();
    assert.equal(dialogEntries(r.el).filter((e) => e.text === LINE).length, keep ? 0 : 1, `${keep}: ${r.texts().join(' / ')}`);
  }
});
