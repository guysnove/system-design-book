---
title: "The daily work, and when not to use them"
description: "Chapter 12, lesson 5 of System Design: From Zero to Advanced."
chapter: 12
lesson: 5
---

# The daily work, and when not to use them

{{where}}

## Operational complexity

### What microservices add to your workload { #s39 data-t=2080 }

Let’s be honest about the cost. A monolith has one deployment pipeline. 40 services have 40, each needing tests and rollbacks. One set of dashboards becomes 40 sets, plus views across services. A request that made zero network calls between modules now makes 5 to 20, each needing timeouts and retries. Transactions become sagas, outboxes, and idempotency everywhere.

<div class="slide"><table><thead><tr><th scope="col">Area</th><th scope="col">Monolith</th><th scope="col">40 microservices</th></tr></thead><tbody><tr><td>Deploy pipelines</td><td>1</td><td>40, each with tests and rollbacks</td></tr><tr><td>Dashboards and alerts</td><td>1 set</td><td>40 sets + cross-service views</td></tr><tr><td>Network calls per request</td><td>0-1</td><td>5-20, each with timeouts and retries</td></tr><tr><td>Data consistency</td><td>Transactions</td><td>Sagas, outboxes, idempotency</td></tr><tr><td>Local development</td><td>Run one app</td><td>Run or fake many services</td></tr><tr><td>Security between parts</td><td>In-process</td><td>Service-to-service auth (mTLS, tokens)</td></tr><tr><td>Platform team needed?</td><td>No</td><td>Usually yes</td></tr></tbody></table></div>

Local development gets harder: a developer cannot easily run 40 services on a laptop. Calls between services must be authenticated and encrypted, often with mutual TLS, from [Chapter 19](../ch19/index.md). And most organizations end up needing a platform team, whose job is to make deploying and running services easy for everyone else. These costs are paid every day, forever. The benefits must clearly exceed them.

### Team shapes that make microservices work { #s40 data-t=2140 }

Microservices work best with a matching team structure. Stream-aligned teams each own a slice of the business end to end: the checkout team owns orders and payments, from code to production, including being on call. A platform team builds the shared tools those teams use: deployment pipelines, the container platform, logging, tracing, and the message broker, offered as self-service.

<figure markdown="span">![A platform team gives self-service tools to the checkout team and the catalog team. This is called a paved road: the easy way is the right way.](../../assets/fig/12-40.webp){ width=1280 height=652 loading=lazy }</figure>

The goal is a paved road: the easiest way to create and run a service is also the correct way, with tracing, security, and alerts built in. These ideas are described in the book *Team Topologies*. Without a platform team, every product team reinvents infrastructure, and progress slows to a crawl.

### Security between services { #s41 data-t=2192 }

In a monolith, modules call each other inside one process. In microservices, calls cross the network, so we must ask: “Is this caller really the orders service?” Each service gets an identity, typically a certificate, and calls are encrypted and mutually authenticated, called mutual TLS, where both sides prove who they are.

<div class="slide"><p class="intro">Inside the network is not automatically safe:</p><ol><li>Every service has an identity (e.g. a certificate)</li><li>Calls are encrypted and mutually authenticated (mTLS)</li><li>Each service may call only what it needs (least privilege)</li><li>User identity flows with the request (signed token) for authorization</li></ol></div>

Each service is allowed to call only the services it needs: notifications may not call payments. And the end user’s identity flows with the request, usually as a signed token, so every service can still check authorization, the rule from [Chapter 5](../ch05/index.md). Assuming that anything inside the network is trustworthy is how a single compromised service becomes a full breach. [Chapter 19](../ch19/index.md) develops this zero trust approach.

### Where services run { #s42 data-t=2249 }

Where do all these services run? Each one could run on its own virtual machines, but for dozens of small services that is heavy and wasteful. The common default today is packaging each service as a container image, and running them on Kubernetes, which handles placement, restarts, scaling, and discovery. [Chapter 16](../ch16/index.md) explains both.

<div class="slide"><table><thead><tr><th scope="col">Option</th><th scope="col">Unit you deploy</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>Virtual machines</td><td>A machine image</td><td>Heavy for many small services</td></tr><tr><td>Containers on Kubernetes</td><td>A container image</td><td>The common default (Chapter 16)</td></tr><tr><td>Managed container services</td><td>A container image</td><td>Less to operate; less control</td></tr><tr><td>Serverless functions</td><td>A function</td><td>Great for event-driven pieces (Chapter 15)</td></tr></tbody></table></div>

Managed container services from cloud providers remove much of the operational work. And serverless functions, which run code only in response to events, suit small, event-driven pieces, as [Chapter 15](../ch15/index.md) shows. Whatever the choice, a standard deployment unit and platform is what makes running many services sustainable.

### Testing services: contract tests { #s43 data-t=2299 }

