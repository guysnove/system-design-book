---
title: "Ranking"
description: "Chapter 22, lesson 2 of System Design: From Zero to Advanced."
chapter: 22
lesson: 2
---

# Ranking

{{where}}

### Relevance: which match is best? { #s12 data-t=529 }

Now ranking: which matching document is best? Classic text relevance uses three ideas. Term frequency: if a word appears several times in a document, the document is probably about it. But with diminishing returns: ten mentions is not ten times better than one. Inverse document frequency: rare words are more informative.

<figure markdown="span">![Code: Relevance: which match is best?](../../assets/fig/22-12.webp){ width=1280 height=459 loading=lazy }</figure>

A query for database sharding should care much more about sharding, found in three documents, than database, found in 5,000. And length normalization: a match in a short title means more than the same word somewhere in a long essay. The popular formula combining all three is BM25, the default in Elasticsearch and OpenSearch, and the one our demo uses.

### BM25 in a few lines (runnable) { #s13 data-t=583 }

Here is BM25, from our runnable demo. For each query term, count how many documents contain it, and compute the inverse document frequency: rare terms get a bigger weight.

<figure markdown="span">![Code: BM25 in a few lines (runnable)](../../assets/fig/22-13.webp){ width=1280 height=370 loading=lazy }</figure>

Then, for every document in that term’s postings list, add a score combining the weight, the term frequency, which saturates as it grows, controlled by k one, and the document’s length compared to the average, controlled by b. The top scores are the results.

Notice that the work is proportional to the length of the postings lists for the query terms, not to the total number of documents. That’s why search engines stay fast as they grow.

{{simulation}}

### Beyond text: real ranking signals { #s14 data-t=628 }

Real search engines combine text relevance with other signals. Text relevance is the base, often with field boosts: a match in the title counts three times more than in the description. Popularity and quality signals, like completion rates, ratings, and how often people click a result, prefer lessons that actually help. Freshness matters for news and new releases.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">Example</th><th scope="col">Typical use</th></tr></thead><tbody><tr><td>Text relevance</td><td>BM25 on title (boosted ×3) and description</td><td>Always the base</td></tr><tr><td>Popularity / quality</td><td>Completions, ratings, click-through</td><td>Prefer good lessons</td></tr><tr><td>Freshness</td><td>Published this month</td><td>News, new releases</td></tr><tr><td>Personalization</td><td>Learner’s level, language, history</td><td>Beginner vs advanced</td></tr><tr><td>Business rules</td><td>Hide unpublished; region restrictions</td><td>Filters, not scores</td></tr></tbody></table></div>

Personalization uses the learner’s level, language, and history: a beginner searching joins wants the introduction, not the advanced query planner lesson. And business rules, like hiding unpublished lessons or respecting regional rights, are usually filters, not scores. Large engines learn how to combine all these signals with machine learning, called learning to rank.

### Combining signals in a real query { #s15 data-t=681 }

Here is how signals combine in a real query, in the Elasticsearch query language. The main query matches sql join across fields: a title match counts three times, the description once, and the transcript half. Filters keep only published English lessons; they narrow results without changing scores.

<figure markdown="span">![Code: Combining signals in a real query](../../assets/fig/22-15.webp){ width=1280 height=288 loading=lazy }</figure>

Then function score adjusts each score: multiply by the square root of the completion rate, so good lessons rise, gently; and apply a gaussian decay on the publication date, so older lessons lose a little weight over about six months. Every weight here is a design decision to test, not a fact.

### Learning to rank { #s16 data-t=726 }

Hand-tuning weights works at first, but large systems learn them, an approach called learning to rank. They collect examples from logs: for each query, which results were shown, and which were clicked and watched. Each query and document pair becomes a row of features: BM25 per field, vector similarity, completion rate, freshness, and more.

<div class="slide"><p class="intro">Instead of hand-tuning weights:</p><ol><li>Collect examples: query, results shown, which got clicked and watched</li><li>Features per (query, doc): BM25 per field, vector similarity, completion rate, freshness…</li><li>Train a model (often gradient-boosted trees) to order results</li><li>Use it to re-rank the top 100-1,000 from the cheap first stage</li></ol></div>

A model, often gradient-boosted trees, learns to order results so the successful ones come first. Because it’s more expensive, it re-ranks only the top hundred to thousand results from the cheap first stage: the same two-stage pattern we’ll see in recommendations.

### Quick check

{{ask 22/2}}
