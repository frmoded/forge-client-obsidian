// 2026-11-28-1055 (prompt stack stage 4B) - on the REAL plugin (the real onload from the real bundle, the real server.ts call; only `requestUrl`, the network, is a stand-in): a fresh install asks a free sentence in script mode, the setting off asks in lines
// mode, an old service is asked twice and then in lines mode; and the no-harm test through the surface BOTH editions have (lean: a hand-edited Description asked from the strip) says the request is the one it always was, with the setting at its default. Written RED first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

import { bundleRealPlugin } from './test-support/bundle-real-plugin.ts';
import { musicTabsWorld, realMusicPlugin, ROOT } from './test-support/music-tabs-world.ts';

const PATH = 'phrases/phrase_001.md';
type Sent = { url: string; body: Record<string, unknown> | null };

function network(plan: (body: Record<string, unknown>) => { status: number; json: unknown }) {
  const sent: Sent[] = [];
  (globalThis as any).__shimFns = { requestUrl: async (req: any) => { const url = String(req.url), body = typeof req.body === 'string' ? JSON.parse(req.body) : null; if (!/\/(plan|health)$/.test(url)) return undefined; sent.push({ url, body }); return url.endsWith('/health') ? { status: 200, json: { version: '0.3.1' } } : plan(body); } };
  return sent;
}
const LINES = { status: 200, json: { ok: true, parsed_ok: true, plan: null, error: null, version: '0.3.1', lines: ['Delete bar 2.'], question: null, gap: null, simulated_order: [1, 3, 4, 5], card_version: 'card-x', model: 'claude-haiku-4-5-20251001', model_calls: 1 } };

async function phraseTab(real: Awaited<ReturnType<typeof realMusicPlugin>>) {
  const x = await musicTabsWorld(real);
  Object.assign(x.plugin.target.settings, { transpileServiceUrl: 'https://svc.example', transpileServiceToken: 'tok-123', useOwnAnthropicKey: false, ownAnthropicKey: '' });
  return { x, leaf: await x.restoreTab('forge-phrase', PATH) };
}

