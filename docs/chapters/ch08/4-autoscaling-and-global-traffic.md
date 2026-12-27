---
title: "Autoscaling and global traffic"
description: "Chapter 8, lesson 4 of System Design: From Zero to Advanced."
chapter: 8
lesson: 4
---

# Autoscaling and global traffic

{{where}}

## Autoscaling

### Autoscaling { #s25 data-t=1418 }

In the cloud, we do not have to guess the number of servers in advance. Autoscaling adjusts it automatically, based on measurements. An autoscaler watches a metric, such as average processor use, or requests per second per server, and compares it with a target. If average CPU stays above 60% for a few minutes, it launches more servers.

<figure markdown="span">![Picture: Autoscaling. It shows: CPU above target for 3 min ›; add servers; Server 1; Below target for 15 min ›; Metrics; remove servers; avg CPU, requests/s; Min and max limits keep it; safe; New servers need time to; Load balancer; Server 2; boot and warm up; launch; Autoscaler; target: CPU 60%; Server 3 (new)](../../assets/fig/08-25.webp){ width=1280 height=479 loading=lazy }</figure>

If it stays well below for longer, it removes some. Scaling in is deliberately slower than scaling out, so a brief dip does not remove capacity we will need a minute later. New servers register with the load balancer once their readiness checks pass.

Minimum and maximum limits keep the system safe: never fewer than two, for redundancy, and never more than, say, 50, to protect the budget and the database. The catch: a new server takes time to boot, start, and warm up, often a minute or more. Autoscaling handles gradual growth well, but cannot react instantly to a sudden spike.

### Choosing what to scale on { #s26 data-t=1490 }

An autoscaler is only as good as the metric it watches. CPU utilization works when requests are processor-heavy. But many web applications spend most of their time waiting for databases and other services, so they become slow while CPU stays low, and the autoscaler never reacts. Requests per second per server works well when requests cost about the same.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Good when…</th><th scope="col">Watch out</th></tr></thead><tbody><tr><td>CPU utilization</td><td>Work is CPU-heavy</td><td>I/O-bound apps stay low CPU while slow</td></tr><tr><td>Requests per second per server</td><td>Requests cost about the same</td><td>Mixed request costs</td></tr><tr><td>Response latency (p95)</td><td>User experience is the goal</td><td>Slow database also raises it — adding servers won’t help</td></tr><tr><td>Queue length (workers)</td><td>Background jobs (Chapter 9)</td><td>Needs a queue to measure</td></tr></tbody></table></div>

Latency directly measures user experience, but beware: if the database is the slow part, adding application servers will not help, and may even hurt by adding more database connections. For background workers, the length of the job queue is often the best signal, as we will see next chapter. Choose the metric that truly reflects the resource that runs out first.

### Worked example: how many servers will the autoscaler run? { #s27 data-t=1547 }

Let’s see what autoscaling saves. Each server handles 80 requests per second at full capacity, and the target is 60%, so the autoscaler aims for 48 requests per second per server. At three in the morning, 120 requests per second needs three servers. At midday, 1,000 requests per second needs about 21. At the evening peak, 2,000 needs about 42.

<div class="slide sums"><p class="soft">Each server comfortably handles 80 req/s at 100% → target 60% = 48 req/s</p><p>3 a.m.: 120 req/s ÷ 48 = 2.5 → 3 servers (minimum 2)</p><p>Midday: 1,000 req/s ÷ 48 ≈ 21 servers</p><p>Evening peak: 2,000 req/s ÷ 48 ≈ 42 servers</p><p class="key">Fixed fleet for peak = 42 all day · autoscaled average ≈ 18</p><p class="soft">Big known events (sales, launches): scale up in advance on a schedule</p></div>

Without autoscaling, we would run 42 servers all day, to survive the peak. With it, the average might be around 18, less than half the cost. And for known events, like a flash sale at noon, teams use scheduled scaling, adding servers before the crowd arrives, because reacting after the spike starts is too late.

### Watching the load balancer { #s28 data-t=1603 }

The load balancer is also the best place to observe a system, because it sees every request. Requests per backend show whether traffic is spread evenly. Latency per backend reveals the one sick server among many. And separating errors produced by the backends from errors produced by the load balancer itself, such as no healthy servers available, tells you where to look.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Tells you</th></tr></thead><tbody><tr><td>Requests per second, per backend</td><td>Is traffic spread evenly?</td></tr><tr><td>Latency per backend (p50, p95, p99)</td><td>Is one server slower than the rest?</td></tr><tr><td>5xx errors: from backends vs from the LB itself</td><td>Are the apps failing, or is the LB?</td></tr><tr><td>Healthy host count</td><td>How many servers are really serving?</td></tr><tr><td>Active connections, rejected requests</td><td>Are limits being hit?</td></tr></tbody></table></div>

The healthy host count is a key alert: if it drops from 20 to 12, something is wrong even if users have not noticed yet. And rejected requests show when limits are being hit. [Chapter 18](../ch18/index.md) builds dashboards from metrics like these.

