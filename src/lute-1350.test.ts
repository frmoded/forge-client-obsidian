// 2026-12-31-1350 (driver) - the lute fretboard is the instruments widget with `#locked&instrument=lute`: the page had it already (1157), so no page changes; the old page is retired and the two lessons and the widget note use the new line, at the old height.
// Each state of the old page (its kept copy) against the new line: the same frets, straight or in a zigzag, in every tuning system; the same words; the same sounds. The same picture, in real Chrome: scripts/dev/measure-merged-pages.mjs --only lute.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { RETIRED, pagePath } from '../scripts/dev/retired-pages.mjs';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), HTML = 'music_instruments/resources/html/', OLD = `${HTML}lute_fretboard.html`, NEW = `${HTML}instruments.html`, LINE = '#locked&instrument=lute';
const read = (f: string): string => fs.readFileSync(pagePath(path.join(VAULT, f)), 'utf8'), has = (f: string): boolean => fs.existsSync(path.join(VAULT, f)), LESSONS = ['music_instruments/the problem with frets.md', 'tuning/rule of eighteen.md'];
function open(page: string, hash = ''): any {
  const w: any = new Window({ url: `https://x.test/p.html${hash}`, settings: { disableJavaScriptEvaluation: true, disableCSSFileLoading: true } }), html = read(page), sounds: string[] = [], errors: unknown[] = [];
  const param = (note = false): any => ({ value: 0, setValueAtTime(v: number) { if (note) sounds.push(v.toFixed(3)); return this; }, linearRampToValueAtTime() { return this; }, exponentialRampToValueAtTime() { return this; }, setTargetAtTime() { return this; }, cancelScheduledValues() { return this; } });
  const node = (): any => ({ connect: (x: any) => x, disconnect() {}, start(t: number) { sounds.push(`at ${(t ?? 0).toFixed(3)} ${this.frequency?.value?.toFixed?.(3) ?? ''}`); }, stop() {}, frequency: param(), detune: param(), gain: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), pan: param(), playbackRate: param() });
  w.AudioContext = function () { return { currentTime: 0, sampleRate: 8000, state: 'running', destination: {}, resume: async () => {}, createOscillator: node, createGain: node, createBiquadFilter: node, createDynamicsCompressor: node, createStereoPanner: node, createBufferSource: node, createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }) }; };
  w.addEventListener('error', (e: any) => errors.push(e.error ?? e.message)); w.document.write(html.replace(/<script>[\s\S]*?<\/script>/g, '')); for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function('window', 'document', 'location', 'navigator', 'setTimeout', 'clearTimeout', 'AudioContext', 'requestAnimationFrame', 'getComputedStyle', m[1]!)(w, w.document, w.location, w.navigator, () => 0, () => 0, w.AudioContext, () => 0, w.getComputedStyle.bind(w));
  const $ = (q: string): any => w.document.querySelector(q), click = (q: any): void => { (typeof q === 'string' ? $(q) : q).dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
  return { w, $, all: (q: string): any[] => [...w.document.querySelectorAll(q)], click, sounds, errors, tune: (v: string): void => { $('#tuning').value = v; $('#tuning').dispatchEvent(new w.Event('change', { bubbles: true })); } };
}
const at = (course: number, fret: number): number => course * 13 + fret;          // the positions of the neck, in the order both pages draw them
/** Where each fret stands on each course, and what the page says and offers. */
const seen = (p: any): any => ({ frets: p.all('.wire-seg').map((e: any) => `${e.dataset.fret}/${e.dataset.string} ${e.getAttribute('x1')} ${e.style.transform}`), places: p.all('.pt').map((e: any) => e.style.transform), system: p.$('#tuning').value, systems: p.all('#tuning option').map((o: any) => [o.value, o.textContent]), buttons: ['#bT', '#bU', '#bD', '#bC'].map((q) => p.$(q).textContent) });
const held = (p: any): number[] => p.all('.pt').flatMap((e: any, i: number) => (e.getAttribute('aria-pressed') === 'true' ? [i] : []));

test('1350: the page and its widget note are gone; the lessons and the instruments note have the new line at the old height; one title for it', () => {
  assert.ok(RETIRED.includes(OLD)); assert.ok(!has(OLD)); const captions = JSON.parse(read('captions.json')); assert.ok(!(OLD in captions)); assert.equal(captions[`${NEW}#instrument=lute`]?.title, 'Lute fretboard');
  const notes = (fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }) as string[]).filter((f) => f.endsWith('.md')); assert.deepEqual(notes.filter((f) => /lute_fretboard|lute fretboard widget/.test(f + read(f))), []);
  for (const f of LESSONS) assert.ok(read(f).includes(`\`\`\`html-embed\n${NEW}${LINE}\n494\n\`\`\``), f); assert.ok(read('widgets/common/instruments widget.md').includes(`> [!example]- Lute fretboard\n> \`\`\`html-embed\n> ${NEW}${LINE}\n> 494\n`)); assert.match(read('widgets/all widgets.md'), /^There are 22 widgets \(counted 2026-12-31\)\.$/m);
});

test('1350: in every tuning system the frets stand where they stood, straight in two and a zigzag in three; the same words, the same sounds', () => {
  const old = open(OLD), now = open(NEW, LINE), looks = new Map<string, boolean>(); assert.equal(old.$('#tuning').value, 'roe'); const systems = old.all('#tuning option').map((o: any) => o.value); assert.deepEqual([...systems].sort(), ['equal', 'meantone', 'pythagorean', 'roe', 'well']);
  for (const s of systems) {
    for (const p of [old, now]) p.tune(s); const a = seen(old), b = seen(now); assert.ok(a.places.length === 78 && a.frets.length === 72, `${a.places.length} places, ${a.frets.length} pieces of fret`); assert.deepEqual(b, a, s);
    const byFret = new Map<string, Set<string>>(); for (const f of a.frets) { const [name, , move] = f.split(' '), n = name.split('/')[0]; byFret.set(n, (byFret.get(n) ?? new Set()).add(move)); } looks.set(s, [...byFret.values()].every((m) => m.size === 1));
    for (const play of ['#bT', '#bU', '#bD']) { for (const p of [old, now]) { p.click('#bC'); for (const [c, f] of [[0, 3], [1, 2], [5, 12]]) p.click(p.all('.pt')[at(c!, f!)]); p.sounds.length = 0; p.click(play); } assert.ok(old.sounds.length >= 20, `${old.sounds.length}`); assert.deepEqual(now.sounds, old.sounds, `${s} ${play}`); }
  }
  assert.deepEqual(Object.fromEntries(looks), { roe: true, equal: true, pythagorean: false, meantone: false, well: false }, 'one straight bar, or not'); assert.deepEqual([old.errors, now.errors], [[], []]);
});

test('1350: the one difference (the rule of 1163): a click holds the note, in every place that has it; the old page held the one place', () => {
  const old = open(OLD), now = open(NEW, LINE); for (const p of [old, now]) p.click(p.all('.pt')[at(3, 3)]); assert.deepEqual(held(old), [at(3, 3)]); assert.deepEqual(held(now), [at(1, 12), at(2, 7), at(3, 3)], 'C4');
});
