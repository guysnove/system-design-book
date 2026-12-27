---
title: "The inverted index"
description: "Chapter 22, lesson 1 of System Design: From Zero to Advanced."
chapter: 22
lesson: 1
---

# The inverted index

{{where}}

### Why a database LIKE query isn’t search { #s4 data-t=168 }

Why isn’t a database `LIKE` query good enough? A pattern with a wildcard at the start can’t use a normal B-tree index from [Chapter 6](../ch06/index.md), so the database scans every row. It matches exact characters only, so a search for “joins” doesn’t find “join”. It has no idea which match is best. And it gets slower with every new document.

<div class="slide sides"><div><b>WHERE text LIKE ‘%join%’</b><ul><li>Can’t use a normal index → scans every row</li><li>Exact characters only: ‘joins’ ≠ ‘join’</li><li>No ranking: which match is best?</li><li>Slow at millions of documents</li></ul></div><div><b>A search engine</b><ul><li>Inverted index → jumps straight to matches</li><li>Understands words: stems, synonyms, typos</li><li>Ranks by relevance and other signals</li><li>Milliseconds at billions of documents</li></ul></div></div>

A search engine uses an inverted index to jump straight to matching documents. It understands words: different forms, synonyms, and typos. It ranks results by relevance and other signals. And it answers in milliseconds, even over billions of documents. Let’s see how.

### An analogy: the librarian { #s5 data-t=213 }

An analogy: a great librarian. They don’t read every book to answer your question. They use the card catalog: look up a subject, get shelf numbers. That’s the inverted index. They understand what you meant: asked for books on joins, they also bring “Joining tables” and “Relational algebra”. That’s text analysis, synonyms, and semantic search.

<div class="slide sides"><div><b>The card catalog</b><ul><li>Look up a subject → shelf numbers</li><li>= the inverted index</li></ul></div><div><b>Knowing what you meant</b><ul><li>‘Books on joins?’ → also ‘joining tables’, ‘relational algebra’</li><li>= analysis, synonyms, semantic search</li></ul></div><div><b>“You might also enjoy…”</b><ul><li>‘Readers who borrowed this also borrowed…’</li><li>= recommendations</li></ul></div></div>

And as you check out, they say: “Readers who borrowed this also enjoyed that one.” That’s recommendations. In this chapter, we build a librarian for millions of people at once.

### The inverted index: like the index at the back of a book { #s6 data-t=251 }

The core data structure of search is the inverted index. Think of the index at the back of a textbook: instead of reading the whole book to find “joins”, you look up the word, and it lists the pages. A normal table maps each document to its words. An inverted index flips that around.

<figure markdown="span">![Documents, the titles and descriptions of lessons, are split into words. The inverted index lists for each word the lessons that contain it: sql is in 1, 5 and 6; join is in 1, 4 and 6. The search for sql join looks up two lists and combines them: 1 and 6 have both words, 4 and 5 have only one.](../../assets/fig/22-06.webp){ width=1280 height=486 loading=lazy }</figure>

For each word, called a term, it stores the list of documents containing it, called a postings list, often with how many times, and where. “sql” appears in documents 1, 5, and 6. “join” appears in 1, 4, and 6. To answer “sql join”, the engine looks up just two lists, and combines them.

Documents containing both words, 1 and 6, are strong matches; those with one word are weaker. No scanning, regardless of how many documents exist. Apache Lucene, the library inside Elasticsearch, OpenSearch, and Solr, is built around this structure.

### Combining postings lists { #s7 data-t=314 }

How are postings lists combined? Each list is kept sorted by document ID. For `sql AND join`, the engine walks both lists together, like merging two sorted decks of cards, keeping IDs that appear in both: 1, 6, 44. The cost depends on the lengths of these lists, not on the size of the whole collection.

<div class="slide sums"><p class="soft">sql → [1, 5, 6, 19, 44, 302, …] (sorted document IDs)</p><p class="soft">join → [1, 4, 6, 44, 310, …]</p><p>AND: walk both sorted lists together → [1, 6, 44, …]</p><p class="key">Cost ≈ length of the lists, not size of the collection</p><p class="soft">Skip pointers and compression make long lists fast and small</p></div>

