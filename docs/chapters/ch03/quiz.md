---
title: "Quiz and practice"
description: "Chapter 3 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 3
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Three-tier architecture separates presentation, logic, and data, and each tier talks only to its neighbor. The backend is the source of truth. Never trust the client.
2. Keep application servers stateless. State does not disappear. It moves into databases and caches designed to hold it, and that makes scaling and updates easy.
3. Start with a well-organized monolith, and add tiers and services only when a requirement demands them.

!!! warning "People often say"

    **“A stateless system stores no data.”**

    Not at all. Stateless describes the application servers: they keep no memory of users between requests. The carts, orders, and sessions still exist, in a shared database or cache. Stateless servers, stateful storage.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why is it dangerous for a mobile app to connect directly to the database over the internet?"

    Because the app must contain the database password, and anyone can extract it. Rules cannot be enforced centrally, and the database is exposed to the whole internet.

??? question "A shop keeps shopping carts in each server’s memory. What goes wrong when a second server is added?"

    A user’s request can land on the server that does not have their cart, so the cart looks empty. And a restart loses carts. The fix is to store carts in a shared database or cache.

??? question "The call to the payment provider timed out. Should the shop assume the payment failed?"

    No. The charge might have succeeded, and only the reply was lost. Ask the provider about the same unique request ID before deciding.

## Check yourself

{{quiz}}

## Practice

Design a restaurant table booking website. Draw the three tiers. Decide where the state lives, and name the tables. Follow one booking request step by step. And think about this: what happens if two people try to book the last table at eight pm at the same moment?
