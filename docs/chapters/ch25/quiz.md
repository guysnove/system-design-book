---
title: "Quiz and practice"
description: "Chapter 25 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 25
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Separate documented facts, with their dates and sources, from your own hypotheses.
2. Famous systems reuse the same toolbox you’ve learned: caching at the edge, partitioning by natural keys, choosing consistency by business cost, testing failure, and two-stage ranking.
3. Every architecture is an answer to a specific pain, at a specific scale. Copy the reasoning, not the diagram.

!!! warning "People often say"

    **“If Netflix or Google does it, it must be best practice for us.”**

    It’s best practice for their scale, their team, and their history. Adopt an idea when you have the problem it solves, and can afford what it costs.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why does Netflix stream video from Open Connect caches, rather than directly from its cloud services?"

    Because moving bytes over distance dominates cost and quality. Caches inside internet providers are close to viewers, reduce transit and CDN costs, and can be filled during off-peak hours.

??? question "Dynamo’s shopping cart accepts writes even when replicas disagree. Why is that right for a cart, but wrong for a bank ledger?"

    For a cart, a lost sale costs far more than an occasional merge glitch, like a deleted item reappearing. For a ledger, incorrect balances are unacceptable, so it needs strong consistency.

??? question "Why does Uber’s H3 use hexagons instead of squares?"

    Because every neighbor of a hexagon shares an edge, at the same distance, so “nearby” can be defined simply as a cell plus rings of neighbors, giving simple, uniform proximity.

## Check yourself

{{quiz}}

## Practice

Write your own case study of a product you use, such as Spotify, Airbnb, or Duolingo. Find three documented facts from the company’s own blog or talks, noting their dates. Sketch one core flow, labeled as a hypothesis. Identify the one hard problem that shaped the design. And list one idea worth copying, and one not to copy, at a small company.
