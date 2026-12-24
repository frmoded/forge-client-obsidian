// 2026-12-24-1280: "Copy as lane" on the Time board (circle_to_score.html; src/chord-lane-note-1280.test.ts). Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
/** [what 1280 wrote, what stood there before]. */
const STEPS: [string, string][] = [
  ["  // 2026-12-24-1280: COPY AS LANE. The board's key, tempo and chords as a chord lane (plain data, in a fenced block), read by the lane's own reader before it leaves: { ok, text }, or { ok, message }.\n  function csLaneText(data) {\n    var r = lnRead(JSON.stringify({ kind: \"chord_lane\", key: data.key, tempo_bpm: data.tempo_bpm, chords: data.bars.map(function (b) { return { chord: b.chord, beats: b.beats }; }) }));\n    return r.ok ? { ok: true, text: \"```json\\n\" + lnJson(r.lane) + \"\\n```\\n\" } : r;\n  }\n  // ==== score board core END =", "  // ==== score board core END ="],
  ["csNoteText: csNoteText, csLaneText: csLaneText, lnRead: lnRead, lnJson: lnJson, lnChord: lnChord,", "csNoteText: csNoteText,"],
  ["disabled>Copy as note</button><button type=\"button\" id=\"cs-lane\" disabled>Copy as lane</button></span>", "disabled>Copy as note</button></span>"],
  ["$(\"cs-copy\").disabled = $(\"cs-lane\").disabled = !bars.length || !!ask;", "$(\"cs-copy\").disabled = !bars.length || !!ask;"],
  ["    // 2026-12-24-1280: the same box, with the chord lane in it\n    $(\"cs-lane\").addEventListener(\"click\", function () {\n      var t = $(\"cs-note\"), ok = false, lane = csLaneText(csBoardData(bars, key, tempo, false)); $(\"cs-notebox\").hidden = false;\n      t.value = lane.ok ? lane.text : \"\"; t.focus(); t.select();\n      try { ok = lane.ok && document.execCommand(\"copy\") === true; } catch (_) {}\n      t.scrollTop = 0;\n      $(\"cs-copied\").textContent = !lane.ok ? \"Not copied: \" + lane.message : ok ? \"Copied: the key, the tempo and the chords.\" : \"The text is selected: press Cmd+C or Ctrl+C to copy it.\"; say($(\"cs-copied\").textContent);\n    });\n    // ---- the ask (2026-12-23-1240) ---", "    // ---- the ask (2026-12-23-1240) ---"],
];
const BLOCK = /  \/\/ ==== chord lane BEGIN [\s\S]*?\n  \/\/ ==== chord lane END =+\n/;
/** The page with 1280 taken back, byte for byte (a page without it comes back as it is). */
export function undo1280(html: string): string {
  if (!html.includes('id="cs-lane"')) return html;
  let h = html.replace(BLOCK, ''); if (h === html) throw new Error('undo 1280: the chord lane block was not found');
  for (const [now, before] of STEPS) { if (h.split(now).length !== 2) throw new Error(`undo 1280: not found once: ${now.slice(0, 60)}`); h = h.replace(now, () => before); }
  return h;
}
