---
title: "Redundancy"
description: "Chapter 13, lesson 2 of System Design: From Zero to Advanced."
chapter: 13
lesson: 2
---

# Redundancy

{{where}}

### Redundancy: no single point of failure { #s15 data-t=804 }

The foundation of availability is redundancy: having more than one of every component whose failure would stop the system. Walk along a request’s path and ask, for each box: if this one fails, what happens? Here: two load balancers, application servers in two zones, a database primary with a standby in another zone, kept up to date by synchronous [replication](../../glossary.md#replication){.term}.

<figure markdown="span">![DNS points to two load balancers. They share requests between three app servers in zone A, which has failed, and three in zone B. The primary database in zone A copies every change at once to a standby in zone B. So one zone can fail, and the system continues.](../../assets/fig/13-15.webp){ width=1280 height=555 loading=lazy }</figure>

Now any single box can fail, even a whole zone, and the system keeps working. Remember the warning from [Chapter 10](../ch10/index.md): redundancy only helps if failures are independent. Two servers in the same rack, on the same power supply, running the same faulty software version, can fail together.

So redundancy is spread across failure domains: racks, zones, and sometimes regions, and changes are rolled out gradually.

### Finding single points of failure { #s16 data-t=863 }

A single point of failure is any component whose failure alone takes the whole system down. Here is a simple exercise: look at this design and ask, for each box, if this one dies, does everything stop? The two servers are fine: if one dies, the other continues. But there is only one load balancer, and only one database.

<figure markdown="span">![Finding single points of failure. Users and DNS lead to one load balancer, then to two servers, then to one database. If a server fails, the other one continues. The one load balancer and the one database are marked: if either fails, everything stops.](../../assets/fig/13-16.webp){ width=1280 height=460 loading=lazy }</figure>

Either one failing stops everything. These are the single points of failure. The fix is redundancy: a pair of load balancers sharing a floating address, and a database with a standby.

And don’t forget the less obvious ones: the DNS provider, a single network link, a shared configuration service, or even one engineer who is the only person who knows how to deploy.

### Active-passive vs active-active { #s17 data-t=916 }

There are two ways to arrange redundant copies. In active-passive, one copy serves traffic while a standby waits, ready to take over. It is simple, and avoids conflicts between copies. But the standby’s capacity sits idle, and switching over takes time: detecting the failure, promoting, redirecting. Databases are usually run this way.

<div class="slide sides"><div><b>Active-passive</b><small>Standby waits, takes over on failure</small><ul><li>Simple; no conflicts</li><li>Standby capacity sits idle</li><li>Failover takes time (seconds–minutes)</li><li>Typical for databases</li></ul></div><div><b>Active-active</b><small>All copies serve traffic</small><ul><li>No idle capacity; instant absorption</li><li>Each must handle extra load if another fails</li><li>Shared state is harder (conflicts)</li><li>Typical for stateless app servers</li></ul></div></div>

In active-active, every copy serves traffic all the time, like our application servers behind a load balancer. There is no idle capacity, and a failure is absorbed instantly. But each copy must be able to handle extra load when another fails, the N plus one rule from [Chapter 4](../ch04/index.md).

And if the copies hold state that changes, active-active brings back the conflict problems of multi-leader replication from [Chapter 10](../ch10/index.md). So: active-active for stateless tiers, and usually active-passive for the data tier.

### Health checks: how do we know something died? { #s18 data-t=980 }

Failover depends on detecting failure, usually with [health checks](../../glossary.md#health-check){.term}. A shallow check, sometimes called liveness, simply asks the server: are you running? It is cheap, and it catches crashed processes. But a server can be running and still useless, for example if it lost its database connection. A deep check, sometimes called readiness, also tests the important dependencies.

<div class="slide sides"><div><b>Shallow check (liveness)</b><small>GET /health → 200 ‘I am running’</small><ul><li>Cheap, fast, every few seconds</li><li>Catches crashed processes</li><li>Misses: ‘running but cannot reach its database’</li></ul></div><div><b>Deep check (readiness)</b><small>GET /ready → checks DB, cache, disk</small><ul><li>Catches broken dependencies</li><li>Danger: a DB blip marks ALL servers unhealthy</li><li>Use carefully; combine with thresholds</li></ul></div></div>

It catches more problems, but has its own danger: if the shared database has a short hiccup, every server fails its deep check at the same moment, and the load balancer removes all of them. So production systems usually require several failed checks in a row before acting, and never remove more than a fraction of servers at once.

### How long does failover take? { #s19 data-t=1032 }

How long does an automatic database failover take? Detecting the failure: three missed health checks five seconds apart, 15 seconds. Deciding and promoting the standby: 10 to 20 seconds. Redirecting clients, updating an address and reconnecting: another 10 to 30. So roughly 35 to 65 seconds during which writes fail.

<div class="slide sums"><p>Detect: 3 missed health checks × 5 s = 15 s</p><p>Decide + promote standby: ≈ 10-20 s</p><p>Redirect: DNS/endpoint update + clients reconnect ≈ 10-30 s</p><p class="key">Total ≈ 35-65 s of errors for writes</p><p class="soft">One failover per month uses ~1 minute of a 22-minute budget</p></div>

That fits comfortably in a 22-minute monthly error budget, even with one failover a month. Knowing this number matters: it tells you whether applications need to buffer or retry writes during a failover, and what users will see. Managed database services often publish their typical failover times. Measure yours with a drill.

### The danger of failover: split brain { #s20 data-t=1082 }

Automatic failover has a famous danger called split brain. Suppose the network between two zones is cut. The standby cannot reach the primary, assumes it died, and promotes itself. But the old primary is still alive. Now there are two primaries, each accepting writes from different clients, and their data diverges. Merging it later can be painful or impossible.

<figure markdown="span">![Split brain. The network is cut. The old primary database is still alive, and clients in zone A write to it. A new primary was promoted, and clients in zone B write to that one. Now there are two different versions of the data.](../../assets/fig/13-20.webp){ width=1280 height=464 loading=lazy }</figure>

The cures, from earlier chapters, are a majority vote, so only the side with most nodes can elect a leader, and fencing, so the old leader’s writes are rejected. This is why databases usually use three nodes, or a separate witness, rather than just two.

### Zones vs regions { #s21 data-t=1129 }

Recall the geography from [Chapter 10](../ch10/index.md). Zones in one region are a millisecond or two apart, so synchronous replication between them costs little, and a multi-zone design protects against a building’s power or network failure with no data loss. For most applications, multi-zone is the sweet spot of cost and availability.

<figure markdown="span">![Zones A and B in one region are about 1 ms apart, so every change can be copied at once, before the answer. Region 2 is 50 to 150 ms away, so changes are copied to it a little later.](../../assets/fig/13-21.webp){ width=1280 height=587 loading=lazy }</figure>

Regions are tens to hundreds of milliseconds apart, so replication between them is usually asynchronous, as we saw. Multi-region protects against the rare failure of an entire region, and serves distant users faster, but costs much more, and asynchronous replication means a regional failover may lose recent writes. Choosing between them is a business decision, made with the next two numbers.

### Failure domains: what can fail together { #s22 data-t=1184 }

Redundancy only helps if the copies do not fail together. The set of things that can fail together is called a failure domain. A single process can crash from a bug, so we run several. A machine or a rack can lose power, so we spread copies across racks. A zone can lose a data centre, so we use several zones.

<div class="slide"><table><thead><tr><th scope="col">Failure domain</th><th scope="col">Example failure</th><th scope="col">Protection</th></tr></thead><tbody><tr><td>Process</td><td>Bug crashes one server process</td><td>Several instances + restarts</td></tr><tr><td>Machine / rack</td><td>Power supply or switch dies</td><td>Spread across racks</td></tr><tr><td>Availability zone</td><td>Data centre power or cooling loss</td><td>Multi-zone deployment</td></tr><tr><td>Region</td><td>Earthquake, regional network cut</td><td>Multi-region + DR plan</td></tr><tr><td>Deployment / config</td><td>Bad release reaches every server</td><td>Canary, gradual rollout, quick rollback</td></tr></tbody></table></div>

A whole region can suffer an earthquake or a network cut, so critical systems plan for other regions. And here is the domain people forget: a bad deployment or configuration change reaches every server, in every zone, at once. Many of the largest real outages were caused by a change, not a broken machine. That is why gradual rollouts and fast rollbacks are reliability tools too.

### Quick check

{{ask 13/2}}
