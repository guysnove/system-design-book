---
title: "Consistency"
description: "Chapter 10, lesson 4 of System Design: From Zero to Advanced."
chapter: 10
lesson: 4
---

# Consistency

{{where}}

### Strong vs eventual consistency { #s26 data-t=1419 }

We can now define consistency, in the distributed sense. [Strong consistency](../../glossary.md#strong-consistency){.term} means the system behaves as if there were only one copy of the data. Once a write is confirmed, every later read, from anyone, anywhere, sees it. The formal name for the strongest version is linearizability. It is wonderfully simple to reason about.

<div class="slide sides"><div><b>Strong consistency</b><small>Behaves like ONE copy (linearizable)</small><ul><li>Every read sees the latest committed write</li><li>Simple to reason about</li><li>Needs coordination → slower, and may become unavailable</li></ul></div><div><b>Eventual consistency</b><small>Copies converge… eventually</small><ul><li>Reads may return stale data for a while</li><li>If writes stop, all copies become equal</li><li>Fast and available, but the app must tolerate staleness</li></ul></div></div>

But it requires coordination between copies on every operation, which costs latency, and as we will see, availability during network problems. [Eventual consistency](../../glossary.md#eventual-consistency){.term} promises much less: if no new writes happen, all copies will eventually become the same. Until then, reads may return stale data. It allows fast, always-available systems, but the application, and the user experience, must tolerate staleness.

Note that this C is different from the C in ACID from [Chapter 6](../ch06/index.md). ACID consistency means rules are respected. Distributed consistency means copies agree. Same word, different idea, which confuses many people.

### A spectrum of consistency guarantees { #s27 data-t=1491 }

Strong and eventual are the two ends of a spectrum, with useful guarantees in between. Linearizable consistency behaves like a single copy. Causal consistency promises that if one event caused another, everyone sees them in that order: a reply never appears before the question it answers. Read your own writes we have met.

<div class="slide"><table><thead><tr><th scope="col">Guarantee</th><th scope="col">Promise</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Linearizable (strong)</td><td>Like one copy, in real-time order</td><td>Bank balance, unique usernames</td></tr><tr><td>Causal</td><td>If A caused B, everyone sees A before B</td><td>A reply never appears before its question</td></tr><tr><td>Read-your-writes</td><td>You always see your own updates</td><td>Your edited profile</td></tr><tr><td>Monotonic reads</td><td>You never see time go backwards</td><td>A post doesn’t vanish on refresh</td></tr><tr><td>Eventual</td><td>Copies converge if writes stop</td><td>Like counts, view counts</td></tr></tbody></table></div>

Monotonic reads promise you never see time go backwards: if you saw a new post, a refresh will not take you to an older copy where it has vanished, which happens when successive reads hit replicas with different lag. And eventual consistency promises only convergence. Each step down the table is cheaper and more available.

Each step up is easier for users and developers to reason about. Knowing the names lets you ask a database’s documentation precisely what it guarantees.

### When time goes backwards: monotonic reads { #s28 data-t=1551 }

Here is the monotonic reads problem in action. Bruno loads a post’s comments from follower one, which is up to date. He sees three comments, including Ada’s new one. He pulls to refresh, and this time the request reaches follower two, five seconds behind. Ada’s comment has vanished. To Bruno, it looks like a bug, or like Ada deleted it.

<figure markdown="span">![Bruno loads comments from follower 1, which is up to date, and sees 3 comments. He refreshes, and now follower 2 answers, which is 5 seconds behind: 2 comments, and Ada’s new one is gone. The fix: always send the same user to the same replica.](../../assets/fig/10-28.webp){ width=1280 height=388 loading=lazy }</figure>

A simple fix: always route a given user’s reads to the same replica, for example by hashing their user ID. They may see slightly old data, but never data going backwards.

### Quorums: simulating replicas in Python { #s29 data-t=1591 }

Leaderless systems control consistency with quorums. Let’s simulate it. Three replicas hold one record, each with a version number. The `write` function applies a new value to only `w` replicas, imitating the moment before the others catch up. The `read` function asks `r` random replicas, and returns the value with the highest version among the answers.

```{ .python }
import random
replicas = [{"value": "v1", "version": 1} for _ in range(3)]   # 3 copies of one record
def write(value, version, w):
    """Send the write to all replicas; only w of them have applied it so far."""
    targets = random.sample(range(3), 3)
    for i in targets[:w]: replicas[i] = {"value": value, "version": version}
    return targets[w:]                                        # replicas still lagging
def read(r):
    """Ask r random replicas, return the newest version seen."""
    answers = [replicas[i] for i in random.sample(range(3), r)]
    return max(answers, key=lambda a: a["version"])["value"]
lagging = write("v2", 2, w=1)                                 # W=1: only one copy updated
print("W=1, R=1 reads:", [read(1) for _ in range(6)])
for i in lagging: replicas[i] = {"value": "v2", "version": 2}   # replication catches up
lagging = write("v3", 3, w=2)                                 # W=2 (majority)
print("W=2, R=2 reads:", [read(2) for _ in range(6)])         # W + R > N → always overlap
```

```{ .text .output title="Output" }
W=1, R=1 reads: ['v2', 'v2', 'v2', 'v2', 'v1', 'v1']
W=2, R=2 reads: ['v3', 'v3', 'v3', 'v3', 'v3', 'v3']
```

First, we write `v2` to just one replica, and read from just one replica, six times. The real output: four reads return `v2`, but two return the stale `v1`. With W = 1 and R = 1, we read whichever copy we happen to hit.

Now we write `v3` to two replicas, a majority, and read from two replicas. Every read returns `v3`. Why? With three replicas, any two that were written and any two that are read must share at least one replica. The rule is: if W plus R is greater than N, the number of replicas, every read overlaps the latest completed write.

That is the quorum condition, and systems like Cassandra let you choose W and R for each query.

!!! warning "The formula is necessary, but not enough on its own"

    W + R > N promises that a read **meets** a copy with the latest completed write. Getting the right answer also needs four more things:

    - **A way to know which copy is newest.** Cassandra, for example, compares timestamps, so badly set clocks can make an older value win.
    - **The usual replicas.** If a "sloppy" quorum lets other machines stand in during a failure, the overlap can disappear.
    - **Care with writes that fail halfway or happen at the same time.** A write that reached only one copy may appear in one read and be missing in the next, unless reads repair the copies they find out of date.
    - **No assumption of full strong consistency.** A quorum alone does not make a group of machines behave like one. When you need that, use a consensus system such as Raft, from [Chapter 14](../ch14/index.md).

{{simulation}}

### Availability and fault tolerance { #s30 data-t=1668 }

Two more definitions. In distributed systems theory, availability means every request that reaches a non-failing node receives a response, not an error. In practice, we measure it as the percentage of successful requests over time, the nines from [Chapter 1](../ch01/index.md). Fault tolerance is the ability to keep working correctly despite some components failing.

<div class="slide"><p class="intro">Two related ideas:</p><ol><li>Availability: every request to a working node gets a (non-error) response</li><li>Fault tolerance: the system keeps working correctly despite some failures</li><li>Built from redundancy: no single point of failure, at every layer</li><li>Typical target: survive 1 machine, 1 zone, or even 1 region failing</li></ol></div>

Not avoiding failures, which is impossible at scale, but surviving them. Both come from redundancy: having more than one of everything that matters, so no single failure stops the system. Engineers state the goal precisely: survive the loss of any one machine, or any one availability zone, or, for the most critical systems, an entire region. Each level costs more. [Chapter 13](../ch13/index.md) turns these goals into designs and numbers.

### How much do replicas help availability? { #s31 data-t=1727 }

Let’s calculate how much replicas help. Suppose a single node is up 99% of the time. If either of two replicas can serve requests, the service is down only when both are down. One minus 0.01 squared: 99.99%. With three replicas, one minus 0.01 cubed: 99.9999%. Six nines, from machines that only manage two. Redundancy multiplies.

<div class="slide sums"><p class="soft">One node is up 99% of the time (illustrative)</p><p>If ANY of 2 independent replicas can serve: 1 − 0.01² = 99.99%</p><p>With 3 replicas: 1 − 0.01³ = 99.9999%</p><p class="key">But that assumes independent failures!</p><p class="soft">Same rack, same zone, same bad software release → they fail together</p><p class="soft">→ Spread replicas across zones; roll out changes gradually</p></div>

But this math assumes the failures are independent. If all three replicas are in the same rack, a single switch failure takes them all out. If they all run the same buggy software release, they all crash together. These are called correlated failures, and they are the reason real availability is lower than the arithmetic promises.

So we spread replicas across zones, and roll out changes gradually, one replica at a time.

### Quick check

{{ask 10/4}}
