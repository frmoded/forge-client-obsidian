// 2026-12-29-1320a (goal e, stage e6): "New score from clipboard": the score on the clipboard (the score editor's "Copy as score", or typed by hand) becomes the next scores/score_NNN.md, a plain data note with the editor's own data; the engine's score_to_stream plays it.
// One note for the whole score, not one per bar: a melody bar cannot hold a note that is tied over a bar line, and the chords and the drums belong to the same bars. Pure: the clipboard, the vault and the notices are ports. Used by score-first.ts only, behind the profile's gate.
import { lnChord } from './chord-lane-core.mjs';
import type { LanePorts } from './lane-clipboard-core.ts';

export const SCORE_FROM_CLIPBOARD_COMMAND_ID = 'new-score-from-clipboard';
export const SCORE_FROM_CLIPBOARD_COMMAND_NAME = 'New score from clipboard';
export const SCORE_FOLDER = 'scores';

export interface ScoreEntry { rest?: true; pitch?: string | string[]; hits?: string[]; length: string; tie?: true; staff?: number; voice?: number }
export interface ScoreData { kind: 'score'; key: string; tempo_bpm: number; time: { n: number; d: number }; clef?: string | string[]; notes: ScoreEntry[]; drums?: ScoreEntry[]; chords?: ({ chord: string; beats: number } | { rest: true; beats: number })[] }
export type ScoreRead = { ok: true; score: ScoreData } | { ok: false; message: string };

const TIMES = ['2/2', '4/2', '2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8'], HITS = ['kick', 'snare', 'hihat'], CLEFS = ['treble', 'bass', 'alto', 'tenor'], MOST_BARS = 32;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const said = (v: unknown): string => JSON.stringify(v) ?? 'nothing';
/** A length in 64ths of a whole note, 0 when it is none. */
const length64 = (t: unknown): number => { const m = typeof t === 'string' ? /^(\d+)\/(\d+)$/.exec(t) : null, n = m && Number(m[2]) ? (64 * Number(m[1])) / Number(m[2]) : 0; return Number.isInteger(n) ? n : 0; };
const extra = (e: Record<string, unknown>, known: string[]): string | undefined => Object.keys(e).find((k) => !known.includes(k));

/** Which line of music an entry is on, and how long the longest line is. */
const line = (e: ScoreEntry): string => `${e.staff ?? 1} ${e.voice ?? 1}`;
const longest = (notes: ScoreEntry[]): number => { const all: Record<string, number> = {}; for (const e of notes) all[line(e)] = (all[line(e)] ?? 0) + length64(e.length); return Math.max(...Object.values(all)); };