test('1055 REAL plugin, music: a fresh install asks a free sentence in script mode; the preview is confirmed and the group says who wrote it', async () => {
  const sent = network(() => LINES);
  const { x, leaf } = await phraseTab(await realMusicPlugin());
  try {
    assert.equal(x.plugin.target.settings.askServiceInScriptMode, true, 'ON by default');
    await x.say(x.viewOf(leaf), 'lose the second one please');
    assert.equal(sent.length, 1); assert.equal(sent[0].url, 'https://svc.example/plan');
    assert.deepEqual(Object.keys(sent[0].body!).sort(), ['bar_count', 'bar_numbers', 'list', 'mode', 'note_kind', 'sentence']); assert.equal(sent[0].body!.mode, 'script');
    assert.match(x.store.get(PATH)!, /\d+\. Delete bar 2\.\n/); assert.doesNotMatch(x.store.get(PATH)!, /\(you said:/);          // 2026-12-03-1096 (deliberate): no `(you said: ...)` is written any more (the group keeps the words)
    assert.match(x.store.get(PATH)!, /"who":"service","model":"claude-haiku-4-5-20251001","card":"card-x"/);
  } finally { delete (globalThis as any).__shimFns; x.done(); }
});

test('1055 REAL plugin, music: the setting off asks in lines mode with the grammar table; no model or card is written', async () => {
  const sent = network(() => LINES);
  const { x, leaf } = await phraseTab(await realMusicPlugin());
  try {
    x.plugin.target.settings.askServiceInScriptMode = false;
    await x.say(x.viewOf(leaf), 'lose the second one please');
    assert.equal(sent.length, 1); assert.equal(sent[0].body!.mode, 'lines'); assert.ok(Array.isArray(sent[0].body!.grammar) && typeof sent[0].body!.instruction === 'string' && Array.isArray(sent[0].body!.bars));
    assert.match(x.store.get(PATH)!, /Delete bar 2\./); assert.ok(!/"model":|"card":/.test(x.store.get(PATH)!));
  } finally { delete (globalThis as any).__shimFns; x.done(); }
});

test('1055 REAL plugin, music: a service that does not name the mode is asked its version at /health, then lines mode; the next sentence goes straight to lines', async () => {
  const sent: Sent[] = [];
  (globalThis as any).__shimFns = { requestUrl: async (req: any) => {
    const url = String(req.url), body = typeof req.body === 'string' ? JSON.parse(req.body) : null; if (!/\/(plan|health)$/.test(url)) return undefined; sent.push({ url, body });
    if (url.endsWith('/health')) return { status: 200, json: { version: '0.2.40' } };
    return body.mode === 'script' ? { status: 422, json: { detail: [{ type: 'missing', loc: ['body', 'bars'] }] } } : { status: 200, json: { ok: false, error: 'no', lines: null, question: null } };
  } };
  const { x, leaf } = await phraseTab(await realMusicPlugin());
  try {
    await x.say(x.viewOf(leaf), 'lose the second one please');          // (`say` presses Enter twice: the second asks about the sentence again, after the waiting line it left)
    const asked = () => sent.map((s) => s.body?.mode ?? 'health');
    assert.deepEqual(asked().slice(0, 3), ['script', 'health', 'lines']); const so = asked().length;
    await x.say(x.viewOf(leaf), 'Translate line 2.');
    assert.ok(asked().length > so); assert.deepEqual(asked().slice(2).filter((m) => m !== 'lines'), [], 'one try of script mode in the whole session');
  } finally { delete (globalThis as any).__shimFns; x.done(); }
});

test('1055 NO HARM through the everywhere surface, lean: a hand-edited Description asked from the strip sends the request it always did (no mode), with the setting at its default', async () => {
  const real = await bundleRealPlugin(ROOT, 'lean');
  const sent = network(() => ({ status: 200, json: { ok: false, parsed_ok: true, plan: null, error: 'no' } }));
  const { x, leaf } = await phraseTab(real);
  try {
    assert.equal(x.field(x.viewOf(leaf)), null, 'lean mounts no composer');
    await x.handEdit(PATH, (t) => t.replace(/(# Description\n+)[\s\S]*?(\n+# Recipe)/, '$1make it purple$2'));
    (x.viewOf(leaf).contentEl.querySelector('[data-action="ask"]') as HTMLElement).click(); await x.settle(800);
    assert.equal(sent.length, 1); assert.deepEqual(sent[0].body, { sentence: 'make it purple', bars: ['bar_007', 'bar_008'], phrases: ['phrase_001', 'phrase_002'] });
  } finally { delete (globalThis as any).__shimFns; x.done(); }
});

test('1058 NO HARM, REAL plugin, music: a vault that is not score-first has no phrase view, no composer and no `Pop the last prompt`, so no card and no bar line; the note is left as it is and nothing is asked', async () => {
  const real = await realMusicPlugin(), sent = network(() => LINES);
  try {
    for (const scoreFirst of [false, true]) {          // (`true` is the control: the same world does have them)
      const x = await musicTabsWorld(real, {}, scoreFirst ? {} : { toml: 'name = "forge-tutorial"\nversion = "0.1.0"\ndescription = "x"\ndomains = []\n' });
      try {
        const before = x.store.get(PATH);
        const leaf = await x.openFromList(PATH);
        assert.equal(x.plugin.commands.has('pop-the-last-prompt'), scoreFirst); assert.equal(x.plugin.views.has('forge-phrase'), scoreFirst);
        if (scoreFirst) continue;
        assert.equal(x.viewOf(leaf).contentEl.querySelector('.forge-prompt-box-text, .forge-chat-suggestion-bars'), null);
        assert.deepEqual(x.writes, []); assert.equal(x.store.get(PATH), before); assert.deepEqual(sent, []);
      } finally { x.done(); }
    }
  } finally { delete (globalThis as any).__shimFns; }
});

test('1055 NO HARM, the lean list model: handed a script way it still sends the payload as it is and reads the old answer; its settings row is nothing', async () => {
  const { listModel } = await import('./list-model.lean.ts');
  const sent: unknown[] = [], payload = { sentence: 'x', bars: ['bar_001'], phrases: [] };
  const out = await listModel.service.ask({ payload, askPlan: async (p) => { sent.push(p); return { status: 200, json: {} }; }, fromBox: true, family: 'phrase', script: { memo: { old: false } }, legacy: async () => 'legacy' as never } as never);
  assert.equal(out, 'legacy'); assert.deepEqual(sent, [payload]); assert.equal(sent[0], payload);
  assert.equal(await listModel.service.askBar({ script: { memo: { old: false } } } as never), null);
  listModel.service.setting(() => { throw new Error('lean drew a row'); }, undefined as never);
});

test('1055 WIRING: the settings page hands the row to the list model (music only), the default is ON, and the plugin reads the setting at every sentence', () => {
  const read = (f: string): string => fs.readFileSync(`${ROOT}/src/${f}`, 'utf8');
  assert.match(read('settings.ts'), /askServiceInScriptMode: true,/);
  assert.match(read('settings.ts'), /listModel\.service\.setting\(\(\) => new Setting\(containerEl\), this\.plugin\);/);
  assert.match(read('main.ts'), /askInScriptMode: \(\) => this\.settings\.askServiceInScriptMode !== false/);
});
