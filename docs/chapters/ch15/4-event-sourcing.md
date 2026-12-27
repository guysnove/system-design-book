---
title: "Event sourcing"
description: "Chapter 15, lesson 4 of System Design: From Zero to Advanced."
chapter: 15
lesson: 4
---

# Event sourcing

{{where}}

### Event sourcing: store what happened, not just the result { #s27 data-t=1413 }

Now, back to our upset wallet customer. The traditional way stores the current state: Ada’s balance is 120. Every change overwrites it, so history is lost with each update. Querying the present is simple, but explaining the past is impossible. Event sourcing flips this.

<div class="slide sides"><div><b>Traditional (state-oriented)</b><small>Store the current state; overwrite on change</small><ul><li>accounts: ada → balance 120</li><li>History is lost on every UPDATE</li><li>Simple to query the present</li></ul></div><div><b>Event sourcing</b><small>Store every change as an event; never overwrite</small><ul><li>Opened · Deposited 100 · Withdrawn 30 · Deposited 50</li><li>Current state = replay of the events</li><li>History is complete and permanent</li></ul></div></div>

Instead of storing the result, we store every change as an event, in an append-only log that is never overwritten: account opened, deposited 100, withdrawn 30, deposited 50. The current state is computed by replaying the events, in order. This is exactly how a bank statement, or an accountant’s ledger, has worked for centuries. The balance is derived. The ledger is the truth.

### Event sourcing in Python (runnable) { #s28 data-t=1465 }

Here is event sourcing in a tiny runnable program. The event store is just a list we only ever append to. Each event gets a sequence number. The `balance` function replays the events in order: deposits add, withdrawals subtract. And the real output. Four events: opened, deposited 100, withdrawn 30, deposited 50. The balance now is 120.

```{ .python }
events = []                                    # append-only event store
def append(type_, **data): events.append(dict(seq=len(events)+1, type=type_, **data))
def balance(account, upto=None):               # state = replay of events
    b = 0
    for e in events[:upto]:
        if e["type"] == "Deposited": b += e["amount"]
        if e["type"] == "Withdrawn": b -= e["amount"]
    return b

# Output:
# {'seq': 1, 'type': 'AccountOpened', 'account': 'ada'}
# {'seq': 2, 'type': 'Deposited', 'account': 'ada', 'amount': 100}
# {'seq': 3, 'type': 'Withdrawn', 'account': 'ada', 'amount': 30}
# {'seq': 4, 'type': 'Deposited', 'account': 'ada', 'amount': 50}
# balance now: 120          balance after event #3 (time travel): 70
```

But look at the last line: we can also ask “What was the balance after event 3?” The answer is 70. That is time travel: we can reconstruct the state at any moment in history, just by replaying fewer events. The customer support engineer from our story could now answer: the balance was 70 after a withdrawal of 30, and then 50 was deposited.

### What an event store looks like { #s29 data-t=1521 }

In a real system, an event store can be a normal database table. Each row is one event. The stream ID groups the events of one thing, such as Ada’s account. The version numbers the events within that stream: 1, 2, 3.

<div class="slide wide"><table><thead><tr><th scope="col">stream_id</th><th scope="col">version</th><th scope="col">type</th><th scope="col">data</th><th scope="col">recorded_at</th></tr></thead><tbody><tr><td>account-ada</td><td>1</td><td>AccountOpened</td><td>{owner: 'Ada'}</td><td>2026-03-01 09:00</td></tr><tr><td>account-ada</td><td>2</td><td>Deposited</td><td>{amount: 100}</td><td>2026-03-01 09:05</td></tr><tr><td>account-ada</td><td>3</td><td>Withdrawn</td><td>{amount: 30}</td><td>2026-03-02 18:40</td></tr><tr><td>account-bob</td><td>1</td><td>AccountOpened</td><td>{owner: 'Bob'}</td><td>2026-03-02 19:00</td></tr></tbody></table></div>

A unique constraint on `stream_id` plus `version` is the secret ingredient: if two writers try to append version 4 to the same stream at the same time, only one succeeds. That is the [optimistic concurrency](../../glossary.md#optimistic){.term} from [Chapter 14](../ch14/index.md), built into the table. Specialized databases like EventStoreDB exist, but many teams simply use PostgreSQL this way.

### What event sourcing gives you { #s30 data-t=1568 }

What does event sourcing give you? A complete audit trail: when a regulator asks to see every change to an account, and who made it, the answer already exists. And time travel: the state at any past moment. You can fix bugs retroactively. If interest was miscalculated for months, you fix the code, replay the events, and rebuild correct balances.

<div class="slide"><table><thead><tr><th scope="col">Benefit</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Complete audit trail</td><td>Regulators: ‘show every change to this account and who made it’</td></tr><tr><td>Time travel</td><td>‘What did the balance look like on 1 March at 09:00?’</td></tr><tr><td>Fix bugs retroactively</td><td>Interest was miscalculated → fix code, replay events, rebuild state</td></tr><tr><td>New views from old data</td><td>Build a ‘monthly spending’ report today, from 5 years of events</td></tr><tr><td>Natural event stream</td><td>Publish events to other services (event-driven)</td></tr></tbody></table></div>

You can build new views from old data: a monthly spending report created today can include five years of history, because nothing was thrown away. And the events are a natural stream to publish to other services, connecting event sourcing with event-driven architecture.

### What event sourcing costs you { #s31 data-t=1616 }

And what does it cost? First, replaying millions of events for every request would be slow. The fix is snapshots: every thousand events or so, save the computed state, then replay only the events after the latest snapshot. Second, querying is hard. Which accounts have more than a thousand dollars? The event log cannot answer that efficiently.

<div class="slide"><ol><li>Replaying millions of events is slow → snapshots (save state every N events)</li><li>Querying is hard: ‘all accounts with balance &gt; $1,000?’ → needs read models (CQRS)</li><li>Events are forever: changing their shape needs versioning (‘upcasting’)</li><li>Deleting personal data (GDPR) needs care: e.g. encrypt per user, delete the key</li><li>A new way of thinking for the whole team</li></ol></div>

We need separate read models, which leads directly to CQRS. Third, events are usually kept for a very long time, so changing their shape needs versioning. Old events are converted when read, a technique called upcasting. Fourth, privacy laws like GDPR give people the right to have personal data erased, but events are normally never changed. Keeping every event forever is a choice, not a rule: some systems archive or remove old events once a snapshot replaces them, when the law and the business allow it.

A common solution is to encrypt each user’s personal data with their own key, and delete the key, which makes the data unreadable. And finally, event sourcing is a new way of thinking for the whole team. It is powerful for ledgers, orders, and anything needing an audit trail. It is overkill for a blog or a settings page.

### Snapshots in numbers { #s32 data-t=1692 }

Let’s put numbers on snapshots. A very busy account might have 200,000 events. Replaying each takes about half a microsecond, so a full replay takes 100 milliseconds, for every single command. Too slow. With a snapshot every 1,000 events, we load the latest snapshot, plus at most 999 newer events.

<div class="slide sums"><p class="soft">A busy account has 200,000 events; replay ≈ 0.5 µs each</p><p>Full replay: 200,000 × 0.5 µs = 100 ms per command — too slow</p><p>Snapshot every 1,000 events → load snapshot + ≤ 999 events</p><p class="key">≤ 1,000 × 0.5 µs ≈ 0.5 ms + 1 read ≈ 2 ms per command</p></div>

That is about half a millisecond of replay, and around 2 milliseconds per command including the reads. Snapshots are just a cache of computed state, and like any cache, they can be thrown away and rebuilt from the events.

### Quick check

{{ask 15/4}}
