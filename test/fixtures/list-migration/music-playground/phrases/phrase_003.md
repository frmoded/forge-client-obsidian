---
type: data
content_type: json
description: "phrase_003 — a morph from [[bar_003]] to [[bar_001]] in 5 bars, seeded order (seed 0). Then morph bars 1 and 5 across 5 bars, in musical order, and put them after bar 5."
links:
  - "[[bar_003]]"
  - "[[bar_001]]"
source_facet: description
description_hash: cb4670174f46c8212e2f24cc6275d7f86d573450656a081f8325204dd3499739
recipe_hash: 8923dfb7acfc49b12c110602fa4ede810e4c3804cc9d9bf8b2c55dcff855e446
python_hash: fba8aadc2680f91ba12be2fb390355ab3490038670d7548cc785e20856de7c9b
recipe_derived_from_description_hash: cb4670174f46c8212e2f24cc6275d7f86d573450656a081f8325204dd3499739
python_derived_from_recipe_hash: 8923dfb7acfc49b12c110602fa4ede810e4c3804cc9d9bf8b2c55dcff855e446
groups:
  - '{"p":"Morph bar 1 and 5 across 5 bars and place after bar 5.","n":1,"at":2,"rep":[],"who":"typed","ts":1796403411081,"len":2,"h":"bcbd3ccda5b1ea82:165"}'
---

# Description

1. Morph [[bar_003]] into [[bar_001]] over 5 bars, in seeded order, seed 0.
2. Morph bars 1 and 5 across 5 bars, in musical order, and put them after bar 5.

# Recipe

Take [[bar_003]] and [[bar_001]].
Morph from the first to the second over 5 bars, in seeded order (seed 0).
Morph bars 1 and 5 across 5 bars, in musical order, and put them after bar 5.

# Python

```python
def compute(context):
  a = bar_003()
  b = bar_001()
  bars = morph_rhythm(a=a, b=b, bars=5, order='seeded', seed=0)
  bars[5:5] = morph_rhythm(a=bars[0], b=bars[4], bars=7, order='musical', seed=0)[1:-1]
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "morph",
  "a": "bar_003",
  "b": "bar_001",
  "bars": 5,
  "order": "seeded",
  "seed": 0,
  "ops": [
    {"op": "morph_between", "a": 1, "b": 5, "bars": 5, "order": "musical", "seed": 0, "after": 5}
  ]
}
```
