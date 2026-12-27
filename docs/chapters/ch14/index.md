---
title: "14. Concurrency and distributed coordination"
description: "Chapter 14 of System Design: From Zero to Advanced."
chapter: 14
---

# 14. Concurrency and distributed coordination

{{chapter_header}}

Computers are fast because they do many things at the same time. But when many things happen at once, they can step on each other. In this chapter, we learn why that happens, and the tools that keep shared data correct, from a simple [lock](../../glossary.md#lock){.term} on one machine, all the way to [consensus](../../glossary.md#consensus){.term} between many machines.
{ .lead }

### Two customers, one lamp { #s1 data-t=29 }

An online shop has exactly one lamp left. Ada clicks “Buy”. Two milliseconds later, Bruno clicks “Buy”. Their requests land on two different servers, running at the same time. Server one asks the database: “Is there stock?” “Yes, one.” Server two asks the same question at almost the same moment. “Yes, one.”

<figure markdown="span">![Ada clicks Buy at 10:00:00.000, through server 1. Bruno clicks Buy 2 ms later, through server 2. Both servers ask the database if there is stock, and both hear yes. But there is only one lamp.](../../assets/fig/14-01.webp){ width=1280 height=516 loading=lazy }</figure>

Both servers take payment, both subtract one, and both send a confirmation email. The shop has sold two lamps, but owns one. The stock now says minus one. Someone will get an apology instead of a lamp. Nothing crashed. Every line of code was correct on its own. The bug lives in the timing between them.

This is a [race condition](../../glossary.md#race-condition){.term}, and by the end of this chapter, you will know how to design a booking system where this can never happen.

## By the end of this chapter you can

- Explain concurrency, parallelism, and race conditions, in plain language.
- Use locks, [atomic](../../glossary.md#atomic){.term} operations, and database transactions correctly, and avoid the classic trap called deadlock.
- Choose between pessimistic and [optimistic concurrency](../../glossary.md#optimistic){.term} control: lock first, or check later.
- Explain distributed locks, leases, and [fencing tokens](../../glossary.md#fencing-token){.term}, which coordinate many machines.
- Describe [leader election](../../glossary.md#leader-election){.term}, and how the Raft consensus algorithm lets machines agree.

The worked example designs a concert ticket system that never sells the same seat twice.

### Words you will meet in this chapter { #s3 data-t=139 }

A few words before we start. A thread is a worker inside one program, and threads share memory. A race condition is a bug where the result depends on unlucky timing between workers. A lock, or mutex, lets only one worker at a time into a piece of code.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Thread</td><td>A worker inside one program; threads share memory</td></tr><tr><td>Race condition</td><td>The result depends on unlucky timing between workers</td></tr><tr><td>Lock (mutex)</td><td>Only one worker at a time may enter</td></tr><tr><td>Atomic</td><td>All at once or not at all — nobody sees the middle</td></tr><tr><td>Lease</td><td>A lock that expires unless renewed</td></tr><tr><td>Consensus</td><td>Several machines agreeing on one value</td></tr></tbody></table></div>

Atomic means all at once or not at all: nobody can see the middle. A lease is a lock that expires unless it is renewed. And consensus means several machines agreeing on one value. Don’t worry about memorizing these now; each gets a full explanation with pictures.

{{lessons}}
