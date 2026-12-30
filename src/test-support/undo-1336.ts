// 2026-12-30-1336: the circle of fifths page (circle_of_fifths.html) is also the three exercises that build a ring: #exercise=inner_ring, middle_ring, outer_ring (scripts/dev/wheel-with-rings.mjs); src/wheel-rings-1336.test.ts
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const cut = (h: string, re: RegExp): [string, string] => { const m = re.exec(h); if (!m) throw new Error(`undo-1336: not found: ${String(re).slice(0, 60)}`); return [h.slice(0, m.index) + h.slice(m.index + m[0].length), m[0]]; };
const put = (h: string, before: string, text: string): string => { if (h.split(before).length !== 2) throw new Error(`undo-1336: not once: ${before.slice(0, 60)}`); return h.replace(before, () => text + before); };
const block = (n: string): RegExp => new RegExp(`  // ==== ${n} BEGIN[^\\n]*\\n[^]*?  // ==== ${n} END[^\\n]*\\n`);
/** The wheel with 1336 taken back, byte for byte (any other page, and the page without it, comes back as it is). */
export function undo1336(html: string): string {
  if (!html.includes('/* 1336: the three exercises that build a ring')) return html;
  let h = html, core: string, pick: string, page: string;
  [h] = cut(h, /  \/\* 1336: the three exercises that build a ring[^\n]*\n(?:[^\n]*:where\(\.\w+\)[^\n]*\n)+/); [h] = cut(h, /  :where\(\.building\) #notestrip span\.now \{ background: #1E5636; \}\n/);
  [h] = cut(h, /, BUILD = "";\n  var RING_HTML = \{\n[^]*?\n  if \(ASKS && Object[^\n]*/);
  h = h.replace('COUNTS = !!ASKS && ASKS[1] === "sharps_flats"\n', () => 'COUNTS = !!ASKS && ASKS[1] === "sharps_flats"; if (ASKS && !COUNTS) { document.querySelector(".wrap").textContent = "This wheel has one exercise to ask for: exercise=sharps_flats."; return; }\n');
  [h] = cut(h, /  if \(BUILD\) \{ document\.documentElement[^\n]*\/\/ 1336\n/); [h] = cut(h, /  \/\/ ---- 1336: the three exercises that build a ring, each whole[^]*?\n  if \(BUILD\) \{ staff\.remove\(\);[^\n]*\n/);
  [h] = cut(h, /  \/\/ ---- 1336: what the four exercises share[^\n]*\n/); [h, core] = cut(h, block('circle ring core')); [h, pick] = cut(h, block('circle ring pick')); [h, page] = cut(h, block('circle ring page'));
  h = put(h, '  // ==== signature counts core BEGIN', core + pick); h = h.replace(block('signature counts core'), (m) => m + page);
  for (const v of ['inner', 'middle', 'outer']) h = h.replace(`<option value="exercise=${v}_ring">Exercise: build the ${v} ring</option>`, '');
  return h;
}
