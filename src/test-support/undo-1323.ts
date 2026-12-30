// 2026-12-29-1323 - takes back the one CSS line that three pages got for frames narrower than 280 px (nothing changes in a wider frame).
export const LINES_1323 = [
  "  @media (max-width: 240px) { #chords { gap: 2px !important; } }          /* 1323: seven chords fit a very narrow frame */\n",
  "  @media (max-width: 279px) { .controls select { max-width: 100%; } }          /* 1323: the list is never wider than a narrow frame */\n",
  "  @media (max-width: 279px) { .letters .letter { flex: 1 1 0; min-width: 0; padding: 0; } }          /* 1323: in a narrow frame the letters share the width */\n",
];
export function undo1323(html: string): string { return LINES_1323.reduce((h, l) => h.replace(l, () => ''), html); }
