---
title: "Quiz and practice"
description: "Chapter 15 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 15
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Patterns are named, reusable trade-offs. Choose them from requirements, not fashion.
2. Inside a service, layered architecture is a good default, while hexagonal and clean architecture protect rich business rules from technology.
3. Across services, events decouple producers from consumers, event sourcing keeps the complete history, and CQRS separates reads from writes. Use each only where it pays for its complexity.

!!! warning "People often say"

    **“Modern systems should use CQRS and event sourcing everywhere.”**

    These patterns are powerful, but costly. Apply them to the parts of a system that need full history, or very different read and write models. Keep everything else simple. Many failed projects used advanced patterns where a single table would have done.

## Think it through

Try to answer in your own words before you open each answer.

??? question "In hexagonal architecture, which way do the dependencies point, and what does that make easy?"

    Inward. Adapters depend on ports defined by the core, and the core depends on nothing technical. That makes it easy to test business rules without infrastructure, and to swap technologies.

??? question "With event sourcing, how do you get an account’s current balance quickly when there are 10 million events?"

    Use snapshots, saving the computed state every so many events, and replay only the newer events. Or, for queries, read the balance from a CQRS read model kept up to date by a projector.

??? question "A user withdraws money, then immediately sees the old balance. Which pattern causes this, and how do you fix it?"

    CQRS: the read model lags behind the write side. Return the new state in the command’s response, or have the query wait until the read model has processed the command’s event.

## Check yourself

{{quiz}}

## Practice

Design a library book lending system. Which parts need history, such as who borrowed what and when, and would you event-source them? Which read models do the librarian and member screens need? Which events would other services subscribe to, for reminders and late fines? And which parts should stay simple create, read, update, delete?
