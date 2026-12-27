---
title: "Worked example: a digital wallet"
description: "Chapter 15, lesson 7 of System Design: From Zero to Advanced."
chapter: 15
lesson: 7
---

# Worked example: a digital wallet

{{where}}

### The task: a digital wallet that explains every cent: requirements { #s45 data-t=2343 }

This chapter’s worked example: a digital wallet that can explain every cent. Requirements: show the balance and recent transactions instantly, which suggests a read model. Never lose or alter a transaction, with a full audit trail, which suggests event sourcing for the ledger. No overdrafts, so the balance must never go below zero, enforced on the command side.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Implication</th></tr></thead><tbody><tr><td>Show balance and recent transactions instantly</td><td>Fast reads: read model</td></tr><tr><td>Never lose or alter a transaction; full audit</td><td>Event sourcing for the ledger</td></tr><tr><td>No overdrafts: balance must never go below 0</td><td>Rules enforced on the command side</td></tr><tr><td>Notify, detect fraud, report monthly spending</td><td>Event-driven consumers</td></tr><tr><td>Business rules tested without infrastructure</td><td>Hexagonal core</td></tr></tbody></table></div>

Notifications, fraud detection, and monthly spending reports, which suggests event-driven consumers. And business rules that can be tested without databases or networks, which suggests a hexagonal core. Notice how each requirement points to a pattern. That is how pattern choices should be made: from requirements, not fashion.

### Step 1: The architecture { #s46 data-t=2395 }

Step one: the architecture. The wallet app talks to an API. Commands, like deposit or withdraw, go to the wallet core, built hexagonally: pure business rules, with the event store plugged in through a port. The core appends events to the event store, the append-only ledger.

<figure markdown="span">![The wallet system. The wallet app talks to the API. Commands go to the wallet core, which has only rules, and adds events to an event store that can only grow. Those events go to a topic with three readers: fraud detection, notifications, and projectors that update the read models. Queries from the API go to the read models.](../../assets/fig/15-46.webp){ width=1280 height=542 loading=lazy }</figure>

