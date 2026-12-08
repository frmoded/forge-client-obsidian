---
description: "Seven chords in a key do only three jobs: tonic is home, subdominant leaves, dominant pulls back. Here's who does which."
---
Seven chords in a [[what a progression is#^def-key|key]], and only three jobs to go around. That's the closest thing harmony has to a plot.

A chord's job is its **harmonic function**: what it does in a [[what a progression is#^def-chord-progression|chord progression]], not which notes it has. ^def-harmonic-function

The **tonic** is home and rest. In C major that's I, C major, with vi, A minor, as its stand-in: the two share two of their three notes. ^def-tonic

The **subdominant** is the leaving: IV and ii. It walks you out the door and sets up the pull. ^def-subdominant

The **dominant** is tension that wants home: V and vii°. Both lean hard on the tonic, so they trade places easily. ^def-dominant

Inside one job the chords are roughly interchangeable. V and vii° both pull home. IV and ii both set it up. vi sits in for I when you want home with a cloud over it. iii sits on the fence; leave it for later.

Play the plot. Press Run on [[chord_progression]] with `key_name="C"`, `mode_name="major"` and `progression=["I", "IV", "V", "I"]`: home, leaving, pull, home. Then `["I", "ii", "V", "I"]`: same shape, a different leaving chord. Then `["I", "vi", "IV", "V"]`: home, home's stand-in, leaving, and it stops on the pull. Feel it hang there?

```forge-scale
mode: free
tonic: C
scale: major
show: piano, staff, diatonic
caption: Try it: switch the tonic and watch the seven chords change; the three jobs stay put.
```

The reference versions are [[harmonic_function]] and [[diatonic_chord]].

Next: [[how a progression ends]], or what happens on the last chord.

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
<span>&larr; <a class="internal-link" data-href="what a progression is" href="what a progression is" style="color:#1963D1;">what a progression is</a></span>
<span>&uarr; <a class="internal-link" data-href="Chord progressions" href="Chord progressions" style="color:#1963D1;">Chord progressions</a></span>
<span><a class="internal-link" data-href="how a progression ends" href="how a progression ends" style="color:#1963D1;">how a progression ends</a> &rarr;</span>
</div>
