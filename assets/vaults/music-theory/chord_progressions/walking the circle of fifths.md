---
description: "Roots that fall by fifths walk the circle of fifths one step at a time: ii V I is the short walk, a circle progression the long one."
---
Here's the strongest move in tonal music: a root that falls a fifth. G down to C. D down to G. Your ear hears it as an arrival every time.

Now look at the wheel from [[Circle of fifths]]. Going counterclockwise, every step is a fifth down: C, F, B♭, and on around. So a root that falls a fifth is one step counterclockwise. A [[what a progression is#^def-chord-progression|chord progression]] whose roots keep falling by fifths is a literal walk around the wheel.

The short walk is ii V I. In C the roots are D, G, C: two steps counterclockwise, three stops, landing home. It's the workhorse of jazz. Press Run on [[chord_progression]] with `key_name="C"`, `mode_name="major"` and `progression=["ii", "V", "I"]`.

Try it: tap D on the wheel, then G, then C. That's the walk.

```html-embed
circle_of_fifths/resources/html/circle_of_fifths.html
746
```

A **circle progression** walks the whole way: roots falling by fifths through all seven chords of the [[building a triad#^def-key|key]]. In C that's I IV vii° iii vi ii V I, roots C F B E A D G C. ^def-circle-progression

Run it: `progression=["I", "IV", "vii°", "iii", "vi", "ii", "V", "I"]`. Every step falls a perfect fifth except one. F down to B is a diminished fifth, a tritone, because C major has no B♭. That's the oddball again, the same B that makes the diminished triad in [[triads in a key]]. On the wheel, F to B is a jump across, not a step.

Watch the walk instead of picturing it: every root, one arrow at a time, and the one long jump across.

```html-embed
chord_progressions/resources/html/progression_on_the_wheel.html
780
```

Not everything is a walk. I IV V is C, F, G: three neighbours on the wheel, a little patch around home, not a path. I vi IV V is C, A, F, G: the first move is a third, so no path either, but all four live in C's neighbourhood: F, C, G and C's relative minor, A minor.

The wheel walks keys too, not just chords. Go from C to G to D and you've changed key one clockwise step at a time, one new sharp per step. [[using the circle of fifths]] has the rest of the wheel's tricks.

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
<span>&larr; <a class="internal-link" data-href="how a progression ends" href="how a progression ends" style="color:#1963D1;">how a progression ends</a></span>
<span>&uarr; <a class="internal-link" data-href="Chord progressions" href="Chord progressions" style="color:#1963D1;">Chord progressions</a></span>
</div>
