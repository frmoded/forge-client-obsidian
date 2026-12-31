// 2026-12-20-1219 - THE UNDO REGISTRY: one ordered list of the byte-changing steps a bundled page has had, each with the function that takes it back, and three ways to ask for an older page.
//
// Why: a test that pins a page as it was before its own change (a whole-file hash, a transcript, a byte table) has to read the page with every LATER byte-changing step taken back. Until 1218 each such step added an `undoNNNN` helper and edited three to eight
// older tests to chain it in the right order. Now the tests ask the registry, and a new byte-changing step adds ONE line at the bottom of this file and edits no old test:
//     await register('1219x', 1219, (await import('./undo-1219x.ts')).undo1219x);      // (the helper file is the new step's own; it exports `undo1219x(html)`, the exact inverse of the step)
//
// The three questions (newest step first, always):
//   undoAll(html)             the page before the oldest registered step (the pre-1179 page).
//   undoTo(html, '1217')      the page as step 1217 LEFT it: every step newer than 1217 taken back. A test about step N reads its pages like this ("the page as N left it"), so a later step never changes what N's test pins.
//   undoThrough(html, '1217') the page as it was BEFORE step 1217: 1217 and every newer step taken back (the older steps stay).
//   undoPinned(html, { '1217': sha256, ... }) like undoAll, but after each step's undo the page's SHA-256 is compared with the recorded one for that step, and a mismatch names the step.
// A page a step does not touch comes back as it is (each undo is written that way), so one call serves every page, and a file that is no page is returned unchanged.
//
// The order is checked when a step registers: ids are a prompt number with an optional letter ('1201c'), must grow strictly, and the prompt number must match the id; a step registered out of order or twice is refused.
// src/page-undo-registry-1219.test.ts holds this, and fails if an `export function undoNNNN` in src/test-support is not in the list below.
import crypto from 'node:crypto';

export interface UndoStep { id: string; prompt: number; undo: (html: string) => string }
export interface UndoRegistry {
  steps: UndoStep[];
  register(id: string, prompt: number, undo: (html: string) => string): void;
  undoAll(html: string): string;
  undoTo(html: string, id: string): string;
  undoThrough(html: string, id: string): string;
  undoPinned(html: string, pins: Record<string, string>): string;
}
const sha256 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');
/** The order of an id: 1201 < 1201a < 1201b < 1202. */
const keyOf = (id: string): number => Number(id.replace(/\D/g, '')) * 100 + (/[a-z]$/.test(id) ? id.charCodeAt(id.length - 1) - 96 : 0);

export function createUndoRegistry(): UndoRegistry {
  const steps: UndoStep[] = [];
  const indexOf = (id: string): number => {
    const i = steps.findIndex((s) => s.id === id);
    if (i < 0) throw new Error(`undo registry: unknown step "${id}" (registered: ${steps.map((s) => s.id).join(' ')})`);
    return i;
  };
  /** Take back the steps from the newest down to index `from` (inclusive). */
  const back = (html: string, from: number, pins?: Record<string, string>): string => {
    let h = html;
    for (let i = steps.length - 1; i >= from; i--) {
      h = steps[i]!.undo(h);
      const want = pins?.[steps[i]!.id];
      if (want !== undefined && !sha256(h).startsWith(want)) throw new Error(`undo registry: step ${steps[i]!.id} (prompt ${steps[i]!.prompt}) did not restore the recorded page: the SHA-256 after taking it back is ${sha256(h).slice(0, 16)}, the record says ${want.slice(0, 16)}`);
    }
    return h;
  };
  return {
    steps,
    register(id, prompt, undo) {
      if (!/^\d{4}[a-z]?$/.test(id)) throw new Error(`undo registry: the id "${id}" must be a prompt number with an optional letter, such as 1201 or 1201c`);
      if (String(prompt) !== id.replace(/\D/g, '')) throw new Error(`undo registry: step ${id} says prompt ${prompt}: the id starts with the prompt number`);
      const last = steps[steps.length - 1];
      if (steps.some((s) => s.id === id)) throw new Error(`undo registry: step ${id} is registered twice`);
      if (last && keyOf(id) <= keyOf(last.id)) throw new Error(`undo registry: step ${id} is registered after ${last.id}: the steps must be registered oldest first (add the new line at the bottom)`);
      steps.push({ id, prompt, undo });
    },
    undoAll: (html) => back(html, 0),
    undoTo: (html, id) => back(html, indexOf(id) + 1),
    undoThrough: (html, id) => back(html, indexOf(id)),
    undoPinned: (html, pins) => back(html, 0, pins),
  };
}

