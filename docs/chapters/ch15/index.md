---
title: "15. Architectural patterns"
description: "Chapter 15 of System Design: From Zero to Advanced."
chapter: 15
---

# 15. Architectural patterns

{{chapter_header}}

So far we have studied building blocks: databases, [caches](../../glossary.md#cache){.term}, queues, and services. In this chapter, we study the shapes that experienced engineers arrange those blocks into. A pattern is a proven solution to a recurring problem, with a name, so teams can say [event sourcing](../../glossary.md#event-sourcing){.term} instead of explaining it for 20 minutes.
{ .lead }

### Where did the money go? { #s1 data-t=29 }

A customer calls a digital wallet company, upset: “Yesterday my balance was 120 dollars. Today it is 70. Where did 50 dollars go?” The support engineer opens the database. It has one row for the customer, with one number: the balance, 70. That is all. The database stores only the current state. Every update overwrote the previous number.

<figure markdown="span">![A customer asks why the balance is not 120 any more, as yesterday. The wallet service asks the database, which knows only the balance now: 70. It cannot say why.](../../assets/fig/15-01.webp){ width=1280 height=192 loading=lazy }</figure>

There is no way to see what happened, in what order, or why. The engineer cannot answer the customer, the auditor, or even themselves. The problem is not a bug. It is the shape of the design.

By the end of this chapter, you will know architectural patterns, including event sourcing and [CQRS](../../glossary.md#cqrs){.term}, that make a wallet able to explain every cent, and you will know when such patterns are worth their cost.

## By the end of this chapter you can

- Explain what an architectural pattern is, and why patterns matter.
- Describe three ways to organize the code inside a service: [layered architecture](../../glossary.md#layered){.term}, [hexagonal architecture](../../glossary.md#hexagonal){.term}, also called ports and adapters, and clean architecture.
- Design event-driven systems, where services react to events instead of calling each other.
- Explain event sourcing and CQRS, two powerful patterns, and, just as important, when not to use them.
- Recognize other common patterns, such as pipes and filters, and the microkernel.

The worked example designs a digital wallet that can explain every cent.

### Words you will meet in this chapter { #s3 data-t=139 }

A few words first. Coupling measures how much one part of a system must change when another part changes. We want low coupling. Cohesion measures how well the things inside one part belong together. We want high cohesion. The domain is the business area the software serves, such as payments, chat, or shipping.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Coupling</td><td>How much one part must change when another changes</td></tr><tr><td>Cohesion</td><td>How well the things inside one part belong together</td></tr><tr><td>Domain</td><td>The business area the software serves (payments, chat, shipping)</td></tr><tr><td>Event</td><td>A fact that something happened, named in the past tense</td></tr><tr><td>Read model / projection</td><td>Data reshaped specially for reading</td></tr></tbody></table></div>

An event is a fact that something happened, named in the past tense. And a read model, or projection, is data reshaped specially for reading. Almost every pattern in this chapter is a different way to lower coupling and raise cohesion.

{{lessons}}
