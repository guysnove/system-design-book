---
title: "Serving and judging recommendations"
description: "Chapter 22, lesson 7 of System Design: From Zero to Advanced."
chapter: 22
lesson: 7
---

# Serving and judging recommendations

{{where}}

### The cold-start problem { #s39 data-t=1913 }

Collaborative filtering has a famous weakness: the cold start problem. A new user has no history. The fixes: ask two or three interest questions at signup, show what’s popular in their country and language, and learn quickly from their first clicks.

<div class="slide sides"><div><b>New user</b><ul><li>No history yet</li><li>Ask 2–3 interest questions at signup; use popular-in-your-country; learn fast from first clicks</li></ul></div><div><b>New item</b><ul><li>Nobody has watched it yet</li><li>Content-based features + embeddings; give it a small, controlled share of exposure</li></ul></div></div>

A new lesson has no viewers yet, so behavior-based methods ignore it, and it never gets the views it needs to be recommended. A vicious circle. The fixes: use content features and text embeddings, which exist from day one, and deliberately give new items a small, controlled share of exposure, a technique called exploration, so the system can learn whether they’re good.

### Exploration vs exploitation { #s40 data-t=1958 }

Cold start reveals a deeper trade-off: exploration versus exploitation. Exploiting means always showing the best-known option, which teaches the system nothing new. Exploring means sometimes showing something uncertain, to learn about it, at a small cost. A simple policy: 95% of slots show the best predictions, and 5% show promising new or uncertain items.

<div class="slide sums"><p class="soft">Exploit: always show the best-known lesson → learn nothing new</p><p class="soft">Explore: sometimes show something uncertain → learn, at small cost</p><p>e.g. 95% of slots: best predicted · 5%: promising new or uncertain items</p><p class="key">Multi-armed bandit algorithms tune this balance automatically</p></div>

Algorithms called multi-armed bandits, named after slot machines, tune this balance automatically, exploring more when they’re unsure, and less as they learn.

### Feedback loops and responsibility { #s41 data-t=1999 }

Recommendations create feedback loops: they change what people do, which changes the data the next model learns from. Popular items get recommended more, so they become more popular, and the long tail of good but less-known content disappears. And optimizing for clicks can reward attention-grabbing titles over real learning. Users may end up in filter bubbles, seeing only more of the same.

<div class="slide"><p class="intro">Recommendations change what people do — which changes the training data:</p><ol><li>Popular gets more popular; the long tail disappears</li><li>Optimizing clicks can reward clickbait over real value</li><li>Filter bubbles: users only see more of the same</li><li>Mitigate: optimize long-term goals (completion, satisfaction), add diversity and exploration, audit regularly</li></ol></div>

Responsible systems optimize long-term goals, like lesson completion and user satisfaction, not just clicks; add diversity and exploration; and audit results regularly. This is where system design meets ethics, and we return to it with AI systems in [Chapter 24](../ch24/index.md).

### Privacy and control in personalization { #s42 data-t=2051 }

Personalization uses behavior data, so privacy matters. Explain recommendations: “Because you completed Database indexes.” Let users correct the system: mark something as “not interested”, remove an item from history, or pause history altogether. Avoid making sensitive inferences from behavior, about health or religion, for example. And make deletion requests, from [Chapter 19](../ch19/index.md), reach everywhere: raw logs, derived features, and, eventually, retrained models. Trust is part of recommendation quality.

<div class="slide"><ol><li>Tell users why: ‘Because you completed Database indexes’</li><li>Let them correct it: ‘not interested’, remove from history, pause history</li><li>Minimize sensitive inferences (health, religion) from behavior</li><li>Respect deletion requests in logs, features, and models (Ch 19)</li></ol></div>

### Serving recommendations: precompute or real-time? { #s43 data-t=2089 }

How are recommendations served? The simplest approach precomputes: a nightly batch job writes the top 50 lessons for every user into a key-value store, and serving is a 1 millisecond lookup. Cheap and simple, but stale: it ignores what you did five minutes ago.

<div class="slide sides"><div><b>Batch precompute</b><small>Nightly job writes top-50 per user to a key-value store</small><ul><li>Serving is a 1 ms lookup</li><li>Cheap and simple</li><li>Stale: ignores what you did 5 minutes ago</li></ul></div><div><b>Real-time ranking</b><small>Candidates + model at request time</small><ul><li>Reacts to the current session</li><li>Needs fresh features and fast models</li><li>More infrastructure (feature store, Ch 24)</li></ul></div></div>

Real-time ranking generates candidates and runs the model at request time, so it reacts to the current session: you just finished the joins lesson, so here’s the next one. It needs fresh features, fast models, and more infrastructure, like the feature stores we see in [Chapter 24](../ch24/index.md). Many systems combine both: precomputed candidates, re-ranked in real time.

### Evaluating recommendations { #s44 data-t=2136 }

How do we evaluate recommendations? Offline, we replay history: hide the last lesson each learner took, and check whether our model would have put it in the top ten. That’s hit rate or recall at ten. It’s fast and cheap, so teams compare many ideas this way.

<div class="slide sides"><div><b>Offline</b><small>Replay history: hide the last lesson each learner took</small><ul><li>Did it appear in our top 10? (hit rate, recall@10)</li><li>Fast and cheap; compare many ideas</li><li>Biased: only sees what the old system showed</li></ul></div><div><b>Online</b><small>A/B test with real learners</small><ul><li>Completions, return visits, satisfaction surveys</li><li>The real truth</li><li>Slow and limited: test only the best candidates</li></ul></div></div>

But it’s biased: the logs only show reactions to what the old system chose to display. Online, we run A/B tests with real learners, measuring completions, return visits, and satisfaction surveys. That’s the real truth, but it is slow, and you can only test a few candidates at once.

So the usual workflow: filter many ideas offline, then test the most promising ones online.

### Quick check

{{ask 22/7}}
