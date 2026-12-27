---
title: "The CAP theorem and coordination"
description: "Chapter 10, lesson 5 of System Design: From Zero to Advanced."
chapter: 10
lesson: 5
---

# The CAP theorem and coordination

{{where}}

## The CAP theorem

### The CAP theorem: during a partition { #s32 data-t=1792 }

Now, the most famous result in the field: the CAP theorem, conjectured by Eric Brewer around the year 2000, and proved by Seth Gilbert and Nancy Lynch in 2002. Let’s understand it with a picture, not a slogan. Two replicas hold Ada’s balance: 100 dollars, in Africa and in Europe. Now a network partition cuts the link between them.

<figure markdown="span">![Two copies of an account, one in Africa and one in Europe, both with a balance of 100. A user in Lagos is near the first, and a user in Frankfurt is near the second. The network between the copies breaks, so they cannot agree on new changes.](../../assets/fig/10-32.webp){ width=1280 height=450 loading=lazy }</figure>

Both replicas are running, but they cannot talk. A user in Lagos asks replica A to withdraw 30 dollars. Replica A has a choice. Option one: refuse, or wait, until it can coordinate with replica B. That keeps the data consistent, but replica A is not available: it returns an error or nothing. Option two: accept the withdrawal locally.

Replica A stays available, but now A says 70 and B still says 100. A user in Frankfurt reading from B sees an inconsistent balance, and could even withdraw again. That is the CAP theorem: when a partition happens, a replicated system must choose between consistency and availability. It cannot fully guarantee both.

### Reading CAP correctly { #s33 data-t=1871 }

CAP is often summarized as “pick any two of consistency, availability, and partition tolerance”. That is misleading. It suggests you could choose consistency and availability, and simply skip partitions. But partitions are not a feature you opt out of. Networks break whether you planned for it or not.

<div class="slide sides"><div><b>Common misreading</b><small>‘Pick any two of three’</small><ul><li>As if you could choose ‘CA’ and skip P</li><li>Networks partition whether you like it or not</li><li>Applies to every request, all the time</li></ul></div><div><b>Correct reading</b><small>‘During a partition: C or A’</small><ul><li>Partitions are a fact of life, so P is not optional</li><li>Only when partitioned must you choose: refuse (CP) or diverge (AP)</li><li>Can choose differently per operation</li></ul></div></div>

The correct reading: partitions will happen, and when one does, each operation must either refuse or wait, staying consistent, called CP, or proceed and risk divergence, staying available, called AP. When there is no partition, a system can provide both.

And the choice can differ per operation in the same system: a bank may refuse withdrawals during a partition, which is CP, while still showing account details that may be slightly old, which is AP. CAP is a tool for asking the right question, not a label to stamp on a database.

### CP or AP? Choosing by business consequence { #s34 data-t=1934 }

So how do you choose? By the business consequence of each outcome. Withdrawing money or selling the last concert ticket: if two replicas both say yes during a partition, real money is lost, so prefer consistency, even if it means an error.

<div class="slide"><table><thead><tr><th scope="col">Operation</th><th scope="col">During a partition, prefer…</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Withdraw money, sell the last ticket</td><td>CP — refuse or wait</td><td>Inconsistency costs real money</td></tr><tr><td>Show a product page, a social feed</td><td>AP — serve possibly stale data</td><td>Slightly old is fine; errors lose users</td></tr><tr><td>Add item to shopping cart</td><td>AP — accept, merge later</td><td>Amazon’s Dynamo paper chose this</td></tr><tr><td>Unique username at sign-up</td><td>CP</td><td>Two people must not get the same name</td></tr><tr><td>Like count</td><td>AP</td><td>Off by a few is harmless</td></tr></tbody></table></div>

Showing a product page or a social feed: a slightly old version is harmless, while an error loses users, so prefer availability. Adding to a shopping cart: Amazon’s Dynamo paper famously chose availability, accepting additions on any replica and merging carts afterwards, because a customer who cannot add to their cart is a lost sale. Claiming a unique username must be consistent.

And like counts can be eventually consistent. Notice that one application contains both kinds of operations. Good designers make this choice operation by operation.

