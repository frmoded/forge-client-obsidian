---
type: data
content_type: json
description: "phrase_001 — [[bar_007]] extended to 14 bars: repeat with fills, speeding up 12 %."
links:
  - "[[bar_007]]"
source_facet: recipe
description_hash: 40e53c71cebd3faf3a238b7c5cc876c9daeb2bba511547f07b2d612f39afd937
recipe_hash: 32ce332f96f51ab3db0f92fa4f03c20c781e9df9456fe1c997ac97699fe48401
python_hash: 3ff4c2d6ec4d7ab09d82d0f290f7e62401607ca868e4b7fe9eb17bd84048626f
recipe_derived_from_description_hash: 40e53c71cebd3faf3a238b7c5cc876c9daeb2bba511547f07b2d612f39afd937
python_derived_from_recipe_hash: 32ce332f96f51ab3db0f92fa4f03c20c781e9df9456fe1c997ac97699fe48401
description_derived_from_recipe_hash: 32ce332f96f51ab3db0f92fa4f03c20c781e9df9456fe1c997ac97699fe48401
---

# Description

1. Extend [[bar_007]] to 14 bars, repeating with fills, 12 percent faster.

# Recipe

Take [[bar_007]].
Repeat it for 14 bars with fills, 12 % faster.

# Python

```python
def compute(context):
  base = bar_007()
  bars = extend_rhythm(data=base, bars=14, style='repeat_with_fills', tempo_change_pct=12)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_007",
  "bars": 14,
  "style": "repeat_with_fills",
  "tempo_change_pct": 12
}
```
