// 2026-12-24-1283: the engraved score takes the theme's text colour in a dark app, and only there. What Chrome paints (the contrast, the lit note, the light theme pixel for pixel) is scripts/dev/measure-dark-score-1283.ts; this holds what the rule stands on.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const read = (f: string): string => fs.readFileSync(path.join(import.meta.dirname, '..', f), 'utf8'), CSS = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ on: m[1]!.trim(), says: m[2]!.trim().replace(/\s+/g, ' ') }));

test('1283.1 one rule gives the engraved score the theme\'s text colour, for the dark theme alone, with no colour of its own', () => {
  const mine = rules.filter((r) => /\.forge-output-score svg$/.test(r.on) && /(^|[ ;])(color|fill):/.test(r.says));
  assert.deepEqual(mine, [{ on: '.theme-dark .forge-output-score svg', says: 'color: var(--text-normal); fill: currentColor;' }]);
});

test('1283.2 every score the plugin engraves for a tab or the panel stands in that wrapper, and the row of buttons does not', () => {
  const src = read('src/music-edition.full.ts'); assert.equal(src.split('parseSvgMarkup(svg, new DOMParser())').length, 2, 'one place puts an engraving on the page');
  assert.match(src, /const scoreWrap = host\.createDiv\(\{ cls: 'forge-output-score' \}\);\s*scoreWrap\.append\(\.\.\.parseSvgMarkup\(svg, new DOMParser\(\)\)\);/);
  assert.doesNotMatch(src, /scoreWrap\.create(Div|El|Span)\(/, 'nothing else is put into it');
});

test('1283.3 the lit note and the pinned or pointed-at ones say their colour on the note and all that is in it, so the colour of the whole score does not reach them', () => {
  for (const on of ['.forge-output-score .note.is-playing *', '.forge-rhythm-score-host g.note.forge-artifact-hot *', '.forge-phrase-view .forge-rhythm-score-host g.measure.forge-artifact-pinned *']) assert.ok(rules.some((r) => r.on.split(/,\s*/).includes(on) && /(^|; ?)fill: (#|var\()/.test(r.says)), on);
});
