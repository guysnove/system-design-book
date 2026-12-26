---
title: "Quiz and practice"
description: "Chapter 24 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 24
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. A machine learning system is a loop: data, features, training, evaluation, serving, monitoring, and retraining.
2. Avoid training-serving skew with shared feature definitions, choose thresholds by the cost of each mistake, deploy with shadow mode and canaries, and watch for drift.
3. For LLM applications, ground answers with RAG and citations, stream responses, control cost per request, guard against prompt injection, and evaluate continuously.

!!! warning "People often say"

    **“A better model is the main thing that matters.”**

    In practice, most production problems come from data, features, missing evaluation, missing monitoring, and missing guardrails. The model is one box in the diagram. The system around it decides whether it works.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A fraud model scores a payment at 0.7. Who decides whether that blocks the payment, and how?"

    It’s a product and risk decision. Thresholds are chosen from the costs of false positives and false negatives, and kept in a decision layer separate from the model, so they can change without retraining.

??? question "A model was excellent offline, but worse in production from day one. What is a likely cause, and the fix?"

    Training-serving skew: features computed differently in training and in serving. Fix it with shared feature definitions, such as a feature store, and point-in-time correct training data.

??? question "Why use RAG, instead of simply asking an LLM about your company’s documents?"

    Because the model doesn’t know your private or recent content. Retrieval grounds answers in real sources with citations, reduces invented answers, and stays current by re-indexing instead of retraining.

## Check yourself

{{quiz}}

## Practice

Design an AI feature for a food delivery app. Option A: predict delivery times, choosing features, the serving mode, and monitoring. Option B: a support assistant using RAG over help articles and the user’s own orders. For either, decide which mistakes are costly, which guardrails you’ll add, and how you’ll evaluate it before and after launch.
