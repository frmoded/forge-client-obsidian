---
description: "The score widget, live, with its settings."
---
Back to [[all widgets]].

Press N and write a melody with your keyboard: the letters are the notes, the numbers their lengths, and Space plays it. Press Esc, and the arrows choose a note: give it another length, move it, repeat it or delete it; Cmd+Z takes back whatever you did. Cmd+K writes a chord name over the beat. Option and the Down arrow go to the drums: K is the kick, S the snare, H the hi-hat.

```html-embed
scales/resources/html/score_edit.html
540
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
