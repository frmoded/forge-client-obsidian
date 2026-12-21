---
description: "Build a triad straight out of a scale: the 1st, 3rd and 5th notes, then choose which scale degree to start on."
---
Take the C major scale you already know: C D E F G A B. Now get lazy. Pick a note, skip the next one, take the one after, skip again, take again. Start on C and you get **C, E, G**. That's a **triad**. Three notes stacked in thirds, and the chord most Western music runs on. It is one kind of three-note chord, not all of them: C, D and E sounded together are three notes too, but they aren't stacked in thirds, so that isn't a triad. ^def-triad

Here's the whole method. Choose a note and a kind of scale: here, C and major. That gives you a scale. A triad is its 1st, 3rd and 5th notes. You count notes of the scale, not half steps, not interval names.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 1
show: piano, staff, guitar, mandolin, lute
controls: tonic, scale, instrument, play
numerals: no
caption: Try it: pick a note, pick a kind of scale, pick an instrument.
```

Each of the three has a job. The 1st note is the **root**: it gives the chord its name. ^def-root

The 3rd note is the **third**. ^def-third

The 5th note is the [[building the circle of fifths (7 half steps)#^def-fifth|fifth]]. Root, third, fifth. Every triad in this chapter is those three jobs and nothing else.

One thing doesn't matter: where the notes sit. Spread them across the keyboard, double one, put E on the bottom: still a C major triad. Which note ends up lowest has its own name, [[inversion]], and its own page. For now, keep the root on the bottom.

A note and a kind of scale give you a **key**: here C and [[what a scale is (the major scale)#^def-major-scale|major scale]], seven notes, and for now they're the only ones you get. ^def-key

## Scale degree

A **scale degree** is a note's place in the scale, counted from the note the scale starts on: the 1st degree, the 2nd, and so on up to the 7th. ^def-scale-degree

Now one more choice: which scale degree to start on. So far you started on the 1st scale degree, C, and got **C, E, G**.

Start on the 2nd scale degree. D becomes your root. Count to the 3rd note of the scale and you land on F. Count to the 5th and you land on A. **D, F, A**. Same key, same seven notes, no sharp or flat snuck in. The only thing you changed is the scale degree you started on.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 2
show: piano, staff, guitar, mandolin, lute
controls: tonic, scale, instrument, degree, play
numerals: no
title: Same key, a different start
caption: Try it: pick a note, a scale, an instrument and a scale degree to start on.
```

That's a bigger deal than it looks. Every scale degree of the key can be a starting point. Seven degrees, seven triads, all out of one key. They don't come out the same, either: **D, F, A** has a darker color than **C, E, G**, and one of the seven is a real oddball. [[naming triads]] lines them all up.

Next: [[naming triads]], or what to call the triads you just built.

<div style="
  display:flex;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  font-size:12px;
  color:#666666;
  border-top:1px solid #F2F2EC;
  padding:6px 2px;
  margin:10px 0;
">
<span>&uarr; <a class="internal-link" data-href="Triads - basic chords" href="Triads - basic chords" style="color:#1963D1;">Triads - basic chords</a></span>
<span><a class="internal-link" data-href="naming triads" href="naming triads" style="color:#1963D1;">naming triads</a> &rarr;</span>
</div>