## Global traffic

### Global traffic routing { #s29 data-t=1650 }

So far, our load balancer lives in one data center region. But users are spread around the world, and [Chapter 2](../ch02/index.md) taught us that distance is latency. Global traffic routing sends each user to the best region.

<figure markdown="span">![Picture: Global traffic routing. It shows: User in Lagos; Region: Africa; Johannesburg; nearest healthy; Geo / latency-based DNS; or anycast; User in Frankfurt; Region: Europe; Frankfurt](../../assets/fig/08-29.webp){ width=1280 height=524 loading=lazy }</figure>

The most common tool is DNS: the same name returns different addresses depending on where the user is, or which region is measured to be fastest for them. A user in Lagos is sent to the African region, a user in Frankfurt to the European one.

If a whole region fails its health checks, DNS stops returning its address, and users go to the next nearest region. The limitation: DNS answers are cached for their TTL, so failover takes as long as the TTL, which is why these records use short TTLs.

Another technique, anycast, announces the same IP address from many locations, and the internet’s routing naturally delivers each user to the nearest one. Content delivery networks rely on it, as [Chapter 21](../ch21/index.md) shows.

### How long does a region failover take? { #s30 data-t=1727 }

How quickly can DNS-based routing move users away from a failed region? Let’s add it up. Health checks every ten seconds, with three failures needed to declare the region down: about 30 seconds. Then users’ cached DNS answers must expire. With a 60-second TTL, that is up to another minute.

<div class="slide sums"><p>Health checks every 10 s · 3 failures to mark a region down → ≈ 30s</p><p>DNS record TTL = 60 s → cached answers expire within ≈ 60s</p><p class="key">Total ≈ 30 + 60 = 90 s for most users (some clients cache longer)</p><p class="soft">TTL 300 s would mean ≈ 5.5 minutes — that’s why failover records use short TTLs</p><p class="soft">Anycast: routing changes in seconds, no DNS caching involved</p></div>

So about 90 seconds for most users, though some devices and resolvers cache longer than they should. With a five minute TTL, failover would take five and a half minutes, which is why records used for failover have short TTLs, accepting more DNS lookups as the price. Anycast avoids DNS caching altogether, because the internet’s routing itself shifts traffic, often within seconds. That speed is one reason global front ends use it.

### What a load balancer config looks like (Nginx) { #s31 data-t=1789 }

To make this concrete, here is what a small load balancer configuration looks like in Nginx. An upstream block defines the pool, named shop app, and chooses the least connections algorithm. Three servers are listed with their private addresses and ports. The first two have weight four, and the third, a canary running a new version, has weight one.

```{ .nginx title="nginx.conf (excerpt)" }
upstream shop_app {
    least_conn;                                  # algorithm
    server 10.0.1.11:8080 weight=4 max_fails=2 fail_timeout=10s;
    server 10.0.1.12:8080 weight=4 max_fails=2 fail_timeout=10s;
    server 10.0.1.13:8080 weight=1;              # canary
}
server {
    listen 443 ssl;  server_name shop.example;
    location /api/ { proxy_pass http://shop_app; }
}
```

Max fails and fail timeout are passive health checking: after two failed requests, a server is skipped for ten seconds. The server block listens on port 443 with TLS for shop.example, and sends paths under /api to the pool. Every idea in this chapter, in ten lines.

### Load balancers you will meet { #s32 data-t=1839 }

Here are names you will meet in practice. Nginx, HAProxy, and Envoy are software load balancers you run yourself. Nginx is the most common, doubling as a web server. HAProxy is known for performance and detailed health checking. Envoy is a modern proxy that forms the basis of many service meshes. The cloud providers offer managed load balancers.

<div class="slide"><table><thead><tr><th scope="col">Product</th><th scope="col">Kind</th><th scope="col">Notes</th></tr></thead><tbody><tr><td>Nginx</td><td>Software, L7 (and L4)</td><td>Web server + reverse proxy; very common</td></tr><tr><td>HAProxy</td><td>Software, L4 + L7</td><td>High-performance, detailed health checks</td></tr><tr><td>Envoy</td><td>Software, L7</td><td>Modern proxy; basis of many service meshes</td></tr><tr><td>AWS ALB / NLB</td><td>Managed, L7 /L4</td><td>Application vs Network Load Balancer</td></tr><tr><td>Azure Load Balancer / Application Gateway</td><td>Managed, L4 / L7</td><td>Plus Front Door for global routing</td></tr><tr><td>Google Cloud Load Balancing</td><td>Managed, L4 + L7</td><td>Global anycast front end</td></tr></tbody></table></div>

Amazon has the Application Load Balancer for layer seven and the Network Load Balancer for layer four. Microsoft Azure has its Load Balancer, Application Gateway, and Front Door for global routing. Google Cloud’s load balancing offers a global, anycast front end. The concepts in this chapter apply to all of them. Only the configuration screens differ.

### Quick check

{{ask 8/4}}
