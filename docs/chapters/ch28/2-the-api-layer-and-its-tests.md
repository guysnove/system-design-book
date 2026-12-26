---
title: "The API layer and its tests"
description: "Chapter 28, lesson 2 of System Design: From Zero to Advanced."
chapter: 28
lesson: 2
---

# The API layer and its tests

{{where}}

### The API layer: translating HTTP to domain and back { #s15 data-t=723 }

The API layer translates HTTP into domain calls, and back. FastAPI validates the request against the body model, and requires the user and idempotency key headers; a request without the key is rejected before our code even runs. Then it calls the chat service.

<figure markdown="span">![Code: The API layer: translating HTTP to domain and back](../../assets/fig/28-15.webp){ width=1280 height=316 loading=lazy }</figure>

It maps domain errors to HTTP: not a member becomes 404, chat not found, not 403, so outsiders can’t discover which chats exist, the lesson of [Chapter 19](../ch19/index.md). Invalid message becomes 422. And success returns 201 with the sequence number. The handler is thin: about ten lines, with no business rules inside.

### API models are not domain models { #s16 data-t=775 }

An important separation: the domain model is not the API model. The domain message has a chat ID, sequence, sender, text, and client ID, shaped by business rules, and it changes when the rules change. The API models, sometimes called data transfer objects, are shaped by the contract: send body takes only text, and message out returns sequence, text, and edited at.

<div class="slide sides"><div><b>Domain model</b><small>Message(chat_id, seq, sender, text, client_id)</small><ul><li>Shaped by business rules</li><li>Changes when rules change</li><li>Never sent directly over the wire</li></ul></div><div><b>API models (DTOs)</b><small>SendBody(text) · MessageOut(seq, text, edited_at)</small><ul><li>Shaped by the contract</li><li>Changes only with versioning</li><li>Hide internal fields (client_id, flags)</li></ul></div></div>

They change only through versioning, and they hide internal fields. If you return domain objects directly, every internal refactoring becomes a breaking API change, and internal fields leak to the world.

### A consistent error format { #s17 data-t=825 }

Errors should look the same everywhere. A widely used standard, problem details for HTTP APIs, defined in RFC 9457, uses a type link to documentation, a short title, the status, and a human-readable detail: messages can be at most 4,096 characters; this one has 5,120.

<figure markdown="span">![Code: A consistent error format](../../assets/fig/28-17.webp){ width=1280 height=316 loading=lazy }</figure>

Adding the trace ID lets a support engineer jump straight to the trace and logs from [Chapter 18](../ch18/index.md) when a customer reports the error. Never include stack traces or internal details in responses; they help attackers more than users.

### Cursor pagination in the handler { #s18 data-t=872 }

Pagination, from [Chapter 5](../ch05/index.md), in real code. The history handler takes an after cursor and a limit; the domain caps the limit at a hundred, so no client can request a million rows. The response includes the items, and next after, the last sequence returned, which the client sends back for the next page.

<figure markdown="span">![Code: Cursor pagination in the handler](../../assets/fig/28-18.webp){ width=1280 height=316 loading=lazy }</figure>

In the Postgres adapter, the query reads messages where the chat matches and the sequence is greater than the cursor, ordered, with a limit. Thanks to the primary key on chat and sequence, this is fast at page one or page 10,000, unlike offset pagination, which gets slower the deeper you go.

### Tests at the API boundary (runnable) { #s19 data-t=920 }

And tests, at the API boundary, using FastAPI’s test client, with the in-memory adapter. Ada sends hi Bruno with extra spaces: 201, sequence one, trimmed text, and Bruno can read it. Sending twice with the same idempotency key returns the same message. Eve, not a member, gets 404. A message longer than the configured maximum gets 422.

<figure markdown="span">![Code: Tests at the API boundary (runnable)](../../assets/fig/28-19.webp){ width=1280 height=370 loading=lazy }</figure>

And the health endpoint says OK. The real result: five passed in 0.3 seconds, with no database, no network, and no Docker. Tests this fast run on every save and every commit. The architecture made testing cheap, which is exactly what [Chapter 15](../ch15/index.md) promised.

{{simulation}}

### This service’s test pyramid { #s20 data-t=973 }

Here’s this service’s version of the testing pyramid from [Chapter 17](../ch17/index.md). About 50 unit tests of domain rules, with the in-memory store, running in milliseconds. About 30 API tests, checking status codes, headers, and the error format, under a second in total. About 15 adapter contract tests, run against both stores, taking seconds. Contract compatibility checks against the OpenAPI description.

<div class="slide"><table><thead><tr><th scope="col">Level</th><th scope="col">What</th><th scope="col">Count / speed</th></tr></thead><tbody><tr><td>Unit (domain)</td><td>ChatService rules with an in-memory store</td><td>~50 · milliseconds</td></tr><tr><td>API tests</td><td>HTTP status codes, headers, error format</td><td>~30 · &lt; 1 s total</td></tr><tr><td>Adapter contract</td><td>Same suite vs in-memory and real Postgres</td><td>~15 · seconds</td></tr><tr><td>Contract (consumer)</td><td>OpenAPI compatibility</td><td>CI step</td></tr><tr><td>End-to-end</td><td>Phone → gateway → chat → DB in staging</td><td>A handful</td></tr></tbody></table></div>

And just a handful of end-to-end tests in staging, through the real gateway. Most confidence comes from the fast, cheap layers at the bottom.

### Quick check

{{ask 28/2}}
