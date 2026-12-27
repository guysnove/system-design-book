---
title: "Worked example: from one server to two continents"
description: "Chapter 8, lesson 5 of System Design: From Zero to Advanced."
chapter: 8
lesson: 5
---

# Worked example: from one server to two continents

{{where}}

### Practical demonstration { #s33 data-t=1896 }

Now our practical demonstration. We will take the online shop from [Chapter 3](../ch03/index.md), running on a single server, and scale it step by step, explaining the reason for each step and the number that triggers it. Traffic grows from 50 requests per second to 5,000.

<div class="slide sums"><p>Scaling a web application from one server to many</p><p class="soft">1 server → bigger server → stateless → LB + pool → autoscaling → HA → regions</p></div>

### Stage 0: One server (50 req/s) { #s34 data-t=1918 }

Stage zero. One server runs Nginx and the application, with a managed database beside it. Its capacity is about 80 requests per second, and the shop receives 50 at peak, so it is 63% busy. This is a perfectly good design for a young shop: simple, cheap, and easy to debug. But two facts worry us.

<figure markdown="span">![Stage 1. Shoppers use one server, which uses one managed database. The server can handle about 80 requests per second and now gets 50, so it is 63% busy. It is simple and cheap, but if the machine fails, the shop is down, and traffic grows 20% per month.](../../assets/fig/08-34.webp){ width=1280 height=334 loading=lazy }</figure>

If that one machine fails, or needs an update, the shop is down. And traffic is growing 20% per month. At that rate, the server will be full in about three months.

### Stage 1: Scale up (150 req/s) { #s35 data-t=1958 }

Stage one: the quickest fix is vertical scaling. Move to a 16 core machine. The software does not change, and capacity grows roughly four times, to about 320 requests per second, if the application can use all the cores. It buys time, but the single point of failure remains, and the next machine size is much more expensive.

<figure markdown="span">![Stage 2. The same design with a bigger server: 16 cores and about 320 requests per second instead of 80. It is still a single point of failure. In the meantime, make the app stateless.](../../assets/fig/08-35.webp){ width=1280 height=334 loading=lazy }</figure>

So we use the time well: the team makes the application stateless, moving sessions and carts out of server memory into the database and a Redis store, exactly as [Chapter 3](../ch03/index.md) described. This is the essential preparation for scaling out.

### Stage 2: Scale out behind a load balancer (500 req/s) { #s36 data-t=2004 }

Stage two, at 500 requests per second. We put a load balancer in front, terminating TLS and using least connections, and run three ordinary application servers behind it. Each server can handle about 180 requests per second at full capacity. How many do we need? We will check the arithmetic in a moment.

<figure markdown="span">![Stage 3. Shoppers go to a load balancer, which shares the requests between three app servers. The app servers keep sessions in Redis and data in one database.](../../assets/fig/08-36.webp){ width=1280 height=508 loading=lazy }</figure>

Sessions live in Redis and data in the database, so any server can answer any request. Notice that the database is now shared by three servers. Its connection count and query rate grow with every server we add, which is why connection pooling and caching from Chapters 6 and 7 matter more at this stage.

### Stage 2: Checking the numbers { #s37 data-t=2054 }

Let’s check stage two’s numbers properly, because a quick guess can be wrong. Three servers give 540 requests per second of capacity, so at a peak of 500 they would be 93% busy. The hockey stick says that is far too hot. To stay at 60%, divide 500 by 108, the usable capacity per server, giving 4.6, so five servers.

<div class="slide sums"><p class="soft">Peak 500 req/s · each server ≈ 180 req/s at 100%</p><p>3 servers → 540 req/s capacity → 500 ÷ 540 ≈ 93% busy at peak — too hot!</p><p>Target ≤ 60%: 500 ÷ (0.6 × 180) = 500 ÷ 108 ≈ 4.6 → 5 servers</p><p class="key">Survive losing 1 server: 4 left → 500 ÷ 720 ≈ 69% — acceptable</p><p class="soft">Database: 5 servers × 10 pooled connections = 50 connections — fine</p></div>

And if one of the five fails, the remaining four would be about 69% busy, which is acceptable for the short time until a replacement starts. Finally, check the shared resource: five servers with ten pooled database connections each is 50 connections, comfortably within limits. So stage two really needs five servers, not three. Doing the arithmetic, instead of trusting a feeling, is what makes designs dependable.

### Stage 3: Health checks and zero-downtime deploys { #s38 data-t=2116 }

Stage three is about operating the pool. The load balancer checks every server’s readiness every five seconds. Now a deployment of version 2 begins: drain app one, so it receives no new requests and finishes its current ones. Update it, wait for its readiness check to pass, and return it to the pool. Then app two, then app three.

<figure markdown="span">![Stage 4. The load balancer checks the health of three app servers every 5 seconds. To install version 2, it stops sending to app 1, app 1 is updated and comes back, and then the same is done with app 2 and app 3. The shop stays open all the time.](../../assets/fig/08-38.webp){ width=1280 height=557 loading=lazy }</figure>

The shop never goes down for a release. Before the load balancer, every deployment meant a few minutes of downtime, so teams deployed rarely and nervously. Now they can deploy many times a day.

### Stage 4: Autoscaling (2,000 req/s peak) { #s39 data-t=2157 }

Stage four. Traffic is now 2,000 requests per second at the evening peak, but only 300 at night. Each server’s target is 60% of 180, about 108 requests per second. At night, the autoscaler keeps the minimum of three servers, one in each availability zone, for redundancy. At the evening peak, 2,000 divided by 108 is about 19 servers.

