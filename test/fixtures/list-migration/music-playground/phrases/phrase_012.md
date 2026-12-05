---
type: data
content_type: json
description: "phrase_012 — a transform of [[phrase_001]]: keep bar 5."
links:
  - "[[phrase_001]]"
source_facet: description
description_hash: ad6a615c372b3dd7304232a85b04f337414412959dad5590f27e5dff943b141b
recipe_hash: c89a73c9b90efa7b164628a86178968e87f45a269d71ad5398ad11eac470b1b0
python_hash: 3f4bd6e33b0adcb269696726ac66db3dd8dc88f5309ef1b9627680920f8a11a4
recipe_derived_from_description_hash: ad6a615c372b3dd7304232a85b04f337414412959dad5590f27e5dff943b141b
python_derived_from_recipe_hash: c89a73c9b90efa7b164628a86178968e87f45a269d71ad5398ad11eac470b1b0
---

# Description

Take [[phrase_001]]. Keep bar 5.

# Recipe

Take [[phrase_001]].
Keep bar 5.

# Python

```python
def compute(context):
  bars = phrase_001()
  bars = [bars[i - 1] for a, b in [[5,5]] for i in range(a, b + 1)]
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "transform",
  "source": "phrases/phrase_001",
  "ops": [
    {"op": "keep", "runs": [[5,5]]}
  ]
}
```
