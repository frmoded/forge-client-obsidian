---
type: data
content_type: json
description: "phrase_008 — a transform of [[phrase_003]]: thin out bars 3 to 5: remove half of the hits, keeping the strongest beats."
links:
  - "[[phrase_003]]"
source_facet: description
description_hash: 4ad35e9de8eab2df1361f52fe032d014c85e5af5a10c7b4f516e5c4d0ad73d96
recipe_hash: 05c50942c8a41f50b4d4b767ee520d265f50a604759b0dd7ef03aafe9abc6da3
python_hash: af771e4756f8347d650af9c4bc0b81a64c778b365222195590c8c71a8e4a8245
recipe_derived_from_description_hash: 4ad35e9de8eab2df1361f52fe032d014c85e5af5a10c7b4f516e5c4d0ad73d96
python_derived_from_recipe_hash: 05c50942c8a41f50b4d4b767ee520d265f50a604759b0dd7ef03aafe9abc6da3
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Take [[phrase_003]]. Thin out bars 3 to 5, by half, keeping the downbeat.

# Recipe

Take [[phrase_003]].
Thin out bars 3 to 5: remove half of the hits, keeping the strongest beats.

# Python

```python
def compute(context):
  bars = phrase_003()
  bars = thin_out_bars(bars=bars, first=3, last=5, amount=0.5)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- derived from the Description above; edit the Description, not this -->

```json
{
  "kind": "transform",
  "source": "phrases/phrase_003",
  "ops": [
    {"op": "thin_out", "first": 3, "last": 5, "amount": 0.5}
  ]
}
```
