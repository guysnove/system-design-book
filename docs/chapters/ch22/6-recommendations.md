---
title: "Recommendations"
description: "Chapter 22, lesson 6 of System Design: From Zero to Advanced."
chapter: 22
lesson: 6
---

# Recommendations

{{where}}

### Families of recommendation methods { #s33 data-t=1591 }

Now recommendations. There are four families. Popularity: show what is popular, overall, in your country, or this week. It sounds naive, but it is a surprisingly strong baseline, and every new system should start with it, if only to have something to beat.

<div class="slide"><table><thead><tr><th scope="col">Method</th><th scope="col">Idea</th><th scope="col">Strength / weakness</th></tr></thead><tbody><tr><td>Popularity</td><td>Show what’s popular (overall, in your country, this week)</td><td>Strong baseline; not personal</td></tr><tr><td>Content-based</td><td>More like what you liked: similar topics, instructor, level</td><td>Works for new items; narrow</td></tr><tr><td>Collaborative filtering</td><td>People who liked what you liked also liked…</td><td>Discovers surprises; needs data</td></tr><tr><td>Learned models</td><td>Embeddings + ranking models on many signals</td><td>Best quality; complex</td></tr></tbody></table></div>

Content-based recommendations suggest more of what you liked, based on the items’ properties: similar topics, the same instructor, the next level. They work even for brand new items, but tend to be narrow. Collaborative filtering uses other people’s behavior: people who liked what you liked also liked this. It can discover surprising connections, but needs lots of interaction data.

And learned models combine embeddings and ranking models over many signals, giving the best quality, at the highest complexity. Large services combine all four.

### What the system learns from { #s34 data-t=1650 }

What does a recommendation system learn from? Explicit feedback is when users tell you: star ratings, thumbs up or down, not interested. Its meaning is clear, but it is rare; most people never rate anything. Implicit feedback is what users show you: clicks, watch time, completions, skips, and searches.

<div class="slide sides"><div><b>Explicit feedback</b><small>Users tell you</small><ul><li>Star ratings, thumbs up/down, ‘not interested’</li><li>Clear meaning</li><li>Rare: most people never rate</li></ul></div><div><b>Implicit feedback</b><small>Users show you</small><ul><li>Clicks, watch time, completions, skips, searches</li><li>Plentiful</li><li>Noisy: a click isn’t a like; a skip may be a bad thumbnail</li></ul></div></div>

It is plentiful, but noisy: a click isn’t necessarily a like, and a skip might mean a bad thumbnail rather than bad content. Most modern systems learn mainly from implicit signals, chosen carefully. For learning, completion is a much better signal than clicks.

### Item-to-item collaborative filtering (runnable) { #s35 data-t=1692 }

Here is item-to-item collaborative filtering, the approach Amazon described in a well-known 2003 paper, as a small runnable program. We know which lessons six learners completed. Two lessons are similar if their audiences overlap: we measure it with cosine similarity, the number of shared viewers, divided by the square root of the product of their audience sizes. The real output.

```{ .python }
watched = {"ada": {sql-joins, indexes, query-plans}, "bruno": {sql-joins, indexes, sharding},
           "chen": {sql-joins, query-plans, transactions}, "dara": {caching, redis, cdn},
           "eli": {indexes, query-plans, transactions}, "fay": {caching, cdn, load-balancing}}
def sim(a, b):   # cosine similarity of the two lessons' audiences
    return len(viewers[a] & viewers[b]) / sqrt(len(viewers[a]) * len(viewers[b]))

# Output:
# similar to 'indexes': [(0.67, 'sql-joins'), (0.67, 'query-plans'), (0.58, 'sharding')]
# recommend for ada:  [(1.63, 'transactions'), (1.15, 'sharding')]
# recommend for dara: [(1.41, 'load-balancing')]
```

Lessons most similar to indexes are SQL joins and query plans, then sharding: a database cluster emerged purely from behavior, without anyone labelling topics. For Ada, who completed joins, indexes, and query plans, the top recommendation is transactions, then sharding. For Dara, who studies caching and [CDNs](../../glossary.md#cdn){.term}, it’s load balancing.

Item similarities can be computed offline, for example nightly, and stored; recommending is then just a fast lookup and sum.

### Learning taste as vectors (matrix factorization) { #s36 data-t=1758 }

Item-to-item similarity works well, but larger systems often learn taste as vectors. Imagine a huge table, with learners as rows and lessons as columns, marking what each learner completed. It is mostly empty: each learner has seen only a tiny fraction of the lessons.

<figure markdown="span">![Picture: Learning taste as vectors (matrix factorization). It shows: Learner vectors; Ada = (0.9 databases, 0.1 frontend…); factorize; Learner x lesson matrix; Predicted interest = dot product (Ada - lesson); mostly empty; Lesson vectors; Indexes = (0.95 databases, 0.0 …)](../../assets/fig/22-36.webp){ width=1280 height=540 loading=lazy }</figure>

Matrix factorization learns a short vector for every learner and every lesson, so that multiplying a learner’s vector with a lesson’s vector, a dot product, predicts interest. The dimensions often end up meaning something, like how much about databases, without anyone defining them. The Netflix Prize competition, around 2008, made this approach famous.

Modern systems learn similar embeddings with neural networks, and use them for candidate generation via nearest neighbor search.

### Two stages: candidate generation, then ranking { #s37 data-t=1815 }

At scale, recommendation systems work in two stages. Scoring all 20,000 lessons with an expensive model for every learner, on every page view, is too slow. So first, candidate generation uses several cheap sources, co-watched lessons, the same topic, popular items, and nearest neighbors in embedding space, to pick about 500 candidates in a few milliseconds.

<figure markdown="span">![Picture: Two stages: candidate generation, then ranking. It shows: 500; 10; Candidate generation; 20,000 lessons; Ranking model; Top 10, re-ranked; cheap, fast › ~500; many features › scores; diversity, rules; Sources: co-watched - same topic - popular - embedding neighbors](../../assets/fig/22-37.webp){ width=1280 height=321 loading=lazy }</figure>

Then a ranking model scores those 500 with many features: the learner’s level, recent activity, the lesson’s completion rate, the time of day, and predicts the chance the learner will start and finish each one. Finally, a re-ranking step adds diversity, so the top ten aren’t ten nearly identical lessons, and applies business rules.

YouTube described this design in a well-known 2016 paper. Search engines use the same two-stage idea.

### Features a ranking model might use { #s38 data-t=1877 }

What does the ranking model look at? Learner features: level, language, goals, recent topics, and time since the last visit. Lesson features: topic, length, completion rate, rating, age, and instructor. Cross features describe the pair: how similar this chapter is to what the learner completed, whether it’s in the same course, and their embedding distance.

<div class="slide"><table><thead><tr><th scope="col">Group</th><th scope="col">Examples</th></tr></thead><tbody><tr><td>Learner</td><td>Level, language, goals, recent topics, time since last visit</td></tr><tr><td>Lesson</td><td>Topic, length, completion rate, rating, age, instructor</td></tr><tr><td>Learner × lesson</td><td>Similarity to completed lessons, same course, embedding distance</td></tr><tr><td>Context</td><td>Device, time of day, page (home vs after a lesson)</td></tr></tbody></table></div>

And context: the device, the time of day, and the page. A short lesson on a phone at lunchtime might beat a long one that’s otherwise a better match.

### Quick check

{{ask 22/6}}
