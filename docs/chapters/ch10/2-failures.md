---
title: "Failures"
description: "Chapter 10, lesson 2 of System Design: From Zero to Advanced."
chapter: 10
lesson: 2
---

# Failures

{{where}}

### What can go wrong on the network? { #s9 data-t=449 }

Let’s list precisely what the network can do to a message. It can be lost, never arriving. It can be delayed, arriving seconds later, long after the sender gave up waiting. It can be duplicated, usually because someone retried.

<figure markdown="span">![Node A sends a message to node B. Five things can go wrong: the message is lost, it is late, it arrives twice, it arrives in the wrong order, or A and B can’t talk at all although both are running, which is called a partition.](../../assets/fig/10-09.webp){ width=1280 height=419 loading=lazy }</figure>

And messages can be reordered: message two arrives before message one, because they took different paths, as we saw with [packets](../../glossary.md#packet){.term} in [Chapter 2](../ch02/index.md). And the most dramatic: a network partition. A link, a switch, or a configuration breaks, and the nodes split into groups that cannot talk to each other, while every node is still running perfectly.

Each side may believe the other side has died. As we will see, partitions force the hardest choices in this chapter.

### Partial failure: the defining difficulty { #s10 data-t=500 }

On a single computer, failures are mostly total. If the machine crashes, everything stops. A function call either returns a result, or raises an error, and you know which. In a distributed system, failures are partial. Three nodes work, two are unreachable. A remote call might have succeeded, failed, or be still running.

<div class="slide sides"><div><b>One computer</b><small>Fails as a whole, mostly</small><ul><li>A program either works or crashes</li><li>A function call returns, or throws</li><li>You know what happened</li></ul></div><div><b>Distributed system</b><small>Some parts fail, others don’t</small><ul><li>3 of 5 nodes fine, 2 unreachable</li><li>A call may have happened… or not</li><li>Slow and dead look the same from outside</li></ul></div></div>

And crucially, from the outside, a node that is very slow and a node that is dead look identical. This is called partial failure, and it is the defining difficulty of distributed systems. Every technique in the next five chapters exists to make correct decisions despite not knowing what happened elsewhere.

### The Two Generals problem { #s11 data-t=547 }

A classic thought experiment captures why this is so hard. Two generals on opposite hills must attack at the same time, or they lose. They can only communicate by messengers crossing a valley, where messengers may be captured. General A sends: “Attack at dawn?” B agrees, but B cannot be sure the reply arrived, so A must confirm.

<figure markdown="span">![Two generals send messengers. A asks: attack at dawn? B agrees, but does not know if A got the reply. A confirms, but does not know if B got the confirmation. And so on, forever. Over a connection that can lose messages, no one can ever be completely sure.](../../assets/fig/10-11.webp){ width=1280 height=389 loading=lazy }</figure>

But then A cannot be sure the confirmation arrived, so B must confirm the confirmation, and so on, forever. It has been proven that no protocol can guarantee both generals are certain, if any message can be lost. This is the Two Generals problem, and it is the theoretical reason behind our lost acknowledgments. Real systems do not seek certainty. They use retries, [idempotency](../../glossary.md#idempotency){.term}, and timeouts to be correct despite uncertainty.

### Crash faults vs Byzantine faults { #s12 data-t=602 }

Distributed systems also classify how nodes fail. In the crash fault model, a node may stop, freeze, or become unreachable, but whatever it does say is true. Most systems inside a company, where all machines are under one organization’s control, are designed for crash faults.

<div class="slide sides"><div><b>Crash faults</b><small>Nodes stop, or go silent</small><ul><li>A node crashes, freezes, or is cut off</li><li>It never lies: what it says is true</li><li>What most company systems design for</li></ul></div><div><b>Byzantine faults</b><small>Nodes may lie or misbehave</small><ul><li>Corrupted, buggy, or malicious nodes</li><li>Send conflicting or false messages</li><li>Needed for blockchains, aircraft, untrusted parties</li></ul></div></div>

In the Byzantine fault model, named after a famous thought experiment about generals who cannot trust their messengers, nodes may lie: they may be corrupted, buggy, or controlled by an attacker, and send conflicting information to different peers. Tolerating Byzantine faults is far more expensive.

It matters for blockchains, aircraft control systems, and systems shared between parties who do not trust each other. In this book, we focus on crash faults.

### At scale, failure is constant { #s13 data-t=656 }

Why must distributed systems treat failure as normal? Simple arithmetic. Suppose, as an illustrative figure, a disk has about a 2% chance of failing in a given year. On your laptop, that is one failure every 50 years or so. Rare. Now a cluster with 10,000 disks: 200 disk failures per year, roughly one every two days.

<div class="slide sums"><p class="soft">Suppose a disk has ~2% chance of failing in a year (illustrative)</p><p>One server, 1 disk: a failure every ~50 years — rare</p><p>A cluster with 10,000 disks: 10,000 × 2% = 200 failures per year</p><p class="key">≈ 200 ÷ 365 ≈ one disk failure every ~2 days</p><p class="soft">So: design for failure as a normal event, recovered automatically</p></div>

And disks are only one component. Add servers, power supplies, network switches, and software bugs, and at large scale, something is always broken. The conclusion changes how we design. Failure is not an emergency to prevent, it is a routine event to handle automatically, without waking anyone, and without losing data. Google’s early papers made this philosophy famous: build reliable systems from unreliable parts.

### Detecting failure with timeouts { #s14 data-t=715 }

Since we cannot see inside another machine, the only tool is waiting: if no reply arrives within a timeout, we suspect a failure. Suppose replies normally arrive within 40 milliseconds, even at the ninety-ninth [percentile](../../glossary.md#percentile){.term}.

<div class="slide sums"><p class="soft">We can’t tell ‘dead’ from ‘slow’ — we can only wait some time</p><p class="soft">Normal reply: p99 = 40 ms</p><p>Timeout 100 ms: fast detection, but a GC pause or busy moment → false alarm</p><p>Timeout 10 s: few false alarms, but users wait 10 s on a dead node</p><p class="key">Common choice: a few × p99, plus several missed heartbeats before declaring dead</p><p class="soft">A timeout tells you nothing about whether the request was applied</p></div>

A timeout of 100 milliseconds detects failures quickly, but a brief pause on a healthy node, for example while its language runtime cleans up memory, will be mistaken for a crash, causing unnecessary failovers. A timeout of ten seconds rarely makes that mistake, but users wait ten seconds every time a node really dies.

A common compromise is a few times the normal p99 for individual requests, and several missed heartbeats in a row before declaring a node dead. And remember the lesson from Chapters 3 and 9: a timeout tells you nothing about whether your request was actually applied. That is why idempotency is everywhere in distributed systems.

### Heartbeats and gossip { #s15 data-t=781 }

How do nodes notice that a peer has died? With heartbeats: small, regular messages saying “I am alive”, sent every second or so. Missing several in a row makes a node suspect. In large clusters, every node cannot heartbeat every other node: with a thousand nodes, that is a million messages per second. So many systems use gossip protocols.

<figure markdown="span">![Nodes A, B and C send each other a heartbeat every second. Node D has been silent for 15 seconds, so B tells C: D is suspect. The news spreads from node to node. This is called gossip.](../../assets/fig/10-15.webp){ width=1280 height=715 loading=lazy }</figure>

Each node periodically exchanges what it knows with a few random peers, like rumors spreading through a school. News that node D has gone silent spreads to the whole cluster within a few rounds. Cassandra uses gossip for membership. Gossip is robust and scales well, at the cost of information arriving with a small delay.

### You can’t trust the clocks either { #s16 data-t=831 }

Here is another surprise. Each computer has its own clock, a cheap crystal that drifts slightly. Machines synchronize their clocks over the network using a protocol called NTP, but only to within some milliseconds, and sometimes much worse.

<figure markdown="span">![Node A’s clock says 12:00:00.000, and node B’s clock is a little behind, 11:59:59.880. An event on A gets the time 12:00:00.000. A later event on B gets an earlier time, 11:59:59.950. So clock times can show the wrong order.](../../assets/fig/10-16.webp){ width=1280 height=375 loading=lazy }</figure>

So node A records an event at exactly 12 o’clock, sends a message, and node B, whose clock is 120 milliseconds behind, records a later event with an earlier timestamp. If we sorted events by timestamp, we would put them in the wrong order. Rule: never rely on timestamps from different machines to decide which event happened first.

Distributed systems use other tools for ordering, such as a single leader assigning sequence numbers, or logical clocks, which count events rather than seconds. Google even built special hardware with atomic clocks and GPS for its Spanner database, to bound clock uncertainty.

### Logical clocks: ordering without wall clocks { #s17 data-t=896 }

If wall clocks cannot order events, what can? In 1978, Leslie Lamport introduced logical clocks. Each node keeps a simple counter. It adds one for every event. When it sends a message, it attaches its counter. Node A’s event gets one, and it sends a message stamped one.

<figure markdown="span">![Lamport clocks use counters, not time. Node A counts 1 and sends a message with the number 1. Node B takes the larger number and adds 1, so it is at 2. Its next event is 3, and it sends 3 to node C, which goes to 4. If one event caused another, its number is always smaller.](../../assets/fig/10-17.webp){ width=1280 height=503 loading=lazy }</figure>

Node B, on receiving, sets its counter to the larger of its own value and the received one, plus one, so two. B’s next event is three, and it sends a message stamped three. C sets its counter to four. The guarantee: if one event could have caused another, through a chain of messages, the cause always has a smaller stamp.

The counters say nothing about real time, but they capture causality, which is often what we actually need. Extensions such as vector clocks can even detect when two events happened concurrently, which is how some databases detect conflicting writes.

### Quick check

{{ask 10/2}}
