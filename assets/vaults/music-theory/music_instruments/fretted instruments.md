---
description: "Guitar, lute and mandolin on one fretboard widget: how each is tuned, what makes it odd, and where it came from."
---
Three plucked instruments, one widget. The guitar, the lute and the mandolin all pick a pitch by stopping a string at a fret; they part ways on strings, tuning and whether the frets move. The switch in the widget below flips between them, and to the [[piano]], which has its own note.

```html-embed
music_instruments/resources/html/instruments.html
414
```

## Guitar

Standard tuning sets the six open strings to **E2 A2 D3 G3 B3 E4** — the same pitch classes ([[pitch class]]) as any other instrument, just fixed as starting points a few [[semitone|semitones]] apart (four, between the G and B strings; five, everywhere else). Moving up one fret raises a string by exactly one semitone, so once you know where a note is on one string, the rest follow from counting.

Twelve frets is exactly one [[octave]]: fret 12 on any string is the same [[pitch class]] as that string open, one octave higher. The pattern then repeats. Every note on the fretboard, open string through fret 12, is in the widget above: pick Guitar, click positions to hold them, then press Together for a chord, or Up or Down for an arpeggio. Click a position, or move to it with the arrow keys, to see its note name.

Notice the same [[pitch class]] shows up in several places at once — e.g. the open 2nd string (B3) and fret 4 of the 3rd string are both B, just reached differently. That's the thing a guitar has that a piano doesn't: [[piano|a piano has exactly one key per pitch class per octave]]; a guitar reaches most pitch classes on more than one string.

### Tuning

Between neighbouring strings the gaps, in semitones (half steps), are 5, 5, 5, 4, 5: E to A, A to D, D to G, then G to B, then B to E. Four of the gaps are a perfect fourth, and the G–B gap, one semitone smaller, is a major third. Together that is 24 semitones, exactly two octaves from the low E2 to the high E4.

Why so? A hand covers about four frets comfortably, and a fourth is five semitones, so each string reaches just past the open note of its neighbour: the fifth fret of one string sounds the next string's open note (the fourth fret, for G to B), which is how guitarists tune by ear. Fourths spread six strings across two octaves while keeping everything within reach of one hand, and the single major third makes ordinary chords, built from thirds and fifths, fit under the fingers in compact shapes. Some players use all fourths instead, and pay for it with wider stretches in those chords.

### Two differences from the piano

First, a piano key is a fixed pitch: one key per pitch per octave. A guitarist chooses a pitch by stopping a string, so most pitches can be played in several places. Second, the piano lets each finger play any key independently, while a guitar has six strings and one stopping hand, so at most six notes can sound at once, one per string.

That limit has a sharper edge: some notes can never sound together. A string sounds one pitch at a time, because the fretting finger blocks the string beyond it, so two notes that exist only on the same string cannot be played at once. Low E2 and F2, for example, are both on the lowest string only (open and first fret), so no guitarist can play them together. Fingers also block neighbouring strings, and a hand spans only about four frets, which rules out more combinations. On a piano these are simply two keys.

## Lute

The **lute** is a plucked string instrument with a deep, pear-shaped body, a neck with **frets**, and strings grouped in pairs called **courses** (the highest is usually a single string). A Renaissance six-course lute is tuned in perfect fourths, except for one major third between the third and fourth courses.

The frets are what make the lute interesting here: they are loops of gut tied around the neck, so a player can slide them and decide where each semitone falls. Every fret is a fixed stopping point on the string, just like the movable bridge of the [[monochord]], and the ratios between fret positions are the tuning (see [[the problem with frets]]). Try it: stop a monochord string at 17/18 of its length, the step [[rule of eighteen]] uses for a lute's frets, and compare it with the exact equal-tempered semitone in [[equal temperament]]. Compare the guitar above, whose frets are fixed in metal.

Or try it directly on a lute: pick Lute in the widget above, click positions to hold them, then play them together, up or down. It defaults to the Rule of Eighteen itself; switch the tuning menu to equal temperament, Pythagorean, meantone or well temperament and watch the frets slide to their new positions, the way a lutenist would actually retie them.

## Mandolin

The **mandolin** is a small plucked string instrument with a bowl or flat back and a fretted neck. It has four **courses** (pairs) of metal strings, so eight strings in all, and each pair is played as one note. It is tuned in fifths, like a violin: from the lowest pair up, G, D, A, E (G3 D4 A4 E5). A modern neck has about 20 frets, and the scale length is about 13 inches (330 mm).

Because the tuning is in fifths, each pair of neighbouring open courses is a perfect fifth apart (see [[Intervals]]).

Try it: pick Mandolin in the widget above, click a position to hold it, then play the notes together, up or down; switch the tuning to hear how the same frets sit in other tunings.

The mandolin's fretboard draws 15 frets and sounds each pair as one note. Its tuning menu changes the tuning system (equal temperament by default, Pythagorean, quarter-comma meantone, Werckmeister III), which moves the frets slightly, most visibly at fret 6 in Pythagorean.

## History

The word "guitar" comes from the Spanish *guitarra*. By 1200 Spain had two instruments with that name, the *guitarra latina* and the *guitarra morisca*, and the Spanish vihuela of the 15th and 16th centuries was a major influence. The five-course baroque guitar appeared in mid-16th-century Spain and stayed popular in Spain, Italy and France into the mid-18th century. Placing the frets was a tuning problem from the start — see [[the problem with frets]] and the lute above.

Around 1850 Spanish makers, notably Antonio de Torres, settled the modern form; Torres enlarged the body and introduced fan bracing, which made the guitar much louder. The electric guitar followed: the first were patented in 1937, and solid-body designs came from Gibson (with Les Paul, whose experiments began with the [[railroad guitar]]) and Leo Fender after the Second World War.

Short-necked lutes from Gandhara are the ancestor of the Islamic, the East Asian and the European lute families. The Persian barbat became the Arab oud, which the Moors brought to Andalusia after 711 and which spread north through Sicily, reaching Germany by the 14th and 15th centuries.

The lute dominated secular music in the Renaissance, with great players such as Francesco Canova da Milano (1497–1543) and John Dowland (1563–1626); Vincenzo Galilei, whose rule for fret placement gave the world [[rule of eighteen]], was a lutenist too. In the Baroque era it became an accompanying instrument, and after 1800 it almost fell out of use.

The mandolin descends from the lute family, through the small Italian mandola and mandolino of the 17th and 18th centuries. The Neapolitan mandolin gave the instrument its modern form.

<div style="
  display:flex;
  justify-content:space-between;
  font-size:12px;
  color:#666666;
  border-top:1px solid #F2F2EC;
  padding:6px 2px;
  margin:10px 0;
">
<span>&larr; <a class="internal-link" data-href="railroad guitar" href="railroad guitar" style="color:#1963D1;">railroad guitar</a></span>
<span>&uarr; <a class="internal-link" data-href="Music instruments" href="Music instruments" style="color:#1963D1;">Music instruments</a></span>
<span><a class="internal-link" data-href="the problem with frets" href="the problem with frets" style="color:#1963D1;">the problem with frets</a> &rarr;</span>
</div>
