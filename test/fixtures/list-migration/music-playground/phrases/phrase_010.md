---
type: data
content_type: json
description: "phrase_010 — a morph from [[bar_001]] to [[bar_008]] in 5 bars, musical order. Then move bar 4 one bar left; move bar 4 one bar left; move bar 3 one bar left; move bar 4 one bar left; move bar 3 one bar left; move bar 1 one bar right; move bar 2 one bar right; move bar 2 one bar left."
links:
  - "[[bar_001]]"
  - "[[bar_008]]"
source_facet: description
description_hash: 03bd5a5221731165d537b11a38920f0e99d980759a67ffe149a91fb2d13ac1e8
recipe_hash: 99278bf5961b26f611126448427bd9c98dabf87e598573f07e8f312d1bd125fa
python_hash: f0cb2b9d48933d3f9f9cd56cac52e1089a0b8700960b3b0fe37dc3839299b54c
recipe_derived_from_description_hash: 03bd5a5221731165d537b11a38920f0e99d980759a67ffe149a91fb2d13ac1e8
python_derived_from_recipe_hash: 99278bf5961b26f611126448427bd9c98dabf87e598573f07e8f312d1bd125fa
---

# Description

1. Morph [[bar_001]] into [[bar_008]] over 5 bars, in musical order.
2. Move bar 4 one bar left.
3. Move bar 4 one bar left. (you said: Move bar 4 before bar 2.)
4. Move bar 3 one bar left.
5. Move bar 4 one bar left. (you said: Move bar 4 before bar 2.)
6. Move bar 3 one bar left.
7. Move bar 1 one bar right. (you said: swap the first and third bars)
8. Move bar 2 one bar right.
9. Move bar 2 one bar left.

# Recipe

Take [[bar_001]] and [[bar_008]].
Morph from the first to the second over 5 bars, in musical order.
Move bar 4 one bar left.
Move bar 4 one bar left.
Move bar 3 one bar left.
Move bar 4 one bar left.
Move bar 3 one bar left.
Move bar 1 one bar right.
Move bar 2 one bar right.
Move bar 2 one bar left.

# Python

```python
def compute(context):
  a = bar_001()
  b = bar_008()
  bars = morph_rhythm(a=a, b=b, bars=5, order='musical', seed=0)
  for a, b in [[4,4]]:
    x = bars.pop(a - 2)
    bars.insert(b - 1, x)
  for a, b in [[4,4]]:
    x = bars.pop(a - 2)
    bars.insert(b - 1, x)
  for a, b in [[3,3]]:
    x = bars.pop(a - 2)
    bars.insert(b - 1, x)
  for a, b in [[4,4]]:
    x = bars.pop(a - 2)
    bars.insert(b - 1, x)
  for a, b in [[3,3]]:
    x = bars.pop(a - 2)
    bars.insert(b - 1, x)
  for a, b in [[1,1]][::-1]:
    x = bars.pop(b)
    bars.insert(a - 1, x)
  for a, b in [[2,2]][::-1]:
    x = bars.pop(b)
    bars.insert(a - 1, x)
  for a, b in [[2,2]]:
    x = bars.pop(a - 2)
    bars.insert(b - 1, x)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "morph",
  "a": "bar_001",
  "b": "bar_008",
  "bars": 5,
  "order": "musical",
  "seed": 0,
  "ops": [
    {"op": "move", "runs": [[4,4]], "by": -1},
    {"op": "move", "runs": [[4,4]], "by": -1},
    {"op": "move", "runs": [[3,3]], "by": -1},
    {"op": "move", "runs": [[4,4]], "by": -1},
    {"op": "move", "runs": [[3,3]], "by": -1},
    {"op": "move", "runs": [[1,1]], "by": 1},
    {"op": "move", "runs": [[2,2]], "by": 1},
    {"op": "move", "runs": [[2,2]], "by": -1}
  ]
}
```
