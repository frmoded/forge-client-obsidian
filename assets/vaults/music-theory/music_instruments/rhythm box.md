A **step sequencer** turns a bar of music into a grid: time runs left to right in fixed slots, and each slot is either on or off for a given sound. The grid below quantizes each beat into four 16th notes — the standard resolution for a drum pattern, fine enough for most grooves without needing to place a note "between the lines." Sixteen steps make one 4/4 bar; the thicker dividers mark where each beat starts, the same "landmark, not every line" idea as [[note value|beat subdivisions]] in standard notation.

Program a pattern by clicking steps for kick, snare and hi-hat, then press Play. Mute (M) and Solo (S) isolate a channel; Swing delays every off-beat 16th for a looser feel; four pattern banks (A–D) let you switch between variations without stopping playback — useful for building up a beat section by section, the same way a real drum machine's pattern-chaining works.

```html-embed
music_instruments/resources/html/rhythm_box.html
439
```

**Beyond the kit.** The grid isn't limited to kick, snare and hi-hat anymore: **Add instrument** brings in a bell, claves, a high conga and a low conga, and a rhythm shows exactly one row for each instrument it uses — so a bell pattern is a single row, honest and uncluttered. The meter menu has grown to match: 4/4, 3/4, **12/8**, **6/8** and **5/4**, with the steps grouped the way the meter feels (threes in 12/8 and 6/8, fours in 5/4). Go to [[bell_12_8]] for the West African bell, [[clave]] for the clave that half of Latin music hangs on, [[tresillo]] for the 3+3+2 cell, [[hemiola]] for two-against-three, and [[tha_dhi_gi_na_thom]] for a Carnatic five-beat phrase played on hand drums — a stylised kit rendering, the drums standing in for the syllables. Same grid, very different worlds.

**Grid or circle.** The **Grid | Circle** switch beside the transport redraws the same bar as a circle: step 1 at the top, time running clockwise, one ring per instrument (the first one outermost). Click a dot to toggle a hit, exactly as in the grid. **One toolbar** sits above both views, and its controls are the same, in the same order, whichever view you are in: the **Add instrument** menu first (a bell, claves, a high conga or a low conga — in the circle it arrives as another ring), then **‹ ›** shift *every* instrument one step earlier or later, **⇆ Mirror** plays the bar backwards — the last step becomes the first, every instrument at once, with each hit keeping its loudness, so the son clave's 3-2 turns into its reverse, and pressing Mirror a second time puts it back exactly — and **↺ ↻** turn only the *selected* instrument, counter-clockwise (one step earlier) or clockwise (one step later), leaving the others exactly as they are. To select an instrument, click its name in the grid, or its chip in the circle's toolbar; the highlighted one is selected, and it stays selected when you flip between the views. In the circle the toolbar carries three extras after those: **↑ ↓** move the selected ring outward or inward, and **△**, which joins one ring's hits into a polygon, the quickest way to *see* why a rhythm feels the way it does. The circle is only as big as its rings need, so both views leave more of the page to the music. Set the tempo with **− +**. Switching views changes nothing but how you look at the hits. Up to four instruments fit legibly — at four the Add menu greys out in the circle and says so; with more, the circle says so and the grid stays. The meter menu also offers **4/4 (eighth notes)**: one bar in eight steps instead of sixteen, for patterns that never need the in-between 16ths.

**Put a rhythm in your own note.** No data note to point at, no second Beat Box to paste. The whole rhythm rides in the embed's path line, after the `#`:

````
```html-embed
music_instruments/resources/html/rhythm_show.html#meter=4/4&tempo=100&kick=x...|..x.|....|x...
246
```
````

Read it left to right. `meter=` sets the bar, `tempo=` the speed. Each instrument (`kick`, `snare`, `hihat`, `bell`, `claves`, `conga_high`, `conga_low`) gets one character per step: `x` a hit, `X` an accent, `o` a soft hit, `.` a rest. The `|` is there for your eyes only; the page ignores it. Tack on `&swing=` with anything from 0 to 100 to loosen the off-beats, `&view=circle` to start on the circle, or `&locked` to show only the picture and Play. The second line is the height in pixels. That's the whole thing.

It's a playground, on purpose. Click cells, shove the tempo, change the meter: nothing is saved, ever. Reset puts the pattern back exactly as the line wrote it. Wreck it as often as you like. Here's the tresillo, ready to wreck:

```html-embed
music_instruments/resources/html/rhythm_show.html#meter=4/4&tempo=100&kick=x...|..x.|....|x...
246
```
