// 2026-12-09-1132 (driver R2: "caption below the item ... see attached image where caption is in the widgets"; style guide 24 extended) - NO file of the music-theory library carries a caption of its own: no gadget .html has the baked block
// (`<!-- caption BEGIN -->` ... `.fig-cap`), no .svg has caption rows; captions.json (key = the vault path of the file) is the one place the text lives, and the PAGE draws it under the item (the plugin, figure-caption-core.ts; the site, convert.mjs).
// This REVERSES the decision of 2026-11-19 ("the caption lives inside the figure"), 1129 and 1131 (src/captions-inside-figure.test.ts pinned it; its file-state tests now say the opposite).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { applyCaptionsTo, readCaptions } from '../scripts/dev/apply-captions.mjs';
import { applyCaption, applyGadgetCaption, applySvgCaption, gadgetCaptionOf, svgCaptionOf } from '../scripts/dev/caption-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUNDLE = path.join(ROOT, 'assets/vaults/music-theory');
const LIVE = path.join(os.homedir(), 'projects/music-theory');
const walk = (dir: string, out: string[] = []): string[] => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) { if (e.name !== '.obsidian' && e.name !== '.git') walk(f, out); } else out.push(f); } return out; };
const figures = (root: string): string[] => walk(root).filter((f) => /\/resources\/(html\/[^/]+\.html|images\/[^/]+\.svg)$/.test(f) || /\/resources\/html\/.*\.html$/.test(f) || /\.svg$/.test(f));

for (const [name, root] of [['the bundled library', BUNDLE], ['the live vault', LIVE]] as const) {
  test(`${name}: no gadget .html and no .svg carries a baked caption (nothing is drawn inside a frame or a picture)`, { skip: !fs.existsSync(root) && 'vault not checked out here' }, () => {
    const files = figures(root); assert.ok(files.length > 40, `${files.length} figure files found`);
    const baked = files.filter((f) => { const t = fs.readFileSync(f, 'utf8'); return t.includes('<!-- caption BEGIN -->') || /class="fig-cap"/.test(t); }).map((f) => path.relative(root, f));
    assert.deepEqual(baked, [], 'files that still carry a caption of their own');
    for (const f of files) { const t = fs.readFileSync(f, 'utf8'); const c = f.endsWith('.svg') ? svgCaptionOf(t) : gadgetCaptionOf(t); assert.equal(c, null, f); }
  });
}

test('applyCaption (what the generators and apply-captions.mjs call) returns the file WITHOUT a caption, whatever caption it is given: a baked gadget and a baked .svg are taken out, a clean file is returned byte for byte', () => {
  const cap = { title: 'T', line: 'L' };
  const gadget = '<html><body><p>x</p><script>1</script></body></html>\n'; const baked = applyGadgetCaption(gadget, cap); assert.ok(baked.includes('fig-cap'));
  assert.equal(applyCaption('g.html', baked, cap), gadget); assert.equal(applyCaption('g.html', gadget, cap), gadget); assert.equal(applyCaption('g.html', gadget, null), gadget);
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><g/></svg>\n'; const bakedSvg = applySvgCaption(svg, cap); assert.ok(bakedSvg.includes('caption BEGIN'));
  assert.equal(applyCaption('f.svg', bakedSvg, cap), svg, 'the picture\'s own viewBox, width and height come back'); assert.equal(applyCaption('f.svg', svg, cap), svg);
});

test('applyCaptionsTo takes a baked caption out of every listed .html and .svg, leaves images alone, and --check names what still carries one', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap1132-')); process.on('exit', () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* the system cleans the temp dir */ } });
  fs.mkdirSync(path.join(tmp, 'a/resources/html'), { recursive: true }); fs.mkdirSync(path.join(tmp, 'a/resources/images'), { recursive: true });
  const clean = '<html><body><p>x</p><script>1</script></body></html>\n'; fs.writeFileSync(path.join(tmp, 'a/resources/html/g.html'), applyGadgetCaption(clean, { title: 'T', line: 'L' }));
  fs.writeFileSync(path.join(tmp, 'a/resources/images/p.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]));
  fs.writeFileSync(path.join(tmp, 'captions.json'), JSON.stringify({ 'a/resources/html/g.html': { title: 'T', line: 'L' }, 'a/resources/images/p.jpg': { title: 'P', line: 'Q' } }));
  const check = applyCaptionsTo(tmp, { check: true }); assert.deepEqual(check.changed, ['a/resources/html/g.html']); assert.deepEqual(check.missing, []);
  const done = applyCaptionsTo(tmp); assert.deepEqual(done.changed, ['a/resources/html/g.html']); assert.equal(fs.readFileSync(path.join(tmp, 'a/resources/html/g.html'), 'utf8'), clean);
  assert.deepEqual(applyCaptionsTo(tmp, { check: true }).changed, [], 'idempotent'); assert.deepEqual([...fs.readFileSync(path.join(tmp, 'a/resources/images/p.jpg'))], [0xff, 0xd8, 0xff, 0xe0, 0x00], 'an image is never rewritten');
});

for (const [name, root] of [['the bundled library', BUNDLE], ['the live vault', LIVE]] as const) {
  test(`${name}: captions.json names a file that exists for every entry, carries the two history pictures' captions (driver, 1132), and every html/svg entry's file is clean`, { skip: !fs.existsSync(root) && 'vault not checked out here' }, () => {
    const caps = readCaptions(root);
    for (const k of Object.keys(caps)) assert.ok(fs.existsSync(path.join(root, k.split('#')[0]!)), `${k} is in captions.json but not on disk`);          // 1318: a page may stand with settings
    assert.deepEqual(caps['circle_of_fifths/resources/images/coltrane_circle.jpg'], { title: "Coltrane's circle of fifths", line: "Hand-drawn, as it circulates, with the American Jazz Music Society's mark in the corner" });
    assert.deepEqual(caps['circle_of_fifths/resources/images/diletsky_circle.jpg'], { title: "Diletsky's circle of fifths", line: 'Idea grammatikii musikiyskoy, Moscow, 1679 (Wikimedia Commons, public domain)' });
    assert.deepEqual(applyCaptionsTo(root, { check: true }).changed, []);
  });
}
