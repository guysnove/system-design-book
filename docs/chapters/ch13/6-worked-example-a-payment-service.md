---
title: "Worked example: a payment service"
description: "Chapter 13, lesson 6 of System Design: From Zero to Advanced."
chapter: 13
lesson: 6
---

# Worked example: a payment service

{{where}}

### The task: a payment service that survives failures: requirements { #s44 data-t=2392 }

This chapter’s worked example: a payment processing service, like the one from the opening story. Requirements first, and notice their shape. Two of them are absolute: never charge twice for one payment, and never lose a payment the bank accepted. Those are correctness requirements, with zero tolerance.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Target</th></tr></thead><tbody><tr><td>Never charge a customer twice for one payment</td><td>Zero tolerance (correctness)</td></tr><tr><td>Never lose a payment the bank accepted</td><td>Zero tolerance (durability)</td></tr><tr><td>Availability of the payment API (SLO)</td><td>99.95% of requests over 30 days</td></tr><tr><td>Latency</td><td>p99 &lt; 2 s (bank calls included)</td></tr><tr><td>Survive</td><td>Any app server crash; a zone outage; DB primary failure</td></tr><tr><td>Disaster recovery</td><td>RPO ≈ 0 within region; RTO &lt; 15 min across regions</td></tr></tbody></table></div>

Then measurable targets: 99.95% availability over 30 days, p99 latency under two seconds including the bank, and survival of any single server crash, a zone outage, and a database failover. For disaster recovery: no data loss within a region, and under 15 minutes to recover in another region. When availability and correctness conflict, correctness wins.

### Step 1: The architecture { #s45 data-t=2446 }

Step one: the architecture, built from this chapter’s patterns. A multi-zone load balancer in front of stateless payment API servers, three in each of two zones. Any server can handle any request, so a crash only removes capacity. The database is PostgreSQL with a synchronous standby in the other zone.

<figure markdown="span">![The payment system. Apps reach a load balancer over several zones, which shares requests between payment API servers in zone A and zone B. They store payments and keys in a PostgreSQL primary, which copies every change at once to a standby in zone B. They call the bank with an idempotency key.](../../assets/fig/13-45.webp){ width=1280 height=484 loading=lazy }</figure>

Synchronous, because the requirement says RPO zero: a committed payment must exist on two machines before we confirm it. We accept the small latency cost, about a millisecond between zones. And every call to the bank carries an idempotency key, so the bank itself refuses to process the same payment twice. The design has no single point of failure within the region. Now the important part: what happens in each failure.

### Step 2: Every payment is a state machine { #s46 data-t=2502 }

Step two, the key idea: every payment is a small state machine, stored in the database, as in [Chapter 3](../ch03/index.md). When a request arrives, the service stores the payment as `RECEIVED`, together with the client’s idempotency key, and commits. Just before calling the bank, it marks the payment `SUBMITTED`, and commits again. When the bank answers, it records `SUCCEEDED` or `FAILED`.

<div class="slide"><table><thead><tr><th scope="col">State</th><th scope="col">Meaning</th><th scope="col">Written when</th></tr></thead><tbody><tr><td>RECEIVED</td><td>Request accepted, idempotency key stored</td><td>Before calling the bank</td></tr><tr><td>SUBMITTED</td><td>Sent to the bank, outcome unknown</td><td>Just before the bank call</td></tr><tr><td>SUCCEEDED</td><td>Bank confirmed the charge</td><td>After the bank’s answer</td></tr><tr><td>FAILED</td><td>Bank declined, or definitively not charged</td><td>After the bank’s answer</td></tr><tr><td>UNKNOWN → reconcile</td><td>Crash or timeout after SUBMITTED</td><td>Resolved by asking the bank</td></tr></tbody></table></div>

The crucial state is `SUBMITTED`: it means we asked the bank, but we do not know the answer yet. Because that fact is written down durably before the call, no crash can ever leave us unaware that a bank call might have happened. Every failure scenario now reduces to one question: what state was the payment in when things went wrong?

