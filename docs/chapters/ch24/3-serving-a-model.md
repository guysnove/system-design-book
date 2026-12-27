---
title: "Serving a model"
description: "Chapter 24, lesson 3 of System Design: From Zero to Advanced."
chapter: 24
lesson: 3
---

# Serving a model

{{where}}

### Three ways to serve predictions { #s19 data-t=946 }

There are three ways to serve predictions. Batch inference scores everything on a schedule, and stores the results, like the precomputed recommendations of [Chapter 22](../ch22/index.md): every night, “Which users are likely to leave?” Simple and cheap, but hours old.

<div class="slide wide"><table><thead><tr><th scope="col">Mode</th><th scope="col">How</th><th scope="col">Latency</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Batch</td><td>Score everything on a schedule; store results</td><td>Hours old</td><td>Nightly ‘users likely to leave’</td></tr><tr><td>Online (request/response)</td><td>Model behind an API; score per request</td><td>~10-100 ms</td><td>Spam check on send</td></tr><tr><td>Streaming</td><td>Score events as they flow through a stream processor</td><td>Seconds</td><td>Fraud on payment events</td></tr></tbody></table></div>

Online inference puts the model behind an API, and scores each request as it happens, within tens of milliseconds: is this message spam, right now, as it’s being sent? Streaming inference scores events as they flow through a stream processor, within seconds, like fraud checks on payment events. Choose the simplest mode that’s fresh enough.

### Online serving for the spam check { #s20 data-t=989 }

Here’s online serving for the spam check. On every send, the chat service calls a spam model service with the text and sender. The model service fetches the sender’s features from the online store, and computes a score with model version 12, on ordinary CPUs, in about 15 milliseconds at p99.

<figure markdown="span">![Checking a message for spam. On every send, the chat service gives the text and sender to the spam model, which gets features from the online store. A score of 0.9 or more hides the message, 0.6 to 0.9 adds a label, and less delivers it. If there is no answer in 30 ms, the message is delivered and checked later.](../../assets/fig/24-20.webp){ width=1280 height=576 loading=lazy }</figure>

A decision layer turns the score into action: above 0.9, hide the message; between 0.6 and 0.9, deliver it with a warning label; otherwise, deliver normally. Keeping the policy separate from the model lets the product team adjust thresholds without retraining. And what if the model service is slow or down? It must never block messaging, so the chat service waits at most 30 milliseconds, then fails open: it delivers the message, and flags it for asynchronous review.

Unlike the security checks of [Chapter 19](../ch19/index.md), which fail closed, here availability of messaging wins. The resilience patterns of [Chapter 13](../ch13/index.md) apply to models too.

### Making inference fast and cheap { #s21 data-t=1063 }

Several techniques make inference fast and cheap. Batching groups requests and runs them together, because GPUs are much more efficient on many inputs at once; the trade-off is a few milliseconds of waiting. Quantization stores model weights in eight or even four bits instead of 16 or 32, cutting memory two to four times, usually with a small quality loss.

<div class="slide"><table><thead><tr><th scope="col">Technique</th><th scope="col">Idea</th><th scope="col">Typical effect</th></tr></thead><tbody><tr><td>Batching</td><td>Group requests and run them together on the hardware</td><td>Much higher throughput</td></tr><tr><td>Quantization</td><td>Store weights in 8 or 4 bits instead of 16/32</td><td>2-4× less memory, faster</td></tr><tr><td>Distillation</td><td>Train a small ‘student’ to imitate a big ‘teacher’</td><td>Small model, most of the quality</td></tr><tr><td>Caching</td><td>Reuse results for repeated inputs</td><td>Zero cost for repeats</td></tr></tbody></table></div>

Distillation trains a small student model to imitate a big teacher model, keeping most of the quality at a fraction of the cost. And caching reuses results for repeated inputs. For our spam model, a cache of known spam texts handles a spam wave, which sends the same text thousands of times, at almost no cost.

### The spam check’s latency budget { #s22 data-t=1114 }

Models must fit into latency budgets. Our message send objective, from [Chapter 20](../ch20/index.md), is an acknowledgment within 300 milliseconds at p99. We give the spam check at most 30 milliseconds, 10%. Fetching features takes 4 milliseconds, vectorizing the text two, the model three, plus overhead: about 12 milliseconds at p99. Comfortable. A large neural model taking 120 milliseconds would break the budget.

<div class="slide sums"><p class="soft">Message send SLO: p99 acknowledgment &lt; 300 ms (Ch 20)</p><p>Spam check budget: 30 ms max (10% of the total)</p><p>Feature fetch 4 ms + text vectorize 2 ms + model 3 ms + overhead ≈ 12 ms p99</p><p class="key">A large neural model at 120 ms would break the budget → use it async instead</p></div>

So such a model runs asynchronously, after delivery, to catch what the fast model missed, and can hide a message seconds later. Fast model inline, slow model behind: a common pattern.

### Deploying a new model safely { #s23 data-t=1163 }

Deploying a new model follows the progressive delivery of [Chapter 17](../ch17/index.md), with one extra stage. First, offline evaluation: version 13 must beat version 12 on held-out data, and not only on average, but in every important segment, such as each language and new users, where models often fail quietly.

<div class="slide"><table><thead><tr><th scope="col">Stage</th><th scope="col">What happens</th><th scope="col">Users affected</th></tr></thead><tbody><tr><td>Offline evaluation</td><td>Beats v12 on held-out data, by segment (languages, new users)</td><td>None</td></tr><tr><td>Shadow</td><td>v13 scores live traffic; results logged, not used</td><td>None</td></tr><tr><td>Canary</td><td>v13 decides for 5% of senders; compare reports and appeals</td><td>5%</td></tr><tr><td>A/B test → rollout</td><td>Measure user outcomes for 2 weeks; then 100%</td><td>Gradual</td></tr></tbody></table></div>

Then shadow mode: version 13 scores real live traffic, but its results are only logged, not used, so we can compare its decisions with version 12’s on today’s real messages, at zero risk. Then a [canary](../../glossary.md#canary){.term}: version 13 decides for 5% of senders, while we watch spam reports and appeals.

Finally an A/B test for a couple of weeks, measuring user outcomes, before rolling out to everyone. And the model registry keeps version 12 ready for instant rollback.

### Evaluating by segment, not just on average { #s24 data-t=1225 }

Here’s why segment evaluation matters. Overall, version 13 improves precision from 0.981 to 0.986. Ship it? By segment: better for English, better for new accounts, but clearly worse for Portuguese, where more innocent messages would be hidden. The new training data had too few Portuguese examples. The average hid it, because Portuguese is a small share of traffic.

<div class="slide wide"><table><thead><tr><th scope="col">Segment</th><th scope="col">v12 precision</th><th scope="col">v13 precision</th><th scope="col">Verdict</th></tr></thead><tbody><tr><td>All messages</td><td>0.981</td><td>0.986</td><td>Better</td></tr><tr><td>English</td><td>0.985</td><td>0.989</td><td>Better</td></tr><tr><td>Portuguese</td><td>0.972</td><td>0.941</td><td>WORSE ×</td></tr><tr><td>New accounts (&lt; 7 days)</td><td>0.960</td><td>0.968</td><td>Better</td></tr></tbody></table></div>

The team adds Portuguese data and retrains before shipping. Averages hide unfairness; segments reveal it.

### Quick check

{{ask 24/3}}
