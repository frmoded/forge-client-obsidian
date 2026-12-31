---
description: "The score widget, live, with its settings."
---
Back to [[all widgets]].

Press N and write a melody with your keyboard: the letters are the notes, the numbers their lengths, and Space plays it. Press Esc, and the arrows choose a note: give it another length, move it, repeat it or delete it; Cmd+Z takes back whatever you did. Cmd+K writes a chord name over the beat. Option and the Down arrow go to the drums: K is the kick, S the snare, H the hi-hat.

- It keeps. Leave the note, come back, the score is still there until you close Obsidian. "Copy as score" and then "New score from clipboard" make a note of it in the playground; MusicXML and MIDI save a file for other music programs.
- I adds a lower staff in the bass clef, and Option and the arrows go from staff to staff. Cmd+Option+2 writes a second voice. The Bass, Alto and Tenor buttons change the clef.
- Space plays, stops, and goes on where you stopped. Loop repeats what you chose, Tap sets the tempo, and Mixer turns each staff and the drums up, down or off.
- S writes a slur, T a tie, Cmd+D a dynamic; < and > make it louder or softer. Palettes has these as buttons, and changes the key, the time and the clef from a bar on. Properties edits the chosen note.
- Cmd+Plus and Cmd+Minus make the score larger and smaller, Cmd+0 puts it back to 100%. Page view lays it out in lines, as on paper.

```html-embed
scales/resources/html/score_edit.html
694
caption: Write a melody with the keyboard, repair it, put chords over it and drums under it, and play it
```

No note teaches this one yet.

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `key` | a letter, with `b` or `%23`; `m` after it for minor | `C` | the key of the empty score |
| `time` | like `3/4` or `6/8` | `4/4` | its time signature |
| `tempo` | 40 to 240 | `100` | its tempo |
| `clef` | `treble`, `bass`, `alto`, `tenor`; two for two staves | `treble` | its clefs |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- The score
> ```html-embed
> scales/resources/html/score_edit.html
> 694
> caption: Write a melody with the keyboard, repair it, put chords over it and drums under it, and play it
> ```
> No note teaches this one yet.

> [!example]- With its Settings panel
> ```html-embed
> scales/resources/html/score_edit.html#dev
> 722
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
