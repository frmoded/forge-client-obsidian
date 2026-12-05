---
type: data
content_type: json
description: "phrase_005 — a mix of [[bar_005]] and [[bar_001]] as a path of single-hit changes: weight 1 is all of bar_005, 0 is all of bar_001, musical order. Then copy bar 5; move bar 1 after bar 5."
links:
  - "[[bar_005]]"
  - "[[bar_001]]"
source_facet: description
description_hash: 1d39d5dcdab3f39f918d1fee64c86e48b31c1aa428261cd37601eba5f1cbdd19
recipe_hash: 9ab37cf923a2b5bc03599f11ed1a0b4279ea7a397466d9edd7eabb0a1a3c07cb
python_hash: 420236374db489a2ba650f4d96ecf537cd0beaf2a52910901b777d57dce2236e
recipe_derived_from_description_hash: 1d39d5dcdab3f39f918d1fee64c86e48b31c1aa428261cd37601eba5f1cbdd19
python_derived_from_recipe_hash: 9ab37cf923a2b5bc03599f11ed1a0b4279ea7a397466d9edd7eabb0a1a3c07cb
---

# Description

1. Mix [[bar_005]] and [[bar_001]], 0 percent [[bar_005]], as a path, in musical order.
2. Copy bar 5.
3. Move bar 1 after bar 5.

# Recipe

Take [[bar_005]] and [[bar_001]].
Mix them as a path of single-hit changes from the first to the second, in musical order.
Keep the state at weight 0 (1 is all of [[bar_005]], 0 is all of [[bar_001]]).
Copy bar 5.
Move bar 1 after bar 5.

# Python

```python
def compute(context):
  a = bar_005()
  b = bar_001()
  changes = morph_rhythm_info(a=a, b=b, order='musical', seed=0)['d']
  stop = min(changes, max(0, ((1000000 - 0) * changes + 500000) // 1000000))
  bar = morph_rhythm(a=a, b=b, bars=1, order='musical', seed=0, position=stop)
  bars = [bar]
  bars = [y for i, x in enumerate(bars, 1) for y in [x] + [z for a, b in [[5,5]] if b == i for z in bars[a - 1:b]]]
  _r = [(i, x) for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[1,1]])]
  bars = [x for i, x in _r if i <= 5] + [bars[i - 1] for a, b in [[1,1]] for i in range(a, b + 1)] + [x for i, x in _r if i > 5]
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "mix",
  "a": "bar_005",
  "b": "bar_001",
  "weight": 0,
  "threshold": 0.5,
  "ghost": false,
  "mode": "path",
  "order": "musical",
  "seed": 0,
  "ops": [
    {"op": "copy", "runs": [[5,5]]},
    {"op": "move", "runs": [[1,1]], "after": 5}
  ]
}
```
