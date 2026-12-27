---
title: "Boundaries and independence"
description: "Chapter 12, lesson 2 of System Design: From Zero to Advanced."
chapter: 12
lesson: 2
---

# Boundaries and independence

{{where}}

## Service boundaries

### Drawing service boundaries { #s11 data-t=580 }

Where should we cut? A common beginner mistake is to split by technical layer: a user interface service, a business logic service, and a database service. Then every new feature requires changing all three, deployed together, defeating the purpose. Good boundaries follow business capabilities: the catalog, ordering, payments, shipping. Then most features change only one service, owned by one team.

<div class="slide sides"><div><b>Bad: split by technical layer</b><ul><li>UI service · logic service · database service</li><li>Every feature changes all three</li><li>Tightly coupled, chatty calls</li></ul></div><div><b>Good: split by business capability</b><ul><li>Catalog · Ordering · Payments · Shipping</li><li>Most features change ONE service</li><li>High cohesion inside, loose coupling outside</li></ul></div></div>

Two words describe the goal. High cohesion: things that change together live together, inside one service. Loose coupling: services depend on each other as little as possible, through stable contracts. If two services must always be deployed together, the boundary is in the wrong place.

### Bounded contexts: one word, different meanings { #s12 data-t=631 }

A powerful idea for finding boundaries comes from domain-driven design, which [Chapter 15](../ch15/index.md) explores: the bounded context. Notice how the word product means something different to each part of the business. To the catalog, a product is a name, photos, and a description. To inventory, it is stock levels in each warehouse. To shipping, it is weight, size, and hazard class.

<figure markdown="span">![Picture: Bounded contexts: one word, different meanings. It shows: Catalog context; Inventory context; Product = name, photos, description; Product = stock per warehouse; Shipping context; Billing context; Product = weight, size, hazard class; Product = price, tax category](../../assets/fig/12-12.webp){ width=1280 height=566 loading=lazy }</figure>

To billing, it is price and tax category. A monolith often has one giant product table trying to serve everyone, which every team must change. Bounded contexts say: let each context have its own model of product, containing only what it needs, linked by a shared product ID. Each context is a natural candidate for a service.

When you hear the same word used with different meanings by different groups of people, you have probably found a boundary.

### How big should a service be? { #s13 data-t=691 }

How big should a service be? Not a number of lines. Use these tests instead. One team can own it end to end: build it, deploy it, and be on call for it. It can be deployed without asking anyone else. Most changes touch only this service, and it owns its data, sharing no tables with others.

<div class="slide"><p class="intro">Useful tests rather than line counts:</p><ol><li>One team can own it fully, end to end</li><li>It can be deployed without coordinating with other teams</li><li>Most changes touch only this service</li><li>It owns its data and doesn’t share tables</li><li>If two services always Change together → merge them</li></ol></div>

And the reverse test: if two services always change together and deploy together, they should probably be one service. Splitting too finely, into dozens of tiny services that call each other constantly, is a very common and painful mistake, sometimes called nanoservices.

## Independence

### Independent deployment { #s14 data-t=736 }

The first promise of microservices is independent deployment. The catalog team has its own repository and pipeline. It can test and release its service many times a day, here 14 times, without waiting for anyone. The payments team releases carefully, once a week, with extra review, as befits code that moves money.

<figure markdown="span">![Picture: Independent deployment. It shows: deploy; Catalog pipeline; Catalog v58; build - test - deploy; deployed 14 times today; Payments pipeline; Payments v23; deployed once this week](../../assets/fig/12-14.webp){ width=1261 height=716 loading=lazy }</figure>

Neither team waits for the other, and a bad catalog release cannot roll back a payments fix. But this promise only holds if contracts are respected. If a catalog release changes its API in a breaking way, the services that call it break.

So every service must follow the versioning rules from [Chapter 5](../ch05/index.md), and contract tests, which we will see later, catch breaking changes before release.

### The tolerant reader { #s15 data-t=789 }

Independent deployment depends on consumers that survive change. Suppose the catalog adds new fields to its response, currency and badges, a non-breaking change according to [Chapter 5](../ch05/index.md). A fragile consumer validates the response strictly, sees an unknown field, and fails. The catalog’s harmless change has broken orders.

```{ .json title="Catalog response (new version adds fields)" }
{ "id": 42, "name": "Desk lamp", "price": 25.0, "currency": "USD", "badges": ["eco"] }
```

```{ .text title="Fragile consumer" }
strict schema: unknown field 'badges' → error → orders breaks
```

```{ .text title="Tolerant consumer" }
read only id, name, price · ignore everything else · default if optional field missing
```

A tolerant reader reads only the fields it needs, ignores everything else, and uses sensible defaults when optional fields are missing. This principle, be conservative in what you send and liberal in what you accept, is old internet wisdom, and it is essential between independently deployed services.

### Database per service { #s16 data-t=838 }

The second rule, and the one most often broken, is database per service. Suppose all services share one database, reading and writing each other’s tables. Then a simple column rename in the orders table breaks four other services. No team can change its schema on its own. The services look separate, but they are tightly coupled through data.

