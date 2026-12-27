---
title: "Consensus and time"
description: "Chapter 14, lesson 5 of System Design: From Zero to Advanced."
chapter: 14
lesson: 5
---

# Consensus and time

{{where}}

## Leader election

### Leader election: choosing one in charge { #s33 data-t=1689 }

A long-lived version of a lock is leader election. Instead of locking each job, the group chooses one node as leader, and the leader does the special work: running scheduled jobs, accepting database writes, or assigning tasks. The leader sends heartbeats, small I am alive messages, to the followers several times per second. If the leader crashes, heartbeats stop.

<figure markdown="span">![A leader does the job and sends heartbeats to three followers. The leader fails, and the heartbeats stop. So the followers know that they must choose a new leader.](../../assets/fig/14-33.webp){ width=1280 height=727 loading=lazy }</figure>

After a timeout, the followers hold an election and choose a new leader. Many systems you have met use this: the database primary from [Chapter 10](../ch10/index.md), Kafka partition leaders, and Kubernetes controllers. The hard part is making sure there is never more than one leader at a time, even when the network splits. That is what consensus algorithms solve.

## Consensus

### Consensus: getting machines to agree { #s34 data-t=1744 }

Consensus means getting several machines to agree on one value, such as who the leader is, or what the next entry in a shared log should be, even when some machines crash and messages are delayed. It must guarantee three things. Agreement: no two nodes ever decide different values. Validity: the decided value was actually proposed by someone, not invented.

<div class="slide"><p class="intro">Several nodes must agree on one value (who leads, the next log entry) such that:</p><ol><li>Agreement: no two nodes decide differently</li><li>Validity: the decided value was actually proposed</li><li>Termination: they eventually decide, if a majority is up</li><li>Tolerates f crashed nodes with 2f + 1 nodes (3 → 1 failure, 5 → 2)</li></ol></div>

