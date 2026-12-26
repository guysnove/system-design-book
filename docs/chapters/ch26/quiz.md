---
title: "Quiz and practice"
description: "Chapter 26 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 26
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Use the same method every time: requirements, estimates, API, data model, architecture, and deep dives.
2. Small services hide big traps: code collisions, bursts at window edges, clock jumps, duplicate sends, and thundering herds.
3. A few core tools solve most of them: atomic conditional writes, idempotency, leases, queues, and jitter.

!!! warning "People often say"

    **“These are simple services, so any first version will do.”**

    Because every other service depends on them, their failures spread everywhere: a duplicate ID corrupts data across the system, and a rate limiter outage can take down the whole API. Design their edge cases first.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why can a fixed window limit of ten per minute allow 20 requests within one second, and what avoids it?"

    Ten requests arrive just before the window resets, and ten just after. A sliding window, or a token bucket, avoids this edge burst.

??? question "Two Snowflake-style generators produced the same ID. What are the two most likely causes?"

    Two machines were given the same machine number, or a clock moved backwards and the generator reused old timestamps instead of waiting or refusing.

??? question "A scheduler worker crashed in the middle of a job. How does the job still run, and what must the job itself guarantee?"

    Its lease expires, and another worker claims it and retries. Because a slow worker might also finish, the job may run twice, so it must be idempotent, or protected by fencing tokens.

## Check yourself

{{quiz}}

## Practice

Design one more infrastructure service, with the same method. Option A: a distributed counter for likes on viral posts. Option B: a feature flag service, from Chapter 17, with instant kill switches. Write the requirements, estimates, API, data model, and architecture, then choose two deep dives: what breaks first, and how do you prevent it?
