// 2026-12-29-1320 - the pages the merges of 1303 to 1318 replaced. No note, no showroom entry and no page of the website shows one, so the vault has none of them any more. Each one's last text is kept in test/fixtures/removed-pages (as 1293 did):
// it is the standard the tests hold the merged page against, and the generators still build most of them, because a merged page is put together from the same templates.
//   pagePath(p)                 where a test or a measure reads a page: `p` as it is, or the kept copy when `p` is a retired page that is not there
//   writePage(root, rel, text)  how a generator writes a page: never a retired page into a vault (a folder with a forge.toml): that one brings the kept copy up to date. A test's temporary folder gets every page
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REMOVED_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../test/fixtures/removed-pages');
/** Their paths inside the vault, as they were. */
export const RETIRED = [
  // the instruments (1303, 1304): instruments.html and interval_widget.html stand for them
  'music_instruments/resources/html/guitar_fretboard.html',
  'music_instruments/resources/html/interval_pair.html',
  'music_instruments/resources/html/piano_keyboard.html',
  'music_instruments/resources/html/piano_keyboard_c_major_triad.html',
  'music_instruments/resources/html/whole_half_steps.html',
  // the tunings (1308, 1317): instruments.html#instrument=piano&tuning=...&example=...
  'tuning/resources/html/piano_keyboard_equal.html',
  'tuning/resources/html/piano_keyboard_equal_bad.html',
  'tuning/resources/html/piano_keyboard_equal_good.html',
  'tuning/resources/html/piano_keyboard_meantone.html',
  'tuning/resources/html/piano_keyboard_meantone_bad.html',
  'tuning/resources/html/piano_keyboard_meantone_good.html',
  'tuning/resources/html/piano_keyboard_pythagorean.html',
  'tuning/resources/html/piano_keyboard_pythagorean_bad.html',
  'tuning/resources/html/piano_keyboard_pythagorean_good.html',
  'tuning/resources/html/piano_keyboard_well.html',
  'tuning/resources/html/piano_keyboard_well_bad.html',
  'tuning/resources/html/piano_keyboard_well_good.html',
  'tuning/resources/html/tuning_keyboard.html',
  // the wheel (1309): circle_of_fifths.html#ring=diminished
  'circle_of_fifths/resources/html/circle_of_fifths_with_diminished.html',
  // building a scale (1310): scale_build_one.html and scale_build_chosen.html
  'scales/resources/html/scale_build_major.html',
  'scales/resources/html/scale_build_modes_and_minor.html',
  'scales/resources/html/scale_build_natural_minor.html',
  'scales/resources/html/scale_build_other_scales.html',
  'scales/resources/html/scale_ear_build_the_scale.html',
  // the triads (1311): triad_page.html#tab=...
  'triads/resources/html/triad_build_a_triad.html',
  'triads/resources/html/triad_build_the_triads_of_a_key.html',
  'triads/resources/html/triad_ear_name_the_triad.html',
  'triads/resources/html/triad_from_a_scale.html',
  'triads/resources/html/triad_from_a_scale_by_degree.html',
  'triads/resources/html/triad_kinds.html',
  // the exercises that fill the wheel (1333, 1336; retired in 1337): circle_of_fifths.html#exercise=sharps_flats, inner_ring, middle_ring, outer_ring
  'circle_of_fifths/resources/html/circle_exercise_signature_counts.html',
  'circle_of_fifths/resources/html/circle_exercise_inner_ring.html',
  'circle_of_fifths/resources/html/circle_exercise_outer_ring.html',
  'circle_of_fifths/resources/html/circle_exercise_augmented_ring.html',
  // the interval ear trainer (1347): instruments.html#exercise=ear_sequence, ear_together, ear_triads
  'music_instruments/resources/html/interval_ear_one_after_the_other.html',
  'music_instruments/resources/html/interval_ear_both_at_once.html',
  'music_instruments/resources/html/interval_ear_triads.html',
  // three exercises of the lesson `practicing the circle` (1348, driver): nothing took their place
  'circle_of_fifths/resources/html/circle_exercise_key_to_signature.html',
  'circle_of_fifths/resources/html/circle_exercise_signature_to_key.html',
  'circle_of_fifths/resources/html/circle_exercise_neighbours.html',
  // the lute alone (1350): instruments.html#locked&instrument=lute
  'music_instruments/resources/html/lute_fretboard.html',
  // the progression wheel (1356): progression_wheel.html#mode=on_the_wheel, jobs, play_and_reorder, cadences, free
  'chord_progressions/resources/html/progression_on_the_wheel.html',
  'chord_progressions/resources/html/progression_jobs_on_the_wheel.html',
  'chord_progressions/resources/html/progression_play_and_reorder.html',
  'chord_progressions/resources/html/progression_cadences_on_the_wheel.html',
  'chord_progressions/resources/html/progression_free_on_the_wheel.html',
  // the two pages that build a scale (1357): scale_build.html#scale=..., #scales=...
  'scales/resources/html/scale_build_one.html',
  'scales/resources/html/scale_build_chosen.html',
];
/** The same as full paths under a vault root, for a test that walks a vault and holds for them too. */
export const retiredIn = (root) => RETIRED.map((p) => path.join(root, p));
const NAMES = new Set(RETIRED.map((p) => path.posix.basename(p)));
export const pagePath = (p) => (NAMES.has(path.basename(p)) && !fs.existsSync(p) ? path.join(REMOVED_DIR, path.basename(p)) : p);
/** The area (the folder) of a page named without its path: where it is under `root`, or where it was when it is retired. 1338: for a measure that lists its pages by name. */
export const areaOf = (root, name) => {
  const has = (dir) => fs.existsSync(path.join(root, dir, 'resources/html', `${name}.html`)), area = fs.readdirSync(root).find(has) ?? RETIRED.find((p) => path.posix.basename(p) === `${name}.html`)?.split('/')[0];
  if (!area) throw new Error(`${name}: not in ${root}, and no retired page`); return area;
};
/** For a test that finds a page with resolveVaultFile: `resolveVaultFile(...) ?? retiredFile(rel)`. */
export const retiredFile = (rel) => (RETIRED.includes(rel) ? { path: path.join(REMOVED_DIR, path.basename(rel)) } : null);
export const outPath = (root, rel) => (RETIRED.includes(rel) && fs.existsSync(path.join(root, 'forge.toml')) ? path.join(REMOVED_DIR, path.basename(rel)) : path.join(root, rel));
export function writePage(root, rel, text) {
  const out = outPath(root, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); return out;
}
