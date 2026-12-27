---
title: "Quiz and practice"
description: "Chapter 22 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 22
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Search is text analysis, plus an inverted index, plus ranking, with BM25 and other signals, kept in sync from the source of truth.
2. Scale with shards and replicas, add semantic vectors and use hybrid search, and measure quality with precision, NDCG, search success, and the zero results rate.
3. For recommendations, start with a popularity baseline, add content-based and collaborative filtering, grow into two-stage ranking, and design for cold start and feedback loops.

!!! warning "People often say"

    **“Vector search replaces keyword search.”**

    Each wins on different kinds of queries. Keyword search is best for exact names and codes; vectors for meaning and paraphrases. Hybrid search, measured on real queries, usually beats either one alone.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why does an inverted index make search fast, even with billions of documents?"

    It maps each term to the list of documents that contain it, so a query only reads the postings lists of its own terms, instead of scanning every document.

??? question "Searching “running shoes” doesn’t find a document titled “Run Shoe Guide”. Which part of the system should you fix?"

    The text analysis. Add stemming, so “running” becomes “run” and “shoes” becomes “shoe”, applied to both documents and queries, and perhaps synonyms.

??? question "A brand new lesson never appears in recommendations. What is this called, and how do you fix it?"

    The item cold start problem. Use content features and embeddings, which exist from day one, and give new items a small, controlled share of exposure, so the system can learn about them.

## Check yourself

{{quiz}}

## Practice

Design search and recommendations for a recipe app. Which fields would you index, and which analysis steps, including synonyms like aubergine and eggplant? Which facets would users want? Which signals would rank results? And how would you recommend recipes to a brand new user with no history?
