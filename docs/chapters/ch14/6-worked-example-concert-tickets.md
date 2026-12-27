---
title: "Worked example: concert tickets"
description: "Chapter 14, lesson 6 of System Design: From Zero to Advanced."
chapter: 14
lesson: 6
---

# Worked example: concert tickets

{{where}}

### The task: a concert ticket system: requirements { #s43 data-t=2266 }

This chapter’s worked example: a concert ticket system. The absolute rule: never sell the same seat twice. The challenge: when sales open, 200,000 fans arrive for 20,000 seats, producing up to 50,000 requests per second, all fighting over the same rows. Fans can hold seats for ten minutes while they pay.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Target</th></tr></thead><tbody><tr><td>Never sell the same seat twice</td><td>Zero tolerance</td></tr><tr><td>Sale opening: 200,000 fans, 20,000 seats</td><td>Peak ≈ 50,000 requests/s</td></tr><tr><td>Fans may hold seats while paying</td><td>Hold for 10 minutes, then release</td></tr><tr><td>Pay at most once per order</td><td>Idempotent payments (Ch 13)</td></tr><tr><td>Fair, understandable experience</td><td>Clear ‘seat taken’ messages</td></tr></tbody></table></div>

Payments must happen at most once per order, using the idempotency from [Chapter 13](../ch13/index.md). And the experience must be fair and clear. This is one of the most contested concurrency problems in real systems.

### The ticket system architecture { #s44 data-t=2309 }

Here is the architecture we will build up. Fans first enter a waiting room, which admits them at a steady rate. Admitted fans reach a pool of stateless ticket API servers. Reading the seat map goes to a cache, refreshed every second or two.

<figure markdown="span">![The ticket system. Fans first go to a waiting room, which lets them in at a steady rate. The ticket servers read the seat map from a cache, which is refreshed every 1 or 2 seconds. They hold and sell seats in the sharded seats database, and call the payment provider.](../../assets/fig/14-44.webp){ width=1280 height=550 loading=lazy }</figure>

The operations that must be correct, holding and selling seats, go to the seats database, sharded by section, using atomic updates. And payments go to the idempotent payment service from [Chapter 13](../ch13/index.md). Let’s walk through each concurrency decision.

### Step 1: Holding a seat atomically { #s45 data-t=2348 }

Step one: holding a seat, atomically. Each seat is a row, with a status, who holds it, and when the hold expires. To hold seat B12, we run one conditional update: set the status to `HELD`, by this user, expiring in ten minutes, but only where the seat is free, or held by someone whose hold has already expired.

```{ .sql }
-- seats(concert_id, seat, status, held_by, hold_expires, version)
UPDATE seats
SET status = 'HELD', held_by = :user, hold_expires = now() + interval '10 min'
WHERE concert_id = 42 AND seat = 'B12'
  AND (status = 'FREE' OR (status = 'HELD' AND hold_expires < now()));

-- 1 row updated  → the seat is yours for 10 minutes
-- 0 rows updated → 'Sorry, seat B12 was just taken'
```

If one row is updated, the seat is yours for ten minutes. If zero rows are updated, someone else got it first, and the fan sees a clear message. Notice: no application lock, no distributed lock. The database decides atomically, per row. Expired holds are released automatically by the condition itself, which is a lease, built from a timestamp.

### Holding several seats together { #s46 data-t=2402 }

What if a family wants three seats together, B12, B13, and B14, all or nothing? We use one transaction, and lock the rows in seat order. Remember lock ordering: if every request locks seats in the same order, two families wanting overlapping seats can never deadlock. We update all three seats where they are free.

<div class="slide"><p class="intro">A family wants seats B12, B13, B14 — all or nothing:</p><ol><li>One transaction; lock rows in seat order (avoids deadlock)</li><li>UPDATE … WHERE seat IN ('B12','B13','B14') AND status = 'FREE'</li><li>Rows updated = 3 → commit · fewer → roll back, ‘some seats were just taken’</li></ol></div>

If three rows were updated, we commit. If fewer, someone took one of them, so we roll back the whole transaction, and tell the family that some seats were just taken. The transaction makes the group atomic, and the ordering makes it deadlock-free.

### Step 2: Two fans, one seat { #s47 data-t=2446 }

Step two: the race we feared. Fan A and fan B both try to hold seat B12, 1 millisecond apart, through different servers. Both conditional updates reach the database. The database locks the row for the first update. The second waits a moment, then re-checks the condition, and finds the seat is now held, so it updates zero rows.

<figure markdown="span">![Two fans want seat B12. Fan A asks to hold it, and fan B asks 1 ms later. The API tries both updates, each only if the seat is free. The update for A changes 1 row. The update for B changes 0 rows. Fan A hears: held for you until 10:10. Fan B hears: B12 was just taken, try B13?](../../assets/fig/14-47.webp){ width=1280 height=496 loading=lazy }</figure>

Fan A gets the seat. Fan B immediately sees: “B12 was just taken. Would you like B13?” No overselling, and a helpful message, in a few milliseconds.

### Step 3: The sale-opening stampede { #s48 data-t=2487 }

Step three: the stampede when sales open. 50,000 requests per second, mostly for the best seats in the same few rows. Each seat’s row lock forces requests to wait in line inside the database, which can overload it. First fix: a virtual waiting room. Fans join a queue, and are admitted at a controlled rate, say 2,000 per minute.

