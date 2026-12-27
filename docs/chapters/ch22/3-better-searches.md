---
title: "Better searches"
description: "Chapter 22, lesson 3 of System Design: From Zero to Advanced."
chapter: 22
lesson: 3
---

# Better searches

{{where}}

### Autocomplete: answering after every keystroke { #s17 data-t=771 }

Autocomplete suggests queries as you type, so it must answer within a few tens of milliseconds, after almost every keystroke. The app waits briefly after each key, about a hundred milliseconds, called debouncing, so a fast typist doesn’t send a request for every letter.

<figure markdown="span">![Autocomplete. Someone types kub, and the app waits about 100 ms before it asks. The suggest service looks up the letters in a table in memory, which holds the top 10 completions, in less than 10 ms. The table is built from popular searches, renewed every hour, and filtered for safety.](../../assets/fig/22-17.webp){ width=1280 height=496 loading=lazy }</figure>

The suggest service looks up the prefix, “kub”, in an in-memory structure such as a trie, or a simple table of prefixes, each holding its top completions, ranked by how often people searched them: “kubernetes basics”, then “kubernetes networking”. This table is built offline from popular past queries, refreshed hourly, and filtered to remove offensive or private suggestions. Precomputing the answers is what makes autocomplete fast.

### Understanding the query first { #s18 data-t=824 }

Before searching, good systems try to understand the query. “kubernets basics” contains a typo, to be corrected. “redis in spanish” isn’t about the word “spanish”: it’s a language filter. “join lesson 12” is navigational: the learner wants one specific lesson, so take them straight to it. And “free sql course for beginners” contains filters, price and level, plus the actual topic. Query understanding often uses rules first, and machine learning models as traffic grows.

<div class="slide"><table><thead><tr><th scope="col">Query</th><th scope="col">Understanding</th><th scope="col">Action</th></tr></thead><tbody><tr><td>‘kubernets basics’</td><td>Typo</td><td>Correct to kubernetes</td></tr><tr><td>‘redis in spanish’</td><td>Language filter</td><td>lang = es</td></tr><tr><td>‘join lesson 12’</td><td>Navigational</td><td>Jump to the exact lesson</td></tr><tr><td>‘free sql course for beginners’</td><td>Filters + topic</td><td>price ≈ 0, level = beginner, ‘sql’</td></tr></tbody></table></div>

### Typo tolerance: edit distance { #s19 data-t=860 }

People make typos. The query “kubernets” has no exact match in the index. Edit distance counts the smallest number of single-letter insertions, deletions, or substitutions needed to turn one word into another. “kubernets” is one edit away from “kubernetes”: one missing letter.

<div class="slide sums"><p class="soft">Query ‘kubernets’ — no exact term in the index</p><p>Edit distance to ‘kubernetes’ = 1 (one missing letter)</p><p>Allow 1 edit for words of 5-8 letters, 2 for longer words</p><p class="key">Search ‘kubernetes’; show ‘Showing results for kubernetes’</p><p class="soft">Index structures (automata) find close terms fast, without comparing every word</p></div>

A common rule allows one edit for medium-length words, and two for longer ones, since short words have too many neighbors. The engine searches for “kubernetes”, and tells the user: “Showing results for kubernetes”. Search libraries find close terms quickly using special automata over the term dictionary, rather than comparing the query with every word.

Query logs also help: if many people who type “kubernets” immediately retype “kubernetes”, that’s a learned correction.

### Filters and facets { #s20 data-t=916 }

Most search pages also offer filters, with counts, called facets. Searching “sql” returns 312 lessons: 140 for beginners, 121 intermediate, 51 advanced. Also by length, and by language. These counts are computed in the same query, by aggregations over the matching documents, using columns of structured fields stored next to the inverted index.

<div class="slide"><p class="intro">Search ‘sql’ → 312 results</p><ol><li>Level: Beginner (140) · Intermediate (121) · Advanced (51)</li><li>Length: &lt; 30 min (88) · 30–60 min (224)</li><li>Language: English (250) · Spanish (40) · Hindi (22)</li><li>Counts computed together with the query (aggregations)</li></ol></div>

Filters narrow results without affecting the relevance score, and they are cacheable, because many people use the same ones.

### Pagination: why page 500 is expensive { #s21 data-t=956 }

Pagination hides a trap. For page one, each of three shards returns its top ten, and the coordinator merges 30. For page 500, results 4,991 to 5,000, each shard must find and return its top 5,000, because any of them might belong on that page. The coordinator merges 15,000 results to show ten.

<div class="slide sums"><p class="soft">Page 1: each of 3 shards returns its top 10 → merge 30</p><p>Page 500 (results 4,991-5,000): each shard must return its top 5,000</p><p>Coordinator merges 15,000 results to show 10</p><p class="key">Fixes: cap pages (e.g. 50), or use ‘search after’ cursors for exports</p></div>

So search engines cap how deep you can page, and for exporting many results, use a cursor, called `search_after`, which continues from the last result seen, the same keyset pagination idea we used for APIs in [Chapter 5](../ch05/index.md). Real users rarely go past page two anyway.

### Quick check

{{ask 22/3}}