<div class="slide sides"><div><b>Shared database (anti-pattern)</b><small>All services read and write the same tables</small><ul><li>A column rename breaks 4 services</li><li>No team can change its schema alone</li><li>Hidden coupling through data</li><li>A ‘distributed monolith’</li></ul></div><div><b>Database per service</b><small>Each service owns its data</small><ul><li>Only Orders touches the orders tables</li><li>Others ask through APIs or events</li><li>Each service picks its own database type</li><li>Costs: no cross-service joins or transactions</li></ul></div></div>

This is called a [distributed monolith](../../glossary.md#distributed-monolith){.term}: all the costs of microservices, and none of the independence. With database per service, only the orders service touches orders data. Others ask through its API, or listen to its events. Each service can even choose the database that suits it, a relational database for orders, Redis for carts.

The cost is real: no joins across services, and no transactions across services. That is why sagas, events, and the [outbox pattern](../../glossary.md#outbox){.term} from Chapters 9 and 11 are essential tools in microservice systems.

### Warning signs of a distributed monolith { #s17 data-t=905 }

Here is a checklist for the most common microservice failure: the distributed monolith. You split the code into services, but not the coupling, if any of these are true. Services must be deployed together, in a specific order. Services read or write each other’s tables. A single feature routinely needs changes in four or more services.

<div class="slide"><p class="intro">You split the code, but not the coupling, if…</p><ol><li>Services must be deployed together, in a specific order</li><li>Services read or write each other’s tables</li><li>A single feature routinely needs changes in 4+ services</li><li>One service being down takes most features down</li><li>Teams spend more time in cross-team meetings than before</li></ol></div>

One service being down takes most features down with it. And teams spend more time in coordination meetings than before the split. If you see these signs, the fix is usually to merge services that belong together, and move data ownership to a single service, not to split further.

### Common microservice anti-patterns { #s18 data-t=952 }

Here are the most common anti-patterns, with their remedies. A shared database: fix it with a single owner per table, accessed through APIs and events. Nanoservices, dozens of tiny services that constantly call each other: merge them by business capability. Long synchronous chains: replace with events, [caches](../../glossary.md#cache){.term}, and fewer hops.

<div class="slide"><table><thead><tr><th scope="col">Anti-pattern</th><th scope="col">Symptom</th><th scope="col">Remedy</th></tr></thead><tbody><tr><td>Shared database</td><td>Schema changes break others</td><td>One owner per table; APIs/events</td></tr><tr><td>Nanoservices</td><td>Dozens of tiny chatty services</td><td>Merge by capability</td></tr><tr><td>Long synchronous chains</td><td>Latency + cascading failures</td><td>Events, caches, fewer hops</td></tr><tr><td>Logic in the gateway</td><td>Gateway becomes a monolith</td><td>Keep the gateway thin</td></tr><tr><td>No clear ownership</td><td>Nobody fixes alerts</td><td>One team per service, on call</td></tr></tbody></table></div>

Business logic creeping into the gateway: keep it thin, focused on routing, security, and limits. And services without a clear owning team, where alerts fire and nobody acts: assign every service to exactly one team, who is on call for it. Each of these has caused real outages and failed migrations.

### How services get data they don’t own { #s19 data-t=1001 }

The orders service needs product names and prices, which belong to the catalog. Option one: call the catalog’s API whenever needed. Always fresh, but every order now depends on the catalog being up and fast. Option two: the catalog publishes product updated events, and orders keeps its own local, read-only copy of just the fields it needs.

<figure markdown="span">![Picture: How services get data they don’t own. It shows: option 1: call API when needed; Orders; Catalog; owns product data; needs product name + price; option 2: changes; keep a local copy; Events: ProductUpdated; Orders’ local copy; id - name - price (read-only)](../../assets/fig/12-19.webp){ width=1280 height=545 loading=lazy }</figure>

Orders keeps working even if the catalog is down, at the cost of the copy being slightly behind, [eventual consistency](../../glossary.md#eventual-consistency){.term} from [Chapter 10](../ch10/index.md). And remember the lesson from [Chapter 6](../ch06/index.md): the price actually charged is copied into the order at the moment of purchase, because that is history, not duplication.

Choosing between calling and copying is one of the most frequent decisions in microservice design.

### Queries that need data from many services { #s20 data-t=1057 }

A common challenge: a screen that needs data from several services, like an order history page showing order details, product names, and shipping status. The simple approach is API composition: call each service and combine the results. Fine for one order, always fresh. For a list of 50 orders, or a report, composition becomes slow and fragile.

<div class="slide sides"><div><b>API composition</b><small>Ask each service, combine in code</small><ul><li>Order page = Orders + Catalog + Shipping calls</li><li>Simple; always fresh</li><li>Slow and fragile for big lists or reports</li></ul></div><div><b>A read model (CQRS-style view)</b><small>Build a combined view from events</small><ul><li>‘Order history view’ fed by OrderPlaced, Shipped… events</li><li>One fast query; survives other services’ outages</li><li>Eventually consistent; one more store to maintain</li></ul></div></div>

The alternative is a read model: a dedicated, combined view, built by listening to events from all three services, stored in its own database, and optimized for exactly this screen. It is fast and keeps working when other services are down, at the cost of being eventually consistent.

This idea, separating the models used for writing and reading, is called CQRS, and [Chapter 15](../ch15/index.md) covers it.

### Quick check

{{ask 12/2}}
