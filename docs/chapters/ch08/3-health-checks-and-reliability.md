---
title: "Health checks and reliability"
description: "Chapter 8, lesson 3 of System Design: From Zero to Advanced."
chapter: 8
lesson: 3
---

# Health checks and reliability

{{where}}

## Health checks

### Health checks { #s18 data-t=1003 }

How does a load balancer know a server is broken? With health checks. Every few seconds, it sends a small request to each server, often to an endpoint like /health, which we met in [Chapter 3](../ch03/index.md). Server one answers 200, okay. Server two does not answer in time.

<figure markdown="span">![Picture: Health checks. It shows: GET /health (every 5 s); 200 OK; GET /health; timeout; GET /health › timeout; 2 failures in a row › mark Server 2 UNHEALTHY; all traffic › Server 1; later: 200 OK x 3 › HEALTHY again](../../assets/fig/08-18.webp){ width=1280 height=557 loading=lazy }</figure>

One failure could be a blip, so the load balancer waits for a threshold, say two failures in a row, and then marks server two as unhealthy. All new traffic goes to the remaining healthy servers. The checks continue, and when server two passes several checks in a row, it is marked healthy and receives traffic again.

These are called active health checks. Load balancers also use passive checks: if real requests to a server keep failing, it is taken out of rotation, even between scheduled checks. Choosing the interval and thresholds is a trade-off: check too slowly and users hit a dead server for longer, too aggressively and a brief hiccup removes a healthy server.

### What should /health check? { #s19 data-t=1074 }

What should a health check actually test? Engineers distinguish two questions. Liveness asks: is the process alive at all? It should be cheap and should not depend on other services. If it fails, restart the process. Readiness asks: can this server handle traffic right now? A server that is still starting up, or warming its cache, is alive but not ready.

<div class="slide sides"><div><b>Liveness</b><small>‘Is the process alive?’</small><ul><li>Cheap: can! respond at all?</li><li>If it fails → restart the process</li><li>Never depends on other services</li></ul></div><div><b>Readiness</b><small>‘Can I serve traffic right now?’</small><ul><li>Finished starting up, warmed caches?</li><li>Can reach essential dependencies?</li><li>If it fails → stop sending traffic, don’t restart</li></ul></div></div>

If readiness fails, stop sending traffic, but do not restart it. One classic mistake: making every server’s health check depend on the database. When the database has a short hiccup, every server fails its check at once, the load balancer removes all of them, and a small problem becomes a total outage. Kubernetes, in [Chapter 16](../ch16/index.md), uses exactly these two kinds of checks.

### Connection draining: removing a server politely { #s20 data-t=1131 }

