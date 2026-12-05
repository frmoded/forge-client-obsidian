---
type: data
content_type: json
description: "phrase_003 — a morph from [[bar_003]] to [[bar_001]] in 5 bars, seeded order (seed 0)."
links:
  - "[[bar_003]]"
  - "[[bar_001]]"
source_facet: description
description_hash: 11915c75c41bff5fb5d480ddb1e0ee2dd2fa05abf6132a3c31467186278e1bdb
recipe_hash: f913219ed9ab2f1084056be936f271321b24e74eb1ce7aaa9dba3c5d4f42ba45
python_hash: 3d016486d2659458de93e6d0f071ace2040900555e8bc5c9bea04b3fd8adde8f
recipe_derived_from_description_hash: 11915c75c41bff5fb5d480ddb1e0ee2dd2fa05abf6132a3c31467186278e1bdb
python_derived_from_recipe_hash: f913219ed9ab2f1084056be936f271321b24e74eb1ce7aaa9dba3c5d4f42ba45
---

# Description

Morph [[bar_003]] into [[bar_001]] over 5 bars, in seeded order, seed 0.

# Recipe

Take [[bar_003]] and [[bar_001]].
Morph from the first to the second over 5 bars, in seeded order (seed 0).

# Python

```python
def compute(context):
  a = bar_003()
  b = bar_001()
  bars = morph_rhythm(a=a, b=b, bars=5, order='seeded', seed=0)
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
  "seed": 0
}
```
