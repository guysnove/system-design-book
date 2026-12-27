---
title: "Transactions across machines"
description: "Chapter 11, lesson 5 of System Design: From Zero to Advanced."
chapter: 11
lesson: 5
---

# Transactions across machines

{{where}}

### When one operation spans machines { #s31 data-t=1720 }

Splitting data creates a new problem. Ada and Bruno’s accounts happen to live on different shards. Transferring 30 dollars means subtracting on shard three and adding on shard nine. In [Chapter 6](../ch06/index.md), one transaction made this atomic: both changes or neither. But each shard is a separate database, with its own transactions.

<figure markdown="span">![A transfer of 30 dollars from Ada to Bruno. Ada’s account is on shard 3 and must go down by 30. Bruno’s account is on shard 9 and must go up by 30. No single database transaction covers both.](../../assets/fig/11-31.webp){ width=1280 height=551 loading=lazy }</figure>

If shard three commits and shard nine crashes before committing, money disappears. This is the distributed transaction problem, and the same issue appears whenever separate services or databases must change together. There are two classic approaches: two-phase commit, and sagas.

### Two-phase commit (2PC) { #s32 data-t=1766 }

Two-phase commit uses a coordinator. In phase one, the prepare phase, the coordinator asks every participant: “Can you commit your part?” Each participant does the work, locks the affected rows, writes everything durably, and answers yes, which is a promise: “I can commit, no matter what, if you tell me to.”

<figure markdown="span">![Two-phase commit. The coordinator asks shard 3 and shard 9 to prepare: minus 30 for Ada, plus 30 for Bruno. Both answer yes, locked and ready. The coordinator writes down its decision and tells both to commit. If one says no or does not answer, it tells both to abort.](../../assets/fig/11-32.webp){ width=1280 height=557 loading=lazy }</figure>

If every participant says yes, the coordinator writes its decision, commit, to its own durable log. In phase two, it tells every participant to commit, and they make their changes final and release their locks. If any participant says no, or does not answer in time, the coordinator tells everyone to abort. The result is atomic across machines: all commit, or all abort.

### Why 2PC is used sparingly { #s33 data-t=1820 }

Two-phase commit is correct, but it has a famous weakness. Suppose a participant has voted yes, and then the coordinator crashes before announcing the decision. The participant has promised to obey, so it cannot decide alone. It must wait, holding its locks, possibly for minutes, until the coordinator returns. Other transactions needing those rows wait too.

<div class="slide"><p class="intro">Two-phase commit is correct — but costly:</p><ol><li>Blocking: if the coordinator dies after ‘prepare’, participants wait, holding locks</li><li>Latency: at least two round trips, with locks held throughout</li><li>Availability: any one participant down → the whole transaction fails</li><li>Works poorly across organizations and slow networks</li></ol></div>

This is why two-phase commit is called a blocking protocol. It also adds latency, since locks are held across at least two network round trips, and it lowers availability, since the failure of any single participant fails the whole transaction. And it works poorly across organizations: a payment provider will not hold locks in its database waiting for your coordinator.

So two-phase commit is used inside some databases and tightly controlled systems, often made more robust by replicating the coordinator with consensus, but most large services avoid it between independent services, and use sagas instead.

### Where atomic cross-machine commit is used { #s34 data-t=1892 }

Where is atomic commit across machines actually used? Mostly inside systems designed for it. Distributed SQL databases commit transactions across shards, and because every shard and the transaction record are themselves replicated with consensus, a failed machine does not leave the protocol stuck the way classic two-phase commit can. Kafka’s transactions use a similar approach to atomically write to several partitions.

<div class="slide"><table><thead><tr><th scope="col">Where</th><th scope="col">How</th></tr></thead><tbody><tr><td>Inside distributed SQL databases</td><td>Commit across shards; each shard replicated with consensus, so the ‘coordinator’ can’t simply vanish</td></tr><tr><td>Kafka transactions</td><td>Atomically write to several partitions + commit consumer offsets</td></tr><tr><td>XA transactions</td><td>A standard for 2PC across databases and brokers; used sparingly</td></tr><tr><td>Between microservices / companies</td><td>Rarely — sagas instead</td></tr></tbody></table></div>

An older standard called XA lets one coordinator run two-phase commit across different databases and message brokers, but it is used sparingly because of the blocking and performance problems we discussed. And between independent microservices, or between companies, atomic commit is almost never used. Sagas are the norm.

### The saga pattern { #s35 data-t=1952 }

