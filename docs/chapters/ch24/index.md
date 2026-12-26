---
title: "24. AI and machine learning systems"
description: "Chapter 24 of System Design: From Zero to Advanced."
chapter: 24
---

# 24. AI and machine learning systems

{{chapter_header}}

Spam filters, recommendations, fraud detection, translation, and chat assistants all depend on models: programs that learned from data instead of being written rule by rule. A model on a laptop is easy. A model that serves millions of people reliably, stays accurate as the world changes, and is safe and affordable, is a system design problem. That’s this chapter’s topic.
{ .lead }

### The model that was perfect in the notebook { #s1 data-t=34 }

A data scientist trains a spam detection model for our messaging app. In her notebook, on last year’s data, it is 98% accurate. Everyone celebrates. Three months after launch, users complain: spam is everywhere, and some normal messages are being hidden. What happened? Three things. Spammers changed their wording, so the world no longer looked like the training data.

<figure markdown="span">![Picture: The model that was perfect in the notebook. It shows: deploy; Notebook; Production; Users; spam model: 98% accurate; 3 months later; spam everywhere!’; Spammers changed their wording - features differed in production - nobody was watching](../../assets/fig/24-01.webp){ width=1280 height=482 loading=lazy }</figure>

In production, one feature was computed slightly differently than in the notebook. And nobody was measuring the model’s quality after launch, so the decline went unnoticed for weeks. The model itself was fine. The system around it was missing.

By the end of this chapter, you will be able to design that system: from data to training, serving, monitoring, and retraining, plus systems built on large language models.

## By the end of this chapter you can

- Explain what a model is, and the machine learning lifecycle, from data to monitoring.
- Design training and serving: features, feature stores, and batch versus online [inference](../../glossary.md#training){.term}.
- Evaluate models, deploy them safely, and detect when they [drift](../../glossary.md#drift){.term}.
- Design applications built on large language models: tokens, latency, cost, prompts, and [retrieval-augmented generation](../../glossary.md#rag){.term}, called RAG.
- Add guardrails, evaluation, and human oversight.

Our demonstrations include a spam classifier and a course assistant, both with runnable code.

### Words you will meet in this chapter { #s3 data-t=139 }

A few words first. A model is a program whose behavior was learned from examples. Training means learning from data; inference means using the trained model to make predictions. A feature is one input the model uses, such as account age. A label is the right answer for a training example: spam, or not spam.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Model</td><td>A program whose behavior was learned from examples</td></tr><tr><td>Training / inference</td><td>Learning from data / using the model to predict</td></tr><tr><td>Feature</td><td>One input the model uses (e.g. account age)</td></tr><tr><td>Label</td><td>The right answer for a training example (spam / not spam)</td></tr><tr><td>LLM / token</td><td>Large language model / a small piece of text it reads and writes</td></tr><tr><td>RAG</td><td>Retrieve relevant documents, then let the model answer from them</td></tr></tbody></table></div>

An LLM is a large language model, and a token is a small piece of text it reads and writes. And RAG, retrieval-augmented generation, means retrieving relevant documents, then letting the model answer from them. We’ll build examples of each.

{{lessons}}
