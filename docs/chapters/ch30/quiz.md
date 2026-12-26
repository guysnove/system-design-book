---
title: "Quiz and practice"
description: "Chapter 30 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 30
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. A complete design links every box to a requirement, a number, and a trade-off.
2. Reliability, security, observability, delivery, and cost are part of the design, not afterthoughts.
3. Measure prototypes, plan capacity from real data, and evolve the architecture in phases, as needs appear.

## Think it through

Try to answer in your own words before you open each answer.

??? question "In our load test, throughput fell between ten and 50 concurrent clients, while latency rose sharply. What does that tell us?"

    The process was saturated. Beyond that point, extra concurrency only adds queueing, as Little’s law shows. Cap concurrency per process, scale out, and run at around 60% of saturation.

??? question "Why does Relay acknowledge a message only after storing it, but publish its events asynchronously?"

    Storing before acknowledging keeps the promise that an acknowledged message survives the loss of a server or a zone, while asynchronous events keep the send path fast. The outbox makes those events reliable.

??? question "Why does Relay’s roadmap start with a modular monolith, rather than all the services in the final diagram?"

    Because it’s the simplest design that meets the beta’s requirements, and it’s faster to build and change. Components split out when measured needs, like scale or team ownership, actually appear.

## Check yourself

{{quiz}}

## Practice

Choose a system: a food delivery platform, an online learning platform, a city ride-sharing service, or a healthcare appointment system. Follow the same 11 steps: requirements, estimates, API, data, architecture, and deep dives, then reliability, security, observability, delivery, and cost. Build and load-test one core service, and write the roadmap. When you finish, you’ll have a portfolio piece that shows exactly how you think.
