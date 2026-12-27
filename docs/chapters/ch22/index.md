---
title: "22. Search and recommendation systems"
description: "Chapter 22 of System Design: From Zero to Advanced."
chapter: 22
---

# 22. Search and recommendation systems

{{chapter_header}}

When a platform holds millions of products, songs, videos, or lessons, the hardest problem is no longer storing them. It is helping each person find the right one. Search answers what people ask for. Recommendations suggest what they didn’t know to ask for. In this chapter, we design both.
{ .lead }

### 20,000 lessons, and nobody can find anything { #s1 data-t=26 }

Our video lesson platform from the last chapter now has 20,000 lessons. A learner types “sql join” into the search box. The API runs a database query: find titles containing the exact text “sql join”. The database must scan every row, taking 900 milliseconds.

<figure markdown="span">![A learner types sql join. The lesson API searches for exactly these letters in the titles, reads all 20,000 rows, and needs 900 ms. The result: nothing, although a lesson called SQL Joins Explained exists.](../../assets/fig/22-01.webp){ width=1280 height=384 loading=lazy }</figure>

And it returns zero results, even though a lesson called “SQL Joins Explained” exists. This search compares letters exactly, and to it, the small letters of “sql join” are not the same as the capital letters of “SQL Join”. Search is not just looking up text. It needs to understand words, rank results by usefulness, and answer in milliseconds.

By the end of this chapter, you will be able to design search and recommendations for this platform, the same way large services do.

## By the end of this chapter you can

- Explain the [inverted index](../../glossary.md#inverted-index){.term}, the data structure behind every search engine, and the text analysis that feeds it.
- Rank results with BM25 and real-world signals, and build autocomplete and typo tolerance.
- Design a scalable search architecture, with an indexing pipeline, shards, and replicas.
- Explain semantic search with vectors, and hybrid search.
- Design recommendation systems: content-based, [collaborative filtering](../../glossary.md#collaborative){.term}, two-stage ranking, and the [cold start](../../glossary.md#cold-start){.term} problem.

The worked example builds search and recommendations for the lesson platform, with runnable code.

### Words you will meet in this chapter { #s3 data-t=133 }

A few words first. A document is one thing you can find: a lesson, a product, or a web page. A term, or token, is a word after processing, used for matching. [Relevance](../../glossary.md#relevance){.term} means how well a result matches what the person actually wanted. An embedding, or vector, is a list of numbers that captures meaning.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Document</td><td>One thing you can find: a lesson, product, web page</td></tr><tr><td>Term / token</td><td>A word (after processing) used for matching</td></tr><tr><td>Relevance</td><td>How well a result matches what the person wanted</td></tr><tr><td>Embedding / vector</td><td>A list of numbers that captures meaning</td></tr><tr><td>Candidate</td><td>An item picked for possible recommendation</td></tr><tr><td>Cold start</td><td>No data yet about a new user or item</td></tr></tbody></table></div>

A candidate is an item picked as a possible recommendation. And cold start means having no data yet about a new user or a new item.

{{lessons}}
