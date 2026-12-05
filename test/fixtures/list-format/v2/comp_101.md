---
type: data
content_type: json
list_format: 2
description: "comp_101 — a piece of one section: [[phrase_101]]."
links:
  - "[[phrase_101]]"
source_facet: recipe
description_hash: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
recipe_hash: 47da528269a4ffed99f7a42286a52a7823d9bdb138b0ab640ac55c2d3cc36e8b
python_hash: eac115388fdcd0eb98583df532402d8b0d2446cb05c519a00d6cf42f6dec8fcd
recipe_derived_from_description_hash: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
python_derived_from_recipe_hash: 47da528269a4ffed99f7a42286a52a7823d9bdb138b0ab640ac55c2d3cc36e8b
---

# Description



# Recipe

1. Play [[phrase_101]].

# Python

```python
def compute(context):
  sections = []
  sections.append({'source': 'phrase_101', 'bars': phrase_101()})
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
    {"source": "phrases/phrase_101"}
  ]
}
```