New events are published on a `wallet-events` topic, using the [outbox pattern](../../glossary.md#outbox){.term} from [Chapter 9](../ch09/index.md), so none are lost. Projectors build read models: the current balance, the transaction history, and monthly spending. Queries from the app read only these: CQRS. And other services subscribe to the same events: fraud detection, and notifications.

Adding a new feature, like a savings goal tracker, means adding one more subscriber. Four patterns, each in its place: hexagonal, event sourcing, CQRS, and event-driven.

### Step 2: A withdrawal, end to end { #s47 data-t=2457 }

Step two: a withdrawal, end to end. The app sends “withdraw 30 dollars”, with an idempotency key. The core loads Ada’s events, starting from the latest snapshot, and computes the balance: 150. It checks the rule: 150 minus 30 is not below zero. Allowed. It appends a “withdrawn” event, but only if the account’s version is still 41, the version it loaded.

<figure markdown="span">![Withdrawing 30 dollars. The wallet core loads Ada’s events and finds a balance of 150. The rule allows it, because 150 minus 30 is not below zero. It adds a Withdrawn event, only if no one else changed the account in between, and answers: new balance 120. Then the projector updates the balance and history, and Ada gets the message: you sent 30 dollars.](../../assets/fig/15-47.webp){ width=1280 height=496 loading=lazy }</figure>

That is optimistic concurrency from [Chapter 14](../ch14/index.md): if two withdrawals race, only one append succeeds, and the other is retried with fresh data, so the no-overdraft rule can never be bypassed. The app gets the new balance right in the response, avoiding the lag problem.

Then, asynchronously, the projector updates the balance and history read models, and notifications sends “You sent 30 dollars.” The command was fast, and everything else happened in the background.

### Testing the wallet core: no database needed { #s48 data-t=2522 }

Here is how the team tests the wallet core, without any database. The first test creates the core with an in-memory event store, deposits 100, and checks that withdrawing 130 raises an “insufficient funds” error, and that no event was appended. The second test checks the race from [Chapter 14](../ch14/index.md): two withdrawals of 80 from 100, both loaded at version 2.

```{ .python }
def test_no_overdraft():
    w = WalletCore(store=InMemoryEventStore())
    w.handle(Deposit('ada', 100))
    with pytest.raises(InsufficientFunds):
        w.handle(Withdraw('ada', 130))
    assert w.events('ada')[-1].type == 'Deposited'   # nothing appended

def test_concurrent_withdrawals_cannot_overdraw():
    # two withdrawals of 80 from 100, both loaded at version 2
    # first append succeeds, second hits a version conflict, retries,
    # sees balance 20 → InsufficientFunds
    ...
```

The first append succeeds; the second hits a version conflict, retries with fresh data, sees 20, and is refused. These tests run in milliseconds, and they protect the most important rule in the whole wallet.

### Step 3: Answering the angry customer { #s49 data-t=2567 }

Step three: back to our angry customer. The support engineer now opens the event history. Event 40: Monday evening, a salary deposit of 150. Event 41: 30 dollars at the cinema, from the customer’s iPhone. Event 42: Tuesday morning, 50 dollars transferred to someone called Sam, from a new Android device.

<div class="slide wide"><table><thead><tr><th scope="col">#</th><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Balance after</th></tr></thead><tbody><tr><td>40</td><td>Mon 18:02</td><td>Deposited $150 (salary transfer)</td><td>$150</td></tr><tr><td>41</td><td>Mon 21:47</td><td>Withdrawn $30 (cinema, device: iPhone)</td><td>$120</td></tr><tr><td>42</td><td>Tue 08:15</td><td>Withdrawn $50 (transfer to ‘Sam’, device: new Android)</td><td>$70</td></tr><tr><td>→</td><td></td><td>Fraud service flagged #42: new device + new payee</td><td></td></tr></tbody></table></div>

And the fraud service, reading the same events, had already flagged event 42: a new device and a new payee. The customer did not make that transfer. The engineer can explain every cent, freeze the account, and start a refund, which is recorded, of course, as a new event, never by editing history. The ledger is the story of the account.

### Step 4: Fixing a bug by replaying events { #s50 data-t=2620 }

Step four shows another superpower. A bug is found: the monthly spending report has counted refunds as spending since March. The team fixes one line in the projector code, and deploys it as a new version. Then they replay all 48 million events into a fresh read model, which takes about 25 minutes, while the old one keeps serving.

<div class="slide sums"><p class="soft">Bug found: monthly report counted refunds as spending since March</p><p>Fix the projector code (1 line), deploy as ‘monthly-v2’</p><p>Replay all 48 million events into a fresh monthly-v2 read model (~25 min)</p><p>Switch queries to monthly-v2, delete monthly-v1</p><p class="key">No customer data was ever wrong at the source — only a view</p></div>

When it is ready, queries switch to the new read model, and the old one is deleted. Nothing at the source was ever wrong. Only a view was wrong, and views can always be rebuilt from events. In a traditional system, the wrong numbers would have overwritten the correct ones months ago.

### Step 4b: Adding a feature without touching the core { #s51 data-t=2666 }

And adding features becomes easy. The product team wants savings goals, like “save 500 dollars for a holiday”. A new savings goals service subscribes to the wallet events, deposits and withdrawals, and maintains its own goal progress read model.

<figure markdown="span">![A new savings goals service subscribes to the wallet events, deposits and withdrawals, and keeps the progress toward each goal. It also reads 2 years of old events, so every user sees real progress on the first day.](../../assets/fig/15-51.webp){ width=1280 height=492 loading=lazy }</figure>

Because the events go back two years, the new service replays them on its first day, so every user immediately sees real progress, not a goal starting from zero. The wallet core was not changed at all. That is the payoff of events as the source of truth.

### Step 5: Where we did not use these patterns { #s52 data-t=2705 }

Step five is just as important: where we did not use these patterns. The user profile and settings are a plain layered create, read, update, delete service with one table. Nobody needs the history of someone’s favorite color. The support pages are static content on a content delivery network. The admin dashboard simply reads the read models that already exist.

<div class="slide"><p class="intro">Patterns where they pay, simplicity elsewhere:</p><ol><li>User profile and settings: plain layered CRUD + one table</li><li>Support FAQ pages: static content on a CDN</li><li>Admin dashboard: reads the existing read models</li><li>Result: complexity concentrated where money and audit live</li></ol></div>

The result: complexity is concentrated where money and audit live, and everything else stays simple. That is the mark of a mature architecture.

### Step 6: How this architecture can grow { #s53 data-t=2745 }

Finally, step six: how this architecture can grow. If users grow ten times, the event store is sharded by account ID, as in [Chapter 11](../ch11/index.md), and projectors scale per partition. A new regulator report needs only a new projector and a replay, with no change to the core.

<div class="slide"><ol><li>10× users → shard the event store by account id; projectors scale per partition</li><li>New regulator report → new projector + replay, no core change</li><li>Split fraud into its own team and service → it already only reads events</li></ol></div>

And if fraud detection grows into its own team, it can become a separate service easily, because it already communicates only through events. Good patterns make the next change cheap.
