// LEAN implementation of the music-edition seam: today's behavior on `main`. No music features;
// musicxml payloads are shown as plain text by the caller (every render method returns false).
import type { MusicEdition } from './music-edition.ts';

export const musicEdition: MusicEdition = {
  id: 'lean',
  registerInputWidgets() {
    // Run-input widgets (piano / guitar fretboard / chord builder) are music-domain and are not
    // registered in the lean edition; a widget type in frontmatter falls back to the plain text
    // box plus a Notice naming it.
  },
  registerScaleExplorer() {
    // The Scale Explorer (forge-scale block, side view, command) is music-domain: not registered in the lean edition.
  },
  markMusicEdition() {
    // 2026-12-07-1124: the lean edition never sets the music body class, so the music-only stylesheet rule cannot match.
  },
  registerReviewQueue() {
    return null;          // 2026-11-20-1004: the review queue is music-composer code
  },
  registerNoteScores() {
    return null;          // 2026-12-30-1329: a score in a note's tab needs the music edition
  },
  stopPlayers() {
    // No MIDI players exist in the lean edition.
  },
  renderMusicXML() {
    return false;
  },
  renderTaggedMusicXML() {
    return false;
  },
};
