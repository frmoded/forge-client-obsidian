---
type: data
content_type: json
description: "phrase_004 — a mix of [[bar_005]] and [[bar_001]] by vote: 30 % bar_005 / 70 % bar_001, threshold 0.50, ghost notes off."
links:
  - "[[bar_005]]"
  - "[[bar_001]]"
source_facet: description
description_hash: 1d458c956ea29b111e84f83b26e762ce3c65cfdc34802771501443636f3493c4
recipe_hash: d6036c2dfd47e9b3e068f73b9b7dc8a018b6d8aa88dfff9d6fd6592fb2b89b71
python_hash: 5098f92092b392167e239df954b3a00036547872ad4a16828e845ca65a57b595
recipe_derived_from_description_hash: 1d458c956ea29b111e84f83b26e762ce3c65cfdc34802771501443636f3493c4
python_derived_from_recipe_hash: d6036c2dfd47e9b3e068f73b9b7dc8a018b6d8aa88dfff9d6fd6592fb2b89b71
---

<!-- the Description below is the source of this note: the controls write it, and the Recipe, the Python and the json cache are derived from it -->

# Description

Mix [[bar_005]] and [[bar_001]], 30 percent [[bar_005]], as a vote.

# Recipe

Take [[bar_005]] and [[bar_001]].
Mix them by vote: 30 % [[bar_005]] and 70 % [[bar_001]], threshold 0.50, ghost notes off.

# Python

```python
def compute(context):
  a = bar_005()
  b = bar_001()
  mixed = mix_rhythm(a=a, b=b, weight=0.3, threshold=0.5, ghost=False)
  return [mixed]
  # for a Score of these bars: rhythm_bars_to_stream(bars=[mixed])
```

# Cache

<!-- derived from the Description above; edit the Description, not this -->

```json
{
  "kind": "mix",
  "a": "bar_005",
  "b": "bar_001",
  "weight": 0.3,
  "threshold": 0.5,
  "ghost": false
}
```
