---
title: "Quiz and practice"
description: "Chapter 29 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 29
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. System design interviews test process and judgment: scoping, structure, depth, trade-offs, and communication, not a memorized perfect answer.
2. Use the framework, time-boxed: clarify, estimate, API and data, high-level design, deep dives, and wrap-up.
3. Speak in trade-offs, backed by numbers; design simply first; and raise failures and operations yourself.

!!! warning "People often say"

    **“There’s one correct architecture, and I must draw it.”**

    Many different designs pass. What’s graded is clear requirements, sound reasoning, and honest trade-offs. A simpler design you can defend beats an impressive one you can’t.

## Think it through

Try to answer in your own words before you open each answer.

??? question "In a news feed, why not fan out every post on write, for everyone?"

    Because of celebrities. One post would require tens of millions of feed inserts, taking a long time and costing a lot. The hybrid design pushes for normal accounts, and pulls posts from huge accounts at read time.

??? question "The interviewer asks “What if a gateway server crashes?” What should a strong answer include?"

    Clients reconnect, with jitter, to other gateways, and resume from their last sequence per chat. Messages were stored before being acknowledged, so nothing is lost. And mention draining gateways during planned deploys.

??? question "You have 45 minutes. Roughly how should you divide them?"

    About five minutes to clarify, five to estimate, five for the API and data model, ten for the high-level design, 15 for deep dives, and five to wrap up.

## Check yourself

{{quiz}}

## Practice

Run a full mock interview on yourself, out loud, with a 45-minute timer: design a ride-sharing app’s matching system. Record yourself, and follow the framework step by step. Afterwards, listen back and check: did you ask questions, quantify, name trade-offs, and raise failures? Then swap roles with a friend for the next question.
