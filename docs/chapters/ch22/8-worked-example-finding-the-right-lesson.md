---
title: "Worked example: finding the right lesson"
description: "Chapter 22, lesson 8 of System Design: From Zero to Advanced."
chapter: 22
lesson: 8
---

# Worked example: finding the right lesson

{{where}}

### The task: search and recommendations for the lesson platform { #s45 data-t=2184 }

This chapter’s worked example: search and recommendations for the lesson platform. Search must answer within 200 milliseconds at p99, and autocomplete within 50. New lessons must be searchable within a minute. Quality: a zero results rate under 3%, with typos and synonyms handled. Recommendations: a “next lesson” suggestion, and personalized rows on the home page.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Target</th></tr></thead><tbody><tr><td>Search latency</td><td>p99 &lt; 200 ms; autocomplete p99 &lt; 50 ms</td></tr><tr><td>Freshness</td><td>New lessons searchable within 1 minute</td></tr><tr><td>Quality</td><td>Zero-results rate &lt; 3%; handle typos and synonyms</td></tr><tr><td>Recommendations</td><td>‘Next lesson’ + home page rows, personalized</td></tr><tr><td>Traffic</td><td>1M learners/day; peak 3,000 searches/s</td></tr></tbody></table></div>

And traffic: 1 million learners a day, with peaks of 3,000 searches per second.

### Step 1: The architecture { #s46 data-t=2219 }

Step one: the architecture. The app calls one search and recommendations API. Autocomplete answers from in-memory prefix tables. Search queries go to a cluster with three shards and two replicas each, holding both the inverted index for BM25 and a vector index for semantic search. Recommendations come from a recommendation service with candidate generation and a ranker.

<figure markdown="span">![The whole search system. The learner app asks the search API, which uses autocomplete, the search cluster and the recommendation service. Changes in the lessons database flow as events into the search cluster. Clicks and views from the app go into logs, which train the recommendations every night.](../../assets/fig/22-46.webp){ width=1280 height=566 loading=lazy }</figure>

The lessons database feeds the search cluster through change data capture and an indexer, keeping it within seconds of the truth. The app sends click and watch events into logs, which become training data: nightly jobs rebuild item similarities, autocomplete tables, and the ranking model.

### Step 2: One search, end to end { #s47 data-t=2270 }

Step two: one search, end to end. A beginner asks “how to make queries faster”. The API sends a hybrid query: BM25 and vector nearest neighbors together, filtered to published English lessons. The cluster merges both result lists with reciprocal rank fusion, and returns the top hundred in 35 milliseconds.

<figure markdown="span">![One search. A beginner asks: how to make queries faster. The search API sends a combined word and vector search to the cluster, and gets the best 100 in 35 ms. A re-ranker sorts them with the completion rate and the level, 12 ms, and returns 10. The learner sees first: Database indexes, for beginners.](../../assets/fig/22-47.webp){ width=1280 height=444 loading=lazy }</figure>

A light re-ranker adjusts the top hundred using the lesson’s completion rate, and how well its level matches the learner, in 12 milliseconds. The learner sees “Database indexes for beginners” first, then “Reading query plans”. About 50 milliseconds in total, well within our 200-millisecond target.

### Step 2b: Building autocomplete from real queries { #s48 data-t=2317 }

Now, building autocomplete. An hourly job reads 30 days of search logs, and counts queries that led to success: a click followed by watching. Rare queries and queries that found nothing are dropped. Queries are normalized, and anything containing personal data or blocked words is removed.

<div class="slide"><p class="intro">Hourly job over the last 30 days of search logs:</p><ol><li>Count queries that led to success (click + watch); drop rare and zero-result ones</li><li>Normalize, remove personal data and blocked words</li><li>For each prefix (2-20 chars): keep top 10 by success count, plus lesson titles</li><li>Ship as an in-memory table to the suggest service (≈ 30 MB)</li></ol></div>

For every prefix between two and 20 characters, the job keeps the top ten completions by success count, mixed with lesson titles so new lessons appear. The result is about 30 megabytes, loaded into the memory of every suggest server: answers in a couple of milliseconds.

### Step 3: “Next lesson” recommendations { #s49 data-t=2361 }

Step three: the “next lesson” recommendation. Ada just completed “Database indexes”. Candidates come from three sources: lessons co-completed by similar learners, using the item-to-item method from this chapter; the next lessons in the same course; and nearest neighbors in embedding space. About 120 in total. We filter out lessons she already completed, lessons in other languages, and lessons well above her level.

<div class="slide sums"><p class="soft">Ada just completed ‘Database indexes’</p><p>Candidates: co-completed (item-to-item CF) + same course sequence + embedding neighbors → 120</p><p>Filter: already completed, wrong language, above her level</p><p>Rank by predicted completion probability; diversify topics</p><p class="key">Show 3: ‘Reading query plans’ · ‘Transactions’ · ‘Caching basics’</p></div>

Then we rank by the predicted probability that she will complete each one, and diversify the topics. She sees three: “Reading query plans”, “Transactions”, and, for variety, “Caching basics”. Notice that the goal we optimize is completion, a sign of real learning, not just clicks.

### Step 4: Proving it works: an A/B test { #s50 data-t=2413 }

Step four: proving it works, with an A/B test. Half the learners get the old keyword-only search, and half get the new hybrid search with re-ranking, for two weeks. Search success, a click followed by at least two minutes of watching, rises from 61% to 68%. The zero results rate falls from 6.1% to 1.9%, meeting our target.

<div class="slide"><table><thead><tr><th scope="col">Metric (2 weeks, 50/50 split)</th><th scope="col">Old: keyword only</th><th scope="col">New: hybrid + re-rank</th></tr></thead><tbody><tr><td>Search success (click + watch &gt; 2 min)</td><td>61%</td><td>68% (+7 pts)</td></tr><tr><td>Zero-results rate</td><td>6.1%</td><td>1.9%</td></tr><tr><td>p99 latency</td><td>120 ms</td><td>170 ms</td></tr><tr><td>Lessons completed per learner</td><td>1.82</td><td>1.91 (+5%)</td></tr></tbody></table></div>

Latency rises from 120 to 170 milliseconds at p99, still within our budget. And lessons completed per learner rise 5%, the metric that matters most. The change ships, and the latency cost was a conscious, measured trade-off.

### Step 5: Watching search quality every day { #s51 data-t=2460 }

Step five: watching search quality every day. The top 50 zero-results queries are reviewed weekly by the content team, revealing missing synonyms, and lessons that should exist. The search success rate is tracked, alerting on a drop of more than three points, for example after a bad analyzer change.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">Why it matters</th><th scope="col">Alert / review</th></tr></thead><tbody><tr><td>Zero-results queries (top 50)</td><td>Missing synonyms, content gaps</td><td>Weekly review by content team</td></tr><tr><td>Search success rate</td><td>Overall quality</td><td>Drop &gt; 3 points</td></tr><tr><td>Index lag (DB → searchable)</td><td>Freshness SLO 1 min</td><td>&gt;5 min</td></tr><tr><td>p99 latency per shard</td><td>Tail latency (scatter-gather)</td><td>&gt; 200 ms</td></tr></tbody></table></div>

Index lag, the time from a database change to being searchable, alerts above five minutes against our one-minute objective. And p99 latency per shard catches the one slow shard that would hold back every scatter-gather query. Search quality is not built once; it is tended, like a garden.
