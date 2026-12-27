---
title: "Locks across machines"
description: "Chapter 14, lesson 4 of System Design: From Zero to Advanced."
chapter: 14
lesson: 4
---

# Locks across machines

{{where}}

### When one machine is not enough { #s26 data-t=1338 }

Now let’s leave the single database behind. Imagine three worker servers, and a nightly billing job that must run exactly once. If all three run it, customers are billed three times. If none runs it, the company is not paid. The workers must agree: who does it? On one machine, a lock solves this.

<figure markdown="span">![Three workers all ask: should I run the nightly billing job? It must run exactly once. The workers share no memory, messages can be late, and machines can pause.](../../assets/fig/14-26.webp){ width=1280 height=609 loading=lazy }</figure>

Across machines, it is much harder, for three reasons. There is no shared memory. Messages between machines can be delayed or lost. And any machine can pause, for example during a long garbage collection, and then wake up, not knowing time has passed. This is the world of distributed coordination.

### A distributed lock { #s27 data-t=1387 }

A distributed lock lives in a separate, highly available lock service, such as etcd, ZooKeeper, or Redis. Worker one asks to acquire the lock named `billing`. It is free, so the service records: billing belongs to worker one. Worker two asks for the same lock, and is told it is taken. So worker two skips the job, or waits.

<figure markdown="span">![Worker 1 asks a lock service, such as etcd, ZooKeeper or Redis, for the billing lock, and gets it for 30 seconds. Worker 2 asks for the same lock, and hears that it is taken.](../../assets/fig/14-27.webp){ width=1280 height=517 loading=lazy }</figure>

But here is the hard question: what if worker one crashes while holding the lock? On one machine, the operating system would clean up. Here, the lock service cannot tell if worker one crashed, or is just slow. If the lock is held forever, the job never runs again.

### Leases: locks that expire { #s28 data-t=1433 }

The answer is a lease: a lock with a time limit. Worker one gets the lock for 30 seconds. While it is alive and working, it renews the lease every ten seconds or so. If it crashes, renewals stop, and after 30 seconds the lease expires, so another worker can take over. Nothing stays stuck forever.

<div class="slide sums"><p class="soft">Lease = a lock with a time limit (e.g. 30 s)</p><p>Holder renews it every ~10 s while it is alive and working</p><p>Holder crashes → no renewals → lease expires → others may take it</p><p class="key">Like a hotel key card that stops working at checkout</p><p class="soft">Danger: the holder may not KNOW its lease expired</p></div>

It is like a hotel key card that stops working at checkout time: if you leave without returning it, the room is still freed. But leases bring a subtle danger. The holder might not know its lease expired. Let’s see how that goes wrong.

### The paused worker problem { #s29 data-t=1476 }

Worker A acquires a 30-second lease. Then it freezes for 40 seconds. Perhaps the language runtime paused for garbage collection, or the virtual machine was briefly suspended. From A’s point of view, no time passed at all. Meanwhile, the lease expires. Worker B acquires the lock, correctly, and starts writing to storage. Then A wakes up.

<figure markdown="span">![An old lock holder does damage. Worker A gets a lock for 30 seconds, and then its program pauses for 40 seconds. The lock expires, worker B gets it and writes the file. Then worker A wakes up, still thinks it holds the lock, and writes the file too. The file is corrupted.](../../assets/fig/14-29.webp){ width=1280 height=505 loading=lazy }</figure>

It still believes it holds the lock, because it never noticed the pause, and it writes too. Now two workers have written, and the data is corrupted. Checking the time before writing does not fully help, because the pause can happen right after the check. We need the storage itself to reject the old holder.

### Fencing tokens (runnable) { #s30 data-t=1527 }

The fix is a fencing token. Every time the lock service grants the lock, it also hands out a number that always increases: 33, then 34, and so on. Every write to storage carries the token. The storage remembers the highest token it has seen, and rejects any write with a smaller one. Here is the real output of our small program.

```{ .python }
class Storage:
    def write(self, who, token, value):
        if token < self.highest:
            return f"{who} (token {token}): REJECTED, already saw {self.highest}"
        self.highest = token; self.data.append(value)

# Output:
# Worker A (token 33): accepted
# ... Worker A pauses 40 s (garbage collection); its lease expires ...
# Worker B (token 34): accepted
# Worker A (token 33): REJECTED, already saw 34
```

Worker A writes with token 33: accepted. A pauses, and its lease expires. Worker B gets the lock with token 34, and writes: accepted. Then A wakes up and writes with token 33: rejected, because the storage already saw 34. The stale worker is fenced off. We met this idea as terms in [Chapter 10](../ch10/index.md), and it appears again in Raft.

### Distributed locks in practice { #s31 data-t=1582 }

In practice, ask why you need the lock. If it is an efficiency lock, to avoid doing the same work twice, and an occasional duplicate is harmless, for example two servers both refreshing a cache, then a simple Redis lock with an expiry is fine.

<div class="slide"><ol><li>Efficiency lock: avoid doing work twice — occasional double is OK → a simple Redis lock is fine</li><li>Correctness lock: double would corrupt data → consensus store (etcd, ZooKeeper) + fencing tokens</li><li>Better still: design so no lock is needed — idempotency, conditional writes, single owner per key</li></ol></div>

If it is a correctness lock, where a duplicate would corrupt data or charge money twice, use a coordination service built on consensus, such as etcd or ZooKeeper, together with fencing tokens. And best of all, design so that no distributed lock is needed: make operations idempotent, use the database’s conditional writes, or give each key a single owner.

Distributed locks are a tool of last resort. Experienced engineers avoid them whenever they can.

### Avoiding locks: a single owner per key { #s32 data-t=1639 }

One elegant way to avoid locks is to give every piece of data a single owner. Send all updates for the same account into the same partition of a queue, using the account ID as the key, as we learned with Kafka in [Chapter 9](../ch09/index.md). Each partition is processed by exactly one consumer, in order.

<figure markdown="span">![Producers put work into a queue that is divided by account ID. Partition 0 goes to consumer 1, for accounts A to M only. Partition 1 goes to consumer 2, for accounts N to Z only. No two workers ever touch the same account, so no lock is needed.](../../assets/fig/14-32.webp){ width=1280 height=595 loading=lazy }</figure>

Consumer one handles accounts A to M, and consumer two handles N to Z. Since only one worker ever touches a given account, there is nothing to race against, and no lock is needed. Concurrency happens between different accounts, never within one. This single writer principle powers many high-throughput systems, including trading engines.

### Quick check

{{ask 14/4}}
