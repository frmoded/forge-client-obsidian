---
type: data
content_type: json
description: "prelude_first_ten_bars — a piece of one section: [[arr_001]]."
links:
  - "[[arr_001]]"
source_facet: description
description_hash: 2f5a175ee30e118b46baa621c516767641995780803da7820aca393f87dbe265
recipe_hash: 0e91854ebfa9096c14fbe32ef5fd1a08cdb714db5721aaefc6dff2ef5971e82e
python_hash: c952168d2d94c875c37ed11d4d39c4edd4a711111329c9422168d27aff155790
recipe_derived_from_description_hash: 2f5a175ee30e118b46baa621c516767641995780803da7820aca393f87dbe265
python_derived_from_recipe_hash: 0e91854ebfa9096c14fbe32ef5fd1a08cdb714db5721aaefc6dff2ef5971e82e
---

# Description

1. Play [[arr_001]].

# Recipe

Play [[arr_001]].

# Python

```python
def compute(context):
  sections = []
  sections.append({'source': 'arr_001', 'bars': arr_001()})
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
    {"source": "arrangements/arr_001"}
  ]
}
```
