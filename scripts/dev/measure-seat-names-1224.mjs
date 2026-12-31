// 2026-12-20-1224 - ONE RULE for the seat names of every wheel (words, both spellings on the sixth seat). The proof in a REAL Chrome (the real accessibility tree through DevTools), BEFORE (a vault commit given by name, never HEAD)
// against AFTER (the vault tree of the step), for every page whose bytes changed and has a wheel (the seven circle exercises with a wheel and the free progression wheel; key_to_signature has no wheel: its text and height are
// compared too), at 360 and 700 wide, light and dark, in two states (the first render, and after one tap on the major seat at three o'clock):
//   - the VISIBLE text of every seat and of the whole page is identical,
//   - the body height is identical, and every seat's box and the box of every text in it are identical (positions),
//   - every seat's accessible NAME (the browser's own, Accessibility.getPartialAXTree) before and after, in a table (names-table.md): no name has a glyph (♯ ♭) any more, and the sixth major seat names both spellings
//     wherever it names a key.
// A measure names its numbers: the count line is `verdicts: N true, M false`; a sentinel proves the check can fail (a seat whose visible text is changed on purpose is seen).
//   node scripts/dev/drain-run.mjs --cap-min 40 --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-seat-names-1224.mjs --before <vault dir at the commit before> --after <vault dir of the step> --out <dir>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
import { pagePath } from './retired-pages.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const home = (p) => p.replace(/^~/, os.homedir());
const BEFORE = home(arg('--before', '')), AFTER = home(arg('--after', '')), OUT = home(arg('--out', path.join(os.homedir(), '.forge-mem-evidence/measure/seat-names-1224')));
if (!BEFORE || !AFTER) { console.error('--before <vault dir> and --after <vault dir> are required'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const verdict = countVerdicts({});
const CE = 'circle_of_fifths/resources/html/';
const PAGES = [
  { file: CE + 'circle_exercise_neighbours.html', wheel: true }, { file: CE + 'circle_exercise_hear_distance.html', wheel: true }, { file: CE + 'circle_exercise_signature_to_key.html', wheel: true },
  { file: CE + 'circle_exercise_signature_counts.html', wheel: true }, { file: CE + 'circle_exercise_inner_ring.html', wheel: true }, { file: CE + 'circle_exercise_augmented_ring.html', wheel: true },
  { file: CE + 'circle_exercise_outer_ring.html', wheel: true }, { file: CE + 'circle_exercise_key_to_signature.html', wheel: false },
  { file: 'chord_progressions/resources/html/progression_free_on_the_wheel.html', wheel: true, free: true },
];
const WIDTHS = [360, 700];
const r1 = (n) => Math.round(n * 10) / 10;

/** Read one page in one variant: for each scheme and state, the visible text, the boxes, the height and the browser's own names. */
async function read(vault, p, width) {
  const html = fs.readFileSync(pagePath(path.join(vault, p.file)), 'utf8').replace('<script>', '<script>window.__earRandom = function () { return 0.5; };</script>\n<script>');   // the exercises ask a random key: the same one in both variants
  const page = await openPage({ dir: vault, width, height: 1400, pageHtml: html });
  const out = {};
  try {
    await sleep(500);
    for (const scheme of ['light', 'dark']) {
      await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] }); await sleep(150);
      for (const state of p.wheel ? ['first', 'tapped'] : ['first']) {
        if (state === 'tapped') {
          await page.ev(`(function () { var g = document.querySelector('#wheel g.seg.major[data-sector="3"]'); if (g) g.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`); await sleep(300);
        }
        const dom = await page.ev(`(function () {
          function box(e) { var b = e.getBoundingClientRect(); return [Math.round(b.left * 10) / 10, Math.round(b.top * 10) / 10, Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10]; }
          var seats = [].map.call(document.querySelectorAll('#wheel g.seg'), function (g) { return { ring: g.getAttribute('data-ring'), k: g.getAttribute('data-sector'), box: box(g), texts: [].map.call(g.querySelectorAll('text'), function (t) { return [t.textContent, box(t)]; }), tab: g.getAttribute('tabindex'), role: g.getAttribute('role') }; });
          return { height: Math.ceil(document.body.getBoundingClientRect().height), scroll: document.documentElement.scrollHeight, text: (function () { var c = document.body.cloneNode(true); [].forEach.call(c.querySelectorAll('.sr, script, style'), function (e) { e.remove(); }); return c.textContent.replace(/\\s+/g, ' '); })(), seats: seats };   // the visible text: the hidden names box (.sr) is what changes on purpose, so it is left out
        })()`);
        const names = [];
        if (p.wheel) {
          const root = (await page.send('DOM.getDocument', { depth: 1 })).result.root.nodeId;
          const q = (await page.send('DOM.querySelectorAll', { nodeId: root, selector: '#wheel g.seg' })).result.nodeIds;
          for (const nodeId of q) {
            const ax = (await page.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false })).result.nodes[0];
            names.push({ name: ax?.name?.value ?? '', role: ax?.role?.value ?? '' });
          }
        }
        out[`${scheme}-${state}`] = { ...dom, names };
      }
    }
  } finally { page.close(); }
  return out;
}

