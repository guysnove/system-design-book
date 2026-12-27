---
title: "Unique IDs"
description: "Chapter 26, lesson 3 of System Design: From Zero to Advanced."
chapter: 26
lesson: 3
---

# Unique IDs

{{where}}

### Unique IDs: the options { #s33 data-t=1494 }

Design three: generating unique IDs across many machines, which we touched on in [Chapter 11](../ch11/index.md). The options. A database auto-increment hands out one, two, three: simple, but every server depends on one database, a bottleneck and single point of failure.

<div class="slide"><table><thead><tr><th scope="col">Option</th><th scope="col">How</th><th scope="col">Problem / benefit</th></tr></thead><tbody><tr><td>Database auto-increment</td><td>One DB hands out 1, 2, 3…</td><td>Single bottleneck and point of failure</td></tr><tr><td>UUID v4</td><td>128 random bits</td><td>No coordination · not sortable · large indexes</td></tr><tr><td>Ticket servers / ranges</td><td>Each server reserves a block (1-1,000, …)</td><td>Few coordination calls · gaps</td></tr><tr><td>UUID v7</td><td>Timestamp + random, 128 bits (standard 2024)</td><td>Sortable, no coordination · still 128 bits</td></tr><tr><td>Snowflake-style (64 bits)</td><td>Time + machine ID + sequence</td><td>Sortable, compact, fast · needs machine IDs + sane clocks</td></tr></tbody></table></div>

Random UUIDs, version 4, need no coordination at all, but are not sortable by time, and their randomness spreads inserts across the whole index, hurting database performance. Range allocation lets each server reserve a block of numbers at a time, a thousand, say, so it rarely coordinates.

UUID version 7, standardized in 2024, puts a timestamp first, so it’s sortable, still without coordination, though still 128 bits. And the Snowflake style, published by Twitter in 2010, packs a timestamp, a machine number, and a sequence into 64 bits: sortable, compact, and fast.

### Range allocation, step by step { #s34 data-t=1559 }

Range allocation in detail. Order server one atomically advances a counter in a range table by a thousand, receiving IDs 1 million and one to 1,001,000. Server two does the same, and gets the next thousand. Each server then hands out IDs from memory, with no network calls, until its range runs out.

<figure markdown="span">![Handing out ranges of IDs. Order server 1 takes 1,000 numbers from a range table: 1,000,001 to 1,001,000. Order server 2 takes the next 1,000. Then each server gives out its IDs from memory, without network calls. If a server crashes, its unused numbers are skipped, and it takes a new range when it starts again.](../../assets/fig/26-34.webp){ width=1280 height=389 loading=lazy }</figure>

If a server crashes, the unused IDs in its range are simply skipped, leaving gaps, which is fine unless you need gap-free numbers, like some invoice laws require. On restart, it grabs a fresh range. One database call per thousand IDs removes the bottleneck.

### UUID version 7 (RFC 9562, 2024) { #s35 data-t=1609 }

UUID version 7, standardized in RFC 9562 in 2024, offers another good option. The first 48 bits are Unix time in milliseconds, so values sort by creation time, giving the index-friendly behavior we discussed. A few bits mark the version and variant, and the remaining 74 are random, or a counter plus random, providing uniqueness without any machine numbers or coordination.

<div class="slide"><table><thead><tr><th scope="col">Bits</th><th scope="col">Content</th><th scope="col">Purpose</th></tr></thead><tbody><tr><td>48</td><td>Unix time in milliseconds</td><td>Sortable by creation time</td></tr><tr><td>4+2</td><td>Version (7) and variant</td><td>Standard UUID markers</td></tr><tr><td>74</td><td>Random (or counter + random)</td><td>Uniqueness without coordination</td></tr></tbody></table></div>

It’s 128 bits instead of 64, but many databases have a native UUID type, and libraries generate it in every language. For many new systems, it’s the simplest good default.

### Snowflake-style layout (64 bits) { #s36 data-t=1662 }

