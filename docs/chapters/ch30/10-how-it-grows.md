---
title: "How it grows"
description: "Chapter 30, lesson 10 of System Design: From Zero to Advanced."
chapter: 30
lesson: 10
---

# How it grows

{{where}}

### Relay: evolution roadmap { #s61 data-t=2804 }

Step 11: evolution. We wouldn’t build all of this on day one. Version zero, in six weeks: a beta with one-to-one chats and small groups, text only, in one region, built as a modular monolith, with Postgres, Redis, and WebSockets inside the same process. Version 1, the launch: groups, media, push, and safety.

<div class="slide"><table><thead><tr><th scope="col">Phase</th><th scope="col">Scope</th><th scope="col">Architecture change</th></tr></thead><tbody><tr><td>vO (6 weeks)</td><td>Beta: 1:1 + small groups, text only, 1 region</td><td>Modular monolith + Postgres + Redis; WS in-process</td></tr><tr><td>v1 (launch)</td><td>Groups, media, push, safety</td><td>Split gateways; Kafka + outbox; CDN; sharded messages</td></tr><tr><td>v2</td><td>Search, multi-device improvements, analytics</td><td>Per-user search index; lakehouse (Ch 23)</td></tr><tr><td>v3</td><td>End-to-end encryption, calls, second region active</td><td>Key management on devices; WebRTC; active-active</td></tr></tbody></table></div>

Now the gateways split out, Kafka and the outbox arrive, along with the CDN and sharded message storage. Version 2 adds search, better multi-device support, and analytics, with per-user search indexes and a lakehouse. Version 3 brings end-to-end encryption, calls, and a second active region.

Each phase is triggered by real needs, measured, the lesson of [Chapter 25](../ch25/index.md): copy the reasoning, not the final diagram.

### Moving between phases safely { #s62 data-t=2861 }

How do we move between phases without a risky big-bang rewrite? Take splitting out the gateways as an example. First, extract the connection handling behind an interface inside the monolith, the ports idea from [Chapter 15](../ch15/index.md). Then run the new gateway service in parallel, and route 1% of connections to it, a canary from [Chapter 17](../ch17/index.md).

<div class="slide"><p class="intro">vO monolith → v1 split gateways, as an example:</p><ol><li>Extract behind an interface first (inside the monolith) — Ch 15</li><li>Run the new gateway service in parallel; route 1% of connections (canary, Ch 17)</li><li>Dual-write events to Kafka via outbox before consumers depend on it</li><li>Remove the old path only after metrics match for 2 weeks</li></ol></div>

Start publishing events to Kafka through the outbox before any consumer depends on them. And remove the old path only after the metrics match for two weeks. This gradual approach, sometimes called the strangler fig pattern, lets architecture evolve while users notice nothing.

### Decision records for Relay { #s63 data-t=2906 }

