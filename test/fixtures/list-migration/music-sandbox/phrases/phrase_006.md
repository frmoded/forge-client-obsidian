---
type: data
content_type: json
description: "phrase_006 — a morph from [[bar_001]] to [[bar_008]] in 27 bars, musical order."
links:
  - "[[bar_001]]"
  - "[[bar_008]]"
source_facet: description
description_hash: f8e9515f19fe08569166647a15b92bf1a43535b3d837a45e5d9a3768c2ec6b7c
recipe_hash: 04166741c4cfcb7b037b56a66f703cbfb0074efa88f903a49afe2d08e750583f
python_hash: 0f36d3114b5046aa0f676b258a717da526fbf6f17888c9b949b543e1837f2fc6
recipe_derived_from_description_hash: f8e9515f19fe08569166647a15b92bf1a43535b3d837a45e5d9a3768c2ec6b7c
python_derived_from_recipe_hash: 04166741c4cfcb7b037b56a66f703cbfb0074efa88f903a49afe2d08e750583f
---

# Description

1. Morph [[bar_001]] into [[bar_008]] over 27 bars, in musical order.

# Recipe

Take [[bar_001]] and [[bar_008]].
Morph from the first to the second over 27 bars, in musical order.

# Python

```python
def compute(context):
  a = bar_001()
  b = bar_008()
  bars = morph_rhythm(a=a, b=b, bars=27, order='musical', seed=0)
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
  "seed": 0
}
```