Here’s the Snowflake-style layout. The first bit is zero, keeping the number positive. The next 41 bits hold milliseconds since a custom starting date, called the epoch. Ten bits hold a machine number, up to 1,024 machines. And 12 bits hold a [sequence number](../../glossary.md#sequence-number){.term}, counting up to 4,096 IDs within the same millisecond on the same machine.

<figure markdown="span">![The parts of a 64-bit Snowflake ID, from left to right: 1 bit that is always 0; 41 bits for the time in milliseconds; 10 bits for the machine, 0 to 1,023; and 12 bits for a counter, 0 to 4,095 in each millisecond. That is enough for about 69.7 years.](../../assets/fig/26-36.webp){ width=1280 height=325 loading=lazy }</figure>

41 bits of milliseconds last about 69.7 years from the epoch. Because the time comes first, sorting IDs sorts them by creation time.

### Why sortable IDs help databases { #s37 data-t=1706 }

Why does sortability matter so much? Remember the B-tree indexes of [Chapter 6](../ch06/index.md). With random IDs, each insert lands on a random page of the index, so pages must constantly be read from disk and split, and write throughput drops as the table grows.

<div class="slide sides"><div><b>Random IDs (UUID v4)</b><small>Inserts land all over the B-tree</small><ul><li>Every insert touches a random index page</li><li>Pages must be read from disk, split often</li><li>Write throughput drops as the table grows</li></ul></div><div><b>Time-ordered IDs</b><small>Inserts land at the ‘end’ of the index</small><ul><li>Recent pages stay in memory</li><li>Fewer page splits</li><li>Bonus: ORDER BY id ≈ ORDER BY created_at</li></ul></div></div>

With time-ordered IDs, new inserts land near the end of the index, where recent pages are already in memory, with far fewer page splits. And as a bonus, ordering by ID roughly orders by creation time, which makes pagination and time queries easy. A small choice with large performance effects.

### Generating Snowflake-style IDs (runnable) { #s38 data-t=1753 }

Here is the generator, runnable. If we’re still in the same millisecond, increment the sequence; otherwise reset it to zero. If the clock has moved backwards, refuse, rather than risk a duplicate. Then shift the pieces into place: time, machine, and sequence. The real output: machine seven generates two IDs in the same millisecond, differing only in the sequence.

```{ .python }
def next(self, now_ms):
    if now_ms == self.last: self.seq = (self.seq + 1) & 0xFFF      # 4,096 per ms
    else: self.seq = 0
    if now_ms < self.last: raise RuntimeError("clock moved backwards!")
    self.last = now_ms
    return ((now_ms - EPOCH) << 22) | (self.m << 12) | self.seq

# Output:
#   243766237593628672  time=1762185600000  machine=7  seq=0
#   243766237593628673  time=1762185600000  machine=7  seq=1
#   243766237593632768  time=1762185600000  machine=8  seq=0
#   243766237597822976  time=1762185600001  machine=7  seq=0
# sorted by time: True | years until 41 bits run out: 69.7
```

Machine eight, in the same millisecond, produces a different ID because its machine bits differ. And machine seven’s next ID, 1 millisecond later, is larger. The IDs are unique, sorted by time, and fit in a normal 64-bit database column. No network call at all.

### ID generation: a library or a service? { #s39 data-t=1805 }

Should ID generation be a library inside each application, or a central service? A library makes IDs in nanoseconds, with no extra service to operate, but each instance needs a safely assigned machine number.

<div class="slide sides"><div><b>Library inside each app</b><ul><li>No network call: nanoseconds</li><li>No extra service to run</li><li>Needs machine IDs assigned safely</li></ul></div><div><b>Central ID service</b><ul><li>One place to manage machine IDs, epochs</li><li>Network call per ID (or batch)</li><li>Must be highly available — or everything stops</li></ul></div></div>

A central service manages machine numbers and settings in one place, but adds a network call per ID, or per batch, and must be extremely available, because if it stops, every service that creates anything stops too. Most designs prefer the library, with machine numbers assigned through leases.

### Unique IDs: deep dive: what can go wrong { #s40 data-t=1848 }

What can go wrong? If the clock jumps backwards, for example after a time synchronization correction, the generator could repeat old timestamps. It must wait until time catches up, or refuse to generate. If two machines accidentally share a machine number, they produce duplicates, so machine numbers are assigned through a coordination service like etcd, with leases, from [Chapter 14](../ch14/index.md).

<div class="slide"><ol><li>Clock jumps backwards (NTP correction): wait it out, or refuse — never reuse time</li><li>Two machines with the same machine ID → duplicates: assign IDs via a coordination service (Ch 14) or leases</li><li>IDs reveal creation time and rough volume — don’t expose them where that matters</li><li>4,096/ms per machine is a hard ceiling — add machines, or bits</li></ol></div>

Also, these IDs reveal when something was created, and roughly how many were made, so don’t expose them where that’s sensitive; that’s similar to the guessable short links problem. And 4,096 IDs per millisecond per machine is a hard ceiling; beyond it, add machines, or rearrange the bits.

### IDs for humans { #s41 data-t=1904 }

Machine IDs are fine for databases, but not for a customer reading an order number to a support agent. Human-facing IDs should be short, and use an unambiguous alphabet, avoiding zero and capital O, or one and lowercase l. Add a check digit, like credit card numbers have, so typos are detected immediately.

<div class="slide"><p class="intro">Internal ID 243766237593628672 is fine for machines — not for a support call:</p><ol><li>Order numbers: short, unambiguous alphabet (no 0/O, 1/I)</li><li>Add a check digit to catch typos (like credit card numbers)</li><li>Separate public IDs from internal keys (and don’t leak counts)</li><li>Example: ORD-7KQ4-M2XP</li></ol></div>

Keep public IDs separate from internal database keys, so they don’t reveal how many orders you have. A result looks like ORD-7KQ4-M2XP: easy to read over the phone, hard to mistype, and safe to show.

### Quick check

{{ask 26/3}}
