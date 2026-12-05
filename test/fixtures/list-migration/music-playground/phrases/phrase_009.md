---
type: data
content_type: json
description: "phrase_009 — a transform of [[phrase_003]]: thin out bars 3 to 5, kick row: remove half of the hits, keeping the strongest beats."
links:
  - "[[phrase_003]]"
source_facet: description
description_hash: 24302c150e4dcdbf2a344ea63800169dd0da75c3d0101ddedb2a30bf39d97868
recipe_hash: 56d202ca781a68748d1264dda216cfc011e8276cb0c90537d12d3c2cff7da9c3
python_hash: 3b705c916253f0cbf666373ac90a6f20119692b210a9b68da93fc1ae51a7ea8a
recipe_derived_from_description_hash: 24302c150e4dcdbf2a344ea63800169dd0da75c3d0101ddedb2a30bf39d97868
python_derived_from_recipe_hash: 56d202ca781a68748d1264dda216cfc011e8276cb0c90537d12d3c2cff7da9c3
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Take [[phrase_003]]. Thin out bars 3 to 5, kick row, by half, keeping the downbeat.

# Recipe

Take [[phrase_003]].
Thin out bars 3 to 5, kick row: remove half of the hits, keeping the strongest beats.

# Python

```python
def compute(context):
  bars = phrase_003()
  bars = thin_out_bars(bars=bars, first=3, last=5, row='kick', amount=0.5)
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
    {"op": "thin_out", "first": 3, "last": 5, "row": "kick", "amount": 0.5}
  ]
}
```
