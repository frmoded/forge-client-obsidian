// 2026-12-24-1288 (goal e, stage e1) - the scores that the engraver is compared with Verovio on: the words of the embed line (score_show.html#locked&…), and the same score as MusicXML, made from what the page's own reader says (so both draw the same bars, ties and beams).
/** [name, the words after #locked&] */
export const CASES = [
  ['the five lengths', 'notes=C5:1/1,G4:1/2,A4,F4:1/4,G4,A4,B4,E4:1/8,r,F4,r,G4,r,D5,r,E4:1/16,r,r:1/8,D5:1/16,r,r:1/8,r:1/2'],
  ['the five rests', 'notes=r:1/1,r:1/2,r:1/4,r:1/8,r:1/16,C5:1/16'],
  ['dotted notes', 'notes=G4:3/4,C5:1/4,F4:3/8,A4:1/8,C5:3/8,E5:1/8'],
  ['dotted rests', 'notes=r:3/8,G4:1/8,r:3/16,G4:1/16,r:1/4'],
  ['a dotted rhythm', 'notes=E4:3/16,F4:1/16,G4:3/16,A4:1/16,C5:3/16,B4:1/16,A4:3/16,G4:1/16'],
  ['short before dotted', 'notes=E4:1/16,F4:3/16,G4:1/16,A4:3/16,C5:1/2'],
  ['quarters up the staff', 'notes=C4:1/4,D4,E4,F4,G4,A4,B4,C5,D5,E5,F5,G5'],
  ['far ledger lines', 'notes=A3:1/4,G3,A5,C6,A3:1/8,r,C6,r,G3:1/16,r,r:1/8,D6:1/16,r,r:1/8'],
  ['flags', 'notes=E4:1/8,r,B4,r,D5,r,G4,r'],
  ['sixteenth flags', 'time=2/4&notes=E4:1/16,r,r:1/8,D5:1/16,r,r:1/8'],
  ['4/4, eighths going up', 'notes=C4:1/8,D4,E4,F4,G4,A4,B4,C5'],
  ['4/4, eighths going down', 'notes=G5:1/8,F5,E5,D5,C5,B4,A4,G4'],
  ['4/4, one note repeated', 'notes=G4:1/8,G4,G4,G4,D5,D5,D5,D5'],
  ['4/4, leaps', 'notes=E4:1/8,C5,E4,C5,C5,E5,C5,E5'],
  ['4/4, sixteenths', 'notes=C4:1/16,D4,E4,F4,G4,A4,B4,C5,D5,C5,B4,A4,G4,F4,E4,D4'],
  ['4/4, eighth and two sixteenths', 'notes=E4:1/8,F4:1/16,G4,A4:1/8,G4:1/16,F4,C5,D5,E5:1/8,D5:1/16,C5,B4:1/8'],
  ['4/4, eighths by twos and threes', 'notes=E4:1/8,F4,r:1/4,G4:1/8,A4,B4,r'],
  ['3/4, a waltz', 'time=3/4&key=G&notes=D5:1/4,G4:1/8,A4,B4,C5,D5:1/4,G4,G4'],
  ['3/4, six eighths', 'time=3/4&notes=E4:1/8,F4,G4,A4,G4,F4,E4:3/4'],
  ['2/4', 'time=2/4&key=F&notes=F4:1/8,A4,C5,A4,F4:1/2'],
  ['6/8, two threes', 'time=6/8&key=D&notes=D4:1/8,F#4,A4,D5,A4,F#4,D4:3/4'],
  ['6/8, quarter and eighth', 'time=6/8&notes=E4:1/4,F4:1/8,G4:1/4,A4:1/8,C5:3/8,r:3/8'],
  ['3/8', 'time=3/8&notes=E5:1/16,D5,E5,D5,E5,B4,A4:3/8'],
  ['9/8', 'time=9/8&notes=G4:1/8,A4,B4,A4,B4,C5,D5:3/8'],
  ['12/8', 'time=12/8&key=Bb&notes=F4:1/4,Bb4:1/8,D5:1/4,Bb4:1/8,F4:3/8,r:3/8'],
  ['2/2', 'time=2/2&notes=C5:1/2,A4,G4:1/1'],
  ['a tie in the bar', 'notes=G4~:1/4,G4:1/8,A4,C5~:3/8,C5:1/8'],
  ['a tie over the bar line', 'notes=E4:1/2,G4~:1/2,G4:1/4,E4,D5~:1/2,D5:1/1'],
  ['a chord tied', 'notes=C4+E4+G4~:1/2,C4+E4+G4:1/2,A4+C5+E5~:3/4,A4+C5+E5:1/4'],
  ['chords of every length', 'notes=C4+E4+G4:1/1,F4+A4+C5:1/2,G4+B4+D5:1/4,A4+C5+E5:1/8,C5+E5+G5'],
  ['chords with a second', 'notes=C4+D4:1/4,C5+D5,E4+F4+A4,G4+A4+C5'],
  ['signs in the bar', 'notes=F#4:1/4,F4,F#4,F#4,Bb4,B4,C#5,Bb4'],
  ['key of A, naturals', 'key=A&notes=C#5:1/4,C5,G#4,G4,F#4:1/2,F4'],
  ['key of G flat', 'key=Gb&notes=Gb4:1/4,Cb5,C5,Bbb4,Db5:1/1'],
  ['key of C sharp, double sharp', 'key=C#&notes=C#5:1/4,F##4,G#4,B#4,E#5:1/2,C#5'],
  ['a chord with signs', 'notes=F#4+A#4+C#5:1/2,Bb4+D5+F5,Eb4+Gb4+Bb4:1/1'],
  ['over the bar line, cut by the reader', 'time=3/4&notes=C5:1/2,A4:1/2,F4:1/2'],
  ['a tune of four bars', 'key=D&notes=F#4:1/4,F#4,G4,A4,A4,G4,F#4,E4,D4,D4,E4,F#4,F#4:3/8,E4:1/8,E4:1/2'],
  // 2026-12-28-1316: the last five LilyPond pictures, and what they brought: a 32nd and a 64th, a second dot, a breve, notes under F3
  ['1316, pitch class', 'notes=C3,C4,C5'], ['1316, down to C2', 'notes=E3:1/4,D3,B2,A2,G2:1/8,r,F2:1/16,r,r:1/8,E2:1/2,D2:1/1,C2:1/1'],
  ['1316, a 32nd', 'notes=C4:1/32'], ['1316, a 64th', 'notes=C4:1/64'], ['1316, a breve', 'time=4/2&notes=C4:2/1'], ['1316, a double dot', 'notes=C4:7/16'],
  ['1316, short flags up', 'time=2/4&notes=E4:1/32,r,r:1/16,A4:1/64,r,r:1/32,r:1/16,F4+A4:1/32,r,r:1/16,r:1/8'], ['1316, short flags down', 'time=2/4&notes=B4:1/32,r,r:1/16,E5:1/64,r,r:1/32,r:1/16,C6:1/32,r,r:1/16,D5:1/32,r,r:1/16'],
  ['1316, 32nds under a beam', 'time=2/4&notes=C4:1/32,D4,E4,F4,G4,A4,B4,C5,G5,F5,E5,D5,C5,B4,A4,G4'], ['1316, 64ths under a beam', 'time=2/4&notes=F4:1/64,F4,F4,F4,F4,F4,F4,F4,F4:1/8,D5:1/64,D5,D5,D5,D5:1/16,D5:1/8'],
  ['1316, short ones among longer', 'time=2/4&notes=E4:1/8,F4:1/32,G4,F4:1/16,C5:3/32,B4:1/32,A4:1/8'], ['1316, double dots', 'notes=G4:7/16,A4:1/16,C5:7/32,B4:1/32,A4:1/4'], ['1316, a half with two dots', 'notes=B4:7/8,C5:1/8,F4+A4+C5:7/8,r:1/8'],
];
const TYPE = { 32: 'whole', 16: 'half', 8: 'quarter', 4: 'eighth', 2: '16th', 64: 'breve', 1: '32nd', 0.5: '64th' }, DOTS = (len) => (len % 7 ? (2 * len) % 3 ? 0 : 1 : 2), PLAIN = (len) => [len, len / 1.5, len / 1.75][DOTS(len)], BEAMS = (len) => ({ 4: 1, 2: 2, 1: 3, 0.5: 4 })[PLAIN(len)], SIGN = { 0: 'natural', 1: 'sharp', '-1': 'flat', 2: 'double-sharp', '-2': 'flat-flat' };
/** The score as MusicXML; `beams(bar, time)` is the page's own srBeams, `signs[i]` the pitches (midi) of entry i that show a sign. */
export function musicXml(score, beams, signs) {
  let n = -1, held = [];
  return `<?xml version="1.0"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name></part-name></score-part></part-list><part id="P1">${score.bars.map((bar, b) => {
    const marks = bar.map(() => []);
    for (const run of beams(bar, score.time)) run.forEach((i, k) => {
      marks[i].push(k === 0 ? 'begin' : k === run.length - 1 ? 'end' : 'continue'); 
      for (let lv = 1; lv < BEAMS(bar[i].len); lv++) {
      const same = (j) => j !== undefined && BEAMS(bar[j].len) > lv && Math.floor(bar[j].at / 8) === Math.floor(bar[i].at / 8), before = same(run[k - 1]), after = same(run[k + 1]);
      marks[i].push(before && after ? 'continue' : before ? 'end' : after ? 'begin' : k && bar[i].at % (8 >> lv) ? 'backward hook' : 'forward hook');
      }
    });
    return `<measure number="${b + 1}">${b ? '' : `<attributes><divisions>16</divisions><key><fifths>${score.fifths}</fifths></key><time><beats>${score.time.n}</beats><beat-type>${score.time.d}</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>`}${bar.map((e, i) => {
      n++; const dots = e.whole ? 0 : DOTS(e.len), type = `<voice>1</voice>${e.whole ? '' : `<type>${TYPE[PLAIN(e.len)]}</type>${'<dot/>'.repeat(dots)}`}`; const was = held; held = e.tie ? e.notes.map((q) => q.midi) : [];
      if (e.rest) return `<note><rest${e.whole ? ' measure="yes"' : ''}/><duration>${2 * e.len}</duration>${type}</note>`;
      return e.notes.map((q, j) => { const stop = was.includes(q.midi), ties = [stop && 'stop', e.tie && 'start'].filter(Boolean); return `<note>${j ? '<chord/>' : ''}<pitch><step>${'CDEFGAB'[q.l]}</step>${q.a ? `<alter>${q.a}</alter>` : ''}<octave>${Math.floor((q.midi - q.a) / 12) - 1}</octave></pitch><duration>${2 * e.len}</duration>${ties.map((t) => `<tie type="${t}"/>`).join('')}${type}${signs[n]?.includes(q.midi) ? `<accidental>${SIGN[q.a]}</accidental>` : ''}${j ? '' : marks[i].map((m, k) => `<beam number="${k + 1}">${m}</beam>`).join('')}${ties.length ? `<notations>${ties.map((t) => `<tied type="${t}"/>`).join('')}</notations>` : ''}</note>`; }).join('');
    }).join('')}</measure>`;
  }).join('')}</part></score-partwise>`;
}
/** Which pitches of each entry show a sign: the rule written once more, apart from the page (the key, then the bar so far, then a tie that needs none). */
export function signsOf(score) {
  const order = score.fifths > 0 ? [3, 0, 4, 1, 5, 2, 6] : [6, 2, 5, 1, 4, 0, 3], key = Array(7).fill(0); order.slice(0, Math.abs(score.fifths)).forEach((l) => { key[l] = Math.sign(score.fifths); });
  const out = []; let held = [];
  for (const bar of score.bars) { const now = new Map(); for (const e of bar) { const show = []; for (const q of e.notes) { const at = `${q.l}${Math.floor((q.midi - q.a) / 12)}`, was = now.has(at) ? now.get(at) : key[q.l]; if (held.includes(q.midi) || was === q.a) continue; show.push(q.midi); now.set(at, q.a); } out.push(show); held = e.tie ? e.notes.map((q) => q.midi) : []; } }
  return out;
}
/** What the page's script gives a program without a page: its reader (srRead, srBeams, seSplit, seScore …). */
export const pageCore = (html) => { const module = {}; new Function('module', 'document', /<script>([^]*)<\/script>/.exec(html)[1])(module, undefined); return module.exports; };
