---
title: "Transactions and concurrency control"
description: "Chapter 14, lesson 3 of System Design: From Zero to Advanced."
chapter: 14
lesson: 3
---

# Transactions and concurrency control

{{where}}

## Transactions

### Transactions and isolation levels { #s20 data-t=1002 }

In [Chapter 6](../ch06/index.md), we met transactions: groups of changes that succeed or fail together. The I in acid stands for isolation: how much concurrent transactions can see of each other. Databases offer levels. Read committed, the default in PostgreSQL, only promises you will never read data another transaction has not committed yet. It still allows our lost update race.

<div class="slide"><table><thead><tr><th scope="col">Isolation level</th><th scope="col">Prevents</th><th scope="col">Still allows</th></tr></thead><tbody><tr><td>Read committed (common default)</td><td>Reading uncommitted ‘dirty’ data</td><td>Lost updates, changing reads</td></tr><tr><td>Repeatable read / snapshot</td><td>Data changing between your reads</td><td>Some write anomalies (write skew)</td></tr><tr><td>Serializable</td><td>All anomalies: as if run one at a time</td><td>Nothing — but slower, more retries</td></tr></tbody></table></div>

Repeatable read, or snapshot isolation, gives each transaction a consistent snapshot, so data does not change between your reads. It prevents more problems, but still allows a subtle one called write skew. Serializable is the strongest: the database guarantees the result is as if transactions ran one at a time.

It prevents everything, but it is slower, and transactions are aborted more often and must be retried. The lesson: a transaction alone does not automatically prevent races. You must know your isolation level, or use explicit locks or conditional updates.

### Write skew: a sneaky anomaly { #s21 data-t=1076 }

Here is the classic example of write skew. A hospital rule says at least one doctor must be on call. Tonight, Alice and Bob are both on call. Both feel unwell, and at the same moment, each asks to go off call. Alice’s transaction counts doctors on call: two, so removing Alice is fine.

<div class="slide sides"><div><b>Rule: at least one doctor on call</b><ul><li>Alice and Bob are both on call tonight</li><li>Each feels unwell and asks to go off call at the same moment</li></ul></div><div><b>What happens under snapshot isolation</b><ul><li>Alice’s transaction: ‘2 on call → OK, remove Alice’</li><li>Bob’s transaction: ‘2 on call → OK, remove Bob’ → nobody on call!</li></ul></div></div>

Bob’s transaction, running at the same time on its own snapshot, also counts two, and removes Bob. Each transaction changed a different row, so nothing looks like a conflict. But together they broke the rule: nobody is on call. The fixes are serializable isolation, or explicitly locking the rows you read with select for update.

## Concurrency control

### Pessimistic vs optimistic concurrency { #s22 data-t=1127 }

Now the big choice: pessimistic or optimistic concurrency control. Pessimistic means lock first. You assume someone will probably interfere, so you lock the row as you read it, with select for update. Others wait until you commit. This is best when conflicts are frequent, like many people fighting for the same few seats. The risk is waiting and deadlocks.

<div class="slide sides"><div><b>Pessimistic: lock first</b><small>‘Someone will probably interfere’</small><ul><li>SELECT … FOR UPDATE locks the row</li><li>Others wait until you commit</li><li>Best when conflicts are frequent</li><li>Risk: waiting, deadlocks</li></ul></div><div><b>Optimistic: check at the end</b><small>‘Conflicts are rare’</small><ul><li>Read freely, remember a version number</li><li>Write only if the version is unchanged</li><li>Best when conflicts are rare</li><li>Cost: retry when a conflict happens</li></ul></div></div>

Optimistic means check at the end. You assume conflicts are rare, so you read freely, remembering a version number, and when you write, you say: only if the version is still the one I read. If someone changed it, your write fails, and you re-read and retry.

This is best when conflicts are rare, like two people editing the same profile, which almost never happens. It is like editing a shared document that warns you: this page changed since you opened it.

### Optimistic locking with a version column (runnable) { #s23 data-t=1188 }

Here is optimistic locking with a version column, from a small runnable program using SQLite. Every row has a version number. The update sets the new stock, adds one to the version, but only where the version is still the one I read. The real output: Ada and Bruno both read stock one, version 7.

```{ .sql }
UPDATE items SET stock = ?, version = version + 1
WHERE id = 1 AND version = ?        -- the version I read

# Output:
# Ada and Bruno both read: (1, 7)       stock 1, version 7
# Ada: SUCCESS                          version 7 → 8
# Bruno: CONFLICT -> re-read and retry  version is 8, not 7
# Bruno re-reads: (0, 8) -> sold out, no purchase
```

Ada writes first: her update matches version 7, succeeds, and the version becomes eight. Bruno’s update says where version equals seven, but it is now eight, so zero rows are affected: a conflict. Bruno re-reads, sees stock zero, and the shop says sold out. No locks were held, nobody waited, and the lamp was sold exactly once.

### Optimistic concurrency over HTTP: ETags { #s24 data-t=1239 }

Optimistic concurrency also works over HTTP, using ETags. When Ana and Ben both open document seven, the API returns its version as an ETag: v12. Ana saves first, sending if match v12. The version matches, so the save succeeds, and the document becomes v13. Then Ben saves, also with if match v12.

<figure markdown="span">![Two people edit one document. Ana and Ben both load document 7, version v12. Ana saves first, and it becomes v13. Ben tries to save his change to v12, and the API refuses: 412, precondition failed. He must load it again and combine the changes.](../../assets/fig/14-24.webp){ width=1280 height=444 loading=lazy }</figure>

That no longer matches, so the server returns 412, precondition failed. Ben’s app reloads the latest version and helps him merge his changes, instead of silently overwriting Ana’s work. This is how many collaborative web apps and cloud storage APIs avoid lost updates.

### Which one should I use? { #s25 data-t=1292 }

So which should you use? For a simple counter, like stock or likes, an atomic update is simplest. For editing a profile or a document, where conflicts are rare, optimistic locking with a version means nobody ever waits. For very hot items, like concert seats when sales open, conflicts are constant.

<div class="slide"><table><thead><tr><th scope="col">Situation</th><th scope="col">Choice</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Simple counter (stock, likes)</td><td>Atomic update</td><td>One statement, no lock needed</td></tr><tr><td>Editing a profile, a document</td><td>Optimistic (version)</td><td>Conflicts rare; no waiting</td></tr><tr><td>Hot items: concert seats at sale opening</td><td>Pessimistic or atomic</td><td>Constant conflicts → retries would storm</td></tr><tr><td>Across several services</td><td>Saga + idempotency (Ch 12)</td><td>No shared database to lock</td></tr></tbody></table></div>

With optimistic locking, most attempts would fail and retry, creating a storm. Pessimistic locking, or atomic updates, work better. And when the data lives in several services, there is no single database to lock. Then we use the [sagas](../../glossary.md#saga){.term} and idempotency from [Chapter 12](../ch12/index.md).

### Quick check

{{ask 14/3}}
