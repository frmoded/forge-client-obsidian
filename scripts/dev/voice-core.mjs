// 2026-12-19-1208: a gadget's voice makes several oscillators per note (the piano: 20; a plucked string: 10 to 16). The first oscillator of each note is its pitch (string 1, partial 1).
// notePitches(allOscillatorHz, notesPlayed) -> the pitch of each note, or null when the oscillator count is not a whole number per note (nothing sounded, or it is not the tune asked for).
export function notePitches(hz, noteCount) {
  if (!Array.isArray(hz) || !Number.isInteger(noteCount) || noteCount < 1 || hz.length === 0 || hz.length % noteCount !== 0) return null;
  const per = hz.length / noteCount;
  return hz.filter((_, i) => i % per === 0);
}