/** The score in a clipboard's text: the json alone, a fenced json block, or a whole note that holds one. Strict: what is wrong is said in one plain sentence, nothing is repaired. */
export function readScore(text: string): ScoreRead {
  const no = (message: string): ScoreRead => ({ ok: false, message });
  let raw: unknown; try { raw = JSON.parse(/```json[ \t]*\r?\n([\s\S]*?)\r?\n```/.exec(text)?.[1] ?? text); } catch { return no('the text on the clipboard is not a score.'); }
  if (!isRecord(raw)) return no('the text on the clipboard is not a score.');
  if (raw.kind !== 'score') return no(raw.kind === 'chord_lane' ? 'this is a chord lane: use "New progression from clipboard".' : 'channels' in raw ? 'this is a drum bar: use "New bar from clipboard".' : 'the text on the clipboard is not a score.');
  const more = extra(raw, ['kind', 'key', 'tempo_bpm', 'time', 'clef', 'notes', 'drums', 'chords']); if (more) return no(`the score has a field that no score has: ${said(more)}.`);
  if (typeof raw.key !== 'string' || !/^[A-G][#b]? (major|minor)$/.test(raw.key)) return no(`the key must be a note and major or minor, such as "Gb major", not ${said(raw.key)}.`);
  const tempo = raw.tempo_bpm; if (typeof tempo !== 'number' || !(tempo >= 40 && tempo <= 240)) return no(`the tempo must be a number from 40 to 240, not ${said(tempo)}.`);
  const time = raw.time; if (!isRecord(time) || extra(time, ['n', 'd']) || !TIMES.includes(`${time.n}/${time.d}`)) return no(`the time must be one of ${TIMES.join(', ')}, not ${said(time)}.`);
  const bar = (64 * Number(time.n)) / Number(time.d);
  if ('clef' in raw && !(typeof raw.clef === 'string' ? CLEFS.includes(raw.clef) : Array.isArray(raw.clef) && raw.clef.length > 0 && raw.clef.length <= 4 && raw.clef.every((c) => CLEFS.includes(c as string)))) return no(`the clef must be ${CLEFS.slice(0, -1).join(', ')} or ${CLEFS.at(-1)}, or a list of them, one for each staff, not ${said(raw.clef)}.`);
  const row = (e: unknown, who: string, of: 'pitch' | 'hits'): number | string => {
    if (!isRecord(e)) return `${who} must say its ${of} and its length.`;
    const field = extra(e, ['rest', of, 'length', ...(of === 'pitch' ? ['tie', 'staff', 'voice'] : [])]); if (field) return `${who} has a field it cannot have: ${said(field)}.`;
    if ('staff' in e && ![1, 2, 3, 4].includes(e.staff as number)) return `${who}: the staff must be a number from 1 to 4, not ${said(e.staff)}.`;
    if ('voice' in e && e.voice !== 1 && e.voice !== 2) return `${who}: the voice must be 1 or 2, not ${said(e.voice)}.`;
    const len = length64(e.length); if (!len) return `${who}: the length must be a part of a whole note, such as "1/4" or "3/8", not ${said(e.length)}.`;
    if ('rest' in e) return e.rest === true && !(of in e) && !('tie' in e) ? len : `${who} is a rest or it is not: write "rest": true and a length.`;
    const list = Array.isArray(e[of]) ? e[of] as unknown[] : of === 'pitch' ? [e[of]] : [];
    if (of === 'hits') return list.length && list.every((h, i) => HITS.includes(h as string) && list.indexOf(h) === i) ? len : `${who}: the hits must be kick, snare or hihat, each once, not ${said(e.hits)}.`;
    if (!list.length || !list.every((p) => typeof p === 'string' && /^[A-G](##|bb|#|b|)[1-7]$/.test(p))) return `${who}: the pitch must be a letter, # or b, and an octave, such as "F#4", not ${said(e.pitch)}.`;
    return !('tie' in e) || e.tie === true ? len : `${who}: a tie is written "tie": true.`;
  };
  const sum = (list: unknown, name: string, of: 'pitch' | 'hits'): number | string => { if (!Array.isArray(list) || !list.length) return `the score has no ${name === 'Note' ? 'notes' : 'drums'} in its list.`; let all = 0; for (const [i, e] of list.entries()) { const n = row(e, `${name} ${i + 1}`, of); if (typeof n === 'string') return n; all += n; } return all; };
  const read = sum(raw.notes, 'Note', 'pitch'); if (typeof read === 'string') return no(read);
  const tune = raw.notes as ScoreEntry[], notes = longest(tune), wrong = tune.findIndex((e, i) => { const next = tune.slice(i + 1).find((q) => line(q) === line(e)); return e.tie && ![e.pitch].flat().some((p) => [next?.pitch].flat().includes(p)); }); if (wrong >= 0) return no(`Note ${wrong + 1} is tied, but the next one has none of its pitches.`);
  if (Math.ceil(notes / bar) > MOST_BARS) return no(`the score is longer than ${MOST_BARS} bars.`);
  const end = Math.ceil(notes / bar) * bar;
  if ('drums' in raw) { const drums = sum(raw.drums, 'Drum entry', 'hits'); if (typeof drums === 'string') return no(drums); if (drums > end) return no('the drums go on after the last bar.'); }
  if ('chords' in raw) {
    if (!Array.isArray(raw.chords) || !raw.chords.length) return no('the score has no chords in its list.'); let at = 0;
    for (const [i, c] of raw.chords.entries()) {
      const who = `Chord ${i + 1}`; if (!isRecord(c) || extra(c, ['rest', 'chord', 'beats']) || 'rest' in c && (c.rest !== true || 'chord' in c)) return no(`${who} must say its chord and its beats.`);
      if (typeof c.beats !== 'number' || !(c.beats > 0) || c.beats % 0.5) return no(`${who} must last a number of beats, such as 4 or 1.5, not ${said(c.beats)}.`);
      if (c.rest !== true) { if (typeof c.chord !== 'string' || !lnChord(c.chord)) return no(`${who} is ${said(c.chord)}, and a score holds triads only, such as C, F#m, Bdim or Caug.`); if (at >= end) return no(`${who} stands after the last bar.`); }
      at += 16 * c.beats;
    }
  }
  return { ok: true, score: raw as unknown as ScoreData };
}

/** One past the highest score_NNN there is. */
export function nextScoreName(existing: Iterable<string>): string {
  let max = 0; for (const name of existing) max = Math.max(max, Number(/^score_(\d+)$/.exec(name)?.[1] ?? 0));
  return `score_${String(max + 1).padStart(3, '0')}`;
}
/** The data as the editor writes it: one entry a line. */
export function scoreJson(s: ScoreData): string {
  const rows = (name: string, list: unknown[]): string => `  "${name}": [\n${list.map((e) => `    ${JSON.stringify(e)}`).join(',\n')}\n  ]`;
  return `{\n  "kind": "score",\n  "key": ${JSON.stringify(s.key)},\n  "tempo_bpm": ${s.tempo_bpm},\n  "time": ${JSON.stringify(s.time)},\n${s.clef === undefined ? '' : `  "clef": ${JSON.stringify(s.clef)},\n`}${[rows('notes', s.notes), ...(s.drums ? [rows('drums', s.drums)] : []), ...(s.chords ? [rows('chords', s.chords)] : [])].join(',\n')}\n}`;
}
/** The note: plain data, as a bar's and a lane's note are. `score: true` is what the sentence "Make a score of [[score_001]]." reads (lane-sentence-core.ts). */
export function scoreNote(name: string, s: ScoreData): string {
  const bars = Math.ceil(longest(s.notes) / ((64 * s.time.n) / s.time.d)), key = s.key.replace(/^([A-G])#/, '$1♯').replace(/^([A-G])b/, '$1♭'), staves = Math.max([s.clef ?? []].flat().length, ...s.notes.map((e) => e.staff ?? 1)), has = [staves > 1 && `${staves} staves`, s.chords && 'chords', s.drums && 'drums'].filter(Boolean), also = has.length > 2 ? `${has.slice(0, -1).join(', ')} and ${has.at(-1)}` : has.join(' and ');
  return ['---', 'type: data', 'content_type: json', 'score: true', `description: ${JSON.stringify(`${name} — ${bars} bar${bars === 1 ? '' : 's'} in ${key}, ${s.time.n}/${s.time.d}, tempo ${s.tempo_bpm}${also ? `, with ${also}` : ''}.`)}`, '---', '', '```json', scoreJson(s), '```', ''].join('\n');
}

/** The clipboard's score as the next note, opened; its path, or null when nothing was made (one notice says why). */
export async function newScoreFromClipboard<F>(ports: LanePorts<F>): Promise<string | null> {
  const no = (why: string): null => { ports.notify(`No new score: ${why}`); return null; };
  const failed = (what: string, e: unknown): null => { console.error('newScoreFromClipboard failed', e); return no(`${what}: ${(e as Error)?.message ?? e}`); };
  let text: string; try { text = await ports.read(); } catch (e) { return failed('the clipboard could not be read', e); }
  if (text.trim() === '') return no('the clipboard is empty.');
  const got = readScore(text); if (got.ok === false) return no(got.message);
  try {
    await ports.ensureFolder(); const taken = ports.names();
    for (let i = 0; i < 3; i++) {
      const name = nextScoreName(taken), path = `${SCORE_FOLDER}/${name}.md`; let file: F;
      try { file = await ports.create(path, scoreNote(name, got.score)); } catch (e) { if (!ports.isAlreadyExists(e)) throw e; taken.push(name); continue; }          // taken in the same instant: the next number
      try { await ports.open(file); } catch (e) { console.error('newScoreFromClipboard: open failed', e); ports.notify(`${path} was made, but it could not be opened: ${(e as Error)?.message ?? e}`); }
      return path;
    }
    return no('its name kept being taken. Try again.');
  } catch (e) { return failed('it could not be made', e); }
}