A saga, a term from a 1987 research paper by Hector Garcia-Molina and Kenneth Salem, replaces one big atomic transaction with a sequence of local transactions, each committed immediately in its own service. Here an orchestrator, from [Chapter 9](../ch09/index.md), runs the steps: reserve stock, committed in the inventory database. Charge the card, committed in payment.

<figure markdown="span">![A saga that goes back. The orchestrator reserves stock, and it works. It charges the card, and it works. It asks for a shipment, and that fails: no courier for this address. So it undoes the steps in reverse order: refund the card, then release the stock.](../../assets/fig/11-35.webp){ width=1280 height=557 loading=lazy }</figure>

Then step three fails: there is no courier for this address. The earlier steps are already committed, so they cannot be rolled back. Instead, the saga runs compensating actions, in reverse order: refund the card, then release the stock. Each compensation is itself a normal local transaction, designed to semantically undo its step.

Sagas never hold locks across services, so they are fast and available. The price: the system passes through intermediate states, where the card is charged but the order is not complete, and those states are visible to others.

### Designing a saga { #s36 data-t=2023 }

Designing a saga means writing a table like this: each step, its action, and its compensation. Reserve two lamps, compensated by releasing them. Charge 50 dollars, compensated by a refund. Every action and compensation must be idempotent, because messages may be retried. Notice that compensation is not perfect undo.

<div class="slide wide"><table><thead><tr><th scope="col">Step</th><th scope="col">Action</th><th scope="col">Compensation</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>1</td><td>Reserve 2 lamps</td><td>Release 2 lamps</td><td>Idempotent by order ID</td></tr><tr><td>2</td><td>Charge $50</td><td>Refund $50</td><td>Refunds can’t ‘uncharge’ fees</td></tr><tr><td>3</td><td>Create shipment</td><td>Cancel shipment</td><td>Can’t compensate after it ships!</td></tr><tr><td>4</td><td>Send confirmation email</td><td>Send ‘order canceled’ email</td><td>Can’t unsend: compensate forward</td></tr></tbody></table></div>

A refund is not the same as never charging: there may be fees, and the customer saw the charge. A shipment cannot be canceled once it has left the warehouse. And an email cannot be unsent; the best we can do is send another one.

So order the steps carefully: put actions that are easy to compensate first, and actions that cannot be undone, like shipping or emailing, last, after everything risky has succeeded. And use visible pending states, like “order processing”, so users and other services know a saga is still in progress.

### Sagas lack isolation: and how to cope { #s37 data-t=2089 }

Because each saga step commits immediately, other requests can see the system in the middle of a saga. Stock is reserved, but payment is still pending. A sales report counts the order as sold. Then payment fails, and the report was wrong. In ACID terms, sagas give up isolation. The countermeasures are about honesty.

<div class="slide sides"><div><b>The problem</b><small>Other requests see half-finished sagas</small><ul><li>Stock reserved, payment still pending</li><li>A report counts the order as sold</li><li>Then payment fails → the report was wrong</li></ul></div><div><b>Countermeasures</b><ul><li>Explicit pending states: RESERVED, PAYMENT_PENDING</li><li>Semantic locks: ‘this order is being processed’</li><li>Readers decide how to treat pending data</li><li>Re-check values before acting (version checks)</li></ul></div></div>

Store explicit pending states, like `RESERVED` and `PAYMENT_PENDING`, rather than pretending the order is complete. Use semantic locks: a flag saying “this order is being processed”, which other operations respect. Let readers decide how to treat pending data: a report may exclude it, while a stock display may count it as taken.

And before acting, re-check values, using version checks from [Chapter 14](../ch14/index.md). Designing these states is most of the work of building a good saga.

### 2PC vs saga { #s38 data-t=2148 }

To summarize. Two-phase commit gives true atomicity and isolation across participants, at the price of locks held across the network, and blocking when the coordinator fails. It suits a single database system spread over shards, or tightly controlled services. A saga gives an eventually consistent outcome through local commits and compensations.

<div class="slide sides"><div><b>Two-phase commit</b><small>Atomic across participants</small><ul><li>All-or-nothing, isolated</li><li>Locks held across the network</li><li>Blocks if the coordinator fails</li><li>Inside one database system or tightly controlled services</li></ul></div><div><b>Saga</b><small>Local commits + compensations</small><ul><li>Eventually consistent outcome</li><li>No distributed locks; highly available</li><li>Intermediate states are visible</li><li>Between services and organizations</li></ul></div></div>

It needs no distributed locks and stays available, but intermediate states are visible, and compensations must be designed carefully. It suits business processes across independent services and organizations. Many distributed databases use consensus-backed commit protocols internally, so that application developers can write ordinary transactions across shards, which brings us to the next topic.

### Quick check

{{ask 11/5}}
