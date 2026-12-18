// 2026-11-30-1067zzzz - the Description block of the composer panel in real headless Chrome, with the plugin's own styles.css and its own DOM code (mountChatPanel, drawDescription, drawPrompts), at a phone width, a
// narrow pane and a wide window: the Score and the Description are visible together, stacked (Score on top) below 900 px and in the left column from 900 px, nothing overlaps or runs off sideways, the newest line is
// in view, the composer card stays on screen. Obsidian's theme variables are stand-ins (its app.css is not loaded). Run:  node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-description-panel.mjs <output dir>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { openPage, sleep } from './cdp.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = process.argv[2]; if (!out) { console.error('usage: node scripts/dev/measure-description-panel.mjs <output dir>'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const { build } = createRequire(path.join(root, 'package.json'))('esbuild');
const entry = `
import { mountChatPanel } from './src/chat-panel-dom.ts';
import { drawDescription } from './src/description-list-dom.ts';
import { drawPrompts } from './src/group-prompts-dom.ts';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included
window.__mount = (host, lines, groups, log) => {
  const store = { entries: () => [], setEntries: () => {}, ratio: () => undefined, setRatio: () => {} };
  const chat = mountChatPanel(host, { store, box: { preview: async () => ({ ok: false, message: 'x' }), apply: async () => ({ ok: true, disk: '' }), cancel: () => {}, discard: () => {}, history: { get: () => [], set: () => {} } } }, '');
  if (log) chat.render(Array.from({ length: log }, (_, i) => ({ id: i + 1, kind: i % 2 ? 'applied' : 'you', text: i % 2 ? 'Applied: the Score is made again from the Description.' : 'Make it 20 percent slower and copy the first bar to the end.', at: Date.now() })), '');
  const rows = (n) => lines.slice(0, n).map((words, i) => ({ n: (i + 1) + '.', words, prompt: i + 1 }));
  window.__draw = (n) => { drawDescription(chat.el, chat.box.el, rows(n)); drawPrompts(chat.el, chat.box.el, groups.slice(0, n), () => {}); };
  window.__draw(lines.length - 1); window.__draw(lines.length);
};`;
await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', platform: 'browser', outfile: path.join(out, 'panel.js'), logLevel: 'error' });
fs.copyFileSync(path.join(root, 'styles.css'), path.join(out, 'plugin-styles.css'));
const LINES = ['Extend [[bar_005]] to 8 bars, repeating with fills.', 'Copy bar 1 and put it at the end.', 'Make it 20 percent slower.', 'Move bar 4 to the start.', 'Delete bar 2.', 'Copy bar 3 and put it at the end.', 'Make it 10 percent faster.', 'Keep bars 1 to 6, then repeat a-very-long-unbroken-name_of_a_note_that_cannot_wrap_at_a_space_phrase_000000000001 twice.'];
const GROUPS = LINES.map((p, i) => ({ p, n: 1, at: i + 1, rep: [], who: 'typed', ts: 1, len: i + 1, h: String(i) }));
const VARS = ':root{--font-ui-small:13px;--font-ui-smaller:12px;--text-normal:#222;--text-muted:#666;--text-faint:#999;--background-primary:#fff;--background-secondary:#f2f3f5;--background-modifier-border:#ddd;--interactive-accent:#705dcf;--text-accent:#705dcf;--radius-s:4px}';
const verdicts = {}; const sizes = {};
for (const [name, width, height, log] of [['phone', 390, 740, 4], ['narrow', 640, 700, 4], ['wide', 1200, 760, 4], ['short', 390, 560, 6]]) {
  const page = `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="plugin-styles.css"><style>${VARS}body{margin:0;font:15px/1.5 -apple-system,sans-serif;color:var(--text-normal)}#pane{width:${width}px;height:${height}px;box-sizing:border-box;padding:8px;overflow:auto}button,textarea{font:inherit}</style></head>
<body><div class="workspace-leaf-content" data-type="forge-phrase"><div class="view-content forge-phrase-view" id="pane"><div class="forge-rhythm-edit-score" style="height:420px;border:2px dashed #888">SCORE</div></div></div><script src="panel.js"></script></body></html>`;
  const q = await openPage({ dir: out, width, height, pageHtml: page });
  try {
    await q.ev(`window.__mount(document.getElementById('pane'), ${JSON.stringify(LINES)}, ${JSON.stringify(GROUPS)}, ${log})`); await sleep(700);
    const g = await q.ev(`(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, h: b.height, w: b.width }; };
      const d = document.querySelector('.forge-description-list'), body = document.querySelector('.forge-chat-body'), host = document.getElementById('pane'), rows = [...d.querySelectorAll('.forge-description-list-row')], last = rows.at(-1).getBoundingClientRect(), box = d.getBoundingClientRect();
      return { stacked: host.classList.contains('forge-chat-stacked'), host: r('#pane'), body: r('.forge-chat-body'), score: r('.forge-rhythm-edit-score'), desc: r('.forge-description-list'), prompts: r('.forge-prompts'), card: r('.forge-prompt-box'), log: r('.forge-chat-log'), panel: r('.forge-chat-panel'), title: r('.forge-description-list-title'), rowHeights: rows.map((x) => Math.round(x.getBoundingClientRect().height)), rows: rows.length, newRows: d.querySelectorAll('.is-new').length,
        sideways: [d, body, host, document.documentElement].map((e) => e.scrollWidth - e.clientWidth), scrolls: d.scrollHeight > d.clientHeight + 1, newestInView: last.top >= box.top - 1 && last.bottom <= box.bottom + 1, wholeRows: rows.filter((x) => { const b = x.getBoundingClientRect(); return b.top >= box.top - 1 && b.bottom <= box.bottom + 1; }).length }; })()`);
    sizes[name] = { width, height, scoreShown: Math.round(Math.max(0, Math.min(g.body.bottom, g.host.bottom) - Math.max(g.score.top, g.body.top))), description: Math.round(g.desc.h), wholeRows: g.wholeRows, card: Math.round(g.card.h), dialog: Math.round(g.log.h), prompts: Math.round(g.prompts.h), panel: Math.round(g.panel.h), rowHeights: g.rowHeights.join('/') };
    const v = (k, ok) => { verdicts[`${name}_${k}`] = !!ok; };
    v('layoutMatchesWidth', g.stacked === (width - 0 < 900));
    v('scoreVisibleAtLeast150', sizes[name].scoreShown >= 150);
    v('descriptionVisibleWithTwoWholeRows', g.desc.h >= 50 && g.wholeRows >= 2 && g.desc.bottom <= g.host.bottom + 1);
    v(g.stacked ? 'descriptionUnderTheScore' : 'descriptionInTheLeftColumn', g.stacked ? g.desc.top >= g.body.bottom - 1 : g.desc.right <= g.body.left + 1);
    v('descriptionAbovePromptsAboveCard', g.desc.bottom <= g.prompts.top + 1 && g.prompts.bottom <= g.card.top + 1);
    v('cardOnScreen', g.card.bottom <= g.host.bottom + 1 && g.card.h > 30);
    v('theDialogKeepsSomeLines', g.log.h >= 40);
    v('thePromptsBlockKeepsTwoRows', g.prompts.h >= 55);
    v('theTitleStaysInViewWhileTheRowsScroll', g.title.top >= g.desc.top - 1 && g.title.bottom <= g.desc.top + 26);
    v('nothingRunsOffSideways', g.sideways.every((x) => x <= 1));
    v('eightRowsAndTheNewestInView', g.rows === 8 && g.newRows === 1 && g.newestInView);
    // the control: the same pane with the room rule's class taken off shows less Score when stacked (the rule is what keeps it)
    if (g.stacked) { const without = await q.ev(`(async () => { const h = document.getElementById('pane'); h.classList.remove('forge-has-description'); await new Promise((r) => setTimeout(r, 200)); const b = document.querySelector('.forge-chat-body').getBoundingClientRect(); h.classList.add('forge-has-description'); return Math.round(b.height); })()`); sizes[name].scoreWithoutTheRule = without; v('theRuleIsWhatKeepsTheScore', without < sizes[name].scoreShown); }
    const shot = await q.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, `${name}-${width}x${height}.png`), Buffer.from(shot.result.data, 'base64'));
  } finally { q.close(); }
}
console.log(JSON.stringify({ sizes }, null, 1)); console.log(JSON.stringify(verdicts, null, 1));
const bad = Object.entries(verdicts).filter(([, ok]) => !ok).map(([k]) => k);
console.log(`${Object.keys(verdicts).length} verdicts, ${bad.length === 0 ? 'all true' : 'FALSE: ' + bad.join(', ')}; shots in ${out}`);
process.exit(bad.length === 0 ? 0 : 1);
