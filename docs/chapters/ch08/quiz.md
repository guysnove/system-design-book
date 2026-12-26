---
title: "Quiz and practice"
description: "Chapter 8 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 8
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Servers fall off a cliff near full capacity, so keep headroom, and scale out with stateless servers behind a load balancer.
2. The algorithm matters. Round robin for uniform work, least connections for uneven work, and weights for different server sizes and canary releases.
3. Health checks, connection draining, autoscaling, multiple zones, and global routing turn a group of servers into a system that survives failures and grows with demand.

!!! warning "People often say"

    **“Just add more servers, and the system scales.”**

    Adding application servers only helps until the next bottleneck, which is usually the shared database, or a stateful component like a cache or chat server. Always ask: when I double these servers, what else doubles its load? Then plan for that too.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Requests vary from 10 milliseconds to five seconds. Should you use round robin or least connections? Why?"

    Least connections. It sends new requests to servers with fewer requests in progress, so servers busy with slow requests are not given more than their share.

??? question "Why is it dangerous for every server’s health check to fail whenever the database is briefly slow?"

    Because the load balancer would remove every server at once, turning a short database hiccup into a complete outage. Liveness should never depend on other services, and readiness checks must be designed carefully.

??? question "Each server should run at 60% of its 100 requests per second capacity. Peak traffic is 3,000 requests per second. How many servers?"

    60 requests per second per server, so 3,000 divided by 60 is 50 servers, plus spares if you must survive losing a zone.

## Check yourself

{{quiz}}

## Practice

Plan scaling for a concert ticket website. A normal day brings 200 requests per second, but in the minute tickets go on sale, 20,000. How many servers does each need? Can autoscaling react in time? What will be the next bottleneck after the application servers? And how could a virtual waiting room, letting users in gradually, protect the whole system?