<div class="slide sums"><p class="soft">Each server: target 60% of 180 req/s ≈ 108 req/s</p><p>Night (300 req/s): 3 servers (minimum 3, one per zone)</p><p>Evening peak (2,000 req/s): 2,000 ÷ 108 ≈ 19 servers</p><p>Flash sale at noon: scheduled scale-up to 30 servers at 11:45</p><p class="key">Maximum 40: protects the database and the budget</p></div>

For a planned flash sale at noon, a scheduled action scales up to 30 servers at 11:45, before the crowd arrives. And a maximum of 40 protects both the budget and the database: adding more application servers than the database can serve would only move the bottleneck.

### Stage 4: What autoscaling saves { #s40 data-t=2212 }

How much does autoscaling save in this demo? Without it, we would run the peak fleet of 19 servers all day: 456 server-hours per day. With autoscaling, suppose about three servers for eight night hours, about ten for ten daytime hours, and about 19 for the six evening hours. That is 24, plus 100, plus 114: 238 server-hours.

<div class="slide sums"><p>Fixed fleet sized for the peak: 19 servers × 24 h = 456 server-hours/day</p><p>Autoscaled: ~3 for 8 night hours + ~10 for 10 day hours + ~19 for 6 evening hours</p><p class="key">= 24 + 100 + 114 = 238 server-hours/day</p><p class="key">≈ 48% fewer server-hours — same peak capacity</p><p class="soft">Plus: more servers available on demand for sales and surprises</p></div>

Roughly half the server-hours, with exactly the same capacity at peak. And because capacity can grow on demand, the system also handles surprises better than a fixed fleet ever could. In cloud computing, paying only for what you use is one of the biggest financial arguments for designing stateless, horizontally scalable services.

### Stage 5: No single point of failure in the region { #s41 data-t=2269 }

Stage five: remove the remaining single points of failure inside the region. The managed load balancer itself spans three availability zones. Application servers are spread across all three zones. And the database runs as a primary with a standby copy in another zone.

<figure markdown="span">![Stage 5. A managed load balancer spreads requests over servers in three zones of one region. Zone A has failed, and zones B and C continue. The database has a primary and a standby in different zones.](../../assets/fig/08-41.webp){ width=1280 height=555 loading=lazy }</figure>

Now, if an entire zone fails, a power or network problem in one building, the load balancer’s health checks remove zone A’s servers, the autoscaler launches replacements in the other zones, and the shop keeps running. [Chapter 13](../ch13/index.md) will measure exactly how available this makes us.

### Stage 6: Going global (5,000 req/s, two continents) { #s42 data-t=2313 }

Stage six. The shop now has many customers in both Africa and Europe, and 5,000 requests per second. We deploy a full copy of the stack in a second region, and use latency-based DNS to send each user to the nearest healthy region. Users get lower latency, and a whole region can fail without taking the shop down.

<figure markdown="span">![Stage 6. Users in Africa and in Europe ask DNS, which sends them to the region that answers fastest: Africa or Europe. Each region has everything it needs. Keeping the data the same in both regions is the subject of chapters 10 and 11.](../../assets/fig/08-42.webp){ width=1280 height=463 loading=lazy }</figure>

But a hard question appears: there are now two databases on two continents. How do they stay in agreement? If a customer in Lagos buys the last lamp, can a customer in Frankfurt still buy it a moment later? Load balancing cannot answer that. It is a distributed systems problem, and it is exactly where Chapters 10 and 11 begin.

### Failure drill: a server dies during the peak { #s43 data-t=2365 }

Let’s run a failure drill. At 18:42, during the evening peak, app server seven runs out of memory and crashes. A few in-flight requests fail. The load balancer notices failing requests immediately, and can retry safe, idempotent requests, like gets, on another server, so most users see nothing.

<figure markdown="span">![A server crash, minute by minute. At 18:42:00 app 7 runs out of memory. The load balancer sees failed requests, and tries the safe ones again on other servers. Ten seconds later, after two failed health checks, app 7 is removed. The autoscaler sees that a server is missing, and at 18:44 a new one is ready.](../../assets/fig/08-43.webp){ width=1280 height=428 loading=lazy }</figure>

Within about ten seconds, two failed health checks remove app seven from the pool, so no new requests are sent there. The autoscaler notices the fleet is below its target, and launches a replacement, which joins the pool about two minutes later. Total user impact: a handful of failed requests, and a short period of slightly higher latency.

Notice that nobody was woken up. Automatic recovery is the goal, and an alert can still tell engineers the next morning that a server ran out of memory, so they can fix the cause.

### The journey, summarized { #s44 data-t=2428 }

Here is the journey on one page. Each stage was triggered by a number, solved one problem, and revealed the next weakness. Stage zero’s single server, stage one’s bigger server, stage two’s stateless pool behind a load balancer. Health checks and autoscaling, then multiple zones, then multiple regions. Notice that we did not jump straight to stage six.

<div class="slide wide"><table><thead><tr><th scope="col">Stage</th><th scope="col">Trigger</th><th scope="col">Change</th><th scope="col">New weakness</th></tr></thead><tbody><tr><td>0</td><td>Launch</td><td>1 server</td><td>Single point of failure</td></tr><tr><td>1</td><td>≈ 150 req/s</td><td>Bigger server</td><td>Ceiling, still one box</td></tr><tr><td>2</td><td>≈ 500 req/s</td><td>Stateless + LB + 3 servers</td><td>LB and DB shared</td></tr><tr><td>3-4</td><td>Daily peaks</td><td>Health checks, autoscaling</td><td>Boot time; DB limit</td></tr><tr><td>5</td><td>Uptime goals</td><td>Multi-zone, managed LB</td><td>Region-level failure</td></tr><tr><td>6</td><td>Global users</td><td>Two regions + geo DNS</td><td>Data across regions</td></tr></tbody></table></div>

Each step was taken when requirements and measurements demanded it, because every step adds cost and complexity. That is how real systems grow.
