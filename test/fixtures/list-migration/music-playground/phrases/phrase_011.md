---
type: data
content_type: json
description: "phrase_011 — a mix of [[bar_005]] and [[bar_006]] by vote: 70 % bar_005 / 30 % bar_006, threshold 0.65, ghost notes off."
links:
  - "[[bar_005]]"
  - "[[bar_006]]"
source_facet: description
description_hash: 085cbc21b86d71cb7e362816ab1dfc9da5e4a1e4a3bb99e077a468badf037078
recipe_hash: 2439151cc6bbec28327202e4624c1d06be0780ccee1be45911cf9598bdd1602a
python_hash: 1d7a4a4a5de78c1834fb506ebbbadebc6e95cf32fe3f88559b175054f6fbe9ee
recipe_derived_from_description_hash: 085cbc21b86d71cb7e362816ab1dfc9da5e4a1e4a3bb99e077a468badf037078
python_derived_from_recipe_hash: 2439151cc6bbec28327202e4624c1d06be0780ccee1be45911cf9598bdd1602a
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Mix [[bar_005]] and [[bar_006]], 70 percent [[bar_005]], as a vote. Threshold 65 percent.

# Recipe

Take [[bar_005]] and [[bar_006]].
Mix them by vote: 70 % [[bar_005]] and 30 % [[bar_006]], threshold 0.65, ghost notes off.

# Python

```python
def compute(context):
  a = bar_005()
  b = bar_006()
  mixed = mix_rhythm(a=a, b=b, weight=0.7, threshold=0.65, ghost=False)
  return [mixed]
  # for a Score of these bars: rhythm_bars_to_stream(bars=[mixed])
```

# Cache

<!-- derived from the Description above; edit the Description, not this -->

```json
{
  "kind": "mix",
  "a": "bar_005",
  "b": "bar_006",
  "weight": 0.7,
  "threshold": 0.65,
  "ghost": false,
  "mode": "vote"
}
```