// ---- THE REGISTRY: one line per byte-changing step, oldest first, newest at the bottom ----
const registry = createUndoRegistry();
export const UNDO_STEPS: UndoStep[] = registry.steps;
export const { undoAll, undoTo, undoThrough, undoPinned } = registry;
const register = registry.register;
register('1179', 1179, (await import('./wheel-names-1179.ts')).undo1179);      // the naming hook: seats named by hidden spans
register('1183', 1183, (await import('./wheel-names-1183.ts')).undo1183);      // the F♯/G♭ name on one row (progression wheels)
register('1185', 1185, (await import('./wheel-names-1185.ts')).undo1185);      // the move arrows are curves (progression wheels)
register('1196', 1196, (await import('./wheel-names-1196.ts')).undo1196);      // counts in the seats of neighbours and hear the distance
register('1201c', 1201, (await import('./hear-together-1201c.ts')).undo1201c); // the Together buttons of hear the distance
register('1216', 1216, (await import('./undo-1216.ts')).undo1216);             // base() in the score block
register('1217', 1217, (await import('./undo-1217.ts')).undo1217);             // heads() in the score block
register('1218', 1218, (await import('./undo-1218.ts')).undo1218);             // the spelling block
register('1224', 1224, (await import('./undo-1224.ts')).undo1224);             // the seat names of every wheel: words, both spellings at six
register('1226', 1226, (await import('./undo-1226.ts')).undo1226);             // the grey outer ring on the progression pages and the Time board
register('1226a', 1226, (await import('./undo-1226a.ts')).undo1226a);          // the drum lane a little louder (DRUM_LEVEL 0.5)
register('1228', 1228, (await import('./undo-1228.ts')).undo1228);             // the circle staff view is the score block's signature()
register('1229', 1229, (await import('./undo-1229.ts')).undo1229);             // the early 0 on a drum voice's gain (no click at a whole-frame start)
register('1232', 1232, (await import('./undo-1232.ts')).undo1232);             // the triads-of-a-key staff is one step taller (TK_STAFF_TOP 15): B and B-flat major are not cut
register('1234', 1234, (await import('./undo-1234.ts')).undo1234);             // the grey outer ring on the circle explorer wheel (circle_of_fifths.html)
register('1236', 1236, (await import('./undo-1236.ts')).undo1236);             // the write-the-scale page: the piano strip as the bridge, the held line and Play
register('1238', 1238, (await import('./undo-1238.ts')).undo1238);             // the Time board (circle_to_score.html): the score, a staff under the bars
register('1240', 1240, (await import('./undo-1240.ts')).undo1240);             // the Time board (circle_to_score.html): the first ask, name the chords
register('1240a', 1240, (await import('./undo-1240a.ts')).undo1240a);          // the write-the-scale page: the held line is an attribute of the strip, not a readout
register('1248', 1248, (await import('./undo-1248.ts')).undo1248);             // CCQA's findings: the write-the-scale page (words, arrows, signs) and the Time board (a clef on every row, heads before the bar line, the full strip)
register('1249', 1249, (await import('./undo-1249.ts')).undo1249);             // the two triad pages with an Instrument dropdown: the guitar, the mandolin and the lute are plucked
register('1250', 1250, (await import('./undo-1250.ts')).undo1250);             // the Time board (circle_to_score.html): one drum bar as data, the drum line on the score, Copy as note
register('1251', 1251, (await import('./undo-1251.ts')).undo1251);             // the 19 pages with the score block: the name of the staff, and of what you press on it, is a hidden text and not an aria-label
register('1253', 1253, (await import('./undo-1253.ts')).undo1253);             // the Time board (circle_to_score.html), CCQA's findings: the drum measure is lit, the long names of one-beat chords fit, the note carries its stamps, the copy box opens at the Description
register('1254', 1254, (await import('./undo-1254.ts')).undo1254);             // CCQA's findings: the four kind buttons fit a narrow frame (triad_kinds.html); an emptied staff is "Treble staff" (triad_build_the_triads_of_a_key.html)
// 2026-12-24-1267: step 1258 (the Time board: Use a bar, Copy as bar) left the page again, whole, before the site ever published it; its line and its undo went with it (src/bar-sharing-retired-1267.test.ts).
register('1263', 1263, (await import('./undo-1263.ts')).undo1263);             // the 19 pages with the score block: lane(); the chord lane on chords_of_a_key.html and triad_build_the_triads_of_a_key.html
register('1268', 1268, (await import('./undo-1268.ts')).undo1268);             // the 19 pages with the score block: a page may say LOCKED (score_show.html does): no key strip
register('1269', 1269, (await import('./undo-1269.ts')).undo1269);             // the 20 pages with the score block: the look of the staff is one object, STYLE
register('1270', 1270, (await import('./undo-1270.ts')).undo1270);             // the 20 pages with the score block: a second look, drawn with the outlines of the playground's score
register('1276', 1276, (await import('./undo-1276.ts')).undo1276);             // the Tune Shifter (tune_shifter.html): its staff is drawn by the score block
register('1280', 1280, (await import('./undo-1280.ts')).undo1280);             // the Time board (circle_to_score.html): Copy as lane
register('1282', 1282, (await import('./undo-1282.ts')).undo1282);             // eleven pages that draw no staff: the unused rule for staff lines is gone
register('1286', 1286, (await import('./undo-1286.ts')).undo1286);             // the 22 pages with the score block: the playground's look and size; the look before is #look=classic
register('1288', 1288, (await import('./undo-1288.ts')).undo1288);             // the locked score (score_show.html): a score with note lengths and rests, named after the #
register('1296', 1296, (await import('./undo-1296.ts')).undo1296);             // the interval widget (interval_widget.html): the Chart tab in two lines a row under 520 px
register('1298', 1298, (await import('./undo-1298.ts')).undo1298);             // the two pages with a chord lane: on the web a link to the wheel with the lane's key and chords
register('1301', 1301, (await import('./undo-1301.ts')).undo1301);             // the Time board (circle_to_score.html): "Copy as note" is gone, "Copy as lane" stays
register('1302', 1302, (await import('./undo-1302.ts')).undo1302);             // the 23 pages with the score block: the staff follows the width of its frame; the 18 pages with a keyboard or a fretboard that scrolls: its scrollbar shows
register('1303', 1303, (await import('./undo-1303.ts')).undo1303);             // the instruments widget (instruments.html): settings from the embed line, one instrument alone
register('1303a', 1303, (await import('./undo-1303a.ts')).undo1303a);             // the interval widget under 280 px (interval_widget.html), and the scrollbar of the circle's history (circle_history_timeline.html)
register('1304', 1304, (await import('./undo-1304.ts')).undo1304);             // the interval widget (interval_widget.html): settings from the embed line, a tab alone, Two notes and Whole steps and half steps
register('1307', 1307, (await import('./undo-1307.ts')).undo1307);             // the locked score (score_show.html): chord names over the staff (the reader and the engraver it shares with the score editor)
register('1307a', 1307, (await import('./undo-1307a.ts')).undo1307a);             // the locked score (score_show.html): the reader and the engraver it shares with the score editor know a drum staff
register('1309', 1309, (await import('./undo-1309.ts')).undo1309);             // the wheel (circle_of_fifths.html): the ring of diminished chords, asked for with #ring=diminished
register('1312', 1312, (await import('./undo-1312.ts')).undo1312);             // the locked score (score_show.html): Play over the staff; the interval widget (interval_widget.html): the tuning menu shows its name
register('1315', 1315, (await import('./undo-1315.ts')).undo1315);             // the scale builders (scale_build_one.html, scale_build_chosen.html) and the wheel (circle_of_fifths.html): the menu of use cases
register('1316', 1316, (await import('./undo-1316.ts')).undo1316);             // the locked score (score_show.html): notes down to C2, a 32nd and a 64th, a second dot, a breve
register('1317', 1317, (await import('./undo-1317.ts')).undo1317);             // the instruments widget (instruments.html): the piano's tunings, and the examples of the tuning lessons
register('1320b', 1320, (await import('./undo-1320b.ts')).undo1320b);             // the locked score (score_show.html): staves, clefs, a second voice, drums alone (applied after 1321, which changes no line of it that this step changes)
register('1320c', 1320, (await import('./undo-1320c.ts')).undo1320c);             // the locked score (score_show.html): the line that moves while a score plays; Play is Stop meanwhile (applied after 1321 too)
register('1320d', 1320, (await import('./undo-1320d.ts')).undo1320d);             // the locked score (score_show.html): changes of key and time, dynamics, hairpins, slurs
register('1321', 1321, (await import('./undo-1321.ts')).undo1321);             // the score block's lane() can draw in a box of the page's (every page with the block); the Time board (circle_to_score.html) uses it over its bars
register('1322b', 1322, (await import('./undo-1322b.ts')).undo1322b);          // the locked score (score_show.html): another clef from a bar on
register('1323', 1323, (await import('./undo-1323.ts')).undo1323);          // music-theory 0.11.295: three pages in a frame narrower than 280 px
register('1323b', 1323, (await import('./undo-1323b.ts')).undo1323b);          // one note per string: the instruments widget (instruments.html) and the two retired triad pages with a neck
register('1324', 1324, (await import('./undo-1324.ts')).undo1324);          // the grey outer ring on the wheels of neighbours (circle_exercise_neighbours.html) and hear the distance (circle_exercise_hear_distance.html)
register('1326', 1326, (await import('./undo-1326.ts')).undo1326);          // the Time board (circle_to_score.html) in a frame narrower than 280 px
register('1327', 1327, (await import('./undo-1327.ts')).undo1327);          // a bar of the Time board moves by buttons and by dragging
register('1331', 1331, (await import('./undo-1331.ts')).undo1331);          // the dark look of the 13 pages that had none
register('1332', 1332, (await import('./undo-1332.ts')).undo1332);          // the marks of the path on the Time board (circle_to_score.html) stand clear of the names
register('1333', 1333, (await import('./undo-1333.ts')).undo1333);          // the exercise "add the sharps and flats" on the wheel (circle_of_fifths.html#exercise=sharps_flats)
register('1335', 1335, (await import('./undo-1335.ts')).undo1335);          // the piano (instruments.html) and the rhythm box's grid (rhythm_box.html, rhythm_show.html) fit their frame; the score editor (score_edit.html) fits a callout of 158 px
register('1336', 1336, (await import('./undo-1336.ts')).undo1336);          // the three exercises that build a ring, on the wheel (circle_of_fifths.html#exercise=inner_ring, middle_ring, outer_ring)
register('1339', 1339, (await import('./undo-1339.ts')).undo1339);          // page view in the score editor (score_edit.html) stands at its left edge after a zoom; two dots of the Time board (circle_to_score.html) never share a spot
register('1341', 1341, (await import('./undo-1341.ts')).undo1341);          // free view in the score editor (score_edit.html) stands at its left edge after a zoom too
register('1343', 1343, (await import('./undo-1343.ts')).undo1343);          // the four exercises on the wheel (circle_of_fifths.html#exercise=...) keep the page's own background
register('1346', 1346, (await import('./undo-1346.ts')).undo1346);          // the Settings panel, for a line with `dev`, of the eleven pages with settings
register('1347', 1347, (await import('./undo-1347.ts')).undo1347);          // the interval ear trainer, three exercises of the instruments page (instruments.html#exercise=ear_sequence, ear_together, ear_triads)
register('1351', 1351, (await import('./undo-1351.ts')).undo1351);          // the score editor (score_edit.html) keeps a hand scroll through a drawing in free view; the list "Use case" of the wheel (circle_of_fifths.html#menu) fits a narrow frame
register('1354', 1354, (await import('./undo-1354.ts')).undo1354);          // "Hear it on the wheel" (chords_of_a_key.html, triad_page.html) and the wheel it opens (wheel_show.html): a link back
