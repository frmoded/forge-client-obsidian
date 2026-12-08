// 2026-12-07-1126: compare the P3 innerHTML dumps of the build before and the build after: Verovio gives every element a random id on each engraving (and the references to them), so ids are numbered by order of first appearance before comparing; every other byte must be equal.
//   node scripts/dev/compare-p3-1126.mjs <dir before> <dir after>
import fs from 'node:fs';
import path from 'node:path';
const [a, b] = process.argv.slice(2).map((d) => JSON.parse(fs.readFileSync(path.join(d, 'p3.json'), 'utf8')));
const norm = (html) => {
  // every id Verovio drew (an id="..." value), wherever it is written again (href="#id", url(#id), the #id selectors of its <style>), is numbered by order of first appearance
  const ids = [...new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))];
  let out = html;
  ids.forEach((id, i) => { out = out.split(id).join(`ID${i}`); });
  return out;
};
let bad = 0;
for (const k of Object.keys(a)) {
  const x = norm(a[k]), y = norm(b[k] ?? '');
  const same = x === y;
  if (!same) bad++;
  console.log(`${same ? 'SAME   ' : 'DIFFERS'} ${k} (${x.length} bytes before, ${y.length} after)${/forge-scale-error/.test(x) ? '  <- an error block: fix the shape' : ''}`);
}
process.exit(bad ? 1 : 0);
