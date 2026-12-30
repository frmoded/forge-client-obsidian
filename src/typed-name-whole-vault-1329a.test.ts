// 2026-12-30-1329a: "New Forge note" and "Save as data snippet" refuse a name that a note in ANY folder already has, in the dialog, with the sentence of the other name dialog (nameTakenMessage). These two commands exist in EVERY vault, so each case
// runs in a score_first vault and in a plain one, and the no-harm half (P3) is that a free name makes the same note at the same path as before. On the real plugin: its command, its output panel, its dialogs.
import { setTimeout as realSetTimeout } from 'node:timers';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nameTakenMessage, takenNoteMessage } from './note-name-rules-core.ts';
import { musicTabsWorld, realMusicPlugin } from './test-support/music-tabs-world.ts';

const PLAIN = 'name = "mine"\nversion = "0.1.0"\ndescription = "x"\ndomains = []\n';
const VAULTS: Array<[string, string | undefined]> = [['score_first', undefined], ['plain', PLAIN]];
const HAS = { 'compositions/score_001.md': 'mine', 'Welcome.md': 'hi', 'notes/start.md': 'x' };
type World = Awaited<ReturnType<typeof musicTabsWorld>>;

/** Obsidian's Setting row, as far as the two dialogs use it. */
function giveSettings(real: any, doc: any): () => void {
  const P = real.Setting.prototype, had = Object.getOwnPropertyNames(P);
  const row = (s: any) => { if (!s.settingEl) { s.settingEl = s.args[0].appendChild(doc.createElement('div')); s.controlEl = s.settingEl.appendChild(doc.createElement('div')); } return s.controlEl; };
  const put = (s: any, tag: string) => row(s).appendChild(doc.createElement(tag));
  P.setName = function () { row(this); return this; }; P.setDesc = function () { row(this); return this; };
  P.addText = function (cb: any) { const inputEl = put(this, 'input'); const t: any = { inputEl, setPlaceholder: () => t, setValue: (v: string) => { inputEl.value = v; return t; }, onChange: (f: any) => { inputEl.addEventListener('input', () => f(inputEl.value)); return t; } }; cb(t); return this; };
  P.addDropdown = function (cb: any) { const selectEl = put(this, 'select'); const t: any = { selectEl, addOption: () => t, setValue: () => t, onChange: (f: any) => { selectEl.pick = f; return t; } }; cb(t); return this; };
  P.addButton = function (cb: any) { const b = put(this, 'button'); const t: any = { buttonEl: b, setButtonText: (x: string) => { b.textContent = x; return t; }, setCta: () => t, onClick: (f: any) => { b.addEventListener('click', f); return t; } }; cb(t); return this; };
  Object.defineProperty(real.Modal.prototype, 'app', { configurable: true, get() { return this.args[0]; } });          // Obsidian's Modal keeps the app it is given
  return () => { for (const k of Object.getOwnPropertyNames(P)) if (!had.includes(k)) delete P[k]; delete real.Modal.prototype.app; };
}

async function inVault(toml: string | undefined, body: (w: World, d: Dialogs) => Promise<void>, extra: Record<string, string> = HAS): Promise<void> {
  const real = await realMusicPlugin(), w = await musicTabsWorld(real, extra, { toml }), take = giveSettings(real, (globalThis as any).document);
  w.plugin.target.app.vault.adapter.getBasePath = () => '/the/vault';
  try { await w.settle(300); await body(w, dialogs(w)); } finally { take(); w.done(); }
}
type Dialogs = ReturnType<typeof dialogs>;
function dialogs(w: World) {
  const win = (globalThis as any).window, modal = () => w.modals.at(-1);
  const type = (name: string) => { const f = modal().contentEl.querySelector('input'); f.value = name; f.dispatchEvent(new win.Event('input', { bubbles: true })); };
  return {
    type,
    newNote: async () => { w.plugin.commands.get('forge-new-note')!.callback!(); await w.settle(300); },
    /** The button under a result in the Forge panel. */
    save: async (from = 'my_note') => {
      const v = Object.create(w.real.ForgeOutputView.prototype); v.app = w.plugin.target.app; v.containerEl = { isShown: () => true }; v.outputEl = (globalThis as any).document.createElement('div');
      v.append(from, '', 'some text'); v.outputEl.querySelector('.forge-output-save-btn').click(); await w.settle(30);
    },
    // 2026-12-30-1334: a new action note is hashed first (crypto.subtle, a real thread that the test's clock does not move): wait until the dialog has answered, by its sentence or by closing. A fixed wait was red once, in a loaded matrix.
    go: async () => { [...modal().contentEl.querySelectorAll('button')].at(-1).click(); await w.settle(300); for (let i = 0; i < 500 && !modal().closed && !modal().contentEl.querySelector('.forge-modal-validation.is-visible'); i++) { await new Promise<void>((ok) => { realSetTimeout(ok, 10); }); await w.settle(300); } },
    said: () => { const e = modal().contentEl.querySelector('.forge-modal-validation'); return e?.classList.contains('is-visible') ? e.textContent as string : null; },
    closed: () => modal().closed === true,
  };
}
const made = (w: World, had: Set<string>): string[] => [...w.store.keys()].filter((p) => !had.has(p));

