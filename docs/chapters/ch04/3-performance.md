---
title: "Performance"
description: "Chapter 4, lesson 3 of System Design: From Zero to Advanced."
chapter: 4
lesson: 3
---

# Performance

{{where}}

### Throughput vs latency { #s18 data-t=1046 }

Two words appear in every performance discussion: throughput and latency. Throughput is how many requests the system completes per second. Latency is how long one request takes, from start to finish. They are related, but different. Think of a highway. Latency is how long your car takes to drive from one city to another. Throughput is how many cars arrive per hour.

<figure markdown="span">![Requests go into a server with 8 workers, and responses come out. Throughput is how many requests finish per second. Latency is how long one request takes. They are related, but not the same.](../../assets/fig/04-18.webp){ width=1280 height=328 loading=lazy }</figure>

Adding lanes increases throughput, but does not make your car faster. And if the highway gets too busy, traffic jams make every car slower. A system can have high throughput and terrible latency, or the reverse. Requirements usually specify both.

### Little’s Law: how many requests are in progress? { #s19 data-t=1093 }

There is a beautiful formula connecting the two, called Little’s Law. The number of requests in progress at any moment equals the throughput multiplied by the latency. Suppose at peak we receive 2,000 requests per second, and each takes 100 milliseconds, which is 0.1 seconds. 2,000 times 0.1 equals 200. At any moment, about 200 requests are being worked on simultaneously.

<div class="slide sums"><p class="soft">Requests in progress = throughput × latency</p><p class="soft">Peak throughput: 2,000 requests per second</p><p class="soft">Average latency: 100 ms = 0.1 s</p><p class="key">In progress at any moment = 2,000 × 0.1 = 200 requests</p><p>Each worker handles 1 request at a time → need ≈ 200 workers</p><p class="key">At 25 workers per server → 200 ÷ 25 = 8 servers (before headroom)</p><p class="soft">If latency doubles to 200 ms → 400 in progress → 16 servers!</p></div>

If each worker handles one request at a time, we need about 200 workers. If one server runs 25 workers, that is eight servers, before adding any safety margin. Now look what happens if a slow database doubles the latency to 200 milliseconds. 400 requests in progress. 16 servers. Slower requests do not just annoy users. They multiply the hardware you need. That is why performance work and capacity planning are the same conversation.

### Where do per-server numbers come from? { #s20 data-t=1163 }

Several of our calculations depend on a number like “one server handles 1,000 requests per second”. Where does such a number come from? At first, it is a guess, based on experience or published benchmarks, and it must be written down as an assumption. Real capacity depends heavily on what each request does. Then you replace the guess with a measurement.

<div class="slide"><p class="intro">Never trust a capacity number you haven’t measured:</p><ol><li>Start from rough experience or published benchmarks — as an assumption</li><li>Build a prototype of the most common request</li><li>Load-test it: increase traffic until latency targets break</li><li>Use the measured limit, minus headroom, in the estimate</li></ol></div>

Build a small prototype of the most common request, and load test it: send more and more traffic, and watch latency. The point where the latency target breaks is the real limit. Use that, minus headroom, in your estimates. A request that touches the database three times might handle a few hundred per second per server.

One that returns cached data might handle many thousands. This is why the same estimate must be revisited as the design matures. [Chapter 28](../ch28/index.md) shows how load testing works.

### Latency percentiles: p50, p95, p99 { #s21 data-t=1227 }

When we state latency requirements, averages can be misleading. Engineers use [percentiles](../../glossary.md#percentile){.term} instead. Imagine measuring 100 requests and sorting them from fastest to slowest. The fiftieth one is the median, or p50. Half of the requests were faster. Say 80 milliseconds. The ninety-fifth is p95: 300 milliseconds. And the ninety-ninth, p99, might be 1.2 seconds. Tools calculate percentiles in slightly different ways: some pick a real measurement, and others estimate between two. With many requests, the difference is tiny. With few, expect small disagreements between tools.

<div class="slide sums"><p class="soft">Measure 100 requests, sort them from fastest to slowest</p><p>p50 (median): the 50th — half are faster → 80 ms</p><p>p95: the 95th — 95% are faster → 300 ms</p><p>p99: the 99th — only 1 in 100 is slower → 1,200 ms</p><p class="key">The average (150 ms) hides the slow tail</p><p class="soft">A page making 10 calls hits a p99 delay about 1 time in 10</p></div>

Only one request in a hundred is slower than that. The average here might be 150 milliseconds, which sounds fine, and hides the fact that some users wait more than a second. And it gets worse: if one page makes ten calls, the chance that at least one of them hits the slow 1% is roughly one in ten.

That is why requirements are written like “p95 under 300 milliseconds, p99 under one second”.

### Latency numbers, roughly { #s22 data-t=1292 }

Estimates also need a feel for how long basic operations take. These are rough orders of magnitude, and real hardware varies. Reading from a computer’s main memory takes about a hundred nanoseconds. A random read from a solid state drive takes about a tenth of a millisecond, roughly a thousand times longer.

<div class="slide"><table><thead><tr><th scope="col">Operation</th><th scope="col">Approximate time</th><th scope="col">Compared to memory</th></tr></thead><tbody><tr><td>Read from main memory (RAM)</td><td>~100 nanoseconds</td><td>1×</td></tr><tr><td>Random read from an SSD</td><td>~0.1 millisecond</td><td>~1,000×</td></tr><tr><td>Round trip inside one data center</td><td>~0.5 millisecond</td><td>~5,000×</td></tr><tr><td>Seek on a spinning hard disk</td><td>~10 milliseconds</td><td>~100,000×</td></tr><tr><td>Round trip across an ocean</td><td>~100+ milliseconds</td><td>~1,000,000×</td></tr></tbody></table></div>

A network round trip inside one data center is about half a millisecond. A seek on an old spinning hard disk, about 10 milliseconds. And a round trip across an ocean, a hundred milliseconds or more. Each step down this table is a huge jump.

This is the reason caching works: keeping data in memory, close to the code, can be thousands of times faster than going to disk or across the network. We will use this table in [Chapter 7](../ch07/index.md).

### Quick check

{{ask 4/3}}
