---
type: data
content_type: json
description: "phrase_002 — [[bar_011]] extended to 10 bars: repeat with fills, no tempo change. Edited by hand: bar 4 is [[bar_011]], bar 8 is [[bar_011]], bar 10 is [[bar_011]]."
links:
  - "[[bar_011]]"
source_facet: description
description_hash: 5d499f8813f7e7596775903930ca7d8aac6d8ced9ee25c9ee61506a526075ba9
recipe_hash: 411f11933e1e43ba16e153796cc4dcce9c98784e0bdc88c44bec85d2eed14ea2
python_hash: bebdda34eb3c6967c8ba7a7be408e9285eb8ae6812d348e8ce3594812df70bf7
recipe_derived_from_description_hash: 5d499f8813f7e7596775903930ca7d8aac6d8ced9ee25c9ee61506a526075ba9
python_derived_from_recipe_hash: 411f11933e1e43ba16e153796cc4dcce9c98784e0bdc88c44bec85d2eed14ea2
---

# Description

1. Extend [[bar_011]] to 10 bars, repeating with fills.
2. Bar 4 is replaced by [[bar_011]].
3. Bar 8 is replaced by [[bar_011]].
4. Bar 10 is replaced by [[bar_011]].

# Recipe

Take [[bar_011]].
Repeat it for 10 bars with fills.
Bar 4 is replaced by [[bar_011]].
Bar 8 is replaced by [[bar_011]].
Bar 10 is replaced by [[bar_011]].

# Python

```python
def compute(context):
  base = bar_011()
  bars = extend_rhythm(data=base, bars=10, style='repeat_with_fills', tempo_change_pct=0)
  bars[3] = bar_011()
  bars[7] = bar_011()
  bars[9] = bar_011()
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_011",
  "bars": 10,
  "style": "repeat_with_fills",
  "tempo_change_pct": 0,
  "overrides": {
    "4": "bars/bar_011",
    "8": "bars/bar_011",
    "10": "bars/bar_011"
  }
}
```
