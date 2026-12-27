---
title: "What a pattern is"
description: "Chapter 15, lesson 1 of System Design: From Zero to Advanced."
chapter: 15
lesson: 1
---

# What a pattern is

{{where}}

### What is an architectural pattern? { #s4 data-t=181 }

What is an architectural pattern? First, it is a reusable shape: a proven arrangement of components and the way they communicate. Architects of buildings have patterns too, like an open plan office or a courtyard house. Each solves a recurring need. Second, it is a shared vocabulary.

<div class="slide sides"><div><b>A reusable shape</b><ul><li>A proven arrangement of components and how they talk</li><li>Like ‘open-plan office’ or ‘hospital wing’ in buildings</li></ul></div><div><b>A shared vocabulary</b><ul><li>‘Let’s use CQRS here’ replaces a 20-minute explanation</li><li>New engineers recognize the shape quickly</li></ul></div><div><b>A set of trade-offs</b><ul><li>Every pattern solves some problems and creates others</li><li>There is no ‘best’ pattern, only a best fit</li></ul></div></div>

Saying let’s use CQRS here replaces a long explanation, and new engineers recognize the shape quickly. Third, and most important, each pattern is a set of trade-offs. Every pattern solves some problems and creates new ones. There is no best pattern, only the best fit for a particular problem, team, and stage. We will name the costs of each pattern as clearly as its benefits.

### An analogy: planning a city { #s5 data-t=233 }

An analogy: planning a city. Cities are divided into zones: homes here, factories there, shops in between. Each area has a clear purpose. In software, these are layers and services. Roads and traffic rules are the agreed ways to move between areas. You can rebuild a house without moving the roads. In software, those are interfaces and ports.

<div class="slide sides"><div><b>Zones (layers, services)</b><ul><li>Homes here, factories there, shops in between</li><li>Each area has a clear purpose</li></ul></div><div><b>Roads and rules (interfaces, ports)</b><ul><li>Agreed ways to move between areas</li><li>Change a building without moving the roads</li></ul></div><div><b>Newspapers (events)</b><ul><li>The city announces news; anyone interested reads it</li><li>The mayor doesn’t phone every citizen</li></ul></div></div>

And the city has newspapers: news is published, and anyone interested reads it. The mayor doesn’t phone every citizen. In software, those are events. Keep this city in mind; every pattern in this chapter has a twin in it.

### Patterns at different zoom levels { #s6 data-t=277 }

Patterns exist at different zoom levels. At the system level, the question is how services relate: [microservices](../../glossary.md#microservices){.term}, which we studied in [Chapter 12](../ch12/index.md), and event-driven architecture, the subject of this chapter. At the service level, the question is how the code inside one service is organized: layered, hexagonal, or clean architecture. At the data level: how is state stored and changed? The usual create, read, update, delete approach, or event sourcing.

<div class="slide"><table><thead><tr><th scope="col">Zoom level</th><th scope="col">Question</th><th scope="col">Example patterns</th></tr></thead><tbody><tr><td>System</td><td>How do services relate?</td><td>Microservices, event-driven, CQRS (Ch 12, today)</td></tr><tr><td>Service</td><td>How is code inside one service organized?</td><td>Layered, hexagonal, clean architecture</td></tr><tr><td>Data</td><td>How is state stored and changed?</td><td>CRUD, event sourcing</td></tr><tr><td>Code</td><td>How do classes collaborate?</td><td>Design patterns (Ch 27): strategy, observer…</td></tr></tbody></table></div>

And at the code level, how classes collaborate, with design patterns like strategy and observer, which we study in [Chapter 27](../ch27/index.md). In this chapter, we focus on the first three levels.

### Conway’s law: architecture mirrors the organization { #s7 data-t=324 }

Before choosing patterns, one important observation, called Conway’s law, from 1968: organizations design systems that mirror their own communication structure. The classic joke: if three teams build a compiler, you get a three-pass compiler. One big team that talks to everyone tends to build one big, tangled system.

<div class="slide"><p class="intro">“Organizations design systems that mirror their own communication structure.” — Melvin Conway, 1968</p><ol><li>3 teams building a compiler → a 3-pass compiler</li><li>One big team → tends to build one big, tangled system</li><li>Inverse Conway: shape teams around the architecture you want</li></ol></div>

Modern companies use the inverse Conway maneuver: they decide the architecture they want, and then shape their teams to match it, for example one team per service or per bounded context. Architecture is not only a technical decision. It is also about people.

### A modular monolith: one deployment, clear inner walls { #s8 data-t=372 }

A pattern many teams now recommend as a starting point is the modular monolith. It is one deployable application, so it is simple to run and debug, as in [Chapter 12](../ch12/index.md). But inside, it has strict walls: a chat module, a users module, and a billing module, each owning its own tables.

<figure markdown="span">![Picture: A modular monolith: one deployment, clear inner walls. It shows: One deployable application; deployed together; interface; Chat module; Users module; Billing module; own tables; Modules talk only through public interfaces — ready to split later](../../assets/fig/15-08.webp){ width=1280 height=756 loading=lazy }</figure>

Modules talk only through public interfaces, never by reading each other’s tables. If one day billing needs to scale separately, it can be extracted into a microservice with little pain, because the walls already exist. Companies like Shopify run very large modular monoliths successfully.

### Quick check

{{ask 15/1}}
