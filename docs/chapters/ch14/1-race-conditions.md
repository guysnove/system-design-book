---
title: "Race conditions"
description: "Chapter 14, lesson 1 of System Design: From Zero to Advanced."
chapter: 14
lesson: 1
---

# Race conditions

{{where}}

## Foundations

### Concurrency vs parallelism { #s4 data-t=181 }

Two words first. Concurrency means dealing with many things at once. Picture one cook preparing three dishes: chop vegetables for one, stir another, check the oven for the third. Only one action happens at any instant, but all three dishes are in progress. That is concurrency: tasks overlapping in time, taking turns. Parallelism means doing many things at the same instant.

<div class="slide sides"><div><b>Concurrency</b><small>Dealing with many things at once</small><ul><li>One cook, three dishes: chop, stir, check oven</li><li>Tasks overlap in time, take turns</li><li>About structure: many tasks in progress</li></ul></div><div><b>Parallelism</b><small>Doing many things at the same instant</small><ul><li>Three cooks, three dishes, all working</li><li>Needs several CPU cores or machines</li><li>About execution: truly simultaneous</li></ul></div></div>

Now there are three cooks, each working on a dish at the same moment. That needs several processor cores, or several machines. A web server handling thousands of requests is concurrent. If it has many cores, it is also parallel. Either way, the same danger appears whenever tasks share something, like a single lamp in stock.

### Why do systems work concurrently at all? { #s5 data-t=236 }

Why do systems work concurrently at all? First, because most of a request’s time is spent waiting: for the database, the network, or the disk. Often 95% of the time. While one request waits, another can use the processor. Doing one thing at a time would waste the machine. Second, because many users arrive at once.

<div class="slide sides"><div><b>Waiting is most of the time</b><ul><li>A request spends ~95% of its time waiting: database, network, disk</li><li>While one waits, another can use the CPU</li></ul></div><div><b>Many users at once</b><ul><li>10,000 users don’t queue politely one after another</li><li>Serving them one by one would take hours</li></ul></div><div><b>Many cores, many machines</b><ul><li>A modern server has 32–128 cores</li><li>Scaling out (Ch 8) means many machines in parallel</li></ul></div></div>

10,000 users do not politely queue one after another. Serving them one by one would take hours. And third, because hardware is parallel. A modern server has dozens of cores, and scaling out, from [Chapter 8](../ch08/index.md), means many machines working at the same time. So concurrency is not optional.

It is how every real system works, and that is why we must learn to make it safe.

### Where concurrency comes from in a system { #s6 data-t=290 }

Where does concurrency appear in a system? Inside one program, there can be many threads, which are like workers inside one process. Threads share the same memory, so two of them can read and change the same variable at the same time. Across a system, there are many processes on many servers, as we saw with [horizontal scaling](../../glossary.md#scaling){.term}.

<figure markdown="span">![Picture: Where concurrency comes from in a system. It shows: Threads in one process; Shared variable; stock; share memory; Whenever two workers share data that changes, coordination is neede:; Many processes / servers; Shared database row; share a database; stock = 1](../../assets/fig/14-06.webp){ width=1280 height=481 loading=lazy }</figure>

They do not share memory, but they share the database, the [cache](../../glossary.md#cache){.term}, and files. The rule is simple: whenever two workers share data that changes, we need coordination. If data never changes, or nothing is shared, there is no problem. That is why stateless servers and immutable data are so popular.

## Race conditions

### A race condition, step by step { #s7 data-t=338 }

Let’s slow the race down. Request A reads the stock: one. Before A writes anything, request B also reads the stock: one. Each one decides independently: one is more than zero, so sell. Each computes one minus one, zero. A writes zero. B writes zero. The database says zero, as if one lamp were sold, but two customers were charged.

<figure markdown="span">![Picture: A race condition, step by step. It shows: read stock › 1; sell! compute; 1› 0, sell!; write stock = 0; two lamps sold, stock 0: one sale vanished](../../assets/fig/14-07.webp){ width=1280 height=477 loading=lazy }</figure>

One sale simply vanished. This is called a lost update. The pattern behind it is called check then act: we check a condition, then act on it, but the world changed between the check and the act.

### Race conditions in the wild { #s8 data-t=383 }

Race conditions appear everywhere. Two withdrawals from one bank account both see 100 dollars, and both withdraw 80, leaving minus 60. Two people sign up with the same username at the same moment: both checks say available, and the system creates duplicate accounts. A like counter updated by many servers: two read 41 and both write 42, so one like is lost.

<div class="slide"><table><thead><tr><th scope="col">Situation</th><th scope="col">What goes wrong</th></tr></thead><tbody><tr><td>Two withdrawals from one bank account</td><td>Both see $100, both withdraw $80 → balance -$60</td></tr><tr><td>Two users pick the same username</td><td>Both checks say ‘available’ → duplicate accounts</td></tr><tr><td>Like counter updated by many servers</td><td>Read 41, write 42 · read 41, write 42 → one like lost</td></tr><tr><td>Coupon ‘one use per customer’</td><td>Two fast clicks → used twice</td></tr><tr><td>Cache refill after expiry (Ch 7)</td><td>1,000 requests all rebuild the same value</td></tr></tbody></table></div>

A one use per customer coupon is used twice by two fast clicks. And when a popular cache entry expires, a thousand requests all rebuild it at once, the [stampede](../../glossary.md#stampede){.term} from [Chapter 7](../ch07/index.md). Each has the same shape: check, then act, with a gap in between.

### Seeing it happen (runnable) Python { #s9 data-t=434 }

Here is the race in a tiny Python program. The buy function checks the stock, does some other work, which we imitate with a 10-millisecond sleep, and then subtracts one and records the sale. Two threads call buy at the same time, for Ada and for Bruno.

```{ .python }
stock = 1; sold = []
def buy(name):
    global stock
    if stock > 0:              # 1. check
        time.sleep(0.01)       #    (other work: payment, logging...)
        stock -= 1             # 2. act
        sold.append(name)

# two threads call buy('Ada') and buy('Bruno') at the same time

# Output:
# WITHOUT lock -> sold to: ['Ada', 'Bruno'] stock: -1
```

And here is the real output: both Ada and Bruno bought the lamp, and the stock is minus one. Both threads passed the check before either one acted. In real systems, the gap between check and act is often tiny, so the bug appears rarely: once in a million requests. That makes race conditions some of the hardest bugs to find.

They pass every test, and then appear on the busiest day of the year.

### Critical sections and atomicity { #s10 data-t=484 }

Two key words. A critical section is a piece of code that touches shared data and must not be interleaved with another worker doing the same thing. In our example, the check and the subtraction together are the critical section. Atomic means something happens completely, or not at all, and nobody can observe the middle.

<div class="slide"><ol><li>Critical section: code that touches shared data and must not be interleaved</li><li>Atomic: happens completely, or not at all — nobody sees the middle</li><li>Goal: make check + act ONE atomic step</li><li>Tools: locks · atomic operations · transactions · conditional writes</li></ol></div>

The word comes from the Greek for indivisible. So our goal is to make check and act one atomic step. We have four families of tools: locks, atomic operations, database transactions, and conditional writes. We will look at each, starting with the simplest: the lock.

### Quick check

{{ask 14/1}}
