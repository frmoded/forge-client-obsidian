---
description: "Build a triad straight out of a scale: pick a root, skip a note, take one, skip a note, take one. Three notes, two stacked thirds."
---
Take the C major scale you already know: C D E F G A B. Now get lazy. Pick a note, skip the next one, take the one after, skip again, take again. Start on C and you get C, E, G. That's a triad. Three notes, and the chord most Western music runs on.

Here's the whole method. Choose a note and a kind of scale: here, C and major. That gives you a scale. A triad is its 1st, 3rd and 5th notes. You count notes of the scale, not half steps, not interval names.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 1
show: piano, staff, guitar, mandolin, lute
controls: tonic, scale, instrument
title: Pick a note, a scale, an instrument
caption: Choose a note and a kind of scale; the triad is its 1st, 3rd and 5th notes.
```

Try it: pick a note, pick a kind of scale, pick an instrument. The staff shows the scale and the triad it hands you; the instrument shows the same three notes. Change the note and the triad follows. The I, i and i° labels are Roman numerals; [[names and numbers]] explains them.

Each of the three has a job. The 1st note is the **root**: it gives the chord its name. The 3rd note is the **third**, the 5th note is the **fifth**. Root, third, fifth. Every triad in this chapter is those three jobs and nothing else.

Why "stacking thirds"? From C up to E is a third. From E up to G is another third. A triad is two thirds piled on top of each other, like plates. Stack in thirds and you get the chords Western harmony has leaned on for centuries. Stack any other way and you get something else, which is a story for another day.

The method doesn't care which note you choose. G and major: G, B, D. A and natural minor: A, C, E. Same recipe every time. They won't all sound alike, though, and the next notes are about why.

Now hear one. Press Run on [[build_triad]] with `tonic="C4"` and `quality="major"`. Then change the tonic to `"G4"` and run it again. Same shape, new place, same chord type.

One thing doesn't matter: where the notes sit. Spread them across the keyboard, double one, put E on the bottom: still a C major triad. Which note ends up lowest has its own name, [[inversion]], and its own page. For now, keep the root on the bottom and let the thirds do the work.

Not sure what makes a third a third? [[thirds and fifths]] counts it out.

Next: [[where do we start counting]]. Same key, one more choice.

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
<span>&uarr; <a class="internal-link" data-href="Triads" href="Triads" style="color:#1963D1;">Triads</a></span>
<span><a class="internal-link" data-href="where do we start counting" href="where do we start counting" style="color:#1963D1;">where do we start counting</a> &rarr;</span>
</div>
