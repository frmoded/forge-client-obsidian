---
type: data
content_type: json
description: "phrase_001 — [[bar_007]] extended to 12 bars: repeat with fills, speeding up 12 %."
links:
  - "[[bar_007]]"
source_facet: description
description_hash: eb43d653847b4a1445e2bf4a92107bc152713438a44399a6c512077dd487346f
recipe_hash: bb2daf1619c72471bbc5f398fc8f45523a92de7a175ce467bc5a3fd9f25523a0
python_hash: 17407eedecee85df5526031a632817df197180467b4ac3c440113c691a6f0852
recipe_derived_from_description_hash: eb43d653847b4a1445e2bf4a92107bc152713438a44399a6c512077dd487346f
python_derived_from_recipe_hash: bb2daf1619c72471bbc5f398fc8f45523a92de7a175ce467bc5a3fd9f25523a0
---

# Description

1. Extend [[bar_007]] to 12 bars, repeating with fills, 12 percent faster.

# Recipe

Take [[bar_007]].
Repeat it for 12 bars with fills, 12 % faster.

# Python

```python
def compute(context):
  base = bar_007()
  bars = extend_rhythm(data=base, bars=12, style='repeat_with_fills', tempo_change_pct=12)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_007",
  "bars": 12,
  "style": "repeat_with_fills",
  "tempo_change_pct": 12
}
```
