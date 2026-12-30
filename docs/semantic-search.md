# Local semantic search

The ordinary optional smart search remains lexical until the user explicitly
requests meaning-based search (the leading search action, or Enter). First use
requires confirmation of approximately 156 MB of public model and runtime files.
There is no remote inference API, API key, account setting, or per-search charge.
Cancel/failed initialization keeps the existing lexical results and labels them
as such.

The browser worker uses the MIT-licensed multilingual E5 small model
(`intfloat/multilingual-e5-small`, public converted model
`Xenova/multilingual-e5-small`), at immutable revision
`3acb1fa45c83e69002b1641b37f3cccc132cdd63`, `model_int8.onnx`, and
integrity-locked `@huggingface/transformers@3.8.1`. The 118,054,593-byte
weight file and 17,082,730-byte tokenizer are fetched directly from Hugging
Face only after consent. The approximately 21.6 MB ONNX WASM file and
associated JavaScript module are built as same-origin static app assets.
The existing public-model Cache API cache can survive page reloads, subject
to browser eviction. Document data, queries, vectors and similarity scores
are never sent to any model provider or saved in persistent browser storage.

The corpus is generated from existing authorized search field values only,
respecting the selected branch, visible shortcut/favorite scope and effective
strict column predicates. Each document is bounded to 1800 characters;
the index is capped at 12,000 nodes and 6,000,000 characters, with an explicit
limited-scope status if capped. Inference occurs in small worker batches,
with progress and cancellation. The index is held only in worker memory for
the active tree/revision/field/scope; disabled mode and changed authorization
or data clear it. A changed query does not reuse stale results. First indexing
of large trees can take many minutes, particularly on mobile hardware.

E5 uses `query:` and `passage:` prefixes even in other languages, mean
pooling, normalized 384-dimensional embeddings and cosine similarity.
Semantic results require score at least 0.835 and within 0.055 of the
best accepted candidate, at most 100. No best result is forced below the
floor. Exact/lexical matches are retained; relatedness is approximate,
not a generative interpretation or guarantee of relevance. Numeric/code
tokens in the query constrain candidate documents; case-sensitive,
typed, exclusion, regex, advanced logical filters and destructive text
replacement do not use semantic inference. Ordinary exact column filters
and explicit sort/hierarchy behavior remain unchanged.

## Verification

Run the deterministic regression suites:

```sh
node --import tsx --test tests/semantic-search.test.mjs tests/smart-search.test.mjs tests/workspace.test.mjs
```

A software QA session on a temporary official Chrome headless browser loaded
the **actual generated app worker** and pinned public model, with the
environment's existing CA installed in an isolated certificate store (no
disabled TLS verification). Fictional Arabic vehicle, German home heating
and English hypertension queries found relevant passages with cosine scores
approximately 0.896/0.864, 0.842 and 0.865 respectively. An unrelated sick-cat
query returned zero semantic hits. A fresh browser session with external
network unavailable repeated the same results using cached model assets.
This demonstrates actual browser WASM execution, public download and cache
reuse, not mobile-device performance or guaranteed semantic accuracy.

Official references:
- https://huggingface.co/intfloat/multilingual-e5-small
- https://huggingface.co/Xenova/multilingual-e5-small/tree/3acb1fa45c83e69002b1641b37f3cccc132cdd63
- https://huggingface.co/docs/transformers.js/v3.8.1/en/pipelines