<div class="slide sums"><p class="soft">50,000 requests/s, all wanting the best seats in the same few rows</p><p>Row locks on hot seats → long queues inside the database</p><p>Fix 1: a virtual waiting room admits ~2,000 fans per minute</p><p>Fix 2: partition seats by section across database shards</p><p class="key">Fix 3: cache the seat map (read-heavy) — only the hold goes to the DB</p></div>

This is load shedding and fairness together: first come, first served, and the database stays healthy. Second fix: partition seats by section across database shards, so different sections never compete for the same machine. Third: the seat map, showing which seats look free, is read constantly. Serve it from a cache, refreshed every second or two.

It may be slightly stale, and that is fine, because the hold, the only operation that must be correct, always goes to the database with its atomic condition.

### Step 4: From hold to sold { #s49 data-t=2551 }

Step four: turning a hold into a sale. The app creates an order with an idempotency key, so a double click creates one order, not two. Then it charges the payment with the order’s key, so retries never charge twice.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">How</th><th scope="col">Concurrency protection</th></tr></thead><tbody><tr><td>1. Create order</td><td>Order with idempotency key, seats listed</td><td>Unique key: one order per click</td></tr><tr><td>2. Charge payment</td><td>Payment API with the order’s key</td><td>Idempotent (Ch 13)</td></tr><tr><td>3. Confirm seats</td><td>UPDATE seats SET status='SOLD' WHERE held_by = :user AND hold_expires &gt; now()</td><td>Conditional: hold must still be valid</td></tr><tr><td>4. Hold expired during payment?</td><td>0 rows → refund automatically, apologize</td><td>Compensation (saga, Ch 12)</td></tr></tbody></table></div>

Then it confirms the seats with another conditional update: mark them sold, but only if this user still holds them, and the hold has not expired. And what if payment took more than ten minutes, and the hold expired, and someone else took the seat? Then the update affects zero rows, and the system automatically refunds the payment and apologizes.

That is a compensating action, from the saga pattern in [Chapter 12](../ch12/index.md). Every edge case has a defined answer.

### Step 5: Releasing expired holds with one leader { #s50 data-t=2602 }

Step five. Expired holds are already treated as free by the hold query, but we also want a background job to release them visibly, update the seat map, and admit more fans from the waiting room. We run two sweeper workers for [redundancy](../../glossary.md#redundancy){.term}, but only one should be active. So they use leader election through etcd, with a lease.

<figure markdown="span">![Freeing the seats that were held too long. Sweeper 1 is the leader. It keeps its lease in etcd, and sets expired holds in the seats database back to free, with the fencing token 51. Then the waiting room lets more fans in. Sweeper 2 stands by, and watches etcd to take over.](../../assets/fig/14-50.webp){ width=1280 height=588 loading=lazy }</figure>

The leader renews its lease, releases expired holds, and tells the waiting room that seats were freed. Its writes carry its fencing token. If the leader pauses and the standby takes over, the old leader’s token is rejected. And even if two sweepers ran at once, releasing an expired hold is idempotent, so nothing breaks. Defense in depth.

### Step 6: Which tool solved which problem { #s51 data-t=2654 }

Let’s review which tool solved which problem. Two fans, one seat: an atomic conditional update. Abandoned holds: a lease, stored as an expiry time in the row. Double clicks and retries: idempotency keys. Hot rows at sale opening: a waiting room and [sharding](../../glossary.md#sharding){.term} by section. And one active background sweeper: leader election through a consensus store, with a fencing token.

<div class="slide"><table><thead><tr><th scope="col">Problem</th><th scope="col">Tool from this chapter</th></tr></thead><tbody><tr><td>Two fans, one seat</td><td>Atomic conditional update (compare-and-set)</td></tr><tr><td>Abandoned holds</td><td>Lease as a timestamp in the row</td></tr><tr><td>Double clicks / retries</td><td>Idempotency keys</td></tr><tr><td>Hot rows at opening</td><td>Waiting room + sharding by section</td></tr><tr><td>One active sweeper</td><td>Leader election (etcd/Raft) + fencing token</td></tr></tbody></table></div>

Notice what we did not use: a big distributed lock around the whole booking. Good concurrency design uses the smallest, most local tool that works.

### Step 7: Proving it under load { #s52 data-t=2697 }

Finally, step seven: prove it. Concurrency bugs hide from ordinary tests, so we load test with real contention: 200,000 simulated fans, all arriving in the same opening second, for 20,000 seats. Then we check invariants, the rules that must always be true. No seat appears in more than one ticket: the query must return zero rows.

<div class="slide sums"><p class="soft">Load test: 200,000 simulated fans, 20,000 seats, same opening second</p><p>Check 1: SELECT seat, count(*) FROM tickets GROUP BY seat HAVING count(*) &gt; 1 → 0 rows</p><p>Check 2: sold seats + held seats + free seats = 20,000</p><p>Check 3: kill the sweeper leader mid-test → standby takes over in &lt; 15 s</p><p class="key">Concurrency bugs hide from normal tests — test with real contention</p></div>

Sold, held, and free seats always add up to 20,000. And we kill the sweeper leader during the test, and confirm the standby takes over within 15 seconds. Writing down invariants and checking them under heavy, realistic contention is the only reliable way to gain confidence.

Some teams go further with tools like Jepsen, which test distributed databases under network partitions and clock problems.
