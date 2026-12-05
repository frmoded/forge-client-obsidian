---
type: data
content_type: json
description: "phrase_010 — a morph from [[bar_001]] to [[bar_008]] in 5 bars, musical order."
links:
  - "[[bar_001]]"
  - "[[bar_008]]"
source_facet: description
description_hash: 5a8189f14eb286b7515fe52de1946a9f01fbd3ff950c055ca2e8b1efd42a17f0
recipe_hash: 7628944c1a2755838fbebf1daafb787e39d281c0bcbad80e92e48cda0534fea1
python_hash: 78d6782b32973f21925583d3b16c3935787e6830f847ed14a895a7f0b2806b80
recipe_derived_from_description_hash: 5a8189f14eb286b7515fe52de1946a9f01fbd3ff950c055ca2e8b1efd42a17f0
python_derived_from_recipe_hash: 7628944c1a2755838fbebf1daafb787e39d281c0bcbad80e92e48cda0534fea1
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Morph [[bar_001]] into [[bar_008]] over 5 bars, in musical order.

# Recipe

Take [[bar_001]] and [[bar_008]].
Morph from the first to the second over 5 bars, in musical order.

# Python

```python
def compute(context):
  a = bar_001()
  b = bar_008()
  bars = morph_rhythm(a=a, b=b, bars=5, order='musical', seed=0)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- derived from the Description above; edit the Description, not this -->

```json
{
  "kind": "morph",
  "a": "bar_001",
  "b": "bar_008",
  "bars": 5,
  "order": "musical",
  "seed": 0
}
```