And termination: as long as a majority is working, they eventually decide. Consensus works with majorities, as we saw with [quorums](../../glossary.md#quorum){.term}. With two f plus one nodes, it tolerates f crashes. Three nodes survive one failure. Five nodes survive two. That is why coordination clusters almost always have three or five members.

The two famous algorithms are Paxos, from 1989, known for being hard to understand, and Raft, from 2014, designed specifically to be understandable. Let’s learn Raft.

### Raft: three roles and terms { #s35 data-t=1815 }

In Raft, every node is in one of three roles. A follower is passive: it answers requests from leaders and candidates, and waits for heartbeats. A candidate is a follower whose timer ran out without hearing from a leader: it asks everyone to vote for it. A leader handles all client requests, replicates the log, and sends heartbeats.

<div class="slide"><table><thead><tr><th scope="col">Role</th><th scope="col">What it does</th></tr></thead><tbody><tr><td>Follower</td><td>Passive: answers the leader and candidates; waits for heartbeats</td></tr><tr><td>Candidate</td><td>A follower whose timer ran out: asks everyone for votes</td></tr><tr><td>Leader</td><td>Handles all client requests; replicates the log; sends heartbeats</td></tr><tr><td>Term</td><td>A numbered period of time; at most ONE leader per term; higher term always wins</td></tr></tbody></table></div>

Time is divided into terms, numbered one, two, three, and so on. Each term has at most one leader. Whenever a node sees a higher term number than its own, it updates its term and steps down to follower. Terms are the fencing tokens of Raft: an old leader from term six can never overrule term seven.

### A Raft election: simulated { #s36 data-t=1865 }

Here is an election from our small simulation. The leader, node one, in term six, has crashed. Each follower waits a random election timeout, here between 150 and 300 milliseconds. Node four’s timer runs out first, at 176 milliseconds. It becomes a candidate for term seven, votes for itself, and asks the others. It receives four votes out of five.

```{ .text }
# leader N1 (term 6) has crashed; followers wait a RANDOM time
election timeouts (ms): {'N2': 210, 'N3': 227, 'N4': 176, 'N5': 251}
N4 times out first -> becomes candidate for term 7, votes for itself
votes received: 4 of 5 (majority = 3)
N4 is LEADER for term 7; sends heartbeats every 50 ms

# Rules: one vote per node per term · vote only for candidates
#        whose log is at least as up to date as yours
```

The majority is three, so node four becomes leader for term seven, and immediately sends heartbeats, which reset everyone else’s timers before they can start competing elections. Two rules make this safe. Each node votes only once per term, so two candidates can never both get a majority.

And a node only votes for a candidate whose log is at least as up to date as its own, so a new leader never forgets committed data. The random timeouts are a clever trick: they make it unlikely that two nodes become candidates at the same moment and split the vote.

### Raft log replication { #s37 data-t=1936 }

Once there is a leader, Raft keeps a replicated log: an ordered list of commands that every node applies in the same order. A client asks the leader to set x to five. The leader appends this as entry number nine in its log. It sends the entry to the followers.

<figure markdown="span">![One change with Raft. The client asks the leader to set x to 5. The leader writes it as entry 9 in its log, and sends it to two followers. Follower 1 confirms. Now 2 of 3 nodes have it, a majority, so it is committed, and the client hears: done. With the next heartbeat, follower 2 learns it too.](../../assets/fig/14-37.webp){ width=1280 height=556 loading=lazy }</figure>

As soon as a majority, including itself, has stored the entry, here the leader and follower one, the entry is committed. It will never be lost, because any future leader must have it: you cannot win a majority vote without at least one voter who has it. The leader applies the command and answers the client.

The other followers learn the commit with the next heartbeat. Because every node applies the same commands in the same order, they all end up in the same state. This is called a replicated state machine, and it is how etcd, Consul, and many modern databases stay consistent.

### Raft during a network split { #s38 data-t=1999 }

What happens to Raft when the network splits? Suppose five nodes are cut into two groups: the old leader, N one, with N two on one side, and three nodes on the other. The three-node side has a majority, so N three wins an election for term eight, and keeps serving.

<figure markdown="span">![A network split with five nodes. On one side are N1, the old leader of term 7, and N2: only two nodes, so they cannot commit anything. On the other side are N3, N4 and N5: a majority. They choose N3 as the leader for term 8 and continue to work.](../../assets/fig/14-38.webp){ width=1280 height=705 loading=lazy }</figure>

The old leader on the two-node side still believes it leads term seven, but it can never commit anything, because it can only reach two of five nodes, not a majority. Clients there get errors or timeouts. When the network heals, N one sees term eight, steps down, and copies the new leader’s log. No split brain, and no conflicting data: the majority rule makes it impossible.

### Coordination services you can use { #s39 data-t=2049 }

You should almost never implement Raft yourself. Use a coordination service. etcd uses Raft, and stores all the state of every Kubernetes cluster. ZooKeeper uses a similar algorithm called ZAB, and has coordinated Kafka, Hadoop, and many other systems. Consul uses Raft for service discovery and configuration.

<div class="slide"><table><thead><tr><th scope="col">Service</th><th scope="col">Algorithm</th><th scope="col">Typical use</th></tr></thead><tbody><tr><td>etcd</td><td>Raft</td><td>Kubernetes’ brain: cluster state, leader election, config</td></tr><tr><td>ZooKeeper</td><td>ZAB (Paxos-like)</td><td>Kafka (older versions), Hadoop: locks, membership</td></tr><tr><td>Consul</td><td>Raft</td><td>Service discovery, configuration, locks</td></tr><tr><td>Databases</td><td>Raft / Paxos</td><td>CockroachDB, Spanner, TiDB replicate data with consensus</td></tr></tbody></table></div>

And distributed databases like CockroachDB, Google Spanner, and TiDB use consensus to replicate the data itself. These services are built for small amounts of very important data, like who the leader is, or a configuration, not for large volumes. They are slow on purpose: every write waits for a majority.

### Leader election with etcd: in a few lines { #s40 data-t=2102 }

Using a coordination service, leader election takes just a few lines. This sketch uses etcd’s Python client. We create a lease that expires in 15 seconds. Then we run a transaction: if the key /leader/sweeper does not exist yet, create it with our name, attached to our lease. That is a compare and set again, now stored on a Raft cluster.

```{ .python }
import etcd3
client = etcd3.client(host='etcd.internal')
lease = client.lease(ttl=15)                    # expires if we die
won, _ = client.transaction(
    compare=[client.transactions.version('/leader/sweeper') == 0],   # nobody leads
    success=[client.transactions.put('/leader/sweeper', 'worker-1', lease)],
    failure=[])
if won:
    while True: do_work(); lease.refresh()         # keep leading
else:
    watch('/leader/sweeper')                      # wait, then try again
```

If we won, we do the work and keep refreshing the lease. If we crash, the lease expires, the key disappears, and others can win. If we lost, we watch the key, and try again when it disappears. The etcd revision number of the key can serve as our fencing token. Libraries like the Kubernetes leader election package wrap exactly this pattern.

## Time

### Why you cannot trust clocks for ordering { #s41 data-t=2155 }

One more trap. It is tempting to order events by timestamp: whichever write has the later time wins. But server clocks disagree by milliseconds or more, and time synchronization can even move a clock backwards. So last write wins by timestamp can silently throw away the newer write.

<div class="slide sides"><div><b>Clocks drift and jump</b><ul><li>Server clocks differ by milliseconds; NTP corrections can move them backwards</li><li>‘Last write wins’ by timestamp can silently drop the newer write</li></ul></div><div><b>Use logical order instead</b><ul><li>Counters, versions, terms, log positions</li><li>Lamport clocks: if A caused B, then A’s number &lt; B’s number</li></ul></div></div>

Distributed systems use logical order instead: counters, version numbers, terms, and log positions, which only ever increase. A classic idea is the Lamport clock: each node keeps a counter, and every message carries it, so that if event A caused event B, A’s number is always smaller.

Google Spanner goes further, using atomic clocks and GPS in its data centres to bound clock error. Most of us use logical numbers.

### The limits: what no algorithm can do { #s42 data-t=2213 }

It helps to know the limits. In a distributed system, you can never tell whether another node has crashed, or is just slow. Timeouts are always a guess. A famous result from 1985, called FLP after its three authors, proves that when message timing is unpredictable, no algorithm can guarantee both that machines always agree, and that they always finish deciding, if even one node may crash.

<div class="slide"><ol><li>You cannot tell a crashed node from a slow one — only guess with timeouts</li><li>FLP result (1985): with unreliable timing, no algorithm can guarantee agreement AND always finish</li><li>Practical answer: Raft is always safe; it makes progress when the network behaves ‘well enough’</li></ol></div>

Practical algorithms like Raft choose wisely: they are always safe, never letting two nodes decide differently, and they make progress whenever the network behaves well enough, which is almost always. When it doesn’t, they pause, rather than become wrong.

### Quick check

{{ask 14/5}}