for (const [vault, toml] of VAULTS) for (const which of ['newNote', 'save'] as const) {
  const title = which === 'newNote' ? 'New Forge note' : 'Save as data snippet';
  test(`[real plugin] 1329a.1 ${vault} vault, "${title}": a name that a note in another folder has is refused in the dialog, in the other dialog's sentence, whatever the case, the folder part or the extension; nothing is made`, async () => {
    await inVault(toml, async (w, d) => {
      await w.openFromList('notes/start.md'); const had = new Set(w.store.keys()), before = JSON.stringify([...w.store]);
      await d[which]();
      for (const [typed, message] of [['score_001', 'A note called score_001 already exists (compositions/score_001)'], ['SCORE_001', 'A note called score_001 already exists (compositions/score_001)'], ['score_001.md', 'A note called score_001 already exists (compositions/score_001)'], ['welcome', 'A note called Welcome already exists (at the top of the vault)'], ...(which === 'save' ? [['x/score_001', 'A note called score_001 already exists (compositions/score_001)']] : [])]) {
        d.type(typed); assert.equal(d.said(), null, 'an edit clears the line'); await d.go();
        assert.equal(d.said(), message, typed); assert.equal(d.closed(), false, 'the dialog stays open'); assert.deepEqual(made(w, had), []);
      }
      assert.equal(JSON.stringify([...w.store]), before, 'no note is renamed, moved or written');
      d.type('score_002'); await d.go();
      assert.deepEqual(made(w, had), [which === 'newNote' ? 'notes/score_002.md' : 'score_002.md'], 'a free name after a refusal is made'); assert.equal(d.closed(), true);
    });
  });
  test(`[real plugin] 1329a.2 (P3) ${vault} vault, "${title}": a name that is free in the whole vault makes the note at the path it always had`, async () => {
    await inVault(toml, async (w, d) => {
      await w.openFromList('notes/start.md'); const had = new Set(w.store.keys());
      await d[which](); if (which === 'newNote') d.type('groove'); await d.go();
      const p = which === 'newNote' ? 'notes/groove.md' : 'my_note_output.md';
      assert.deepEqual(made(w, had), [p]); assert.equal(d.closed(), true); assert.equal(w.active().view.file.path, p, 'and it is open');
      assert.match(w.store.get(p)!, which === 'newNote' ? /^---\ntype: action\n/ : /^---\ntype: data\ncontent_type: text\ndescription: my_note_output\n---\n\n```text\nsome text\n```\n$/);
    });
  });
}

test('[real plugin] 1329a.4 a picture note goes by the same rule: refused with the same sentence, and neither the note nor the picture is written; a free name writes both', async () => {
  await inVault(PLAIN, async (w, d) => {
    await w.openFromList('notes/start.md'); const had = new Set(w.store.keys()), bytes: string[] = [];
    w.plugin.target.app.vault.createBinary = async (p: string) => { bytes.push(p); };
    await d.newNote(); const m = w.modals.at(-1), [kind, content] = m.contentEl.querySelectorAll('select'); kind.pick('data'); content.pick('image/png'); m.droppedFile = { name: 'x.png', size: 4, arrayBuffer: async () => new ArrayBuffer(4) };
    d.type('score_001'); await d.go(); assert.equal(d.said(), 'A note called score_001 already exists (compositions/score_001)'); assert.deepEqual([made(w, had), bytes], [[], []]);
    d.type('photo'); await d.go(); assert.deepEqual([made(w, had), bytes], [['notes/photo.md'], ['_assets/photo.png']], String(d.said()));
  });
});

test('1329a.3 the one rule for a typed name: a note in any folder, any case; its basename when a folder or .md is typed; a picture or a sound of that name is no clash', () => {
  const files = ['compositions/score_001.md', 'pictures/photo.png', 'a/clip.mp3', 'Top.md'].map((path) => ({ path }));
  const app = { vault: { getFiles: () => files, getAbstractFileByPath: (p: string) => files.find((f) => f.path === p) ?? null } };
  const said = (n: string) => takenNoteMessage(app, n);
  for (const n of ['score_001', 'Score_001', 'score_001.md', 'other/score_001', 'other/score_001.md']) assert.equal(said(n), nameTakenMessage('score_001', 'compositions/score_001.md'), n);
  assert.equal(said('top'), 'A note called Top already exists (at the top of the vault)');
  for (const n of ['photo', 'clip', 'score_002', 'score_0011', 'compositions', '']) assert.equal(said(n), null, n);
});
