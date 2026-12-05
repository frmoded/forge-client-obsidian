---
type: data
content_type: json
description: "phrase_001 — [[bar_001]] extended to 10 bars: repeat with fills, slowing 20 %. Then copy bar 7. Edited by hand: bar 2 is [[bar_002]], bar 3 is [[bar_003]], bar 4 is [[bar_004]], bar 5 is [[bar_005]], bar 6 is [[bar_006]], bar 7 is [[bar_007]], bar 8 is [[bar_008]], bar 9 is [[bar_009]], bar 10 is [[bar_010]]."
links:
  - "[[bar_001]]"
  - "[[bar_002]]"
  - "[[bar_003]]"
  - "[[bar_004]]"
  - "[[bar_005]]"
  - "[[bar_006]]"
  - "[[bar_007]]"
  - "[[bar_008]]"
  - "[[bar_009]]"
  - "[[bar_010]]"
source_facet: description
description_hash: 187b81f5ebdf2da5d1ebed27a7ed0ab97900e2ed98fc07bbb090ed6010a94f9f
recipe_hash: 35b004eec9229a2d58717582b47386083f4a5cc99cb684b1541d00384793951e
python_hash: 817ffb6cb4d65585db526f902face28472be12bfc71533322efeb5b961f6faa6
recipe_derived_from_description_hash: 187b81f5ebdf2da5d1ebed27a7ed0ab97900e2ed98fc07bbb090ed6010a94f9f
python_derived_from_recipe_hash: 35b004eec9229a2d58717582b47386083f4a5cc99cb684b1541d00384793951e
---

# Description

1. Extend [[bar_001]] to 10 bars, repeating with fills.
2. Bar 2 is replaced by [[bar_002]].
3. Bar 3 is replaced by [[bar_003]].
4. Bar 4 is replaced by [[bar_004]].
5. Bar 5 is replaced by [[bar_005]].
6. Bar 6 is replaced by [[bar_006]].
7. Bar 7 is replaced by [[bar_007]].
8. Bar 8 is replaced by [[bar_008]].
9. Bar 9 is replaced by [[bar_009]].
10. Bar 10 is replaced by [[bar_010]].
11. Make it 20 percent slower.
12. Copy bar 7. (you said: please duplicate bar_007)

# Recipe

Take [[bar_001]].
Repeat it for 10 bars with fills, 20 % slower.
Copy bar 7.
Bar 2 is replaced by [[bar_002]].
Bar 3 is replaced by [[bar_003]].
Bar 4 is replaced by [[bar_004]].
Bar 5 is replaced by [[bar_005]].
Bar 6 is replaced by [[bar_006]].
Bar 7 is replaced by [[bar_007]].
Bar 8 is replaced by [[bar_008]].
Bar 9 is replaced by [[bar_009]].
Bar 10 is replaced by [[bar_010]].

# Python

```python
def compute(context):
  base = bar_001()
  bars = extend_rhythm(data=base, bars=10, style='repeat_with_fills', tempo_change_pct=-20)
  bars = [y for i, x in enumerate(bars, 1) for y in [x] + [z for a, b in [[7,7]] if b == i for z in bars[a - 1:b]]]
  bars[1] = bar_002()
  bars[2] = bar_003()
  bars[3] = bar_004()
  bars[4] = bar_005()
  bars[5] = bar_006()
  bars[6] = bar_007()
  bars[7] = bar_008()
  bars[8] = bar_009()
  bars[9] = bar_010()
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_001",
  "bars": 10,
  "style": "repeat_with_fills",
  "tempo_change_pct": -20,
  "overrides": {
    "2": "bars/bar_002",
    "3": "bars/bar_003",
    "4": "bars/bar_004",
    "5": "bars/bar_005",
    "6": "bars/bar_006",
    "7": "bars/bar_007",
    "8": "bars/bar_008",
    "9": "bars/bar_009",
    "10": "bars/bar_010"
  },
  "ops": [
    {"op": "copy", "runs": [[7,7]]}
  ]
}
```
