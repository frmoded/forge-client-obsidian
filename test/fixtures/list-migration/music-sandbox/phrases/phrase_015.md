---
type: data
content_type: json
description: "phrase_015 — a morph from [[bar_001]] to [[bar_008]] in 27 bars, musical order. Then delete bar 2 and bar 4."
links:
  - "[[bar_001]]"
  - "[[bar_008]]"
source_facet: description
description_hash: 00afbf78de59ab1aa68be6b2e6f7126db8d1d4c645c7dfccff091ae1ea8e5974
recipe_hash: 930b3d8f1e40930ac340b3fc552da611143a33a51abc86fd74859c57620e94a1
python_hash: bfef6451363607f6946c66d81f4ae093c241681d10d2728130c123e363e6d365
recipe_derived_from_description_hash: 00afbf78de59ab1aa68be6b2e6f7126db8d1d4c645c7dfccff091ae1ea8e5974
python_derived_from_recipe_hash: 930b3d8f1e40930ac340b3fc552da611143a33a51abc86fd74859c57620e94a1
---

# Description

1. Morph [[bar_001]] into [[bar_008]] over 27 bars, in musical order.
2. Delete bar 2 and bar 4.

# Recipe

Take [[bar_001]] and [[bar_008]].
Morph from the first to the second over 27 bars, in musical order.
Delete bar 2 and bar 4.

# Python

```python
def compute(context):
  a = bar_001()
  b = bar_008()
  bars = morph_rhythm(a=a, b=b, bars=27, order='musical', seed=0)
  bars = [x for i, x in enumerate(bars, 1) if not any(a <= i <= b for a, b in [[2,2],[4,4]])]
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
  "bars": 27,
  "order": "musical",
  "seed": 0,
  "ops": [
    {"op": "delete", "runs": [[2,2],[4,4]]}
  ]
}
```
