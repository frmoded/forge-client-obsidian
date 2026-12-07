---
description: "Build a triad on every note of the C major scale, using only the scale's notes, and find the fixed pattern: three major, three minor, one diminished."
---
Run the skip trick on all seven notes of C major, and use only notes from the scale. No sharps, no flats, no cheating. Here's what falls out:

- C, E, G: major
- D, F, A: minor
- E, G, B: minor
- F, A, C: major
- G, B, D: major
- A, C, E: minor
- B, D, F: diminished

Read the qualities top to bottom: major, minor, minor, major, major, minor, diminished. Learn that line once. It's the same in every major key, because every major scale is built from the same pattern of steps, and the triads just inherit it.

Check it in G major. G B D is major. A C E is minor. B D F♯ is minor. C E G, major. D F♯ A, major. E G B, minor. F♯ A C, diminished. Same line, new notes.

Two things to notice. First, the major scale never hands you an augmented triad. Not once, on any note. If you want one, you have to bring in a note from outside the key. Second, there's one oddball: the triad on the seventh note. B up to D is 3 half steps, D up to F is 3 more. Two minor thirds, a squeezed fifth. It's the only triad in the key whose fifth isn't perfect, and it sounds like it: tense, leaning, waiting to go somewhere.

Try it: switch the tonic and watch the seven chords change while the pattern of qualities holds.

```forge-scale
mode: free
tonic: C
scale: major
show: piano, staff, diatonic
```

Now hear all seven in a row. Press Run on [[chord_progression]] with `key_name="C"`, `mode_name="major"` and `progression=["I", "ii", "iii", "IV", "V", "vi", "vii°"]`. Listen for the three bright ones, the three darker ones, and the one that sounds like it's holding its breath.

So a major key hands you three kinds of triad: major, minor and diminished. You didn't pick them. The scale picked the thirds for you, and the next note says what those thirds are. The Roman numerals in that progression are the ones from [[where do we start counting (roman numerals)]]; [[diatonic_chord]] has the same seven chords in reference form.

Your turn: build the triads of a key yourself, no list to lean on.

```html-embed
triads/resources/html/triad_build_the_triads_of_a_key.html
426
```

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
<span>&larr; <a class="internal-link" data-href="where do we start counting (roman numerals)" href="where do we start counting (roman numerals)" style="color:#1963D1;">where do we start counting (roman numerals)</a></span>
<span>&uarr; <a class="internal-link" data-href="Triads" href="Triads" style="color:#1963D1;">Triads</a></span>
<span><a class="internal-link" data-href="four kinds of triad" href="four kinds of triad" style="color:#1963D1;">four kinds of triad</a> &rarr;</span>
</div>
