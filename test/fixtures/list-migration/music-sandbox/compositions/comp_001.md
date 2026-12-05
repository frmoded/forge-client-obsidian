---
type: data
content_type: json
description: "comp_001 — a piece of one section: [[phrase_001]]."
links:
  - "[[phrase_001]]"
root: true
source_facet: description
description_hash: 3d16cf80d8c9f8935c59154b2ec7cb8d72f6c28e76c6ea76c659c6e0232c4e5d
recipe_hash: 58406932ae0bc42d23c6bb9bb5f9b3405fe61e783cf288e01b95b8ce142cb591
python_hash: 1279513a19d2098a615d869643912ae1fa915985dd2080f55eef3a588a3245d8
recipe_derived_from_description_hash: 3d16cf80d8c9f8935c59154b2ec7cb8d72f6c28e76c6ea76c659c6e0232c4e5d
python_derived_from_recipe_hash: 58406932ae0bc42d23c6bb9bb5f9b3405fe61e783cf288e01b95b8ce142cb591
---

# Description

1. Play [[phrase_001]].

# Recipe

Play [[phrase_001]].

# Python

```python
def compute(context):
  sections = []
  sections.append({'source': 'phrase_001', 'bars': phrase_001()})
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
    {"source": "phrases/phrase_001"}
  ]
}
```
