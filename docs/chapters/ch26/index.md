---
title: "26. Designing common infrastructure services"
description: "Chapter 26 of System Design: From Zero to Advanced."
chapter: 26
---

# 26. Designing common infrastructure services

{{chapter_header}}

Almost every product needs the same handful of building blocks: short links, rate limits, [unique IDs](../../glossary.md#unique-id){.term}, notifications, and scheduled jobs. In this chapter, we design five of them, step by step, each with runnable code, using the method you’ll also use in interviews. These designs are small enough to understand completely, and rich enough to use everything you’ve learned.
{ .lead }

### Five problems every product meets { #s1 data-t=36 }

Imagine a growing product team. Marketing wants to share long links in text messages: they need a URL shortener. One customer’s buggy script floods the API with requests: they need a rate limiter. 50 servers create orders at the same time, and need unique IDs without a single bottleneck: they need an ID generator.

<figure markdown="span">![Five needs and the building block for each. To share a long link: a URL shortener. When one client floods the API: a rate limiter. For IDs on 50 servers: a unique ID generator. To say your order shipped: a notification service. To send a reminder tomorrow at 9:00: a job scheduler.](../../assets/fig/26-01.webp){ width=1280 height=546 loading=lazy }</figure>

Users must be told their order shipped, by push, email, or text: a notification service. And thousands of reminders must be sent at exactly the right time, even if servers crash: a job scheduler. Each sounds simple. Each hides traps that have caused real outages.

By the end of this chapter, you will be able to design all five, and explain every trade-off.

## By the end of this chapter you can

- Apply a repeatable design method: requirements, estimates, API, data model, architecture, and deep dives.
- Design a URL shortener, and a rate limiter, with real algorithms and code.
- Generate unique, sortable IDs across many machines.
- Design a reliable notification service, and a distributed job scheduler.
- Identify the failure modes and trade-offs of each design.

Each design has its own page, so you can take them one at a time.

### Words you will meet in this chapter { #s3 data-t=135 }

A few words for this chapter. A redirect is a response telling the browser to go to another address. [Base62](../../glossary.md#base62){.term} means writing numbers with digits, lowercase, and uppercase letters, 62 symbols. A [token bucket](../../glossary.md#token-bucket){.term} is a rate limiting algorithm in which requests spend tokens that refill over time. An epoch is the starting moment from which time is counted.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Redirect</td><td>A response telling the browser ‘go to this other address’</td></tr><tr><td>Base62</td><td>Writing numbers with 0-9, a-z, A-Z (62 symbols)</td></tr><tr><td>Token bucket</td><td>A rate-limit algorithm: requests spend tokens that refill over time</td></tr><tr><td>Epoch</td><td>The starting moment from which time is counted</td></tr><tr><td>Provider</td><td>An outside company that delivers push, email, or SMS</td></tr><tr><td>Lease</td><td>A claim on work that expires unless renewed (Ch 14)</td></tr></tbody></table></div>

A provider is an outside company that delivers push notifications, emails, or text messages. And a [lease](../../glossary.md#lease){.term}, from [Chapter 14](../ch14/index.md), is a claim on work that expires unless it’s renewed.

### The design method we’ll repeat five times { #s4 data-t=179 }

We’ll use the same method for every design. One: requirements, functional and non-functional, as in [Chapter 1](../ch01/index.md). Two: rough estimates, as in [Chapter 4](../ch04/index.md). Three: the API clients will call, as in [Chapter 5](../ch05/index.md). Four: the data model, what we store and where, from [Chapter 6](../ch06/index.md). Five: an architecture for the main flow.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Question</th><th scope="col">From chapter</th></tr></thead><tbody><tr><td>1. Requirements</td><td>What must it do? How fast, how reliable, at what scale?</td><td>1</td></tr><tr><td>2. Estimates</td><td>Requests/s, storage, bandwidth — roughly</td><td>4</td></tr><tr><td>3. API</td><td>What do clients call?</td><td>5</td></tr><tr><td>4. Data model</td><td>What do we store, and where?</td><td>6</td></tr><tr><td>5. Architecture</td><td>Boxes and arrows for the main flow</td><td>5–9</td></tr><tr><td>6. Deep dives</td><td>The hard parts: scale, failures, trade-offs</td><td>10-14</td></tr></tbody></table></div>

And six: deep dives into the hard parts, scale, failures, and trade-offs. This same structure is what interviewers expect, as we’ll see in [Chapter 29](../ch29/index.md).

### Step 0: ask clarifying questions { #s5 data-t=217 }

Before step one, there’s a step zero: ask clarifying questions. Who uses it, and how many: users, requests per second, data volume? What matters most: latency, cost, correctness, or privacy? What can version 1 leave out? And what already exists that the design must fit with? A shortener for an internal team, and one for a global marketing platform, are very different designs. Two minutes of questions can save weeks of building the wrong thing.

<div class="slide"><p class="intro">Before designing, pin down the problem:</p><ol><li>Who uses it, and how many? (users, requests, data)</li><li>What matters most? (latency, cost, correctness, privacy)</li><li>What can we leave out of version 1?</li><li>What already exists that we must fit with?</li></ol></div>

{{lessons}}
