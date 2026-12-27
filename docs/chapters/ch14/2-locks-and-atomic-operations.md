---
title: "Locks and atomic operations"
description: "Chapter 14, lesson 2 of System Design: From Zero to Advanced."
chapter: 14
lesson: 2
---

# Locks and atomic operations

{{where}}

## Locks

### A lock: one at a time { #s11 data-t=530 }

A lock, also called a mutex, short for mutual exclusion, works like the key to a single bathroom in a café. Whoever holds the key goes in. Thread A acquires the lock, and enters the critical section: it checks the stock and subtracts. Thread B tries to acquire the same lock, and must wait, because A holds it.

<figure markdown="span">![Thread A gets the lock and may change the stock. Thread B also wants the lock, and must wait until A gives it back. So only one thread at a time changes the stock.](../../assets/fig/14-11.webp){ width=1280 height=544 loading=lazy }</figure>

When A finishes and releases the lock, B gets it, checks the stock, finds zero, and politely reports sold out. The check and the act now happen together, with no one in between. The cost: B had to wait. Locks trade some speed for correctness.

In our Python demo, wrapping the check and the subtraction in a lock changes the output to: sold to Ada only, stock zero. Exactly right.

### Using locks well { #s12 data-t=585 }

Some rules for using locks well. Keep critical sections short. If you hold a lock while calling a slow payment provider, everyone else waits for that slow call too. Always release the lock, even when an error happens. In Python, the with statement does this automatically. Forgetting to release a lock freezes every other worker forever. Lock the smallest thing that works.

<div class="slide"><ol><li>Keep critical sections short — never call a slow network service while holding a lock</li><li>Always release, even on errors (use ‘with lock:’ or try/finally)</li><li>Lock the smallest thing that works (one row, not the whole table)</li><li>A lock in one process protects nothing in another server</li></ol></div>

Locking one product row lets other products sell freely. Locking the whole table makes everyone wait for everyone. And the most important rule for system design: a lock inside one process protects nothing in another process. If you have ten servers, a lock in server one does not stop server two.

For that, we need the database, or a distributed lock, which we will see soon.

### Not all locks are equal: read-write locks { #s13 data-t=642 }

Not all locks are equal. Reading does not change data, so many readers can safely read together. A shared lock, or read lock, can be held by many readers at once. It only blocks writers until the readers finish. An exclusive lock, or write lock, is held by one writer, and nobody else can read or write that data meanwhile.

<div class="slide sides"><div><b>Shared (read) lock</b><small>Many readers at once</small><ul><li>Readers don’t change data, so they can’t conflict</li><li>10 readers can hold it together</li><li>Blocks writers until readers finish</li></ul></div><div><b>Exclusive (write) lock</b><small>One writer, nobody else</small><ul><li>The writer changes data</li><li>No readers or other writers meanwhile</li><li>Databases use both, per row</li></ul></div></div>

Databases use both kinds, row by row. For read-heavy data, which is most data, read-write locks let many requests proceed in parallel, while keeping writes safe.

### Deadlock: waiting for each other forever { #s14 data-t=683 }

Locks bring a new danger: deadlock. Two money transfers run at once. Transfer one moves money from Alice to Bob, so it locks Alice’s account first. Transfer two moves money from Bob to Alice, so it locks Bob’s account first. Now transfer one needs Bob’s lock, which transfer two holds. And transfer two needs Alice’s lock, which transfer one holds.

<figure markdown="span">![A deadlock. Transfer 1, from Alice to Bob, holds Alice’s lock and waits for Bob’s. Transfer 2, from Bob to Alice, holds Bob’s lock and waits for Alice’s. Neither can continue.](../../assets/fig/14-14.webp){ width=1261 height=678 loading=lazy }</figure>

Each waits for the other, forever. Neither can move. Picture two cars meeting on a narrow one-lane bridge, each refusing to reverse.

### Preventing deadlocks { #s15 data-t=723 }

How do we prevent deadlocks? The classic fix is lock ordering: everyone acquires locks in the same global order. If every transfer locks the lower account number first, both transfers try to lock Alice first. One waits briefly, but they can never wait in a circle. Second, timeouts: give up waiting after a limit, release everything, and retry later.

<div class="slide"><table><thead><tr><th scope="col">Technique</th><th scope="col">How it works</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Lock ordering</td><td>Always acquire locks in the same global order</td><td>Lock the lower account ID first</td></tr><tr><td>Timeouts</td><td>Give up waiting after a limit, release, retry</td><td>Wait at most 2 s for a lock</td></tr><tr><td>Detection</td><td>Find cycles of waiting, abort one victim</td><td>Databases do this automatically</td></tr><tr><td>Fewer locks</td><td>Hold one lock at a time, or none</td><td>Atomic operations, single-row updates</td></tr></tbody></table></div>