### The trade-off as real database settings { #s35 data-t=1994 }

These trade-offs are not just theory. They appear as settings you choose. In PostgreSQL, `synchronous_commit` and the list of synchronous standbys decide whether a commit waits for replicas. In MongoDB, write concern and read concern let you choose, per operation, between acknowledging from a majority of replicas or just one.

<div class="slide"><table><thead><tr><th scope="col">Database</th><th scope="col">Setting</th><th scope="col">Stronger ←→ faster</th></tr></thead><tbody><tr><td>PostgreSQL</td><td>synchronous_commit, synchronous_standby_names</td><td>wait for standbys ←→ leader only</td></tr><tr><td>MongoDB</td><td>writeConcern / readConcern</td><td>‘majority’ ←→ w: 1, ‘local’</td></tr><tr><td>Cassandra</td><td>consistency level per query</td><td>ALL / QUORUM ←→ ONE</td></tr><tr><td>Amazon DynamoDB</td><td>ConsistentRead on reads</td><td>strongly consistent ←→ eventually consistent (default)</td></tr></tbody></table></div>

Cassandra lets each query choose a consistency level: all, quorum, or one. And DynamoDB reads are eventually consistent by default, with an option for strongly consistent reads at a higher cost. When you join a team, find these settings in your system.

They tell you exactly which side of CAP and PACELC each operation is on, whether anyone chose it deliberately or not.

### PACELC: the choice even without a partition { #s36 data-t=2047 }

CAP only describes what happens during a partition, which is rare. Daniel Abadi proposed an extension called PACELC that also covers normal times. If there is a Partition, choose Availability or Consistency, as in CAP. Else, when everything is healthy, choose between Latency and Consistency.

<figure markdown="span">![A decision with two branches: is there a partition? If yes, choose availability or consistency. If no, choose low latency or consistency. Cassandra and DynamoDB choose availability by default. SQL with one leader and synchronous copies chooses consistency.](../../assets/fig/10-36.webp){ width=1280 height=635 loading=lazy }</figure>

Even with a perfect network, keeping copies strongly consistent means waiting for other replicas before answering, which adds latency, especially across regions. Answering from the nearest copy is faster, but possibly stale. So systems can be described with four letters. Cassandra and DynamoDB-style stores, with their default settings, are PA, EL: favoring availability and low latency.

A single leader SQL database with synchronous replication behaves more like PC, EC: consistent, at a cost in latency and availability. PACELC is useful because, day to day, the latency versus consistency trade-off is the one users actually feel.

### The latency cost of strong consistency across regions { #s37 data-t=2121 }

Let’s put a number on PACELC’s latency cost. Suppose a database keeps three replicas, in Lagos, Frankfurt, and Virginia, and uses a consensus protocol that requires a majority, two of three, to confirm each write.

<div class="slide sums"><p class="soft">Replicas in Lagos, Frankfurt, Virginia · consensus needs a majority (2 of 3)</p><p>Leader in Frankfurt: nearest other replica ~ Lagos, RTT ≈ 100 ms (illustrative)</p><p>Every strongly consistent write waits ≥ 1 RTT to a majority ≈ 100 ms</p><p class="key">A client in Virginia: + 90 ms to reach the leader → ≈ 190 ms per write</p><p class="key">Eventual consistency: write locally ≈ 5 ms, replicate in the background</p></div>

If the leader is in Frankfurt, each write must wait at least one round trip to the nearest other replica, which across continents is on the order of 100 milliseconds. That is the minimum, set by physics, not by software quality. A client in Virginia adds its own trip to the leader, so roughly 190 milliseconds per write.

With eventual consistency, the same client writes to its local replica in a few milliseconds, and replication happens in the background. That gap, about 40 times, is why globally strongly consistent databases are used selectively, for the data that truly needs it.

## Coordination

### Service discovery: finding each other { #s38 data-t=2181 }

