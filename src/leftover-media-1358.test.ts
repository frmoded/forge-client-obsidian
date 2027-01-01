// 2026-12-31-1358 (driver: delete the leftover pictures and sounds of the theory vault) - no picture and no sound of the vault is a leftover: each is named by a note. The 35 of 1348's list are gone, with their captions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const VAULT = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), FILES = (fs.readdirSync(VAULT, { recursive: true, encoding: 'utf8' }) as string[]).filter((f) => !f.split('/').some((p) => p.startsWith('.')) && fs.statSync(path.join(VAULT, f)).isFile());
const MEDIA = FILES.filter((f) => /\.(svg|png|jpe?g|gif|webp|mp3|wav|ogg|m4a|mp4|webm)$/i.test(f)), NOTES = FILES.filter((f) => f.endsWith('.md')), read = (f: string): string => fs.readFileSync(path.join(VAULT, f), 'utf8');
const inDir = (dir: string, names: string): string[] => names.split(' ').map((n) => `${dir}/${n}`);
const GONE = [...inDir('chord/construction/resources/images', 'c_major_triad.svg'), ...inDir('notes/resources/audio', 'enharmonic.mp3 fifths_g4.mp3 fifths_together.mp3 semitone.mp3 ugly_c4.mp3 ugly_db4.mp3 ugly_together.mp3'),
  ...inDir('notes/resources/images', 'accidental.svg enharmonic.svg fifths_combined.svg fifths_score.svg guitar_fretboard.svg nice_combined.svg nice_score.svg nice_wave.svg note_name.svg piano_note_names.svg pitch_keyboard.svg semitone_score.svg ugly_score.svg'),
  ...inDir('percussion/notation/resources/images', 'rhythm_beat_eighths.svg rhythm_beat_quarters.svg rhythm_note_32nd.svg rhythm_note_64th.svg rhythm_note_breve.svg rhythm_note_dot.svg rhythm_note_doubledot.svg rhythm_note_half.svg rhythm_note_sixteenth.svg rhythm_note_tie.svg rhythm_note_whole.svg'),
  ...inDir('scales/resources/images', 'c_major_scale.svg f_major_scale.svg g_major_scale.svg')];
/** The pictures and sounds a note names: `![[path/name.svg]]`, `[[name.mp3]]`, a path in a code block. */
const named = (text: string): Set<string> => new Set([...text.matchAll(/[\w .()-]+\.(?:svg|png|jpe?g|gif|webp|mp3|wav|ogg|m4a|mp4|webm)\b/gi)].map((m) => m[0].trim()));

test('1358: the 35 leftover pictures and sounds are gone, and so are their captions', () => {
  assert.equal(GONE.length, 35); assert.deepEqual(GONE.filter((f) => FILES.includes(f)), []);
  const captions = Object.keys(JSON.parse(read('captions.json'))); assert.ok(captions.length >= 20, `${captions.length}`); assert.deepEqual(GONE.filter((f) => captions.includes(f)), []);
});
test('1358: every picture and every sound of the vault is named by a note', () => {
  const all = new Set(NOTES.flatMap((f) => [...named(read(f))])); assert.ok(MEDIA.length >= 15, `${MEDIA.length} pictures and sounds`); assert.ok(all.size >= 15, `${all.size} names`);
  assert.deepEqual(MEDIA.filter((f) => !all.has(path.basename(f))), [], 'a picture or sound no note names');
});
test('1358: no note embeds a picture or a sound that is not there', () => {
  const there = new Set(MEDIA.map((f) => path.basename(f))), asked = NOTES.flatMap((f) => [...read(f).matchAll(/!\[\[([^\]|#]+\.(?:svg|png|jpe?g|mp3|wav))(?:[|#][^\]]*)?\]\]/gi)].map((m) => `${f}: ${m[1]}`)); assert.ok(asked.length >= 15, `${asked.length}`);
  assert.deepEqual(asked.filter((a) => !there.has(path.basename(a.split(': ')[1]!))), []);
});