Third, detection: databases like PostgreSQL watch for cycles of waiting transactions, and abort one of them, called the victim, which the application then retries. Your code should expect this error and retry. And fourth, the best fix of all: need fewer locks. If one atomic operation can do the job, there is nothing to deadlock on.

### Two more traps: starvation and livelock { #s16 data-t=778 }

Two more traps, briefly. Starvation means one unlucky worker keeps losing the race for a lock, again and again, and never gets its turn. The fix is fairness: locks or queues that serve requests in arrival order. Livelock is stranger. Two workers detect a conflict, and both politely back off and retry, at exactly the same moment, again and again.

<div class="slide sides"><div><b>Starvation</b><ul><li>One worker keeps losing the race for a lock, forever</li><li>Fix: fair locks (first come, first served), queues</li></ul></div><div><b>Livelock</b><ul><li>Two workers keep politely backing off… at the same moment, forever</li><li>Like two people in a corridor stepping aside the same way — fix: random backoff</li></ul></div></div>

Nobody is stuck waiting, yet no progress is made. It is like two people in a corridor who keep stepping aside in the same direction. The fix you already know from [Chapter 13](../ch13/index.md): add randomness, with jittered backoff. Raft uses exactly this trick with random election timeouts.

## Atomic operations

### Atomic operations: let the database do it { #s17 data-t=828 }

Often the simplest fix is to stop reading and then writing in the application, and let the database do both in one atomic statement. The broken version reads the stock into the application, decides, and writes back a number. That is check then act, with a gap.

```{ .sql }
-- ✗ Read, then write (race condition):
SELECT stock FROM items WHERE id = 1;          -- app sees 1
UPDATE items SET stock = 0 WHERE id = 1;       -- app writes 0

-- ✓ One atomic conditional update:
UPDATE items SET stock = stock - 1
WHERE id = 1 AND stock > 0;
-- rows affected = 1 → you got it · 0 → sold out

-- Redis equivalent:  DECR stock:1   (atomic, returns new value)
```

The fixed version is one statement: update items, set stock to stock minus one, where the ID is one and stock is greater than zero. The database performs the check and the change together, atomically, for that row. Then look at how many rows were affected. One means you got the lamp. Zero means it was already sold out.

No lock in your code, no race, and it works across any number of servers, because the database is the single place where the decision happens. Other systems have similar tools. Redis has atomic increment and decrement commands. This pattern, called a conditional update or compare and set, is the first tool to reach for.

{{simulation}}

### Let constraints do the work: unique indexes { #s18 data-t=898 }

Another powerful tool: let database constraints do the work. For the username race, don’t check first and insert later. Create a unique index on the username. Now the database itself guarantees that no two rows can have the same name, no matter how many servers insert at once.

```{ .sql }
CREATE UNIQUE INDEX one_username ON users (lower(username));

-- Two sign-ups for 'ada' arrive at the same moment:
INSERT INTO users (username) VALUES ('ada');   -- ✓ succeeds
INSERT INTO users (username) VALUES ('ada');   -- ✗ unique violation

-- App catches the error → 'Username taken, try ada_92?'
-- Same trick: UNIQUE (concert_id, seat) on tickets; UNIQUE idempotency_key
```

When two sign-ups for Ada arrive at the same moment, one insert succeeds, and the other fails with a unique violation error. The application catches that error and suggests another name. The same trick protects tickets, with a unique constraint on concert and seat, and payments, with a unique [idempotency](../../glossary.md#idempotency){.term} key. Constraints are race-proof because the database enforces them atomically.

### Compare-and-swap (CAS) { #s19 data-t=949 }

Underneath many of these tools is one idea: compare and swap, or CAS. It says: if this value is still what I expect, change it to my new value; otherwise, tell me it failed. The comparison and the change happen as one indivisible step. Thread A says: if stock is still one, make it zero. It is one, so it succeeds.

<div class="slide sums"><p class="soft">CAS(location, expected, new): ‘if it is still ×, change it to Y’</p><p>Thread A: CAS(stock, 1, 0) → stock was 1 → now 0 → success</p><p>Thread B: CAS(stock, 1, 0) → stock is 0, not 1 → fails</p><p class="key">B re-reads (0) → sold out</p><p class="soft">Processors provide CAS as one hardware instruction</p></div>

Thread B says the same thing, but now the stock is zero, not one, so B’s swap fails. B re-reads, sees zero, and reports sold out. Modern processors provide compare and swap as a single hardware instruction, and it is the foundation of lock-free programming, databases, and, as we will see, optimistic concurrency.

### Quick check

{{ask 14/2}}
