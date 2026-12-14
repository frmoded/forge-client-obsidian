// 2026-12-13-1147 A.4 (CCQA note, f0b704a): the rule the figures measure judges an exercise embed's HEIGHT by, in the two cases CCQA saw go wrong in Live Preview at 700 px: the frame stays at the note's height hint instead of following its
// content, and the frame does not follow its content again after the column changed. Pure: tested in src/embed-height-core-1147.test.ts.
const TOL = 1;          // px: the reading error of two layouts of the same content
const AFTER_MS = 1500;  // by then the first measurement of the page has long arrived in every run seen (the settle takes 300 to 900 ms)

/** @param {{t:number,h:number}[]} series readings, t in ms since the embed was rendered; hint: the height the note declares; settled: the height two readings 300 ms apart agreed on */
export function stuckAtHint(series, hint, settled) {
  if (Math.abs(settled - hint) <= TOL) return false;                       // the hint IS the content height: staying there is right
  const late = series.filter((r) => r.t >= AFTER_MS);
  return late.length > 0 && late.every((r) => Math.abs(r.h - hint) <= TOL);
}
/** a first open is ok when it was never stuck at the hint and its last reading is the settled height */
export function firstOpenOk(series, hint, settled) {
  if (!series.length) return false;
  return !stuckAtHint(series, hint, settled) && Math.abs(series[series.length - 1].h - settled) <= TOL;
}
/** after the column changed (and changed back) the frame settles where a FRESH open at that column settles */
export function resizeOk(afterResize, freshAtThatColumn) {
  return typeof afterResize === 'number' && typeof freshAtThatColumn === 'number' && Math.abs(afterResize - freshAtThatColumn) <= TOL;
}
