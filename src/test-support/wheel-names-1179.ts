// 2026-12-20-1219: tests no longer chain this helper: they ask the undo registry (src/test-support/page-undo-registry.ts: undoAll / undoTo / undoThrough). A new step adds one line there.
// 2026-12-17-1179: what a screen reader says on a wheel gadget, as a SCENARIO a page can be walked through in happy-dom: after the first render, then (a progression page) every preset in two keys, a step more, a step less, a mark moved
// with the keyboard; (any other wheel page) after a press on every seat in turn. After each step the accessible NAME of every seat, mark and move arrow of the wheel is read (aria-labelledby resolved, else aria-label).
// The frozen file (wheel-names-1179.json) was taken from the pages as shipped BEFORE this step (music-theory 804656b); the test of the step runs the same scenario on what the templates make now. The Chrome transcript
// (every step of a 220-step walk, the real accessibility tree) is the stronger proof and is in the FEEDBACK; this is the one that stays in the suite.
import crypto from 'node:crypto';
import { Window } from 'happy-dom';
import { accessibleName } from './accessible-name.ts';

export type Walk = { first: string[]; hashes: string[]; steps: string[] };
const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

/** `expose`: the page's wheel functions are private to its script; this puts `buildWheel` (and `wheelSeatNames`, once it exists) on `window.__wheel` for a test that builds a wheel of its own. */
export function open(html: string, expose = false): { win: any; doc: any; errors: string[] } {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__earRandom = () => 0.5;
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; let code = m[1]; if (expose) code = code.replace('  function buildWheel(', '  window.__wheel = { buildWheel: buildWheel, wheelSeatNames: typeof wheelSeatNames === "function" ? wheelSeatNames : null };\n  function buildWheel(');
  win.document.write(html.replace(m[0], '')); win.eval(code);
  return { win, doc: win.document, errors };
}
/** The name of every seat, mark and move arrow of the wheel, in document order, with its role and tab stop. */
export function names(doc: any): string[] {
  return [...doc.querySelectorAll('#wheel g.seg, #wheel g.mark, #wheel g.move')].map((g: any) => `${g.getAttribute('data-ring') ?? ''}:${g.getAttribute('data-sector') ?? g.getAttribute('data-step') ?? g.getAttribute('data-from') ?? ''} [${g.getAttribute('role') ?? ''}${g.getAttribute('tabindex') !== null ? ' tab ' + g.getAttribute('tabindex') : ''}] ${accessibleName(g)}`);
}
export function walk(html: string, check?: (doc: any, step: string) => void): Walk {
  const p = open(html), out: Walk = { first: [], hashes: [], steps: [] };
  const rec = (step: string): void => { check?.(p.doc, step); const n = names(p.doc); if (!out.steps.length) out.first = n; out.steps.push(step); out.hashes.push(sha(n.join('\n'))); };
  rec('first render');
  const prog = p.doc.getElementById('prog');
  if (prog) {
    const fire = (e: any): void => e.dispatchEvent(new p.win.Event('change', { bubbles: true }));
    const key = p.doc.getElementById('key');
    const keys: string[] = key ? [...key.querySelectorAll('option')].map((o: any) => o.value) : [''];
    const presets: string[] = [...prog.querySelectorAll('option')].map((o: any) => o.value).filter((v: string) => v !== 'own');
    for (const k of key ? [keys[0], keys[Math.min(5, keys.length - 1)]] : keys) for (const pv of presets) { if (key) { key.value = k; fire(key); } prog.value = pv; fire(prog); rec(`key ${k || '-'} ${pv}`); }
    p.doc.getElementById('more').click(); rec('one step more');
    p.doc.getElementById('less').click(); rec('one step less');
    p.doc.querySelector('#wheel .mark').dispatchEvent(new p.win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); rec('a mark moved');
  } else {
    for (const g of [...p.doc.querySelectorAll('#wheel g.seg[role="button"]')]) { g.dispatchEvent(new p.win.MouseEvent('click', { bubbles: true })); rec(`press ${g.getAttribute('data-ring')}:${g.getAttribute('data-sector')}`); }
  }
  if (p.errors.length) throw new Error(p.errors.join('\n'));
  return out;
}

/** What a seat's (or mark's) `aria-label` said before 1179, wherever the transcript tests of earlier steps hashed it: the name of a middle- or inner-ring seat or a chord mark is now the hidden span it points at, so the old
 *  tests read that NAME in the place where they read the attribute, and their frozen hashes stay as they were (an outer seat, which never had an aria-label, still gives ''). */
export function labelOf(g: any): string {
  const a = g.getAttribute('aria-label'); if (a !== null) return a;
  const c = ` ${g.getAttribute('class') ?? ''} `; if (!g.getAttribute('aria-labelledby') || !(/ (major|minor|mark) /.test(c) && !/ aug /.test(c))) return '';
  return accessibleName(g);
}

/**
 * 2026-12-17-1179: a wheel page as it was BEFORE the naming hook, rebuilt from the page as it is now: every line 1179 added or changed put back (the hook lines and the supplier in the wheel block, the `seatNames` lines of a page, the key pages' mark names).
 * The tests of earlier steps pin "this page, byte for byte, as that step left it" by undoing the LATER steps in the page's text; they undo this one with this function, so those pins keep their meaning. That the undo is exact is pinned in
 * wheel-naming-hook-1179.test.ts (the SHA-256 of every page it undoes is the pre-1179 one, wheel-before-1179-shas.json).
 */
export function undo1179(html: string): string {
  let h = html;
  const hookOn = `, wid = opts.labelOf ? opts.labelOf(r, k) : null;\n        if (wid) g.setAttribute("aria-labelledby", wid);\n`;
  if (h.includes(hookOn)) h = h.replace(hookOn, `;\n`);
  const a = h.indexOf('  // 2026-12-17-1179 (circle-family step 5): the NAMING HOOK.'), b = h.indexOf('  // ==== circle wheel END');
  if (a >= 0 && b > a) h = h.slice(0, a) + h.slice(b);
  h = h.replace(/^ *var seatNames = wheelSeatNames\((?:\$\("wheel"\)|wheel)\);(?: +\/\/[^\n]*)?\n/m, '');                              // the explorer and the progression pages: a line of its own
  h = h.replace(/var seatNames = wheelSeatNames\(\$\("wheel"\)\); /, '');                                                      // the exercises: in front of `var segs`
  h = h.replace(/ labelOf: seatNames\.labelOf,/, '').replace(/\{ labelOf: seatNames\.labelOf, /, '{ ');
  h = h.replace(/seatNames\.say\(g, seatNames\.words\(g\) \+ /g, 'g.setAttribute("aria-label", g.getAttribute("aria-label") + ');
  h = h.replace(/seatNames\.say\(([^,()]+(?:\[[^\]]*\])?), /g, '$1.setAttribute("aria-label", ');
  // the progression pages' marks
  h = h.replace(/\n      \/\/ 2026-12-17-1179: the key pages name their marks the way the free page does[^\n]*/, '');
  if (!h.includes('id="wheel-words"')) {                                                                                       // a key page: its marks carried the aria-label
    h = h.replace(/\n      var words = \$\("mark-words-" \+ idx\)[^\n]*/, '').replace('"aria-labelledby": "mark-words-" + idx, "aria-describedby"', '"aria-label": markLabel(c, idx, chords.length), "aria-describedby"').replace('<span id="mark-words" class="sr"></span>\n', '');
  }
  return h;
}
