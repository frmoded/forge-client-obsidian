# 2026-12-23-1250: the notes the Time board copies, on the REAL Recipe parser and the REAL music engine. argv: the engine's folder, a json list of { key, text, midi, beats, plan } (the board's own triads, lengths and drum plan). For every note: its Recipe is parsed, transpiled and run,
# and the Score must hold the board's chords (start, length, pitches) and exactly the board's drum hits (which voice, which beat). Prints one line of json: { notes, equal, different: [the first three] }. Used by src/circle-to-score-note-1250.test.ts (a sample) and scripts/dev/prove-board-notes-1250.mjs (every key, every seat).
import json, sys, warnings
warnings.filterwarnings('ignore'); sys.path.insert(0, sys.argv[1])
from forge.recipe import parser, transpiler
import forge.music.lib as lib
from music21 import percussion
names = {k: getattr(lib, k) for k in dir(lib)}
notes, equal, different = json.load(open(sys.argv[2])), 0, []
for n in notes:
    scope = dict(names)
    try:
        exec(transpiler.transpile(parser.parse(n['text'].split('# Recipe\n\n')[1])), scope)
        score = scope['compute'](None)
    except Exception as e:
        different.append([n['key'], type(e).__name__ + ': ' + str(e)]); continue
    chords = [[float(c.getOffsetInHierarchy(score)), float(c.quarterLength), [p.midi for p in c.pitches]] for c in score.recurse().getElementsByClass('Chord') if not isinstance(c, percussion.PercussionChord)]
    at, want = 0, []
    for beats, midi in zip(n['beats'], n['midi']):
        want.append([float(at), float(beats), midi]); at += beats
    hits = []
    for part in score.parts:
        name = (part.partName or '').lower()
        voice = 'kick' if 'kick' in name else 'snare' if 'snare' in name else 'hihat' if 'hat' in name else None
        if voice: hits += [[float(x.getOffsetInHierarchy(part)), voice] for x in part.recurse().notes]
    plan = [[float(h['at']), h['voice']] for h in n['plan']]
    if chords == want and sorted(hits) == sorted(plan): equal += 1
    else: different.append([n['key'], chords, want, sorted(hits), sorted(plan)])
print(json.dumps({'notes': len(notes), 'equal': equal, 'different': different[:3]}))
