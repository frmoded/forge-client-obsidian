---
type: data
content_type: json
description: "phrase_014 — [[bar_001]] extended to 4 bars: repeat with fills, no tempo change."
links:
  - "[[bar_001]]"
source_facet: description
description_hash: 498f182737c0eb38d76d193bb6dc4c052d70b348156a149e6f665fa64e149eaf
recipe_hash: 7b66841013a74b63291083216211ddf21f29be4b3c82ee8b088793e8ae11aedd
python_hash: 27d410c3c470c9377846bb7ca0a2ba48bde8259c0e2f5439f2ae382c0507d106
recipe_derived_from_description_hash: 498f182737c0eb38d76d193bb6dc4c052d70b348156a149e6f665fa64e149eaf
python_derived_from_recipe_hash: 7b66841013a74b63291083216211ddf21f29be4b3c82ee8b088793e8ae11aedd
---

# Description

Extend [[bar_001]] to 4 bars, repeating with fills.

# Recipe

Take [[bar_001]].
Repeat it for 4 bars with fills.

# Python

```python
def compute(context):
  base = bar_001()
  bars = extend_rhythm(data=base, bars=4, style='repeat_with_fills', tempo_change_pct=0)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_001",
  "bars": 4,
  "style": "repeat_with_fills",
  "tempo_change_pct": 0
}
```
