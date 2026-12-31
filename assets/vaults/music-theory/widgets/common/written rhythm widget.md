---
description: "The written rhythm widget, live, with its settings and the ways the lessons use it."
---
Back to [[all widgets]].

Plays a rhythm written in one line, here the tresillo; move a hit, wreck it, and Reset puts it back.

```html-embed
music_instruments/resources/html/rhythm_show.html#meter=4/4&tempo=100&kick=x...|..x.|....|x...
246
caption: The tresillo in one bar of 4/4: play it, move a hit, and Reset brings it back
```

Taught in [[rhythm box]], [[bell_12_8]], [[clave]], [[hemiola]], [[tha_dhi_gi_na_thom]], [[tresillo]].

## Settings

They stand after the `#` in the first line of the block, with `&` between them.

| setting | values | without it | what it does |
|---|---|---|---|
| `kick`, `snare`, `hihat`, `bell`, `claves`, `conga_high`, `conga_low` | steps: `x` a hit, `X` an accent, `o` a soft hit, `.` a rest; bars between the beats are allowed | no such row | one row; at least one row is needed |
| `meter` | `4/4`, `3/4`, `12/8`, `6/8`, `5/4` | `4/4` | the time signature: 16, 12, 12, 6 or 20 steps (4/4 also 8) |
| `tempo` | 40 to 240 | `120` | beats in a minute |
| `swing` | 0 to 100 | `0` | how late the off-beats come, in percent |
| `view` | `grid`, `circle` | `grid` | rows of steps, or a circle |
| `locked` | on | off | the rhythm as it is: nothing to change, only Play |
| `dev` | on | off | a folded line Settings under the widget: a control for each setting, and the line to copy |

## Variants

> [!example]- A bell pattern in 12/8
> ```html-embed
> music_instruments/resources/html/rhythm_show.html#meter=12/8&tempo=120&bell=x.x|.xx|.x.|x.x
> 246
> ```
> Used in [[bell_12_8]].

> [!example]- Clave
> ```html-embed
> music_instruments/resources/html/rhythm_show.html#meter=4/4&tempo=100&claves=x..x|..x.|..x.|x...
> 246
> ```
> Used in [[clave]].

> [!example]- The same clave, drawn as a circle
> ```html-embed
> music_instruments/resources/html/rhythm_show.html#meter=4/4&tempo=100&claves=x..x|..x.|..x.|x...&view=circle
> 468
> ```
> Used in [[clave]].

> [!example]- Hemiola: two against three
> ```html-embed
> music_instruments/resources/html/rhythm_show.html#meter=3/4&tempo=120&kick=x...|..x.|....&hihat=x...|x...|x...
> 302
> ```
> Used in [[hemiola]].

> [!example]- Tha dhi gi na thom, on two congas
> ```html-embed
> music_instruments/resources/html/rhythm_show.html#meter=5/4&tempo=90&conga_high=X...|o...|o...|o...|....&conga_low=....|....|....|....|X...
> 302
> ```
> Used in [[tha_dhi_gi_na_thom]].

> [!example]- With its Settings panel
> ```html-embed
> music_instruments/resources/html/rhythm_show.html#meter=4/4&tempo=100&kick=x...|..x.|....|x...&dev
> 274
> ```
> Open Settings under the widget. Each change there changes the widget and the line to copy into a note.
