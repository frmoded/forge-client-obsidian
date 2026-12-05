---
description: "Build a triad straight out of a scale: pick a root, skip a note, take one, skip a note, take one. Three notes, two stacked thirds."
---
Take the C major scale you already know: C D E F G A B. Now get lazy. Pick a note, skip the next one, take the one after, skip again, take again. Start on C and you get C, E, G. That's a triad. Three notes, and the chord most Western music runs on.

Here's the whole method. Choose a note and a kind of scale: here, C and major. That gives you a scale. A triad is its 1st, 3rd and 5th notes. You count notes of the scale, not half steps, not interval names.

Each of the three has a job. The 1st note is the **root**: it gives the chord its name. The 3rd note is the **third**, the 5th note is the **fifth**. Root, third, fifth. Every triad in this chapter is those three jobs and nothing else.

Why "stacking thirds"? From C up to E is a third. From E up to G is another third. A triad is two thirds piled on top of each other, like plates. Stack in thirds and you get the chords Western harmony has leaned on for centuries. Stack any other way and you get something else, which is a story for another day.

Try it: click any note of the scale on the staff. The triad built on that note shows up on the keyboard and on its own staff. The I, i and i° labels are Roman numerals; [[names and numbers]] explains them.

```forge-scale
mode: triad
tonic: C
scale: major
show: piano, staff, guitar, mandolin, lute
controls: no
title: Pick a note, get a triad
caption: Click any note of C major on the staff; its triad lands on every instrument.
```

Choose C major and its 1st note, and you get C, E, G.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 1
show: piano, staff, guitar, mandolin, lute
controls: no
title: C major, 1st note: C E G
caption: Take C, skip D, take E, skip F, take G. The C major triad.
```

Choose C major and its 2nd note, and you get D, F, A.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 2
show: piano, staff, guitar, mandolin, lute
controls: no
title: C major, 2nd note: D F A
caption: Same skips from D: D, F, A. A minor triad, straight out of C major.
```

The skip trick works from any note. Start on G: G, B, D. Start on B: B, D, F. Same recipe every time. They won't all sound alike, though, and the next note is about why.

Now hear one. Press Run on [[build_triad]] with `tonic="C4"` and `quality="major"`. Then change the tonic to `"G4"` and run it again. Same shape, new place, same chord type.

One thing doesn't matter: where the notes sit. Spread them across the keyboard, double one, put E on the bottom: still a C major triad. Which note ends up lowest has its own name, [[inversion]], and its own page. For now, keep the root on the bottom and let the thirds do the work.

Not sure what makes a third a third? [[thirds and fifths]] counts it out.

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
<span><a class="internal-link" data-href="four kinds of triad" href="four kinds of triad" style="color:#1963D1;">four kinds of triad</a> &rarr;</span>
</div>
