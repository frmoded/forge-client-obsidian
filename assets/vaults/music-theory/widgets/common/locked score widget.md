---
description: "The locked score widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Shows C major on the staff as a picture, every note with its name, and not one thing to press.

```html-embed
scales/resources/html/score_show.html#locked&key=C&scale=major
80
caption: C major as a picture: the notes and their names, nothing to press
```

Taught in [[accidental]], [[clefs]], [[note name]], [[pitch class]], [[semitone]], [[ugly]], [[dots and ties]], [[rhythm score notation]], [[what a scale is (the major scale)]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `locked` | on | nothing to show | the score as a picture; this page always needs it |
| `key` | a letter, with `b` or `%23`; `m` after it for minor, with `notes` | `C` | the key |
| `scale` | `major`, `minor`, `dorian`, `blues` and the others of the Scale player | no scale | with a key: the scale, going up |
| `chord` | a name (`Am`, `F%23dim`) or a number (`V`) with a key and scale | no chord | one chord |
| `notes` | notes with lengths, like `C4:1/4,D4,E4+G4:1/2,r` | no notes | a written score: `+` together, `~` tied, `r` a rest |
| `notes2`, `notes3`, `notes4` | as `notes` | one staff | one more staff under it |
| `clef` | `treble`, `bass`, `alto`, `tenor`; one for each staff | `treble`, then `bass` | the clefs |
| `time` | like `3/4` or `6/8` | `4/4` | the time signature |
| `tempo` | 40 to 240 | `100` | quarters in a minute, for Play |
| `chords` | names with beats, like `C:4,G:2` | no names | chord names over the score |
| `drums` | `kick`, `snare`, `hihat`, `r`, with lengths | no drums | the drum staff |
| `changes` | a bar and what changes, like `3:D,5:3/4,7:bass` | no change | another key, time or clef from a bar on |
| `play` | on | off | a Play button |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- Notes in a row
> ```html-embed
> scales/resources/html/score_show.html#locked&notes=C4,C%234,Cb4&play
> 113
> caption: C, then C sharp, then C flat
> ```
> Used in [[accidental]]; with other notes in [[note name]], [[pitch class]], [[semitone]], [[ugly]], [[dots and ties]], [[rhythm score notation]], [[what a scale is (the major scale)]].

> [!example]- Several clefs, one staff for each
> ```html-embed
> scales/resources/html/score_show.html#locked&clef=treble,bass,alto,tenor&notes=G4:1/1&notes2=F3:1/1&notes3=C4:1/1&notes4=C4:1/1&drums=kick:1/2,snare&play
> 325
> caption: Five clefs. Treble: G4 in its curl. Bass: F3 between its dots. Alto and tenor: C4 at the middle. Percussion: kick, snare
> ```
> Used in [[clefs]].

> [!example]- Notes together
> ```html-embed
> scales/resources/html/score_show.html#locked&notes=C4%2BDb4:1/1&play
> 109
> caption: C and D flat together: a single semitone apart
> ```
> Used in [[ugly]].

> [!example]- One note, and rests to fill the bar
> ```html-embed
> scales/resources/html/score_show.html#locked&notes=C4:3/8&play
> 106
> caption: A dotted quarter: three eighths long
> ```
> Used in [[dots and ties]]; with other notes in [[rhythm score notation]].

> [!example]- One note in another time
> ```html-embed
> scales/resources/html/score_show.html#locked&time=4/2&notes=C4:2/1&play
> 106
> caption: A breve fills one bar of 4/2
> ```
> Used in [[rhythm score notation]].

> [!example]- With its Settings panel
> ```html-embed
> scales/resources/html/score_show.html#locked&key=C&scale=major&dev
> 108
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