How do you know a catalog release will not break the orders service, without running every service together in a giant test environment? With contract tests. The consumer, orders, writes down exactly what it expects from the catalog’s API: get a product by ID, and receive a name and a price. That expectation, the contract, is shared and versioned.

<figure markdown="span">![A contract test. Orders, the consumer, writes down what it expects from the catalog: name and price. This contract is shared. The catalog, the provider, checks its new versions against all contracts. A change that breaks one makes its build fail.](../../assets/fig/12-43.webp){ width=1280 height=618 loading=lazy }</figure>

Every time the catalog team builds a new version, its pipeline automatically checks it against the contracts of all its consumers. If a change would remove the price field, the catalog’s build fails, before it ever reaches production. Tools such as Pact support this. Contract tests are what make independent deployment safe. [Chapter 28](../ch28/index.md) covers testing in more depth.

## When not to use microservices

### When not to use microservices { #s44 data-t=2353 }

So when should you not use microservices? When the team is small. If a few dozen engineers can work comfortably in one codebase, coordination is not your bottleneck, and microservices would multiply your work for no gain. When the product is new.

<div class="slide"><p class="intro">Strong signals to stay with a (modular) monolith:</p><ol><li>Small team (say, under ~20 engineers) — coordination isn’t your bottleneck</li><li>New product: the domain and boundaries aren’t understood yet</li><li>No automated testing, deployment, or monitoring in place</li><li>Tight consistency needs across most features</li><li>Performance-sensitive flows full of chatty calls</li></ol></div>

Early on, you do not yet understand the business well enough to draw good boundaries, and wrong boundaries in microservices are expensive to move. In a monolith, moving code between modules is cheap. When you lack automated testing, deployment, and monitoring. Microservices without automation are chaos.

When most features need [strong consistency](../../glossary.md#strong-consistency){.term} across many entities, or when flows would become chains of chatty calls. In all these cases, a well-structured modular monolith, from [Chapter 3](../ch03/index.md), is the better choice. A popular piece of advice, often called “monolith first”, says: start with a monolith, keep its modules clean, and extract services only when a real pain demands it.

### It’s a spectrum, not a binary choice { #s45 data-t=2424 }

It also helps to see this as a spectrum rather than a binary choice. A monolith for a small team and early product. A modular monolith, with strict internal module boundaries, as a team grows and boundaries take shape.

<div class="slide"><table><thead><tr><th scope="col">Option</th><th scope="col">What it looks like</th><th scope="col">Good when</th></tr></thead><tbody><tr><td>Monolith</td><td>One codebase, one deployment</td><td>Small team, early product</td></tr><tr><td>Modular monolith</td><td>One deployment; strict internal modules</td><td>Growing team; boundaries forming</td></tr><tr><td>Monolith + a few services</td><td>Extract only what hurts (e.g. image processing)</td><td>One part scales or changes very differently</td></tr><tr><td>Microservices</td><td>Dozens of independently owned services</td><td>Many teams, mature platform</td></tr></tbody></table></div>

Then a monolith with a few extracted services, for the parts that genuinely behave differently, like image processing that needs special hardware, or a component that must scale to a hundred times more traffic. And full microservices when many teams need independence and a mature platform supports them. Many successful companies live comfortably in the middle of this spectrum for years.

## Migration

### The strangler fig pattern { #s46 data-t=2470 }

How do you move from a monolith to services without a risky big-bang rewrite? Martin Fowler named the most widely used approach after a strangler fig, a plant that grows around a tree until it can stand on its own. Step one: put a routing layer, such as the API gateway, in front of the monolith.

<figure markdown="span">![Clients go through a routing layer, which decides path by path. Paths that start with /v1/notifications/ go to the new service, which grows. Everything else still goes to the monolith, which shrinks.](../../assets/fig/12-46.webp){ width=1280 height=545 loading=lazy }</figure>

At first, it sends everything to the monolith. Step two: build one new service for one capability, and route just its paths to it. If something goes wrong, flip the route back. Step three: repeat, capability by capability. The monolith shrinks, the services grow, and the system keeps working throughout.

Rewrites from scratch, by contrast, have a long history of running late and failing, because the old system keeps changing while the new one tries to catch up.

### Anti-corruption layer { #s47 data-t=2526 }

New services must often talk to the old monolith, or to an external partner, whose data models are messy: strange field names, old formats, mixed meanings. If the new service adopts those models directly, the mess spreads into it. An anti-corruption layer, another idea from domain-driven design, is a small translation component at the boundary.

<figure markdown="span">![The new shipping service has a clean model. An anti-corruption layer translates between it and the old system, which has odd names and old formats. So the old names never enter the new service.](../../assets/fig/12-47.webp){ width=1280 height=165 loading=lazy }</figure>

The new service speaks its clean model, `Shipment`, and the layer translates to and from the legacy format. When the legacy system is finally retired, only the translation layer changes.

### Quick check

{{ask 12/5}}
