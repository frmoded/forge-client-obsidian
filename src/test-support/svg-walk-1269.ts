// 2026-12-24-1269: every drawing of a page, after every press of the seeded walk of staff-names-1251.ts: to show that a change of the score block's text changes no drawing.
import { PRESS, openPage, rng } from './staff-names-1251.ts';
export function svgWalk(html: string, presses: number, hash = ''): { steps: string[]; errors: string[] } {
  const win = openPage(html, hash), doc = win.document, rand = rng(777), steps: string[] = [];
  const snap = (): void => { steps.push([...doc.querySelectorAll('svg')].filter((s: any) => !s.parentNode?.closest?.('svg')).map((s: any) => s.outerHTML).join('\n')); };
  snap();
  for (let i = 0; i < presses; i++) {
    const can = [...doc.querySelectorAll(PRESS)].filter((e: any) => !e.disabled && !/play|stop|hear/i.test(`${e.id} ${e.textContent.slice(0, 12)}`)); if (!can.length) break;
    const e: any = can[Math.floor(rand() * can.length)], r = rand();
    if (e.tagName === 'SELECT') { e.selectedIndex = Math.floor(r * e.options.length); e.dispatchEvent(new win.Event('change', { bubbles: true })); } else e.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
    snap();
  }
  const errors = [...win.__errors]; win.happyDOM?.abort?.(); return { steps, errors };
}
