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

<div class="slide sides"><div><b>Term frequency</b><ul><li>A word appearing several times in a document suggests it’s about that</li><li>…with diminishing returns: 10 mentions isn’t 10× better</li></ul></div><div><b>Inverse document frequency</b><ul><li>Rare words are more informative than common ones</li><li>‘sharding’ in 3 docs beats ‘database’ in 5,000</li></ul></div><div><b>Length normalization</b><ul><li>A match in a short title means more than in a long essay</li><li>Shorter fields get a boost</li></ul></div></div>

A query for “database sharding” should care much more about “sharding”, found in 3 documents, than “database”, found in 5,000. And length normalization: a match in a short title means more than the same word somewhere in a long essay. The popular formula combining all three is BM25, the default in Elasticsearch and OpenSearch, and the one our example uses.

### BM25 in a few lines (runnable) { #s13 data-t=583 }

Here is BM25, from our runnable program. For each query term, count how many documents contain it, and compute the inverse document frequency: rare terms get a bigger weight.

```{ .python }
def bm25(query):
    scores = Counter()
    for t in tok(query):
        df = len(index.get(t, {}))                      # how many docs contain t
        if not df: continue
        idf = math.log(1 + (N - df + 0.5) / (df + 0.5))  # rare terms weigh more
        for d, tf in index[t].items():
            scores[d] += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * lengths[d] / avgdl))
    return scores.most_common(3)

# k1 = 1.2 (how fast term frequency saturates) · b = 0.75 (length normalization)
```

Then, for every document in that term’s postings list, add a score combining the weight, the term frequency, which saturates as it grows, controlled by `k1`, and the document’s length compared to the average, controlled by `b`. The top scores are the results.

Notice that the work is proportional to the length of the postings lists for the query terms, not to the total number of documents. That’s why search engines stay fast as they grow.

{{simulation}}

### Beyond text: real ranking signals { #s14 data-t=628 }

Real search engines combine text relevance with other signals. Text relevance is the base, often with field boosts: a match in the title counts three times more than in the description. Popularity and quality signals, like completion rates, ratings, and how often people click a result, prefer lessons that actually help. Freshness matters for news and new releases.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">Example</th><th scope="col">Typical use</th></tr></thead><tbody><tr><td>Text relevance</td><td>BM25 on title (boosted ×3) and description</td><td>Always the base</td></tr><tr><td>Popularity / quality</td><td>Completions, ratings, click-through</td><td>Prefer good lessons</td></tr><tr><td>Freshness</td><td>Published this month</td><td>News, new releases</td></tr><tr><td>Personalization</td><td>Learner’s level, language, history</td><td>Beginner vs advanced</td></tr><tr><td>Business rules</td><td>Hide unpublished; region restrictions</td><td>Filters, not scores</td></tr></tbody></table></div>

Personalization uses the learner’s level, language, and history: a beginner searching “joins” wants the introduction, not the advanced query planner lesson. And business rules, like hiding unpublished lessons or respecting regional rights, are usually filters, not scores. Large engines learn how to combine all these signals with machine learning, called learning to rank.

### Combining signals in a real query { #s15 data-t=681 }

Here is how signals combine in a real query, in the Elasticsearch query language. The main query matches “sql join” across fields: a title match counts three times, the description once, and the transcript half. Filters keep only published English lessons; they narrow results without changing scores.

```{ .json }
{ "query": { "function_score": {
    "query": { "bool": {
      "must":   { "multi_match": { "query": "sql join",
                   "fields": ["title^3", "description", "transcript^0.5"] } },
      "filter": [ { "term": { "published": true } }, { "term": { "lang": "en" } } ] } },
    "functions": [
      { "field_value_factor": { "field": "completion_rate", "modifier": "sqrt" } },
      { "gauss": { "published_at": { "scale": "180d" } } } ] } } }
```

Then `function_score` adjusts each score: multiply by the square root of the completion rate, so good lessons rise, gently; and apply a gaussian decay on the publication date, so older lessons lose a little weight over about six months. Every weight here is a design decision to test, not a fact.

### Learning to rank { #s16 data-t=726 }

Hand-tuning weights works at first, but large systems learn them, an approach called learning to rank. They collect examples from logs: for each query, which results were shown, and which were clicked and watched. Each query and document pair becomes a row of features: BM25 per field, vector similarity, completion rate, freshness, and more.

<div class="slide"><p class="intro">Instead of hand-tuning weights:</p><ol><li>Collect examples: query, results shown, which got clicked and watched</li><li>Features per (query, doc): BM25 per field, vector similarity, completion rate, freshness…</li><li>Train a model (often gradient-boosted trees) to order results</li><li>Use it to re-rank the top 100-1,000 from the cheap first stage</li></ol></div>

A model, often gradient-boosted trees, learns to order results so the successful ones come first. Because it’s more expensive, it re-ranks only the top hundred to thousand results from the cheap first stage: the same two-stage pattern we’ll see in recommendations.

### Quick check

{{ask 22/2}}
