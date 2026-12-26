---
title: "Quiz and practice"
description: "Chapter 12 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 12
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Microservices trade the simplicity of one program for independence: each service has its own deployment, its own data, and its own team.
2. Draw boundaries around business capabilities and bounded contexts, never share databases between services, and prefer events over chatty synchronous calls.
3. Design for failure with timeouts, bulkheads, circuit breakers, and fallbacks, and build observability with tracing from the start. If you cannot invest in these, do not adopt microservices.

!!! warning "People often say"

    **“Microservices are the modern, scalable way to build software, and monoliths are legacy.”**

    Monoliths scale horizontally just fine, as Chapter 8 showed. Microservices mainly solve the problem of many teams working on one system, and they charge a high, permanent price for it. Many teams are better served by a well-structured monolith.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Two services share one database table, and they must always be deployed together. What is wrong?"

    It is a distributed monolith: the services are coupled through data and releases. Either merge them into one service, or give the table a single owner, and let the other service use its API or events.

??? question "A request passes through four services in a chain, each 99.9% available. What is the overall availability?"

    0.999 to the fourth power, about 99.6%. Dependencies in series multiply availability down.

??? question "What does a circuit breaker do when it is open, and why does that also help the failing service?"

    It stops calling the dependency, and fails fast with a fallback. Our workers are not tied up waiting, and the struggling service gets breathing room to recover instead of being flooded.

## Check yourself

{{quiz}}

## Practice

Plan a strangler fig migration for a university’s monolithic system, covering admissions, courses, enrollment, grades, billing, and notifications. Rank the capabilities by pain and ease of extraction, and choose the first. Decide which data each owns and which events each publishes. And find a flow that needs a saga, such as enrolling and billing. Decide which steps can be undone, which step is the point of no return, and which steps you simply retry.
