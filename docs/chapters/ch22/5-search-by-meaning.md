---
title: "Search by meaning"
description: "Chapter 22, lesson 5 of System Design: From Zero to Advanced."
chapter: 22
lesson: 5
---

# Search by meaning

{{where}}

### Semantic search: matching meaning, not words { #s28 data-t=1318 }

Keyword search has a limit: it matches words, not meaning. A learner types “How do I make my queries faster?” The best lesson, about database indexes, uses different words. Semantic search uses an embedding model, a neural network that turns text into a list of numbers, called a vector, perhaps 768 numbers long, such that texts with similar meaning get similar vectors.

<figure markdown="span">![Semantic search. The question how do I make my queries faster goes into an embedding model, which turns the text into 768 numbers. The vector index finds the texts with the nearest numbers. It finds the lesson about database indexes, although the two texts share only one word: queries.](../../assets/fig/22-28.webp){ width=1280 height=531 loading=lazy }</figure>

Every lesson’s text is embedded in advance and stored in a vector index. At query time, the query is embedded too, and the index finds the nearest vectors, using approximate nearest neighbor algorithms such as HNSW, which avoid comparing with every vector. The indexes lesson is found, although it shares almost no words with the question. We study embeddings and models further in [Chapter 24](../ch24/index.md).

### What vector search costs at scale { #s29 data-t=1379 }

Vector search is easy for 20,000 lessons, but costs grow at scale. 100 million documents with 768 dimensions, four bytes each, is 307 gigabytes of raw vectors, plus the graph index. For speed, approximate nearest neighbor indexes like to keep vectors in memory, which means many machines.

<div class="slide sums"><p class="soft">100 million documents × 768 dimensions × 4 bytes</p><p>= 307 GB of raw vectors (+ graph index overhead)</p><p>Kept in RAM for speed → many machines</p><p class="key">Quantization: 1 byte per number → 77 GB, small accuracy loss</p><p class="soft">Embedding every query adds ~5-20 ms on a model server</p></div>

Quantization stores each number in one byte instead of four, cutting memory to about 77 gigabytes, with a small accuracy loss. And every query must also be embedded by a model, adding perhaps 5 to 20 milliseconds. These are the trade-offs to weigh when choosing between keyword, vector, and hybrid search.

### Keyword vs semantic: so use both { #s30 data-t=1428 }

Which is better? Each wins in different places. Keyword search is excellent for exact names, product codes, and error messages, like `ERR_CONN_RESET`. It is explainable, cheap, and mature. But it misses paraphrases. Semantic search handles paraphrases, natural questions, and even other languages, but needs a model, more computing and memory, and can miss exact rare terms.

<div class="slide sides"><div><b>Keyword (BM25)</b><ul><li>Exact names, codes, error messages: ‘ERR_CONN_RESET’</li><li>Explainable, cheap, mature</li><li>Misses paraphrases and synonyms</li></ul></div><div><b>Semantic (vectors)</b><ul><li>Paraphrases, questions, other languages</li><li>Needs a model; more compute and memory</li><li>Can miss exact rare terms</li></ul></div></div>

So modern systems use hybrid search: run both, and merge the results, for example with reciprocal rank fusion, which rewards documents ranked highly by either method. Elasticsearch, OpenSearch, and many vector databases support this directly.

### Reciprocal rank fusion, by hand { #s31 data-t=1477 }

Let’s compute reciprocal rank fusion by hand. Each document’s fused score is the sum, over each result list, of one divided by 60 plus its rank in that list. 60 is a commonly used constant that softens the difference between top ranks. “Database indexes” is second in keyword search and first in vector search: 1/62 + 1/61, about 0.0325.

<div class="slide sums"><p class="soft">score(doc) = Σ 1 / (60 + rank in each list)</p><p>‘Database indexes’: keyword rank 2, vector rank 1 → 1/62 + 1/61 = 0.0325</p><p>‘Query plans’: keyword rank 1, vector rank 5 → 1/61 + 1/65 = 0.0318</p><p>‘Join our community’: keyword rank 3, not in vector top → 1/63 = 0.0159</p><p class="key">Agreement between methods wins; no score calibration needed</p></div>

“Query plans” is first in keyword search and fifth in vector search: about 0.0318. “Join our community” is third in keyword search, but absent from the vector results: about 0.0159. Documents that both methods agree on rise to the top, and the off-topic community page sinks. Nicely, RRF uses only ranks, so it doesn’t need the two methods’ very different scores to be comparable.

### Measuring search quality { #s32 data-t=1539 }

How do we know if search is good? Offline, teams keep a set of real queries, with results labeled by people as relevant or not. Precision at ten asks: of the top ten results, how many are relevant? Recall asks: of all relevant documents, how many did we find? NDCG checks whether the best results are near the top, because position matters enormously: people rarely scroll.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Meaning</th><th scope="col">How measured</th></tr></thead><tbody><tr><td>Precision@10</td><td>Of the top 10 results, how many are relevant?</td><td>Human-labeled query set</td></tr><tr><td>Recall</td><td>Of all relevant docs, how many did we find?</td><td>Labeled set</td></tr><tr><td>NDCG</td><td>Are the BEST results near the top?</td><td>Graded labels</td></tr><tr><td>Click-through / success</td><td>Did the user click and stay (or complete the lesson)?</td><td>Logs, A/B tests</td></tr><tr><td>Zero-results rate</td><td>% of searches with nothing found</td><td>Logs — a goldmine of missing synonyms</td></tr></tbody></table></div>

Online, we watch behavior: did the user click a result, and stay, or even complete the lesson? These are compared in A/B tests. And the zero results rate, the share of searches that found nothing, is a goldmine: it reveals missing synonyms, typos, and content people want that doesn’t exist yet.

### Quick check

{{ask 22/5}}
