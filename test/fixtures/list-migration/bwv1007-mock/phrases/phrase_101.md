---
type: data
content_type: json
description: "phrase_101 — [[bar_101]] repeated for 10 bars. Edited by hand: bar 2 is [[bar_102]], bar 3 is [[bar_103]], bar 4 is [[bar_104]], bar 5 is [[bar_105]], bar 6 is [[bar_106]], bar 7 is [[bar_107]], bar 8 is [[bar_108]], bar 9 is [[bar_109]], bar 10 is [[bar_110]]."
links:
  - "[[bar_101]]"
  - "[[bar_102]]"
  - "[[bar_103]]"
  - "[[bar_104]]"
  - "[[bar_105]]"
  - "[[bar_106]]"
  - "[[bar_107]]"
  - "[[bar_108]]"
  - "[[bar_109]]"
  - "[[bar_110]]"
source_facet: description
description_hash: b18723673460ca26243449318faa0b42f2071272758e3bd8d18b5c781747c111
recipe_hash: 1d43cac07f289001f6cd522906149625f26fa527961b31da7d39f4701e530aa3
python_hash: e53952ff5acee8414ae3018c84b47bf27a58112a5eaf72c030784d17e0d41cd0
recipe_derived_from_description_hash: b18723673460ca26243449318faa0b42f2071272758e3bd8d18b5c781747c111
python_derived_from_recipe_hash: 1d43cac07f289001f6cd522906149625f26fa527961b31da7d39f4701e530aa3
melody: true
---

# Description

1. Repeat [[bar_101]] for 10 bars.
2. Bar 2 is replaced by [[bar_102]].
3. Bar 3 is replaced by [[bar_103]].
4. Bar 4 is replaced by [[bar_104]].
5. Bar 5 is replaced by [[bar_105]].
6. Bar 6 is replaced by [[bar_106]].
7. Bar 7 is replaced by [[bar_107]].
8. Bar 8 is replaced by [[bar_108]].
9. Bar 9 is replaced by [[bar_109]].
10. Bar 10 is replaced by [[bar_110]].

# Recipe

Take [[bar_101]].
Repeat it for 10 bars.
Bar 2 is replaced by [[bar_102]].
Bar 3 is replaced by [[bar_103]].
Bar 4 is replaced by [[bar_104]].
Bar 5 is replaced by [[bar_105]].
Bar 6 is replaced by [[bar_106]].
Bar 7 is replaced by [[bar_107]].
Bar 8 is replaced by [[bar_108]].
Bar 9 is replaced by [[bar_109]].
Bar 10 is replaced by [[bar_110]].

# Python

```python
def compute(context):
  base = bar_101()
  bars = extend_rhythm(data=base, bars=10, style='repeat', tempo_change_pct=0)
  bars[1] = bar_102()
  bars[2] = bar_103()
  bars[3] = bar_104()
  bars[4] = bar_105()
  bars[5] = bar_106()
  bars[6] = bar_107()
  bars[7] = bar_108()
  bars[8] = bar_109()
  bars[9] = bar_110()
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "extend",
  "source": "bar_101",
  "bars": 10,
  "style": "repeat",
  "tempo_change_pct": 0,
  "overrides": {
    "2": "bars/bar_102",
    "3": "bars/bar_103",
    "4": "bars/bar_104",
    "5": "bars/bar_105",
    "6": "bars/bar_106",
    "7": "bars/bar_107",
    "8": "bars/bar_108",
    "9": "bars/bar_109",
    "10": "bars/bar_110"
  }
}
```
