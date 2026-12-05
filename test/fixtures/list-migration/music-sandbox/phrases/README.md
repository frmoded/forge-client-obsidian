Phrases: a bar stretched into a longer thing, with an optional slowdown or speed-up.

A phrase is a note in this folder that holds **only parameters, never bars**. The score you see is derived from the source bar each time, so a phrase can never disagree with its bar.

```json
{
  "kind": "extend",
  "source": "bar_005",
  "bars": 8,
  "style": "repeat_with_fills",
  "tempo_change_pct": -20
}
```

- `source`: the name of a note in `bars/` (no folder, no `.md`).
- `bars`: how many bars, 1 to 64.
- `style`: `repeat_with_fills`, `building` or `ghost_notes`.
- `tempo_change_pct`: -90 to +100. Negative slows down (a ritardando), positive speeds up (an accelerando). The tempo steps once per bar from the bar's own tempo to that many percent more or less on the last bar: 100 bpm over 8 bars at -20 is 100, 97, 94, 91, 89, 86, 83, 80. Only the 16-step 4/4 bars `extend` supports today.

## Making one

Open a bar, then command palette, **New phrase from this bar**. It makes the next `phrase_NNN.md` here with `bars: 4`, `style: repeat_with_fills`, `tempo_change_pct: 0` and opens it as a score with three controls (Bars, Style, Tempo change). Changing a control rewrites the JSON; editing the JSON by hand changes the controls; editing the source bar in the Beat Box changes the phrase's score. **Open phrase as Score** switches a phrase you are looking at as text; the header's "Open as JSON" switches back.

## Where did this bar come from?

Click any bar of a phrase's score (or move between bars with the arrow keys; Esc lets go). The inspector under the score shows one stack, outermost first: `bar 5 of 8`, `made by phrase_001 (extend, slowing 20 %, style repeat_with_fills)`, `from bar_005`, `tempo 89`. The tempo is the one the engine wrote into that bar. The second and third entries have an **Open note** button: one opens the phrase, the other opens the source bar. Hovering either of those lights every bar they made; hovering the first or last lights just that bar. The bracket above the score (`phrase_001 · 8 bars`) lights all the bars and opens the phrase when clicked, and the source name in the strip above it opens the bar.

