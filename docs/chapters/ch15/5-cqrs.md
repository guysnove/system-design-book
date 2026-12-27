---
title: "CQRS"
description: "Chapter 15, lesson 5 of System Design: From Zero to Advanced."
chapter: 15
lesson: 5
---

# CQRS

{{where}}

### CQRS: separate the write side from the read side { #s33 data-t=1735 }

CQRS stands for command query responsibility segregation. A long name for a simple idea: use a different model for writing than for reading. On the command side, the app sends commands, like “withdraw 30 dollars”. This side validates them, enforces business rules, and stores the result in the write model, which might be an event store, or normalized tables.

<figure markdown="span">![CQRS. The app sends commands to the command side, which checks the rules and saves to the write model. Each change becomes an event, and a projector uses it to update the read models, which are shaped for each screen. The app sends queries to the query side, which only reads the read models.](../../assets/fig/15-33.webp){ width=1280 height=598 loading=lazy }</figure>

Every change produces an event. A projector listens to these events, and updates one or more read models. Each read model is shaped for one screen or query: an account summary table, a searchable transaction list in Elasticsearch, or a monthly spending report.

On the query side, the app reads directly from these ready-made read models, with simple, fast queries, no complex joins. Reads and writes can now scale independently, and use different databases. Most systems read far more than they write, often a hundred times more, so optimizing each side separately can pay off hugely.

### One stream of events, many read models { #s34 data-t=1809 }

A key strength of CQRS: one stream of events can feed many read models, each in the best database for its job. An account summary in a key-value store answers “show my balance” in a millisecond. A searchable history in a search index lets users find “cinema”, or “Sam”, or anything over 40 dollars.

<div class="slide sides"><div><b>Account summary (key-value)</b><ul><li>ada → balance 120, last activity Tue</li><li>Answers ‘show my balance’ in 1 ms</li></ul></div><div><b>Searchable history (search index)</b><ul><li>‘cinema’, ‘Sam’, amount &gt; 40</li><li>Full-text search over transactions</li></ul></div><div><b>Monthly spending (analytics table)</b><ul><li>ada · March · food $210 · travel $90</li><li>Charts without scanning raw events</li></ul></div></div>

And a monthly spending table feeds charts without scanning raw events. Adding a new view later is easy: write a new projector and replay the events. Each model is disposable and rebuildable.

### The catch: read models lag behind { #s35 data-t=1850 }

CQRS has a catch, and it surprises users if ignored. The app sends “withdraw 30 dollars”, and the command side accepts it. 5 milliseconds later, the app shows the balance, from the read model. But the projector has not processed the event yet, so the screen shows the old value, 150. The user thinks the withdrawal failed.

<figure markdown="span">![Why a read can be a little old. The app withdraws 30 dollars, and it is accepted. 5 ms later the app asks for the balance and gets 150, the old value. After about 80 ms the projector has processed the event. The next question gets 120, which is correct.](../../assets/fig/15-35.webp){ width=1280 height=496 loading=lazy }</figure>

80 milliseconds later, the read model catches up, and shows 120. Read models are eventually consistent. Common fixes from [Chapter 10](../ch10/index.md): return the new state directly in the command’s response, so the app can display it immediately; or have the query wait until the read model has reached the command’s event number, a technique called read your own writes. Design for the lag; don’t pretend it isn’t there.

### When CQRS (and event sourcing) are worth it { #s36 data-t=1907 }

So when are CQRS and event sourcing worth it? When reads and writes differ greatly in shape or volume. When the domain is complex, with rich rules, like banking or trading. When audit trails or history are required. And when many different views of the same data are needed.

<div class="slide"><table><thead><tr><th scope="col">Use when…</th><th scope="col">Avoid when…</th></tr></thead><tbody><tr><td>Reads and writes differ greatly in shape or volume</td><td>Simple CRUD: forms that save and show the same data</td></tr><tr><td>Complex domain with rich rules (banking, trading)</td><td>Small team, early product, uncertain requirements</td></tr><tr><td>Audit trail or history is a requirement</td><td>Strong read-after-write consistency is required everywhere</td></tr><tr><td>Many different views of the same data</td><td>Nobody on the team has done it before, and it isn’t needed</td></tr></tbody></table></div>

Avoid them for simple create, read, update, delete applications, where a form saves data and shows the same data back. Avoid them for small teams with early, uncertain products, or where every screen must show perfectly fresh data. Martin Fowler, who helped popularize CQRS, warns that for most systems it adds risky complexity.

Use it for the specific parts of a system that need it, not everywhere.

### CQRS does not require event sourcing { #s37 data-t=1960 }

An important clarification: CQRS does not require event sourcing. A lighter version uses normal database tables for writes, and serves reads from replicas, a cache, or a search index, kept up to date by change data capture, from [Chapter 23](../ch23/index.md). You get most of the read benefits with much less complexity.

<div class="slide sides"><div><b>CQRS-lite</b><small>Normal tables + read replicas or a search index</small><ul><li>Writes: normal database tables</li><li>Reads: replica, cache, or Elasticsearch fed by change data capture</li><li>Most of the benefit, much less complexity</li></ul></div><div><b>Full CQRS + event sourcing</b><small>Event store is the source of truth</small><ul><li>Writes: append events</li><li>Reads: projections rebuilt from events</li><li>Maximum history and flexibility, maximum complexity</li></ul></div></div>

You have already used this in earlier chapters, without the fancy name. Full CQRS with event sourcing makes the event store the source of truth, and rebuilds every read model from events. It gives maximum history and flexibility, at maximum complexity. Choose the lightest version that meets your needs.

### Quick check

{{ask 15/5}}
