---
title: "Features and training"
description: "Chapter 24, lesson 2 of System Design: From Zero to Advanced."
chapter: 24
lesson: 2
---

# Features and training

{{where}}

### Features: what the model sees { #s13 data-t=628 }

A model is only as good as its features, the inputs it sees. For spam, the words in the message are one feature group, computed from the request itself. The sender’s account age and whether their phone is verified come from a database, and can be hours old.

<div class="slide"><table><thead><tr><th scope="col">Feature</th><th scope="col">Type</th><th scope="col">Freshness needed</th></tr></thead><tbody><tr><td>Words in the message (TF-IDF / embedding)</td><td>From the request</td><td>Instant</td></tr><tr><td>Sender account age, verified phone</td><td>From a database</td><td>Hours is fine</td></tr><tr><td>Messages sent by sender in the last 5 min</td><td>Streaming aggregate</td><td>Seconds</td></tr><tr><td>% of sender’s past messages reported</td><td>Batch aggregate</td><td>Daily</td></tr><tr><td>Does the recipient know the sender?</td><td>Graph lookup</td><td>Minutes</td></tr></tbody></table></div>

“Messages sent by the sender in the last five minutes” is a streaming aggregate, like the Flink job from [Chapter 23](../ch23/index.md), and must be seconds fresh. The percentage of the sender’s past messages reported as spam is a daily batch aggregate. And whether the recipient knows the sender is a graph lookup. Often, these behavioral features matter more than the words themselves. Each has a different source and freshness, which shapes the architecture.

### Training-serving skew { #s14 data-t=678 }

Remember the feature computed differently in production? It has a name: [training-serving skew](../../glossary.md#skew){.term}. During training, a data scientist computed “messages in the last five minutes” in Python, in batch, using [event time](../../glossary.md#event-time){.term}, and cleaned the text by lowercasing it and removing emojis.

<div class="slide sides"><div><b>Training (Python, batch, last year)</b><ul><li>‘messages in last 5 min’ computed with event time</li><li>Lowercased text, emojis removed</li><li>Data from a warehouse table</li></ul></div><div><b>Serving (Go, real time, today)</b><ul><li>Same feature computed with processing time</li><li>Emojis kept — different tokens</li><li>Data from a cache that’s 1 hour stale</li></ul></div></div>

In production, an engineer re-implemented the same features in another language: using processing time, keeping emojis, and reading from a cache an hour stale. The model receives inputs that look different from anything it learned from, and quietly makes worse predictions. No error is ever raised. The cure is to compute features with the same code and definitions for training and serving.

### A feature store: one definition, two paths { #s15 data-t=726 }

A feature store addresses skew. Features are defined once, in code: sender messages in five minutes, account age, and so on. Those definitions fill two stores. The offline store keeps the history of every feature value, so training can ask: “What were this sender’s features at the exact moment of this old message?” That’s called point-in-time correctness; using any later value would leak the future into training, making the model look better than it really is.

<figure markdown="span">![A feature store. One definition in code, for example the messages of a sender in 5 minutes, fills two stores. The offline store has the history and is used for training. The online store has the latest values, in less than 10 ms, and is used when the model answers.](../../assets/fig/24-15.webp){ width=1063 height=786 loading=lazy }</figure>

The online store keeps just the latest values, in a fast key-value store like Redis, for serving in milliseconds. Training reads the offline store; serving reads the online store; both come from the same definitions. Open source Feast, and features in cloud ML platforms, provide this. For a small team, a shared feature library, used in both places, is a fine start.

### Data leakage: when the future sneaks in { #s16 data-t=788 }

A related trap is data leakage, when information from the future sneaks into training. Imagine a feature: the number of times this message was reported. In the training data, collected later, spam messages have many reports. The model learns: if reports are above zero, it’s spam, and achieves 99.5% offline accuracy. Amazing.

<div class="slide sums"><p class="soft">Feature: ‘number of times this message was reported’</p><p>In training data (collected later): spam messages have many reports</p><p>Model learns: reports &gt; 0 → spam. Offline accuracy 99.5%!</p><p class="key">At send time, reports are always 0 → useless in production</p><p class="key">Rule: only use information available at prediction time</p></div>

But at send time, reports are always zero, because nobody has seen the message yet. The model is useless in production. The rule: only use information that is available at the moment of prediction. Point-in-time correct feature stores enforce exactly this.

### Training at scale { #s17 data-t=835 }

Training at scale needs its own infrastructure. Experiment tracking records every training run: which data version, which code version, which parameters, and which metrics, with tools like MLflow or Weights and Biases. Without it, nobody can say which run produced the model in production. Training should be reproducible: the same data, code, and random seed give the same model.

<div class="slide"><ol><li>Experiment tracking: every run’s data version, code version, parameters, metrics</li><li>Reproducible: same data + code + seed → same model</li><li>Hardware: CPUs for small models; GPUs/TPUs for deep learning</li><li>Model registry: approved models with versions, metrics, and owners</li></ol></div>

Small models train on ordinary CPUs in minutes; deep learning uses GPUs or TPUs, specialized chips for the huge number of multiplications involved. Approved models go into a model registry, with versions, metrics, owners, and approval status, like the artifact registry of [Chapter 17](../ch17/index.md). Deployment then means “promote model version 12”.

### What training costs { #s18 data-t=893 }

Training costs vary enormously. A spam classifier like ours, logistic regression or small decision trees, trains in minutes on ordinary CPUs, costing cents. Fine-tuning a 7 billion parameter language model on 50,000 examples might take hours on a few GPUs, roughly tens to hundreds of dollars, depending on the method.

<div class="slide sums"><p class="soft">Spam classifier (logistic regression / small trees): minutes on CPUs → cents</p><p>Fine-tuning a 7B-parameter LLM on 50k examples: ~hours on a few GPUs → tens to hundreds of $</p><p>Training a frontier LLM from scratch: thousands of accelerators for months</p><p class="key">Most product teams: small models, or adapt existing large ones — rarely train from scratch</p></div>

Training a frontier large language model from scratch takes thousands of accelerators for months, something only a handful of organizations do. So most product teams either use small models, or adapt existing large ones through prompting, RAG, or fine-tuning. Choose the smallest approach that meets the quality bar.

### Quick check

{{ask 24/2}}