Skip pointers let the engine jump ahead in long lists, and compression stores the gaps between IDs as small numbers, so even lists with millions of entries are compact and fast to read.

### Text analysis: turning text into terms { #s8 data-t=354 }

Before building the index, text goes through analysis, applied identically to documents and to queries. Tokenizing splits text into words. Lowercasing makes “SQL” and “sql” the same term. Removing stop words drops very common words like “the” and “and”, which appear everywhere and carry little meaning. Stemming reduces words to a common root: “joins” becomes “join”, and “queries” becomes “query”.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Input → output</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Tokenize</td><td>‘SQL joins, explained!’ → [SQL, joins, explained]</td><td>Split into words</td></tr><tr><td>Lowercase</td><td>SQL → sql</td><td>‘SQL’ = ‘sql’</td></tr><tr><td>Stop words</td><td>remove ‘the’, ‘a’, ‘and’</td><td>Very common words carry little meaning</td></tr><tr><td>Stem / lemmatize</td><td>joins → join; queries → query</td><td>Match different word forms</td></tr><tr><td>Synonyms</td><td>db ↔ database · k8s ↔ kubernetes</td><td>Match different words for one idea</td></tr></tbody></table></div>

And synonyms connect different words for the same idea: “db” and “database”, “k8s” and [Kubernetes](../../glossary.md#kubernetes){.term}. Each language needs its own analyzers; Japanese or Chinese text, for example, doesn’t separate words with spaces at all.

### Phrases and proximity { #s9 data-t=403 }

Many indexes also store where each term appears inside each document: “join” appears in document 1 at word 2, and in document 6 at word 7. With positions, the engine can answer phrase queries, like “left join” in quotes, requiring the words to be adjacent and in order. And proximity scoring gives a higher score when “sql” and “join” appear close together. Positions cost extra space, but make matching much more precise.

<div class="slide"><p class="intro">The index can also store positions: join → doc 1 at word 2, doc 6 at word 7…</p><ol><li>Phrase query “left join”: words must be adjacent, in order</li><li>Proximity: ‘sql’ near ‘join’ (within 3 words) scores higher</li><li>Costs more space; enables much more precise matching</li></ol></div>

### Stemming changes the results (runnable) { #s10 data-t=437 }

Here is real output from a small search engine we wrote in Python, over six lesson titles. Without stemming, searching “sql join” ranks “Join our community” second, an introduction page that happens to contain the word “join”, while lesson 6, about fast SQL queries with joins, is missing entirely, because it says “joins”.

```{ .text }
docs: 1 'SQL joins explained…'  4 'Join our community…'  5 'Sharding a SQL database…'
      6 'Writing fast SQL queries: indexes, joins and query plans'

# Without stemming
query 'sql join':     1 (1.92) · 4 'Join our community' (1.20) · 5 (0.75)
query 'fast queries': 2 (1.95) · 6 (1.84)

# With stemming (joins → join, queries → query)
query 'sql join':     1 (1.64) · 6 'Writing fast SQL queries…' (1.24) · 4 (0.81)
query 'fast queries': 6 (2.22) · 2 (1.95)
```

With a simple stemmer that turns “joins” into “join”, and “queries” into “query”, lesson 6 rises to second place for “sql join”, and becomes the top result for “fast queries”. Same documents, same ranking formula; only the text analysis changed. Most search quality problems start in analysis.

### Search in many languages { #s11 data-t=485 }

Our platform teaches in several languages, and text analysis is language-specific. Each language has its own stemming rules and stop words. Chinese, Japanese, and Thai don’t separate words with spaces, so they need special segmentation. Accents raise questions too: should “café” match “cafe”? Usually yes, so analyzers fold accents for matching.

<div class="slide"><ol><li>Each language needs its own analyzer (stemming rules, stop words)</li><li>Chinese, Japanese, Thai: no spaces → special word segmentation</li><li>Accents: ‘café’ = ‘cafe’? usually fold them for matching</li><li>Store a language field; analyze each document with the right analyzer</li></ol></div>

The practical approach: store each document’s language, analyze it with the right analyzer, and detect or ask for the query’s language. Semantic embeddings, which we’ll meet soon, can even match across languages.

### Quick check

{{ask 22/1}}
