---
type: data
content_type: json
description: "comp_001 — a piece of 2 sections: [[phrase_001]], then [[phrase_002]] for 5 bars, once more."
links:
  - "[[phrase_001]]"
  - "[[phrase_002]]"
root: true
source_facet: description
description_hash: dd2e367749ab66bc0928a29e3043916d4622f324519548b647295245df78837e
recipe_hash: 813eb515a87d4511b35b0538c0de9fdf8ab1d1e6df7a9d99b4d7c733d3bd9b3a
python_hash: e7ab279fa517b1b25194cd372888613af1fab0d695c573d2249026d3fbdd8066
recipe_derived_from_description_hash: dd2e367749ab66bc0928a29e3043916d4622f324519548b647295245df78837e
python_derived_from_recipe_hash: 813eb515a87d4511b35b0538c0de9fdf8ab1d1e6df7a9d99b4d7c733d3bd9b3a
---

# Description

1. Play [[phrase_001]].
2. Then play [[phrase_002]] for 5 bars.
3. Repeat that once more.

# Recipe

Play [[phrase_001]].
Then play [[phrase_002]] for 5 bars.
Repeat that once more.

# Python

```python
def compute(context):
  sections = []
  sections.append({'source': 'phrase_001', 'bars': phrase_001()})
  sections.append({'source': 'phrase_002', 'bars': phrase_002(), 'length': 5})
  sections.append({'source': 'phrase_002', 'bars': phrase_002(), 'length': 5})
  bars = compose_sections(sections=sections)
  return bars
  # for a Score of these bars: rhythm_bars_to_stream(bars=bars)
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "composition",
  "sections": [
    {"source": "phrases/phrase_001"},
    {"source": "phrases/phrase_002", "length": 5, "repeat": 1}
  ]
}
```
