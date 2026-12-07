---
description: "Build a triad straight out of a scale: the 1st, 3rd and 5th notes, then choose which note of the scale to start counting from."
---
Take the C major scale you already know: C D E F G A B. Now get lazy. Pick a note, skip the next one, take the one after, skip again, take again. Start on C and you get C, E, G. That's a **triad**. Three notes, and the chord most Western music runs on.

Here's the whole method. Choose a note and a kind of scale: here, C and major. That gives you a scale. A triad is its 1st, 3rd and 5th notes. You count notes of the scale, not half steps, not interval names.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 1
show: piano, staff, guitar, mandolin, lute
controls: tonic, scale, instrument
numerals: no
```

Try it: pick a note, pick a kind of scale, pick an instrument. The staff shows the scale and the triad it hands you; the instrument shows the same three notes. Change the note and the triad follows.

Each of the three has a job. The 1st note is the **root**: it gives the chord its name. The 3rd note is the **third**, the 5th note is the **fifth**. Root, third, fifth. Every triad in this chapter is those three jobs and nothing else.

Why "stacking thirds"? From C up to E is a third. From E up to G is another third. A triad is two thirds piled on top of each other, like plates. Stack in thirds and you get the chords Western harmony has leaned on for centuries. Stack any other way and you get something else, which is a story for another day.

The method doesn't care which note you choose. G and major: G, B, D. A and natural minor: A, C, E. Same recipe every time. They won't all sound alike, though, and the next notes are about why.

Now hear one. Press Run on [[build_triad]] with `tonic="C4"` and `quality="major"`. Then change the tonic to `"G4"` and run it again. Same shape, new place, same chord type.

One thing doesn't matter: where the notes sit. Spread them across the keyboard, double one, put E on the bottom: still a C major triad. Which note ends up lowest has its own name, [[inversion]], and its own page. For now, keep the root on the bottom and let the thirds do the work.

Not sure what makes a third a third? [[thirds and fifths]] counts it out.

Same key, one more choice: where you start counting. So far you started on the 1st note, C, and got C, E, G. Nobody said you had to. A note and a kind of scale give you a key, seven notes, and for now they're the only ones you get.

Start on the 2nd. D becomes your 1st. Count to the 3rd note of the scale and you land on F. Count to the 5th and you land on A. D, F, A. Same key, same seven notes, no sharp or flat snuck in. The only thing you changed is where you started counting.

Try it: pick a note and a scale, then choose where to start counting. The 2nd note is already chosen.

```forge-scale
mode: triad
tonic: C
scale: major
degree: 2
show: piano, staff, guitar, mandolin, lute
controls: tonic, scale, instrument, degree
title: Same key, a different start
caption: Pick a note and a scale, then choose which note of the scale to start counting from.
```

See the label on the widget? That's a Roman numeral, and it packs two facts into one mark. The number is where you started counting: the 1st note of the key is I, the 2nd is II, and so on up to VII. The way it's written tells you the kind of triad: a capital numeral means major, a small one means minor, a small one with ° means diminished, a capital with + means augmented. C, E, G starts on the 1st note and comes out major, so it's I. D, F, A starts on the 2nd and comes out minor, so it's ii. The little legend under the staff is the same key, printed for when you forget.

The system has a name: Roman numeral notation, or Roman numeral analysis if you want to sound like you went to a conservatory. Read every one as a number plus a mark: the number says where you started counting, the mark says what kind of triad came out. In C major the seven read I ii iii IV V vi vii°: C, Dm, Em, F, G, Am, B°. The numeral names a position in the key, not a set of notes. So IV is F major in C, and C major in G: same position, different key. The marks never change: capital for major, small for minor, ° for diminished, + for augmented.

That's a bigger deal than it looks. Every note of the key can be a starting point. Seven notes, seven starting points, seven triads, all out of one key. They don't come out the same, either: D, F, A has a darker color than C, E, G, and one of the seven is a real oddball. [[triads in a key]] lines them all up.

Next: [[the four kinds of triad]], or what two stacked thirds can make.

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
<span><a class="internal-link" data-href="the four kinds of triad" href="the four kinds of triad" style="color:#1963D1;">the four kinds of triad</a> &rarr;</span>
</div>
