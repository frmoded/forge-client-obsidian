// 2026-12-19-1217 - what the two triad pages draw on their staff when a learner uses them, as strings a test can pin before and after a change to the score block's heads (step 1b-4 of the score widget).
// `builderWalk` plays the triad builder in happy-dom (a new triad, each slot with several letters and every sharp or flat button, then Check until the attempts run out, a second triad); `keyWalk` plays triads of a key
// (every chord tapped by a click and by the keyboard, every answer button, three new keys). Every step records the staff's markup (every child with its attributes in order, the aria-label) and the hit areas' boxes as attributes.
import crypto from 'node:crypto';
import { Window } from 'happy-dom';

export const sha = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
function open(html: string): any {
  const win: any = new Window({ url: 'http://localhost/' }); let seed = 11; win.__earRandom = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  win.console.error = (...a: unknown[]) => { (win.__errors ??= []).push(a.map(String).join(' ')); };
  const m = /<script>([\s\S]*?)<\/script>/.exec(html); if (!m) throw new Error('no inline script');
  win.document.write(html.replace(m[0], '')); win.eval(m[1]); return win;
}
const dumper = (win: any) => {
  const staff = win.document.getElementById('staff');
  const one = (n: any): string => `<${n.tagName.toLowerCase()} ${[...n.attributes].map((a: any) => `${a.name}=${a.value}`).join(' ')}>${n.children.length ? [...n.children].map(one).join('') : n.textContent}</>`;
  return (): string => `${staff.getAttribute('viewBox')}|${staff.getAttribute('aria-label')}|${[...staff.children].map(one).join('')}`;
};
const click = (win: any, el: any): void => { el.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };

export function builderWalk(html: string): { steps: string[]; errors: string[] } {
  const win = open(html), doc = win.document, dump = dumper(win), steps: string[] = ['first:' + dump()];
  const all = (sel: string): any[] => [...doc.querySelectorAll(sel)];
  click(win, doc.getElementById('next')); steps.push('new:' + dump());
  all('#slots button').forEach((slot, s) => {
    click(win, slot);
    for (const l of [0, 2, 4, 6]) { click(win, all('#letters button')[l]); steps.push(`slot ${s} letter ${l}:` + dump());
      all('#accs button').forEach((acc, a) => { click(win, acc); steps.push(`slot ${s} letter ${l} acc ${a}:` + dump()); }); }
  });
  for (let i = 0; i < 4; i++) { click(win, doc.getElementById('check')); steps.push(`check ${i}:` + dump()); }
  click(win, doc.getElementById('next')); steps.push('new 2:' + dump());
  all('#slots button').forEach((slot, s) => { click(win, slot); click(win, all('#letters button')[(s * 2 + 1) % 7]); steps.push(`second triad slot ${s}:` + dump()); });
  for (let i = 0; i < 4; i++) { click(win, doc.getElementById('check')); steps.push(`second check ${i}:` + dump()); }
  // a solved triad: the seeded first question is C minor (C, E flat, G): build it, so the `right` look of the heads is on record too
  const w2 = open(html), d2 = w2.document, dump2 = dumper(w2), all2 = (sel: string): any[] => [...d2.querySelectorAll(sel)];
  click(w2, d2.getElementById('next')); steps.push('solve new:' + dump2());
  [[0, 0, -1], [1, 2, 1], [2, 4, -1]].forEach(([s, l, acc]) => { click(w2, all2('#slots button')[s]); click(w2, all2('#letters button')[l]); if (acc >= 0) click(w2, all2('#accs button')[acc]); steps.push(`solve slot ${s}:` + dump2()); });
  click(w2, d2.getElementById('check')); steps.push('solved:' + dump2() + '|' + d2.getElementById('sr').textContent);
  return { steps, errors: [...(win.__errors ?? []), ...(w2.__errors ?? [])] };
}
export function keyWalk(html: string): { steps: string[]; errors: string[] } {
  const win = open(html), doc = win.document, dump = dumper(win), steps: string[] = ['first:' + dump()];
  const all = (sel: string): any[] => [...doc.querySelectorAll(sel)];
  for (let k = 0; k < 4; k++) {
    click(win, doc.getElementById('next')); steps.push(`key ${k}:` + dump());
    for (let d = 1; d <= 7; d++) { const g = all('g.chord').find((x) => x.getAttribute('data-degree') === String(d)); if (!g) continue;
      click(win, g); steps.push(`key ${k} chord ${d}:` + dump());
      all('#answers button').forEach((b, i) => { click(win, b); steps.push(`key ${k} chord ${d} answer ${i}:` + dump()); }); }
    const g1 = all('g.chord')[0]; if (g1) { g1.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); steps.push(`key ${k} enter:` + dump()); }
  }
  return { steps, errors: win.__errors ?? [] };
}
export const walkSha = (steps: string[]): string => sha(JSON.stringify(steps)).slice(0, 16);
