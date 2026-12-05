---
type: data
content_type: json
description: "phrase_016 — [[bar_001]] extended to 12 bars: repeat with fills, no tempo change. Then move bar 3 after bar 9; move bar 8 after bar 2; move bar 12 to the start; move bar 12 after bar 1; move bar 12 after bar 2; move bar 12 after bar 3; move bar 12 after bar 4; move bar 12 after bar 5; move bar 12 after bar 6; move bar 12 after bar 7; move bar 12 after bar 8; move bar 12 after bar 9; move bar 12 after bar 10."
links:
  - "[[bar_001]]"
source_facet: description
description_hash: a5d473f8ce3085236c423e34612756849478b3825861b5c5f40b793696927d35
recipe_hash: 14434d2a07f804fc42fb6d6a7b58003f9d52e80577e80e438a41ec7523bee264
python_hash: 6f1d34cbfce642f1a636bf4ab901e156d93e57f6635989909ff2b190ce4b1c8b
recipe_derived_from_description_hash: a5d473f8ce3085236c423e34612756849478b3825861b5c5f40b793696927d35
python_derived_from_recipe_hash: 14434d2a07f804fc42fb6d6a7b58003f9d52e80577e80e438a41ec7523bee264
groups:
  - '{"p":"Extend bar_001 to 12 bars, repeating with fills.","n":1,"at":1,"rep":[],"who":"typed","ts":1795966340705,"len":1,"h":"06072a998355afa4:65"}'
  - '{"p":"swap bars 3 and 9","n":2,"at":2,"rep":[],"who":"service","model":"claude-haiku-4-5-20251001","card":"card-c5b14ed461e7","ts":1795966418680,"len":3,"h":"2c6def7c04d6a01c:149"}'
  - '{"p":"play the whole thing backwards","n":11,"at":4,"rep":[],"who":"service","model":"claude-haiku-4-5-20251001","card":"card-c5b14ed461e7","ts":1795966487656,"len":14,"h":"bb00a576a8b42b09:514"}'
---

# Description

1. Extend [[bar_001]] to 12 bars, repeating with fills.
2. Move bar 3 after bar 9. (you said: swap bars 3 and 9)
3. Move bar 8 after bar 2.
4. Move bar 12 to the start. (you said: play the whole thing backwards)
5. Move bar 12 after bar 1.
6. Move bar 12 after bar 2.
7. Move bar 12 after bar 3.
8. Move bar 12 after bar 4.
9. Move bar 12 after bar 5.
10. Move bar 12 after bar 6.
11. Move bar 12 after bar 7.
12. Move bar 12 after bar 8.
13. Move bar 12 after bar 9.
14. Move bar 12 after bar 10.

# Recipe

Take [[bar_001]].
Repeat it for 12 bars with fills.
Move bar 3 after bar 9.
Move bar 8 after bar 2.
Move bar 12 to the start.
Move bar 12 after bar 1.
Move bar 12 after bar 2.
Move bar 12 after bar 3.
Move bar 12 after bar 4.
Move bar 12 after bar 5.
Move bar 12 after bar 6.
Move bar 12 after bar 7.
Move bar 12 after bar 8.
Move bar 12 after bar 9.
Move bar 12 after bar 10.

# Python

```python
def compute(context):
  base = bar_001()
  bars = extend_rhythm(data=base, bars=12, style='repeat_with_fills', tempo_change_pct=0)
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[3,3]])]
  bars = [x for i, x in _r if i <= 9] + [bars[i - 1] for a, b in [[3,3]] for i in range(a, b + 1)] + [x for i, x in _r if i > 9]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[8,8]])]
  bars = [x for i, x in _r if i <= 2] + [bars[i - 1] for a, b in [[8,8]] for i in range(a, b + 1)] + [x for i, x in _r if i > 2]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 0] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 0]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 1] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 1]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 2] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 2]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 3] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 3]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 4] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 4]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 5] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 5]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 6] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 6]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 7] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 7]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 8] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 8]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 9] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 9]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[12,12]])]
  bars = [x for i, x in _r if i <= 10] + [bars[i - 1] for a, b in [[12,12]] for i in range(a, b + 1)] + [x for i, x in _r if i > 10]
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_001",
  "bars": 12,
  "style": "repeat_with_fills",
  "tempo_change_pct": 0,
  "ops": [
    {"op": "move", "runs": [[3,3]], "after": 9},
    {"op": "move", "runs": [[8,8]], "after": 2},
    {"op": "move", "runs": [[12,12]], "after": 0},
    {"op": "move", "runs": [[12,12]], "after": 1},
    {"op": "move", "runs": [[12,12]], "after": 2},
    {"op": "move", "runs": [[12,12]], "after": 3},
    {"op": "move", "runs": [[12,12]], "after": 4},
    {"op": "move", "runs": [[12,12]], "after": 5},
    {"op": "move", "runs": [[12,12]], "after": 6},
    {"op": "move", "runs": [[12,12]], "after": 7},
    {"op": "move", "runs": [[12,12]], "after": 8},
    {"op": "move", "runs": [[12,12]], "after": 9},
    {"op": "move", "runs": [[12,12]], "after": 10}
  ]
}
```
