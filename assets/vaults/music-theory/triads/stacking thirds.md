---
description: "Build a triad straight out of a scale: pick a root, skip a note, take one, skip a note, take one. Three notes, two stacked thirds."
---
Take the C major scale you already know: C D E F G A B. Now get lazy. Pick a note, skip the next one, take the one after, skip again, take again. Start on C and you get C, E, G. That's a triad. Three notes, and the chord most Western music runs on.

Each of the three has a job. The bottom note is the **root**: it gives the chord its name. The middle one is the **third**, because it sits three letters up from the root: C D E. The top one is the **fifth**, five letters up: C D E F G. Root, third, fifth. Every triad in this chapter is those three jobs and nothing else.

Why "stacking thirds"? From C up to E is a third. From E up to G is another third. A triad is two thirds piled on top of each other, like plates. Stack in thirds and you get the chords Western harmony has leaned on for centuries. Stack any other way and you get something else, which is a story for another day.

Try it: click any note of the scale on the staff. The triad built on that note shows up on the keyboard and on its own staff.

```forge-scale
mode: triad
tonic: C
scale: major
show: piano, staff
```

The skip trick works from any note. Start on D: D, F, A. Start on G: G, B, D. Start on B: B, D, F. Same recipe every time. They won't all sound alike, though, and the next note is about why.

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