With autoscaling, servers appear and disappear constantly, each with a new [IP address](../../glossary.md#ip-address){.term}. How does the order service find the payment service? Hard-coding addresses would break within minutes. The answer is service discovery. Each instance registers itself with a service registry when it starts, and keeps sending heartbeats. If the heartbeats stop, the registry removes it.

<figure markdown="span">![A service registry, such as Consul, etcd or Kubernetes DNS. Two payment instances register their addresses and send heartbeats. The order service asks the registry where payment is, and then calls instance 1 directly.](../../assets/fig/10-38.webp){ width=1280 height=588 loading=lazy }</figure>

A caller asks the registry: “Where is payment?” It gets the list of healthy instances, and calls one, using client-side load balancing from [Chapter 8](../ch08/index.md), or the registry hands the job to a [load balancer](../../glossary.md#load-balancer){.term}. Common registries include Consul, etcd, and the built-in service discovery in Kubernetes, which exposes services through internal DNS names, as we will see in [Chapter 16](../ch16/index.md).

Notice the registry itself is critical, so it is replicated and must stay consistent: a distributed system serving a distributed system.

### Two styles of service discovery { #s39 data-t=2248 }

Service discovery comes in two main styles. DNS based discovery gives each service an internal name, like `payment.internal`, that resolves to the current healthy instances. Every language understands DNS, which is why Kubernetes uses it. But DNS caching, the same [TTL](../../glossary.md#ttl){.term} problem from [Chapter 8](../ch08/index.md), means clients may keep using an address that just disappeared.

<div class="slide sides"><div><b>DNS-based</b><small>payment.internal → current IPs</small><ul><li>Every language and tool understands DNS</li><li>Caching and TTLs can serve dead addresses</li><li>Little health or load information</li></ul></div><div><b>Registry API (client-side)</b><small>Ask Consul/etcd; watch for changes</small><ul><li>Instant updates, rich health data</li><li>Clients need a library or sidecar</li><li>Supports smarter load balancing</li></ul></div></div>

Registry based discovery has clients query or watch the registry’s API directly, receiving changes instantly, along with health and metadata. It needs a client library or a sidecar process, but enables smarter routing. Large systems often combine them: DNS for simplicity, and a service mesh for fast, detailed, client-side load balancing.

### Distributed coordination: getting machines to agree { #s40 data-t=2306 }

Finally, some jobs require many machines to agree on a single answer, despite failures and partitions. This is called distributed coordination. Which node is the leader right now? There must never be two, or both might accept conflicting writes, a dangerous situation called split brain. Who holds the lock to process this job, so it is not done twice? What is the current configuration, everywhere? And which nodes are alive? These are all forms of the same deep problem, called consensus: getting a group of machines to agree on a value, even if some fail.

<div class="slide"><p class="intro">Some jobs need machines to agree on one answer:</p><ol><li>Leader election — which node is the leader right now?</li><li>Distributed locks — who may process this job?</li><li>Configuration — what is the current setting, everywhere?</li><li>Membership — which nodes are alive?</li><li>Solved with consensus protocols (Raft, Paxos) — in tools like etcd and ZooKeeper</li></ol></div>

It is solved by carefully designed protocols, the most famous being Paxos and Raft. Wisely, most engineers never implement them, and instead use battle-tested tools built on them, like etcd and ZooKeeper. [Chapter 14](../ch14/index.md) introduces Raft step by step.

### The universal toolkit, so far { #s41 data-t=2367 }

Let’s collect the toolkit we have built across these chapters, because almost every distributed design uses all of it. Timeouts, so nothing waits forever. Retries with backoff and jitter, to recover from temporary failures without causing storms. Idempotency, so retries and duplicates are harmless. Replication, with a consistency level chosen for each kind of data.

<div class="slide"><p class="intro">Almost every distributed design uses these:</p><ol><li>Timeouts — never wait forever</li><li>Retries with backoff and jitter — recover from transient failures</li><li>Idempotency — make retries and duplicates harmless</li><li>Replication — keep copies; choose the consistency each needs</li><li>Leaders, terms, and consensus — agree on one answer when it matters</li></ol></div>

And leaders, terms, and consensus, for the few decisions where the whole system must agree on one answer. When you meet a new distributed system, look for these five tools. You will almost always find them, under different names.

### Quick check

{{ask 10/5}}
