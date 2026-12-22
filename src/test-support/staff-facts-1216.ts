// 2026-12-19-1216 - what the staff pages draw, as numbers a test can pin before and after a change to the score block's staff base (step 1b-3 of the score widget).
// `regionsRemoved` is the page without its two shared blocks (the scale view and the circle staff), the call to the staff base written one way (`base()`, as `ciStaffBase()` was before 1216): what must NOT change when the blocks do.
// `staffTranscript` loads the page in happy-dom, runs its script, and records the staff's markup (every child with its attributes, the aria-label) at the first render and after every draw the page offers
// (the block's `drawStaff` with a scale that needs ledger lines above and below, and the circle core's `ciDrawSignature` for the 12 sectors x both spellings, with and without a label).
import crypto from 'node:crypto';
import { Window } from 'happy-dom';

export const sha256 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
const REGIONS = ['scale view', 'circle staff'];

/** The page with each shared block replaced by one marker line, and every call to the staff base written `base()`. */
export function regionsRemoved(html: string): string {
  let out = html;
  for (const name of REGIONS) {
    const a = out.indexOf(`  // ==== ${name} BEGIN`), e = out.indexOf(`  // ==== ${name} END`);
    if (a < 0) continue;
    out = out.slice(0, a) + `  // <${name} block removed>` + out.slice(out.indexOf('\n', e));
  }
  return out.replace(/\bciStaffBase\(\)/g, 'base()');
}
/** How many calls to the staff base the page makes outside its shared blocks (the old name or the new one). */
export const callSites = (html: string): number => (regionsRemoved(html).match(/\bbase\(\)/g) ?? []).length;

const NOTES = [{ l: 5, a: 0 }, { l: 6, a: 1 }, { l: 0, a: 0 }, { l: 2, a: -1 }, { l: 4, a: 2 }, { l: 6, a: -2 }, { l: 0, a: 0 }];   // spelled letters and accidentals, whatever the pitch says
const MIDIS = [45, 47, 60, 63, 66, 70, 93];                                                                                         // A2 up to A6: ledger lines below, above and none

/** The staff's markup after the page's first render and after each draw it offers. `null` entries are draws the page does not have. */
export function staffTranscript(html: string): { steps: string[]; errors: string[] } {
  const errors: string[] = []; const win: any = new Window({ url: 'http://localhost/' });
  win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  let seed = 7; win.__earRandom = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const m = /<script>([\s\S]*?)<\/script>/.exec(html); if (!m) throw new Error('no inline script');
  // the page's script is one closure: expose its two draws (the same line for every page, before and after a change)
  const tail = m[1].lastIndexOf('})();'); if (tail < 0) throw new Error('the page script does not end with })();');
  const script = m[1].slice(0, tail) + 'window.__draws = { drawStaff: typeof drawStaff === "function" ? drawStaff : null, ciDrawSignature: typeof ciDrawSignature === "function" ? ciDrawSignature : null, signature: typeof signature === "function" ? signature : null, sigWords: typeof sigWords === "function" ? sigWords : null, ciSignature: typeof ciSignature === "function" ? ciSignature : null, ciKeyWords: typeof ciKeyWords === "function" ? ciKeyWords : null, ciCountWords: typeof ciCountWords === "function" ? ciCountWords : null };\n' + m[1].slice(tail);
  win.document.write(html.replace(m[0], '')); win.eval(script);
  const staff = win.document.getElementById('staff'); if (!staff) throw new Error('no #staff');
  const dump = (): string => {
    const one = (n: any): string => `<${n.tagName.toLowerCase()} ${[...n.attributes].map((a: any) => `${a.name}=${a.value}`).join(' ')}>${n.children.length ? [...n.children].map(one).join('') : n.textContent}</>`;
    return `${staff.getAttribute('viewBox')}|${staff.getAttribute('aria-label')}|${[...staff.children].map(one).join('')}`;
  };
  const steps: string[] = ['first:' + dump()];
  const d = win.__draws;
  if (d.drawStaff) { d.drawStaff(NOTES, MIDIS); steps.push('drawStaff:' + dump()); d.drawStaff(NOTES.map((n, i) => (i === 3 ? { ...n, hidden: true } : i === 4 ? { ...n, ghost: true } : n)), MIDIS); steps.push('drawStaff hidden+ghost:' + dump()); }
  // 2026-12-22-1228: the circle staff view is the block's signature(sig, label): until then the circle core's ciDrawSignature(i, alt, label). Both are driven the same way (the default text is what the explorer says), so the transcripts are comparable across the change.
  const sigDraw = d.ciDrawSignature ?? (d.signature && d.ciSignature ? (i: number, alt: number, label?: string): void => {
    const sg = d.ciSignature(i, alt);
    d.signature(sg, label !== undefined ? label : 'Treble staff: the key signature of ' + d.ciKeyWords(i, alt) + ', ' + d.ciCountWords(i, alt) + (sg.length ? ': ' + d.sigWords(sg) : ''));
  } : null);
  if (sigDraw) {
    for (let i = 0; i < 12; i++) for (const alt of [0, 1]) { sigDraw(i, alt); steps.push(`sig ${i}/${alt}:` + dump()); }
    sigDraw(2, 0, 'a label'); steps.push('sig label:' + dump());
  }
  return { steps, errors };
}
export const transcriptSha = (html: string): string => sha256(JSON.stringify(staffTranscript(html).steps));
