---
title: "Overload, and the load balancer"
description: "Chapter 8, lesson 1 of System Design: From Zero to Advanced."
chapter: 8
lesson: 1
---

# Overload, and the load balancer

{{where}}

### Why does a single server become overloaded? { #s3 data-t=113 }

Let’s start with why a single server overloads, using [Chapter 3](../ch03/index.md)’s numbers. Our server has eight workers, and each request takes 100 milliseconds, so its capacity is about 80 [requests per second](../../glossary.md#rps){.term}. At 40 requests per second, it is half busy, and a new request almost always finds a free worker. At 72 per second, it is 90% busy.

<div class="slide sums"><p class="soft">One server: 8 workers · each request takes 100 ms → capacity ≈ 80 requests/s (Chapter 3)</p><p>At 40 requests/s → 50% busy → requests rarely wait</p><p>At 72 requests/s → 90% busy → queues form, waits grow quickly</p><p class="key">At 100 requests/s → more arrive than can finish → the queue grows forever</p><p class="soft">Memory fills, timeouts start, then errors — users retry, making it worse</p></div>

Requests now often arrive while every worker is busy, so they queue, and waiting time grows quickly as you approach full capacity. This is the queuing delay from [Chapter 2](../ch02/index.md). And at 100 requests per second, more requests arrive than can possibly finish. The queue grows without limit.

Memory fills, requests time out, errors appear, and users press refresh, adding even more requests. An overloaded server does not just get a little slower. It falls off a cliff. That is why we keep servers well below full capacity, and why we need a way to add more.

### Busy-ness vs waiting: the hockey stick { #s4 data-t=183 }

Queueing theory gives a famous shape for this. In a simple, widely used model of a single queue, the average waiting time grows in proportion to utilization divided by one minus utilization. Compared with 50% busy, a server at 70% makes requests wait about 2.3 times longer, at 80% four times, and at 90% nine times. At 95%, 19 times.

<div class="slide"><table><thead><tr><th scope="col">Server busy (utilization)</th><th scope="col">Average wait, relative to 50% busy</th><th scope="col">Feels like</th></tr></thead><tbody><tr><td>50%</td><td>1×</td><td>instant</td></tr><tr><td>70%</td><td>≈ 2.3×</td><td>fine</td></tr><tr><td>80%</td><td>4×</td><td>noticeably slower</td></tr><tr><td>90%</td><td>9×</td><td>sluggish</td></tr><tr><td>95%</td><td>19×</td><td>users complain</td></tr><tr><td>99%</td><td>99×</td><td>effectively down</td></tr></tbody></table></div>

At 99%, 99 times, which users experience as the site being down. Real systems differ in the details, but the hockey stick shape is universal. This is the mathematical reason behind the rule from [Chapter 4](../ch04/index.md): keep servers around 50 to 70% busy at peak. The spare capacity is not waste. It is what keeps [latency](../../glossary.md#latency){.term} flat.

### Two ways to add capacity { #s5 data-t=245 }

We met the two ways to add capacity in [Chapter 1](../ch01/index.md). Vertical scaling, or scaling up, means moving to a bigger machine: more cores, more memory. It requires no architectural change, which is why it is often the first step. But there is always a biggest machine, prices rise steeply near the top, and it is still one machine.

<div class="slide sides"><div><b>Vertical scaling (scale up)</b><small>A bigger machine</small><ul><li>More CPU cores, memory, faster disk</li><li>No code or architecture change</li><li>Has a ceiling, gets expensive</li><li>Still one machine: a single point of failure</li></ul></div><div><b>Horizontal scaling (scale out)</b><small>More machines</small><ul><li>Add identical servers side by side</li><li>Nearly unlimited; uses cheap machines</li><li>Survives a machine failing</li><li>Needs stateless servers + a load balancer</li></ul></div></div>

If it fails, everything fails. [Horizontal scaling](../../glossary.md#scaling){.term}, or scaling out, means adding more machines of the same size. It can grow much further, it uses ordinary machines, and losing one machine just reduces capacity a little. But it has two requirements. The servers must be [stateless](../../glossary.md#stateless){.term}, as we learned in [Chapter 3](../ch03/index.md), so any of them can handle any request.

And something must spread the traffic between them. That something is the load balancer.

### What is a load balancer? { #s6 data-t=304 }

A load balancer is a component that sits in front of a group of servers. Clients send requests to one address, the load balancer’s, and never need to know how many servers exist behind it. For each request, the load balancer chooses one server, and forwards the request to it. The response comes back through the load balancer to the client.

<figure markdown="span">![Picture: What is a load balancer?. It shows: Clients see ONE address; Spreads requests across; Server 1; healthy servers; Stops sending to broken; servers; Servers can be added or; Clients; Load balancer; Server 2; removed invisibly; one address; shop.example › 203.0.113.20; Server 3](../../assets/fig/08-06.webp){ width=1280 height=479 loading=lazy }</figure>

It also constantly checks which servers are healthy, and stops sending traffic to any that are broken. And because clients only know the load balancer’s address, we can add servers during busy times, remove them at night, or update them one by one, and clients never notice.

The group of servers behind a load balancer is usually called a pool, or a target group, and each server in it is called a backend.

### The simplest load balancer: DNS round robin { #s7 data-t=360 }

Before dedicated load balancers, the simplest trick was [DNS](../../glossary.md#dns){.term} round robin. Give one name several A records, one per server. Each lookup returns the addresses in a rotating order, and most clients try the first one, so traffic spreads out. It costs nothing, but it has serious weaknesses.

<div class="slide sides"><div><b>How it works</b><small>One name, several A records</small><ul><li>shop.example → 203.0.113.11, .12, .13</li><li>Each lookup returns them in a rotating order</li><li>Clients usually try the first address</li></ul></div><div><b>Why it’s not enough</b><ul><li>Clients and resolvers cache answers (TTL)</li><li>No health checks: dead servers still returned</li><li>Can’t see load; uneven in practice</li></ul></div></div>

Resolvers and devices [cache](../../glossary.md#cache){.term} the answer for its [TTL](../../glossary.md#ttl){.term}, so traffic does not spread evenly. DNS does not check health, so a dead server’s address keeps being handed out. And it cannot see how busy each server is.

DNS is still valuable for spreading users across regions, as we will see, but inside a region, a real load balancer does the job far better.

### Quick check

{{ask 8/1}}
