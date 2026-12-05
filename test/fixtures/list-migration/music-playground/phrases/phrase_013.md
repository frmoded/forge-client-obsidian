---
type: data
content_type: json
description: "phrase_013 — a transform of [[phrase_001]]: keep bar 4."
links:
  - "[[phrase_001]]"
source_facet: description
description_hash: ab0db04f8cc9658a9fc35ad9cf71dc5a4ee8b01f35dacb33424d8c4272b05d11
recipe_hash: 71a63319a612d8612fbbd9b6bdcd02b33b34ae03d8fbf27171cb5ef5a9797e42
python_hash: bec4c375611fedf0bd648a965c8c285b1c5f1815f44dd122c79fa177b3470450
recipe_derived_from_description_hash: ab0db04f8cc9658a9fc35ad9cf71dc5a4ee8b01f35dacb33424d8c4272b05d11
python_derived_from_recipe_hash: 71a63319a612d8612fbbd9b6bdcd02b33b34ae03d8fbf27171cb5ef5a9797e42
---

# Description

Take [[phrase_001]]. Keep bar 4.

# Recipe

Take [[phrase_001]].
Keep bar 4.

# Python

```python
def compute(context):
  bars = phrase_001()
  bars = [bars[i - 1] for a, b in [[4,4]] for i in range(a, b + 1)]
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
    {"op": "keep", "runs": [[4,4]]}
  ]
}
```
