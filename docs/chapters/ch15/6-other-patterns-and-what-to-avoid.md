---
title: "Other patterns, and what to avoid"
description: "Chapter 15, lesson 6 of System Design: From Zero to Advanced."
chapter: 15
lesson: 6
---

# Other patterns, and what to avoid

{{where}}

### Pipes and filters { #s38 data-t=2010 }

Let’s meet a few more patterns. Pipes and filters arranges processing as a chain of independent steps, called filters, connected by pipes, often queues. When a photo is uploaded to our messaging app, it flows through a virus scan, then resizing into three sizes, then removing GPS location data for privacy, and finally making a thumbnail.

<figure markdown="span">![A chain of small steps. An uploaded photo goes through a virus scan, a resize to 3 sizes, a step that removes the GPS data, and a step that makes a thumbnail. Each step has one job and the same kind of input and output, so the order can be changed.](../../assets/fig/15-38.webp){ width=1280 height=328 loading=lazy }</figure>

Each filter does one job, and takes and produces data in the same shape, so filters can be added, removed, reordered, and scaled independently. If resizing is slow, run more resize workers. The Unix command line works this way, with its pipe symbol, and so do data pipelines, which we study in [Chapter 23](../ch23/index.md).

### When a filter fails { #s39 data-t=2063 }

What happens when one filter in the pipeline fails? Each step retries with backoff, and is idempotent, so a retry never creates two thumbnails. After several failures, the item moves to a [dead-letter queue](../../glossary.md#dead-letter){.term}, from [Chapter 9](../ch09/index.md), where a human can inspect it.

<div class="slide"><ol><li>Each step retries with backoff (Ch 13); idempotent, so retries are safe</li><li>After N failures → dead-letter queue for a human to inspect (Ch 9)</li><li>Keep the original input, so any step can be re-run later</li></ol></div>

And the original input is always kept, so any step can be re-run later, for example after fixing a bug in the resize step. Pipelines that keep their inputs can always heal.

### Microkernel (plug-in) architecture { #s40 data-t=2096 }

The microkernel, or plug-in architecture, has a small, stable core system that provides the essential features, and a defined way for plug-ins to extend it. Plug-ins add features: PDF export, a dark theme, spell checking, Git support. Each plug-in can be developed, installed, and removed independently, often by other companies.

<figure markdown="span">![A small, stable core system in the middle, with four plug-ins around it: PDF export, dark theme, spell check and Git support.](../../assets/fig/15-40.webp){ width=1280 height=635 loading=lazy }</figure>

Code editors like Visual Studio Code, web browsers with extensions, and tax software with yearly rule plug-ins all use this pattern. It shines when many optional features must be added without changing the core.

### Serverless, event-driven functions { #s41 data-t=2139 }

A modern combination of patterns is serverless, event-driven functions. When a photo is uploaded, the storage service emits an event, which triggers a small function that resizes it. The function runs only when triggered, scales automatically from zero to thousands of copies, and you pay only for the time it runs.

<figure markdown="span">![When a photo is uploaded to storage, this event starts a resize function, which runs only then. The function saves the thumbnails in another storage.](../../assets/fig/15-41.webp){ width=1280 height=173 loading=lazy }</figure>

It is pipes and filters and event-driven architecture, with the servers managed by the cloud provider. It is excellent for spiky, independent tasks, and less suited to long-running or latency-critical work. We explore serverless properly in the next chapter.

### A menu of patterns and when to reach for them { #s42 data-t=2183 }

Here is a summary menu. Layered: a sensible default for simple apps; watch out for business rules tied to the database. Hexagonal or clean: rich, long-lived business logic; watch out for extra interfaces. Event-driven: many different reactions to the same facts; watch out for flows that are hard to follow.

<div class="slide"><table><thead><tr><th scope="col">Pattern</th><th scope="col">Reach for it when…</th><th scope="col">Watch out for</th></tr></thead><tbody><tr><td>Layered</td><td>Simple apps, a sensible default</td><td>Business rules tied to the database</td></tr><tr><td>Hexagonal / clean</td><td>Rich, long-lived business logic</td><td>Extra interfaces and files</td></tr><tr><td>Event-driven</td><td>Many reactions to the same facts</td><td>Hard-to-follow flows</td></tr><tr><td>Event sourcing</td><td>History and audit are essential</td><td>Querying, versioning, privacy</td></tr><tr><td>CQRS</td><td>Reads and writes very different</td><td>Lagging read models</td></tr><tr><td>Pipes &amp; filters</td><td>Multi-step processing</td><td>Error handling between steps</td></tr><tr><td>Microkernel</td><td>Many optional features</td><td>Plug-in API stability</td></tr></tbody></table></div>

Event sourcing: when history and audit are essential; watch out for querying, versioning, and privacy. CQRS: when reads and writes are very different; watch out for lagging read models. Pipes and filters: multi-step processing; watch error handling between steps. And microkernel: many optional features; keep the plug-in interface stable. And remember: patterns combine. Real systems mix several, each where it fits.

{{simulation}}

### Anti-patterns: shapes to avoid { #s43 data-t=2242 }

It also helps to know anti-patterns: shapes to avoid. A big ball of mud has no real structure; everything calls everything, and every change breaks something. The escape is to introduce modules and boundaries, gradually. A [distributed monolith](../../glossary.md#distributed-monolith){.term}, from [Chapter 12](../ch12/index.md), has microservices that must all be deployed together: the costs of both worlds, the benefits of neither.

<div class="slide"><table><thead><tr><th scope="col">Anti-pattern</th><th scope="col">What it looks like</th><th scope="col">Escape</th></tr></thead><tbody><tr><td>Big ball of mud</td><td>No structure; everything calls everything</td><td>Introduce modules and boundaries</td></tr><tr><td>Distributed monolith</td><td>Microservices that must deploy together</td><td>Fix boundaries; async events</td></tr><tr><td>Golden hammer</td><td>One favorite pattern used for every problem</td><td>Choose from requirements</td></tr><tr><td>Resume-driven design</td><td>Tech chosen to look impressive</td><td>Ask: what problem does it solve?</td></tr></tbody></table></div>

The golden hammer is using one favorite pattern for every problem: when all you have is a hammer, everything looks like a nail. And resume-driven design chooses technology because it looks impressive. The cure for both is one question: what problem does this solve, here, for us?

### Record the decision: an Architecture Decision Record { #s44 data-t=2292 }

When you choose a pattern, write down why. An architecture decision record, or ADR, is a short document, often kept in the code repository. It has a title, a status and date, the context, meaning the problem and constraints, and the decision itself: here, event-source the wallet ledger, but keep profiles as simple tables.

```{ .text }
# ADR-014: Event-source the wallet ledger
Status:   Accepted (2026-03-10)
Context:  Regulators require a full audit trail; support must explain
          every balance change; disputes take hours today.
Decision: Store ledger changes as events (PostgreSQL event table);
          read models via projectors; profiles stay CRUD.
Consequences:
  + complete history, time travel, rebuildable reports
  − team training; eventual consistency in read models;
    GDPR handled with per-user encryption keys
```

And the consequences, good and bad: complete history and rebuildable reports, but team training, [eventual consistency](../../glossary.md#eventual-consistency){.term}, and a plan for privacy laws. A year later, when a new engineer asks “Why is this so complicated?”, the answer is written down, with the reasons. If the context changes, a new record replaces the old one.

### Quick check

{{ask 15/6}}