Each big choice gets a short decision record, from [Chapter 15](../ch15/index.md). Record one: shard messages by chat, rejecting sharding by user. Record two: per-chat sequence numbers from the chat’s owner, rejecting global timestamps, because clocks [drift](../../glossary.md#drift){.term}. Record three: the transactional outbox into Kafka, rejecting dual writes, which can lose events. Record four: stateful WebSocket gateways with a registry, rejecting long polling.

<div class="slide"><table><thead><tr><th scope="col">ADR</th><th scope="col">Decision</th><th scope="col">Main alternative rejected</th></tr></thead><tbody><tr><td>001</td><td>Shard messages by chat_id</td><td>By user_id (fan-out on read pain)</td></tr><tr><td>002</td><td>Per-chat sequence from the chat’s owner</td><td>Global timestamps (clock skew)</td></tr><tr><td>003</td><td>Transactional outbox → Kafka</td><td>Dual writes (lost events)</td></tr><tr><td>004</td><td>Stateful WebSocket gateways + registry</td><td>Long polling (cost, latency)</td></tr><tr><td>005</td><td>Start as a modular monolith</td><td>Microservices from day one</td></tr></tbody></table></div>

And record five: start as a modular monolith, rejecting microservices on day one. A year from now, a new engineer can read these, and understand not just what Relay is, but why.

### Final design review: the well-architected questions { #s64 data-t=2954 }

A final design review, using the well-architected questions from [Chapter 16](../ch16/index.md). Reliability: objectives, a failure matrix, three zones, and a warm standby; open item: run the first region failover drill. Security: passkeys, authorization in the domain, encryption, and auditing; open item: a penetration test before launch. Performance: latency budgets and measured capacity; open item: the production-like load test.

<div class="slide"><table><thead><tr><th scope="col">Pillar</th><th scope="col">Relay’s answer</th><th scope="col">Open item</th></tr></thead><tbody><tr><td>Reliability</td><td>SLOs, failure matrix, 3 zones, warm standby</td><td>First region failover drill</td></tr><tr><td>Security</td><td>Passkeys, authz in domain, encryption, audit</td><td>Pen test before launch</td></tr><tr><td>Performance</td><td>Latency budgets; measured capacity</td><td>Production-like load test</td></tr><tr><td>Cost</td><td>≈ $0.012 / DAU at launch</td><td>A rule for old media</td></tr><tr><td>Operations</td><td>Observability, canaries, runbooks</td><td>On-call rotation staffed</td></tr><tr><td>Sustainability</td><td>Autoscaling, right-sizing</td><td>Measure idle capacity</td></tr></tbody></table></div>

Cost: about 1.2 cents per daily user at launch, close to one cent after the first savings; open item: a rule for old media, live before the storage bill grows. Operations: observability, canaries, and runbooks; open item: a staffed on-call rotation. Sustainability: autoscaling and right-sizing; open item: measure idle capacity. A good design always ends with an honest list of what’s still open.

### Risk register { #s65 data-t=3013 }

Leads keep a risk register. Gateway density lower than assumed: medium likelihood, high cost; mitigated by measuring in week one, and budgeting for one and a half times the fleet. A spam wave at launch: highly likely, and harmful; mitigated with limits for new accounts, and safety from day one.

<div class="slide"><table><thead><tr><th scope="col">Risk</th><th scope="col">Likelihood / impact</th><th scope="col">Mitigation</th></tr></thead><tbody><tr><td>Gateway density lower than assumed</td><td>Medium / high cost</td><td>Measure in week 1; budget for 1.5× fleet</td></tr><tr><td>Spam wave at launch</td><td>High / high</td><td>Limits for new accounts; safety on day one</td></tr><tr><td>Hot mega-groups overload a shard</td><td>Medium / medium</td><td>Group size cap; per-gateway fan-out</td></tr><tr><td>E2EE redesign in phase 3</td><td>Certain / high effort</td><td>Keep server stateless about content where possible</td></tr><tr><td>Regulatory change (data residency)</td><td>Low / high</td><td>Region per user from day one</td></tr></tbody></table></div>

Hot mega-groups overloading a shard: mitigated with a group size cap and per-gateway fan-out. The end-to-end encryption redesign in phase three is certain, and a big effort, so we avoid unnecessary server-side dependence on message content. And regulatory change: mitigated by assigning each user a region from day one.

### Presenting Relay in five minutes { #s66 data-t=3060 }

Finally, presenting Relay in five minutes, for leadership or an interview panel. The goal and scale: messaging for 20 million daily users, never losing an acknowledged message in everyday failures, delivering within 300 milliseconds. The shape: a thin, synchronous send path, and an event-driven everything else. The key choices: messages sharded by chat, stateful gateways, the outbox, and a CDN for media.

<div class="slide"><p class="intro">The summary for leadership or an interview panel:</p><ol><li>Goal and scale: 20 M DAU messaging, no acked message lost in everyday failures, &lt; 300 ms delivery</li><li>Shape: thin synchronous send path + event-driven everything else</li><li>Key choices: messages sharded by chat; stateful gateways; outbox; CDN for media</li><li>Proof: SLOs, failure matrix, load-test method, ≈ $0.012 per DAU at launch</li><li>Plan: vO in 6 weeks → v1 launch → v2 search → v3 E2EE; top 3 risks</li></ol></div>

The proof: objectives, a failure matrix, a measured load-testing method, and an honest cost: about 1.2 cents per daily user at launch, with a plan to reach one. And the plan: version zero in six weeks, then launch, search, and encryption, with the top three risks. Clear, quantified, and honest: the way to present any design.

### Using this capstone in an interview { #s67 data-t=3111 }

If you’re preparing for interviews, this capstone maps neatly onto a 45-minute system design interview. Five minutes on requirements and scope: ask questions, don’t assume. Five minutes on estimates, with round numbers said out loud. Ten minutes on the API, data model, and high-level diagram. 15 minutes on two deep dives, chosen by what the interviewer cares about.

<div class="slide"><p class="intro">A 45-minute system design interview, mapped:</p><ol><li>5 min: requirements and scope (ask, don’t assume)</li><li>5 min: estimates (round numbers, say them out loud)</li><li>10 min: API, data model, high-level diagram</li><li>15 min: 2 deep dives the interviewer cares about</li><li>5 min: failures, scaling, trade-offs; 5 min: questions</li></ol></div>

Then five minutes on failures, scaling, and trade-offs, and five for your own questions. Interviewers aren’t looking for one right answer; they’re watching how you reason, and whether you explain your trade-offs clearly.

### Quick check

{{ask 30/10}}
