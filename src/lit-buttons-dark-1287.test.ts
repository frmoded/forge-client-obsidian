// 2026-12-24-1287 - the Beat Box's lit buttons (Grid, Circle, the chosen instrument, the bank) in a dark app. Obsidian 1.16 no longer gives --text-highlight-bg a value of its own (it only reads it, if a theme sets it), so 1275's rule left --highlight out and the page kept its light gold under light words: 1.1 to 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { boxThemeCss } from './bench-frame-core.ts';

const BOX = fs.readFileSync(path.join(import.meta.dirname, '../assets/vaults/music-theory/music_instruments/resources/html/rhythm_box.html'), 'utf8');
const THEME: Record<string, string> = { '--background-primary': '#1e1e1e', '--text-normal': '#dadada', '--background-secondary': '#262626' };
type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
const lum = (c: Rgb): number => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
const ratio = (a: Rgb, b: Rgb): number => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };

test('1287.1 no highlight colour in the theme: the lit buttons get the page\'s own gold, mixed into the theme\'s background, and their words read at 4.5 to 1 or more', () => {
  const css = boxThemeCss(true, (n) => THEME[n] ?? ''), m = /--highlight: color-mix\(in srgb, (#[0-9a-fA-F]{6}) (\d+)%, var\(--paper\)\);/.exec(css);
  assert.ok(m, css); assert.match(BOX, new RegExp(`^ {4}--highlight: ${m![1]};`, 'm'), 'it is the page\'s own gold');
  const gold = hex(m![1]!), paper = hex(THEME['--background-primary']!), part = +m![2]! / 100, mixed = gold.map((v, i) => v * part + paper[i]! * (1 - part)) as Rgb;
  assert.ok(ratio(hex(THEME['--text-normal']!), mixed) >= 4.5, `the word: ${ratio(hex(THEME['--text-normal']!), mixed).toFixed(2)}`);
  assert.ok(ratio(paper, mixed) >= 1.8, `still seen as lit: ${ratio(paper, mixed).toFixed(2)}`);
});

test('1287.2 a theme that has the colour keeps 1275\'s rule, a light app keeps the page as it is, and a value that is no colour counts as none', () => {
  assert.match(boxThemeCss(true, (n) => (n === '--text-highlight-bg' ? 'rgba(255, 208, 0, 0.4)' : THEME[n] ?? '')), /--highlight: color-mix\(in srgb, rgba\(255, 208, 0, 0\.4\) 75%, var\(--paper\)\);/);
  assert.equal(boxThemeCss(false, () => ''), ''); assert.match(boxThemeCss(true, (n) => (n === '--text-highlight-bg' ? 'red; } body { display: none' : THEME[n] ?? '')), /--highlight: color-mix\(in srgb, #/);
});