const table = [];
const sentinel = { done: false };
for (const p of PAGES) {
  const short = p.file.replace(/^.*\//, '').replace(/\.html$/, '');
  for (const width of WIDTHS) {
    const tag = `${short}@${width}`;
    const before = await read(BEFORE, p, width), after = await read(AFTER, p, width);
    for (const key of Object.keys(before)) {
      const b = before[key], a = after[key], t = `${tag}_${key}`;
      if (b.text !== a.text) { let i = 0; while (b.text[i] === a.text[i]) i++; console.log(`${t}: visible text differs at ${i}: before ...${b.text.slice(Math.max(0, i - 30), i + 40)}... after ...${a.text.slice(Math.max(0, i - 30), i + 40)}...`); }
      verdict[`${t}_visibleTextSame`] = b.text === a.text && JSON.stringify(b.seats.map((s) => s.texts.map((x) => x[0]))) === JSON.stringify(a.seats.map((s) => s.texts.map((x) => x[0])));
      verdict[`${t}_heightSame`] = b.height === a.height && b.scroll === a.scroll;
      verdict[`${t}_positionsSame`] = b.seats.length === a.seats.length && JSON.stringify(b.seats.map((s) => [s.box, s.texts.map((x) => x[1])])) === JSON.stringify(a.seats.map((s) => [s.box, s.texts.map((x) => x[1])]));
      if (p.wheel) {
        verdict[`${t}_seatCount`] = a.seats.length === b.seats.length && a.seats.length >= 24;
        verdict[`${t}_tabStopsSame`] = JSON.stringify(b.seats.map((s) => s.tab)) === JSON.stringify(a.seats.map((s) => s.tab));
        verdict[`${t}_noGlyphInAnyName`] = a.names.every((n) => !/[♯♭]/.test(n.name));
        const six = a.names.find((n, i) => a.seats[i].ring === 'major' && a.seats[i].k === '6');
        verdict[`${t}_sixthNamesBothOrIsASlot`] = !!six && (/F sharp major or G flat major/.test(six.name) || /^Empty slot/.test(six.name));
        verdict[`${t}_everySeatHasAName`] = a.names.length === a.seats.length && (p.free ? a.names.every((n, i) => n.name.length > 0 || a.seats[i].ring === 'aug') && a.names.filter((n) => n.name.length > 0).length === 24 : a.names.filter((n) => n.name.length === 0).length === b.names.filter((n) => n.name.length === 0).length);   // the free page's 24 seats had no name before and all have one now, and its grey outer ring (1226) is a picture with none (2026-12-30-1338); elsewhere a seat that is no control and says nothing (the outer ring's empty slots) stays so
        if (key === 'light-first' && width === 700 || key === 'light-first' && width === 360) {
          a.seats.forEach((s, i) => { if (b.names[i].name !== a.names[i].name) table.push({ page: short, width, ring: s.ring, k: s.k, before: b.names[i].name, after: a.names[i].name, roleBefore: b.names[i].role, roleAfter: a.names[i].role }); });
        }
      } else {
        verdict[`${t}_noSeats`] = a.seats.length === 0;
      }
    }
    console.log(`${tag}: before ${before['light-first'].height}px, after ${after['light-first'].height}px`);
    // the sentinel: the check CAN fail - the same comparison on a page whose visible text was changed on purpose is seen
    if (!sentinel.done && p.wheel) {
      sentinel.done = true;
      const b = before['light-first'], a = JSON.parse(JSON.stringify(after['light-first'])); a.seats[0].texts[0][0] = a.seats[0].texts[0][0] + 'X';
      verdict.sentinel_aChangedVisibleTextIsSeen = JSON.stringify(b.seats.map((s) => s.texts.map((x) => x[0]))) !== JSON.stringify(a.seats.map((s) => s.texts.map((x) => x[0])));
    }
  }
}
// the names table: every seat whose accessible name changed (360 and 700 give the same names; both are listed once each)
const seen = new Set(); const rows = [];
for (const r of table) { const k = `${r.page}|${r.ring}|${r.k}|${r.before}|${r.after}`; if (seen.has(k)) continue; seen.add(k); rows.push(r); }
const md = ['# 1224: the accessible name of every seat that changed (the browser\'s own, first render)', '', '| page | ring | seat | before | after | rule |', '|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.page} | ${r.ring} | ${r.k} | ${r.before} | ${r.after} | ${r.roleBefore === r.roleAfter ? 'words, both spellings at six' : `words, both spellings at six; role ${r.roleBefore || 'none'} to ${r.roleAfter}`} |`)];
fs.writeFileSync(path.join(OUT, 'names-table.md'), md.join('\n') + '\n');
verdict.namesTable_hasRows = rows.length > 0;
console.log(`names changed: ${rows.length} rows in ${path.join(OUT, 'names-table.md')}`);
const failed = Object.entries(verdict).filter(([, v]) => v !== true).map(([k]) => k);
if (failed.length) console.log('FALSE verdicts:\n' + failed.join('\n'));
fs.writeFileSync(path.join(OUT, 'verdicts.json'), JSON.stringify(verdict, null, 1));
process.exit(failed.length ? 1 : 0);