Removing a server for an update needs care, or users whose requests are in progress get errors. [Connection draining](../../glossary.md#draining){.term} solves this. The deployment tool tells the load balancer to deregister server two. The load balancer stops sending it new requests, but lets the requests already in progress finish, up to a time limit, perhaps 30 seconds.

<figure markdown="span">![Picture: Connection draining: removing a server politely. It shows: deregister Server 2; no NEW requests to Server 2; finish in-flight r; stop, update, restart; health checks pass; register Server 2 again](../../assets/fig/08-20.webp){ width=1280 height=427 loading=lazy }</figure>

Then the server is stopped, updated, and restarted. Once it passes its health checks, it is registered again. Repeat for each server, one at a time, and the whole fleet is updated with zero downtime. This is called a rolling deployment, and it is only possible because of the load balancer, health checks, and stateless servers working together.

### Timeouts, retries, and retry storms { #s21 data-t=1184 }

Load balancers can retry a failed request on another server, which hides many brief failures from users. But retries must be careful. Only retry requests that are safe to repeat, the idempotent ones from [Chapter 5](../ch05/index.md).

<div class="slide"><p class="intro">Load balancers can retry failed requests — carefully:</p><ol><li>Retry only safe, idempotent requests (GET, PUT, DELETE, or with an idempotency key)</li><li>Set a timeout for each backend attempt, and a total deadline</li><li>Limit retries: e.g. at most 1 retry, and a retry budget of ~10% of traffic</li><li>Retry storms: when a backend is overloaded, retries double its load</li></ol></div>

Give each attempt its own timeout, and give the whole request an overall deadline, so a user is never left waiting through a long chain of retries. And limit retries, for example at most one retry, and a retry budget of about 10% of traffic. Here is why.

When servers are overloaded, every request fails slowly, and if every request is retried, the load doubles exactly when the system can least afford it. That is a retry storm, and it has turned many small slowdowns into full outages. Retries are medicine: helpful in the right dose, dangerous in a large one.

## Reliability

### Who balances the load balancer? { #s22 data-t=1247 }

We removed the single point of failure among the servers, and created a new one: the load balancer itself. If it dies, nobody reaches anything. The classic fix is a pair of load balancers. One is active, and the other is a standby, watching the active one through a frequent heartbeat signal. Clients connect to a floating IP address.

<figure markdown="span">![Picture: Who balances the load balancer?. It shows: The load balancer is now a; single point of failure; Floating IP 203.0.113.20; Run two: active + standby; sharing a floating IP; Standby takes over the IP; within seconds; Clients; LB A (active); Server pool; Cloud load balancers do this; for you, across zones; LB B (standby); heartbeat](../../assets/fig/08-22.webp){ width=1280 height=457 loading=lazy }</figure>

If the active one stops responding, the standby claims the floating address, within seconds, and traffic continues. Managed cloud load balancers do this for you: they run on many machines spread across several data center buildings, called [availability](../../glossary.md#availability){.term} zones, and present one stable name.

This pattern, removing every single point of failure layer by layer, is the core of high availability, which [Chapter 13](../ch13/index.md) develops fully.

### Where should TLS end? { #s23 data-t=1306 }

One practical decision: where does the encrypted TLS connection end? Most often at the load balancer. Certificates are managed in one place, the load balancer can read requests for layer seven routing, and backends save the work of decryption. But traffic between the load balancer and the servers is then unencrypted, unless we encrypt it again.

<div class="slide sides"><div><b>Terminate at the load balancer</b><small>Most common</small><ul><li>Certificates managed in one place</li><li>LB can read HTTP for L7 routing</li><li>Backends do less work</li><li>Traffic inside is plain unless re-encrypted</li></ul></div><div><b>Pass through / re-encrypt</b><small>When the inside must be encrypted too</small><ul><li>Encrypted all the way to the server</li><li>Required by some security standards</li><li>More certificates, more CPU</li><li>Zero Trust networks (Chapter 19)</li></ul></div></div>

Security standards, and the modern idea of zero trust networks from [Chapter 19](../ch19/index.md), often require encryption inside the data center too. Then the load balancer re-encrypts traffic to the backends, or passes the encrypted connection straight through at layer four. That costs more certificates and processing, in exchange for stronger protection. Like everything else, it is a trade-off guided by requirements.

### Protecting the backends { #s24 data-t=1363 }

Because every request passes through it, the load balancer is the first line of defense. It can limit connections and request rates per client, replying 429, as we saw in [Chapter 5](../ch05/index.md).

<div class="slide"><p class="intro">The load balancer is the first line of defense:</p><ol><li>Limit connections and request rates per client (429)</li><li>Buffer slow clients so they don’t tie up app workers</li><li>Reject oversized requests and malformed traffic early</li><li>Absorb floods; work with DDoS protection services (Chapter 19)</li></ol></div>

It can buffer slow clients: a phone on a weak network might take ten seconds to upload a request, and without buffering, an application worker would be stuck waiting for that whole time. It can reject oversized or malformed requests before they reach application code.

And it absorbs floods of traffic, working together with specialized protection services against distributed denial of service attacks, which [Chapter 19](../ch19/index.md) covers. Protecting backends this way means application servers spend their capacity on real users.

### Quick check

{{ask 8/3}}
