---
type: data
content_type: json
list_format: 2
description: "phrase_002 — a mix of [[bar_007]] and [[bar_001]] as a path of single-hit changes: weight 1 is all of bar_007, 0 is all of bar_001, musical order."
links:
  - "[[bar_007]]"
  - "[[bar_001]]"
source_facet: recipe
description_hash: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
recipe_hash: b8fe6de7a5458a7dc3b81c6a10a0d69df640bd605c3f5b809599a91695e08985
python_hash: 8d5f893a298d62321137ce59326f50bb1041da8c0e195c0b8ac2fa9c8097f0b9
recipe_derived_from_description_hash: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
python_derived_from_recipe_hash: b8fe6de7a5458a7dc3b81c6a10a0d69df640bd605c3f5b809599a91695e08985
---

# Description



# Recipe

Mix [[bar_007]] and [[bar_001]], 100 percent [[bar_007]], as a path, in musical order. Threshold 65 percent.

# Python

```python
def compute(context):
  a = bar_007()
  b = bar_001()
  changes = morph_rhythm_info(a=a, b=b, order='musical', seed=0)['d']
  stop = min(changes, max(0, ((1000000 - 1000000) * changes + 500000) // 1000000))
  bar = morph_rhythm(a=a, b=b, bars=1, order='musical', seed=0, position=stop)
  return [bar]
  # for a Score of these bars: rhythm_bars_to_stream(bars=[bar])
```

# Cache

<!-- the grammar's reading of the note's source (Description, Recipe or Python): edit the source, not this -->

```json
{
  "kind": "mix",
  "a": "bar_007",
  "b": "bar_001",
  "weight": 1,
  "threshold": 0.65,
  "ghost": false,
  "mode": "path",
  "order": "musical",
  "seed": 0
}
```
