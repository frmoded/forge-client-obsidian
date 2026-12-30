// 2026-12-23-1251 - the name of the staff, and of the things on it you can press, as a screen reader gets it: the text of the node aria-labelledby points at, else the aria-label (the way it was until 1251).
// `nameWalk` opens a page in happy-dom, presses what can be pressed in a fixed (seeded) order, and records those names after every press; it is run on a page and on the same page with 1251 taken back.
import { Window } from 'happy-dom';

export const nameOf = (node: any): string | null => {
  const by = node.getAttribute('aria-labelledby');
  return by ? by.split(' ').map((id: string) => node.ownerDocument.getElementById(id)?.textContent ?? `(no #${id})`).join(' ') : node.getAttribute('aria-label');
};
/** The staff's name in a test's document. */
export const staffName = (doc: any): string => nameOf(doc.getElementById('staff')) ?? '';

export const rng = (seed: number) => { let a = seed >>> 0; return (): number => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const NAMED = '#staff, #staff [role="button"]';
export const PRESS = 'button, #staff [role="button"], #strip [role="button"], #wheel [role="button"], #cs-wheel [role="button"], select';
export interface NameStep { names: (string | null)[]; labels: number }
export function openPage(html: string, hash = '', more: object = {}): any {          // more: what the page finds on its window (a stand-in for its host)
  const win: any = Object.assign(new Window({ url: 'http://localhost/' + hash }), more), page = rng(12345); win.Math.random = page; win.__earRandom = page; win.__errors = [];
  win.console.error = (...a: unknown[]) => { win.__errors.push(a.map(String).join(' ')); };
  const m = /<script>([\s\S]*?)<\/script>/.exec(html); if (!m) throw new Error('no inline script');
  win.document.write(html.replace(m[0], '')); win.eval(m[1]); return win;
}
export function nameWalk(html: string, presses: number): { steps: NameStep[]; errors: string[] } {
  const win = openPage(html), doc = win.document, rand = rng(777), steps: NameStep[] = [];
  const snap = (): void => { const all = [...doc.querySelectorAll(NAMED)]; steps.push({ names: all.map(nameOf), labels: [...doc.querySelectorAll('#staff, #staff *')].filter((e: any) => e.hasAttribute('aria-label') || e.hasAttribute('title')).length }); };
  snap();
  for (let i = 0; i < presses; i++) {
    const can = [...doc.querySelectorAll(PRESS)].filter((e: any) => !e.disabled && !/play|stop|hear/i.test(`${e.id} ${e.textContent.slice(0, 12)}`)); if (!can.length) break;
    const e: any = can[Math.floor(rand() * can.length)], r = rand();
    if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(r * e.options.length); e.dispatchEvent(new win.Event('change', { bubbles: true })); } else e.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    snap();
  }
  const errors = [...win.__errors]; win.happyDOM?.abort?.(); return { steps, errors };
}
