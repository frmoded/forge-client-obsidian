// 2026-12-24-1269: every drawing of a page, after every press of the seeded walk of staff-names-1251.ts: to show that a change of the score block's text changes no drawing.
import v8 from 'node:v8';
import vm from 'node:vm';
import { PRESS, openPage, rng } from './staff-names-1251.ts';

/** 2026-12-29-1324: a test that walks some 200 pages left their windows to the garbage collector, which let them pile up to 3 GB (half of what the memory guard allows a whole chunk of the suite). It is asked to collect after every EVERY walks. */
const EVERY = 6; let walks = 0;
v8.setFlagsFromString('--expose-gc'); const collect = vm.runInNewContext('gc') as () => void;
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
  const errors = [...win.__errors]; void win.happyDOM?.close?.(); if (++walks % EVERY === 0) collect(); return { steps, errors };
}
