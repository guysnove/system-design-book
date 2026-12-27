---
title: "Quiz and practice"
description: "Chapter 28 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 28
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Make the architecture visible in the code, with a domain core and its ports, adapters, an API layer, and a composition root.
2. Design the contract first, take configuration from the environment, keep the schema as versioned migrations, and map domain errors to HTTP at the edge.
3. Operability is part of the code: telemetry, health endpoints, graceful shutdown, safe outbound calls, and the outbox.

!!! warning "People often say"

    **“Structure, tests, and telemetry can come later, after the features.”**

    They’re cheapest on the first day, when the codebase is small, and they make every later feature faster and safer. Adding them to a large, tangled codebase is far more expensive, and often never happens.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why does the chat service raise a `NotAMember` error, instead of returning an HTTP 404?"

    Because the domain shouldn’t know about HTTP. The API layer maps domain errors to protocol responses, so other entry points, like queue consumers or scripts, reuse the same rules.

??? question "Your liveness check queries the database. During a ten second database blip, what happens?"

    Every instance fails liveness, and the orchestrator restarts them all at once, turning a short blip into an outage. Dependency checks belong in readiness, not liveness.

??? question "How does the chat service guarantee that a stored message’s event is never lost?"

    With the outbox pattern. The message and its event row are written in the same transaction, and a separate relay publishes outbox rows, marking them done, while consumers deduplicate.

## Check yourself

{{quiz}}

## Practice

Turn one box of your own design into a project, for example the URL shortener from Chapter 26. Write its OpenAPI contract and its domain ports. Create the folder layout, an in-memory adapter, and five API tests. Then add configuration, liveness and readiness endpoints, and one wide log line per request. In a few hours, you’ll have a real, well-structured service.