### Telling others reliably: the outbox { #s47 data-t=2552 }

Other services need to know when a payment succeeds: the landlord’s notification, the receipt email, the accounting system. But if we update the database and then publish an event, a crash in between loses the event. So we use the [outbox pattern](../../glossary.md#outbox){.term} from [Chapter 9](../ch09/index.md): the payment update and an outbox row are written in the same transaction.

<figure markdown="span">![The payment API saves the payment row and an outbox row in one transaction. A relay reads new outbox rows from the database, and publishes them to the events queue.](../../assets/fig/13-47.webp){ width=1280 height=156 loading=lazy }</figure>

A separate relay reads new outbox rows and publishes them to the event queue, retrying until it succeeds. Consumers may see an event twice, so they are idempotent too. Now succeeded payments always produce exactly one effective notification, even across crashes.

### Step 3: The happy path { #s48 data-t=2597 }

Step three: the happy path. The app sends the payment with its idempotency key. The service records it as `RECEIVED`, then as `SUBMITTED`, committing each time to the primary and its synchronous standby, and calls the bank, passing the payment’s own ID as the bank’s idempotency key. The bank approves. The service records `SUCCEEDED`, and returns 201.

<figure markdown="span">![A payment without problems. The app sends a payment with the key k-77. The payment API saves it as received, then as submitted. It charges 120 dollars at the bank, with the payment ID as key. The bank approves. The API saves succeeded, and tells the app: paid.](../../assets/fig/13-48.webp){ width=1280 height=496 loading=lazy }</figure>

Three database commits and one bank call, all within the two second latency target. Now let’s break things.

### The idempotent payment in runnable Python { #s49 data-t=2633 }

Here is the core of the idea as a small runnable Python program, using SQLite. The `pay` function first looks up the key. If the payment already succeeded, it returns “already paid”. Otherwise it records `RECEIVED`, then `SUBMITTED`, committing each time, and only then calls the bank, which deduplicates by key. For testing, it can crash right after the bank call.

```{ .python }
def pay(key, amount, crash_after_bank=False):
    row = db.execute("SELECT state FROM payments WHERE key=?", (key,)).fetchone()
    if row and row[0] == "SUCCEEDED": return "already paid"
    if not row: db.execute("INSERT ... VALUES (?,?,'RECEIVED')", (key, amount)); db.commit()
    db.execute("UPDATE payments SET state='SUBMITTED' WHERE key=?", (key,)); db.commit()
    result = bank_charge(key, amount)      # the bank deduplicates by key
    if crash_after_bank: raise RuntimeError("server crashed!")
    db.execute("UPDATE payments SET state='SUCCEEDED' WHERE key=?", (key,)); db.commit()
    return result

# Output:
# attempt 1: server crashed!          state after crash: SUBMITTED
# attempt 2 (retry): approved          attempt 3 (retry): already paid
# bank charges: {'k-77': 120}          ← exactly one charge
```

And here is the real output. Attempt one crashes after the bank charged the card. The stored state is `SUBMITTED`. Attempt two, the retry, calls the bank again with the same key, and the bank, recognizing the key, does not charge again. Attempt three finds `SUCCEEDED`, and returns “already paid”. The bank’s records show exactly one charge of 120. Three attempts, one charge.

### Step 4a: Server crashes before calling the bank { #s50 data-t=2690 }

Step four: crashes. Case A: server one crashes after recording `RECEIVED`, but before calling the bank. The app times out, and retries, with the same idempotency key. The load balancer sends the retry to server two. Server two finds key k77 already exists, in the `RECEIVED` state, never submitted.

<figure markdown="span">![A crash before the charge. Server 1 saves payment k-77 as received, and crashes. The app tries again with the same key, and reaches server 2. It sees that the payment was received but never submitted, so it is safe to continue. The customer is charged once.](../../assets/fig/13-50.webp){ width=1280 height=503 loading=lazy }</figure>

So the bank was definitely never called, and it is safe to continue: it submits the payment, the bank approves, and the customer is charged exactly once. The idempotency key turned a dangerous retry into a safe continuation.

### Step 4b: Server crashes after calling the bank { #s51 data-t=2731 }

Case B, the dangerous one from our opening story. Server one marks the payment `SUBMITTED`, calls the bank, which charges the card, and then crashes before saving the answer. The retry reaches server two, which finds the payment in the `SUBMITTED` state: outcome unknown. It must not simply charge again.

<figure markdown="span">![A crash after the charge. Server 1 saves k-77 as submitted, asks the bank to charge, and crashes before it saves the answer. The retry reaches server 2, which sees that the result is unknown. It asks the bank, and hears that the payment is already approved. It saves succeeded, and there is no second charge.](../../assets/fig/13-51.webp){ width=1280 height=496 loading=lazy }</figure>

Instead, it asks the bank for the status of payment p9, or resends the charge with the same bank idempotency key, which the bank deduplicates. The bank says “already approved”. Server two records `SUCCEEDED`, and replies “paid”. One charge. The customer from the opening story is safe.

### Step 5: The reconciler: nothing stays unknown { #s52 data-t=2777 }

Step five. What if the customer never retries, perhaps they closed the app? Then a payment could stay in `SUBMITTED` forever. So a reconciliation job runs every minute, finding payments stuck in `SUBMITTED` for more than 30 seconds. For each one, it asks the bank for the outcome, and moves the payment to `SUCCEEDED` or `FAILED`, notifying the customer and the landlord.

<figure markdown="span">![Every minute, a reconciliation job looks in the payments database for payments that have been submitted for more than 30 seconds. It asks the bank for their status, marks them as succeeded or failed, and tells the customer.](../../assets/fig/13-52.webp){ width=1280 height=489 loading=lazy }</figure>

Every night, a bigger reconciliation compares the full day’s records with the bank’s settlement report, and flags any mismatch for humans. This is how real payment systems work: they assume failures will create uncertainty, and they systematically eliminate it. Reconciliation is the safety net under every other safety net.

### Step 6: Database primary fails { #s53 data-t=2827 }

Step six: a whole zone loses power, taking the database primary and three API servers with it. Within about 15 seconds, health checks remove zone A’s servers from the load balancer. The database fails over to the synchronous standby in about 30 to 60 seconds, and because replication was synchronous, no committed payment is lost.

<div class="slide sums"><p class="soft">Zone A loses power: primary DB + 3 API servers gone</p><p>Load balancer: health checks remove zone A servers in ≈ 15 s</p><p>DB failover to the synchronous standby: ≈ 30-60 s; RPO = 0 (sync)</p><p>During failover: writes fail → API returns 503 + Retry-After; apps retry with the same key</p><p class="key">Zone B now serves everything: 3 servers must handle 100% → sized for it (N+1)</p><p class="key">Cost: ≈ 1 minute of failed attempts out of a 22-minute budget — no lost or double payments</p></div>

During the failover, writes fail, so the API returns 503 with a `Retry-After` header, and apps retry later with the same idempotency key. Zone B’s three servers now carry all the traffic, which is why each zone was sized to handle the full load alone: the N + 1 rule.

The total cost: about one minute of failed attempts, consuming a small part of the monthly error budget. And no payment was lost or doubled.

### Step 7: The bank becomes slow { #s54 data-t=2886 }

Step seven: the bank becomes slow. Each call has a three second timeout, and a circuit breaker per bank connection, from [Chapter 12](../ch12/index.md). A timeout after submitting leaves the payment in the `SUBMITTED` state, which the reconciler will resolve. It is never counted as failed, and never retried blindly.

<figure markdown="span">![The bank is slow. Between the payment API and the bank there is a timeout of 3 seconds and a circuit breaker. The customer reads: payments are delayed, we will confirm shortly. The open payments are checked later.](../../assets/fig/13-54.webp){ width=1280 height=375 loading=lazy }</figure>

If the breaker opens, new payments are accepted and recorded as `RECEIVED`, and the customer sees an honest message: “Payments are delayed. We will confirm shortly.” When the bank recovers, they are submitted. This is graceful degradation for payments: we do not pretend to succeed, and we do not throw errors at everyone. We record intent durably, and complete it when we can.

### Step 8: Region disaster and the DR plan { #s55 data-t=2936 }

Step eight: a regional disaster. Our plan is a warm standby region at a quarter capacity, receiving asynchronous replication about one second behind. So a regional failover could lose about one second of payment records.

<div class="slide"><table><thead><tr><th scope="col">Item</th><th scope="col">Choice</th><th scope="col">Result</th></tr></thead><tbody><tr><td>Strategy</td><td>Warm standby region, 25% capacity</td><td>Moderate cost</td></tr><tr><td>Replication to region 2</td><td>Asynchronous (≈ 1 s lag)</td><td>Cross-region RPO ≈ 1 s</td></tr><tr><td>Lost-in-flight payments</td><td>Reconciler compares with the bank’s records</td><td>Recovered, not lost</td></tr><tr><td>Failover</td><td>Runbook + automation, practiced quarterly</td><td>RTO ≈ 10-15 min</td></tr></tbody></table></div>

But here, the reconciler saves us again: any payment the bank processed during that last second exists in the bank’s records, and the nightly reconciliation finds and restores it. So even the cross-region RPO is effectively covered for payments. Failover follows a written runbook, mostly automated, and is practiced every quarter, achieving roughly 10 to 15 minutes, within the requirement.

### Step 9: The game-day plan { #s56 data-t=2983 }

Step nine: prove it. The team writes a game day plan, starting in staging. Kill an API server during traffic, expecting no failed payments beyond those that retried. Freeze the database primary for 60 seconds, expecting failover under a minute and no lost commits.

<div class="slide"><table><thead><tr><th scope="col">Experiment</th><th scope="col">Hypothesis</th><th scope="col">Watch</th></tr></thead><tbody><tr><td>Kill 1 API server mid-traffic</td><td>No failed payments beyond retried ones</td><td>Success rate, duplicates = 0</td></tr><tr><td>Freeze the DB primary 60 s</td><td>Failover &lt; 60 s; no lost commits</td><td>Write errors, RPO</td></tr><tr><td>Make the bank sandbox 10 s slow</td><td>Breaker opens; reconciler resolves</td><td>Stuck SUBMITTED count</td></tr><tr><td>Fail over to region 2 (staging)</td><td>RTO &lt; 15 min</td><td>Time to first success</td></tr></tbody></table></div>

Make the bank’s test environment ten seconds slow, expecting the breaker to open and the reconciler to clear every stuck payment. And fail over to the second region, timing it. Each experiment has a hypothesis and a metric. Most game days uncover at least one surprise. Finding it in an exercise is the whole point.

### Step 10: The error budget in practice { #s57 data-t=3029 }

Finally, step ten: the error budget in practice. 99.95% over 30 days gives a budget of about 21.6 minutes. This month, the zone failover drill cost about one minute of failed writes. Two bad deployments were caught early by canary releases, costing about two minutes together.

<div class="slide sums"><p class="soft">SLO 99.95% over 30 days → budget = 0.0005 × 43,200 min ≈ 21.6 min</p><p>Zone failover drill: ≈ 1 min of failed writes</p><p>Two bad deploys caught by canary: ≈ 2 min total</p><p>Bank slowness (degraded, not failed): 0 min</p><p class="key">Spent ≈ 3 min of 21.6 → 86% left → keep shipping</p></div>

The bank’s slow period cost nothing, because payments were degraded, accepted and confirmed later, rather than failed. So about three minutes are spent, and 86% of the budget remains. The team keeps shipping at full speed. The numbers, not opinions, make the decision. That completes our fault-tolerant payment system.
