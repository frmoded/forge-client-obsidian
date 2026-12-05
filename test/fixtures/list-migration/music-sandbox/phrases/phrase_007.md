---
type: data
content_type: json
description: "phrase_007 — a morph from [[bar_005]] to [[bar_006]] in 9 bars, musical order."
links:
  - "[[bar_005]]"
  - "[[bar_006]]"
source_facet: description
description_hash: 33552e23102873022996a06e15c58e882c8572fc0b39aa19c86dd89e96a7ca4a
recipe_hash: 0c06823c43a6a86ee6dc02e7ff24660ed3f614270f2d33b6a0c63f26e763a45b
python_hash: 6e8d80ebc02b205530e6477efa64a3f0e47380c8a094957a7e5bf7ccc2a2b41c
recipe_derived_from_description_hash: 33552e23102873022996a06e15c58e882c8572fc0b39aa19c86dd89e96a7ca4a
python_derived_from_recipe_hash: 0c06823c43a6a86ee6dc02e7ff24660ed3f614270f2d33b6a0c63f26e763a45b
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Morph [[bar_005]] into [[bar_006]] over 9 bars, in musical order.

# Recipe

Take [[bar_005]] and [[bar_006]].
Morph from the first to the second over 9 bars, in musical order.

# Python

```python
def compute(context):
  a = bar_005()
  b = bar_006()
  bars = morph_rhythm(a=a, b=b, bars=9, order='musical', seed=0)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- derived from the Description above; edit the Description, not this -->

```json
{
  "kind": "morph",
  "a": "bar_005",
  "b": "bar_006",
  "bars": 9,
  "order": "musical",
  "seed": 0
}
```
