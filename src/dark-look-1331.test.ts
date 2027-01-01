// 2026-12-30-1331 - every widget page follows light and dark: the 13 that had no dark look have one, added as one block of dark rules, so the light look cannot have changed. What the colours look like is measured in real Chrome (scripts/dev/measure-dark-1331.mjs).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { MARK, OWN, darkBlock, withDark } from '../scripts/dev/dark-style-1331.mjs';
import { themedWidgetHtml } from './widget-iframe-core.ts';
import { undoThrough } from './test-support/page-undo-registry.ts';
import { undo1331 } from './test-support/undo-1331.ts';
import { pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (f: string) => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), BEFORE = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'test-support/pages-before-1331-shas.json'), 'utf8')) as Record<string, string>;
const PAGES = fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html')).sort(), dark = (html: string) => /@media \(prefers-color-scheme:\s*dark\)/.test(html);

test('1331.1 every widget page of the vault has a dark look, by the media query', () => { assert.equal(PAGES.length, 21); assert.deepEqual(PAGES.filter((f) => !dark(read(f))), []); });
test('1331.2 the light look cannot have changed: without the block each of the 13 is, byte for byte, the page before (SHA-256), and the block holds dark rules only', () => {
  const THEN = Object.keys(OWN).filter((f) => BEFORE[f]); assert.equal(THEN.length, 13); assert.deepEqual(Object.keys(OWN).filter((f) => !BEFORE[f]), ['scales/resources/html/scale_build.html']);          // 1357: a page born with its dark look has no page before
  for (const f of THEN) {
    const now = read(f), back = undoThrough(now, '1331'); assert.notEqual(undo1331(now), now, f);          // 1335: what came after 1331 is taken back too
    assert.equal(crypto.createHash('sha256').update(back).digest('hex'), BEFORE[f], f); assert.ok(!dark(back), `${f}: CONTROL: it had none`);
    const block = darkBlock(f), inside = block.slice(block.indexOf('{') + 1, block.lastIndexOf('}')); assert.ok(block.startsWith(`${MARK}  @media (prefers-color-scheme: dark) {\n`), f); let deep = 0; for (const c of inside) { deep += c === '{' ? 1 : c === '}' ? -1 : 0; assert.ok(deep >= 0, `${f}: a rule stands outside the dark block`); } assert.equal(deep, 0, f); assert.ok(now.includes(block + '</style>'), f);
  }
});
test('1331.3 the generator of the block writes the page that is there, and twice is once', () => { for (const f of Object.keys(OWN)) { const now = read(f); assert.equal(withDark(now, f), now, f); assert.equal(withDark(undo1331(now), f), now, f); } assert.equal(withDark('<style>x</style>', 'other.html'), '<style>x</style>'); });
test('1331.4 inside Obsidian the look follows the app: the dark rules are on in the dark theme and off in the light one, whatever the system says', () => {
  for (const f of Object.keys(OWN)) { const html = read(f), on = themedWidgetHtml(html, true), off = themedWidgetHtml(html, false), rule = (h: string) => h.slice(h.indexOf(MARK) + MARK.length).split('{')[0]!; assert.doesNotMatch(on + off, /prefers-color-scheme/, f); assert.notEqual(rule(on), rule(off), f); }
});
test('1331.5 words that were too faint in the dark: the counts on the circle pages, the names on lit black keys of the two chord pages; one dark rule each, and without it the page is the one before (SHA-256)', () => {
  const others = Object.keys(BEFORE).filter((f) => !OWN[f]), rule = /^ +\.(?:seg text\.count|key\.black\.lit text) \{ fill: [^}]+\}   \/\* 1331: /m; assert.equal(others.length, 20);
  for (const f of others) { const now = read(f), back = undoThrough(now, '1331'), at = now.search(rule), before = now.slice(0, at); assert.equal(now.split(/\/\* 1331: /).length, 2, f); assert.equal(crypto.createHash('sha256').update(back).digest('hex'), BEFORE[f], f);
    const open = before.lastIndexOf('@media (prefers-color-scheme: dark)'), inside = before.slice(open); assert.ok(open > 0 && inside.split('{').length > inside.split('}').length, `${f}: the rule stands in the dark block`); }
});
