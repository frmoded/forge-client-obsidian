---
type: data
content_type: json
description: "phrase_005 — a mix of [[bar_005]] and [[bar_001]] as a path of single-hit changes: weight 1 is all of bar_005, 0 is all of bar_001, musical order."
links:
  - "[[bar_005]]"
  - "[[bar_001]]"
source_facet: description
description_hash: dca4a584a260d232a038377bc1988fc4daa5cb9587b0796f7158863add548614
recipe_hash: 6f859baf5fd8e0cbf0a7150cc0da4f9b8f9c9ee5c80bcde2df97d6a157bf5f77
python_hash: 198658654dd56d75531d6f81db1e2c7cac6518929a98ff5842f8b9d5e6b1c1b3
recipe_derived_from_description_hash: dca4a584a260d232a038377bc1988fc4daa5cb9587b0796f7158863add548614
python_derived_from_recipe_hash: 6f859baf5fd8e0cbf0a7150cc0da4f9b8f9c9ee5c80bcde2df97d6a157bf5f77
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Mix [[bar_005]] and [[bar_001]], 0 percent [[bar_005]], as a path, in musical order.

# Recipe

Take [[bar_005]] and [[bar_001]].
Mix them as a path of single-hit changes from the first to the second, in musical order.
Keep the state at weight 0 (1 is all of [[bar_005]], 0 is all of [[bar_001]]).

# Python

```python
def compute(context):
  a = bar_005()
  b = bar_001()
  changes = morph_rhythm_info(a=a, b=b, order='musical', seed=0)['d']
  stop = min(changes, max(0, ((1000000 - 0) * changes + 500000) // 1000000))
  bar = morph_rhythm(a=a, b=b, bars=1, order='musical', seed=0, position=stop)
  return [bar]
  # for a Score of these bars: rhythm_bars_to_stream(bars=[bar])
```

# Cache

<!-- derived from the Description above; edit the Description, not this -->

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
  "seed": 0
}
```
