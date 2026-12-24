# 2026-12-23-1250: the notes the Time board copies, on the REAL Recipe parser and the REAL music engine. argv: the engine's folder, a json list of { key, text, midi, beats, plan } (the board's own triads, lengths and drum plan). For every note: its Recipe is parsed, transpiled and run,
# and the Score must hold the board's chords (start, length, pitches) and exactly the board's drum hits (which voice, which beat). Prints one line of json: { notes, equal, different: [the first three] }. Used by src/circle-to-score-note-1250.test.ts (a sample) and scripts/dev/prove-board-notes-1250.mjs (every key, every seat).
# 2026-12-23-1253: and the MIDI the engine exports (multi_staff_midi_base64, what the player sounds) must play the same: the drums on channel 10 on the keys 35, 38 and 42 at the plan's beats, the chords on another channel with their starts and lengths: midi_equal, drum_keys (only with a third argument, `midi`).
# 2026-12-24-1258: a bar loaded on the board: beats are compared to a millionth in the Score (a third of a beat has no end) and to one tick in the MIDI, and where the plan has levels (`vel`; a plain hit beside them is 90) the exported MIDI must have them: levels_equal of the notes that have any (with_levels).
import base64, json, sys, warnings
warnings.filterwarnings('ignore'); sys.path.insert(0, sys.argv[1])
from forge.recipe import parser, transpiler
import forge.music.lib as lib
from forge.core.serialization import serialize_result
from music21 import midi as m21midi, percussion
names = {k: getattr(lib, k) for k in dir(lib)}
MIDI, KEY = sys.argv[3:] == ['midi'], {'kick': 35, 'snare': 38, 'hihat': 42}
TICK = 0
def same(a, b):   # equal lists: the times (floats) within one tick of the MIDI file, which has no third of a beat; keys and levels (ints) exactly
    return len(a) == len(b) and all(len(x) == len(y) and all((x[i] == y[i] if isinstance(x[i], int) and isinstance(y[i], int) else abs(x[i] - y[i]) <= TICK) for i in range(len(x))) for x, y in zip(a, b))
def sounding(b64):
    f = m21midi.MidiFile(); f.readstr(base64.b64decode(b64)); drums, rest, first = [], [], None
    for track in f.tracks:
        now, on = 0, {}
        for e in track.events:
            if e.isDeltaTime(): now += e.time
            elif e.isNoteOn(): on[(e.channel, e.pitch)] = (now, e.velocity)
            elif e.isNoteOff():
                a, vel = on.pop((e.channel, e.pitch)); first = a if first is None else min(first, a); (drums if e.channel == 10 else rest).append([a, now, e.pitch, vel])
    global TICK; TICK = 1.01 / f.ticksPerQuarterNote; q = lambda t: (t - first) / f.ticksPerQuarterNote
    return sorted([q(a), p] for a, _, p, _ in drums), sorted([q(a), q(b), p] for a, b, p, _ in rest), sorted([q(a), p, v] for a, _, p, v in drums)
notes, equal, different, midi_equal, drum_keys, with_levels, levels_equal = json.load(open(sys.argv[2])), 0, [], 0, set(), 0, 0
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
        if voice: hits += [[round(float(x.getOffsetInHierarchy(part)), 6), voice] for x in part.recurse().notes]
    plan = [[round(float(h['at']), 6), h['voice']] for h in n['plan']]
    if chords == want and sorted(hits) == sorted(plan): equal += 1
    else: different.append([n['key'], chords, want, sorted(hits), sorted(plan)])
    sound = serialize_result(score).get('multi_staff_midi_base64') if MIDI else None
    if sound is None: continue
    drums, rest, loud = sounding(sound); drum_keys |= {p for _, p in drums}
    if same(drums, sorted([a, KEY[v]] for a, v in plan)) and same(rest, sorted([a, a + d, p] for a, d, ps in want for p in ps)): midi_equal += 1
    if any('vel' in h for h in n['plan']):
        with_levels += 1; own = {h['voice'] for h in n['plan'] if 'vel' in h}; want_levels = sorted([round(float(h['at']), 6), KEY[h['voice']], h.get('vel', 90)] for h in n['plan'] if h['voice'] in own)
        if same([x for x in loud if x[1] in {KEY[v] for v in own}], want_levels): levels_equal += 1
print(json.dumps({'notes': len(notes), 'equal': equal, 'different': different[:3], **({'midi_equal': midi_equal, 'drum_keys': sorted(drum_keys), **({'with_levels': with_levels, 'levels_equal': levels_equal} if with_levels else {})} if MIDI else {})}))
