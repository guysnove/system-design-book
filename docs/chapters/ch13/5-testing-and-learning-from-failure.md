---
title: "Testing and learning from failure"
description: "Chapter 13, lesson 5 of System Design: From Zero to Advanced."
chapter: 13
lesson: 5
---

# Testing and learning from failure

{{where}}

## Chaos engineering

### Chaos engineering: break it on purpose { #s41 data-t=2210 }

How do we know all these defenses actually work? Not by hoping. Chaos engineering is the practice of experimenting on a system, by deliberately injecting failures, to build confidence that it survives them. Netflix made it famous with a tool called Chaos Monkey, which randomly terminated production servers during working hours.

<figure markdown="span">![Picture: Chaos engineering: break it on purpose. It shows: 1. Hypothesis; 2. Inject failure; 3. Observe SLIs; losing a zone doesn’t hurt checkout’; kill zone servers (small scope); checkout success, latency; repeat; 4. Learn and fix; weaknesses found before customers find them](../../assets/fig/13-41.webp){ width=1280 height=498 loading=lazy }</figure>

Every experiment starts with a hypothesis: losing a zone does not hurt checkout. Then inject the failure, starting small: a few servers, a small fraction of traffic, in staging first, with a quick way to stop. Watch the indicators that matter: checkout success and latency. Then learn. Perhaps failover took four minutes, not one, because a DNS TTL was too long.

Fix it, and repeat. Teams also run game days: planned exercises where the team practices responding to a simulated disaster together. Every weakness found this way is one that customers never experience. Chaos engineering is only responsible when the system already has monitoring and the ability to stop the experiment instantly.

## Learning from failure

### People are part of reliability { #s42 data-t=2289 }

Reliability is not only machines; it is also people. An on-call rotation means someone is always responsible for responding to alerts, with schedules that are fair, so nobody burns out. Runbooks are step-by-step guides for known alerts, written in advance, so a tired engineer at three in the morning can follow them.

<div class="slide"><ol><li>On-call rotation: someone is always responsible, with fair schedules</li><li>Runbooks: step-by-step guides for known alerts</li><li>Alerts must be actionable — every page needs a clear next step</li><li>Incident roles: commander, communicator, fixer</li></ol></div>

Alerts must be actionable: if an alert wakes someone up, there must be something clear to do. Alerts that are ignored teach people to ignore alerts. And during a big incident, people take roles: a commander who coordinates, a communicator who updates users, and fixers who work on the problem. We go deeper in [Chapter 18](../ch18/index.md) on observability.

### A blameless postmortem { #s43 data-t=2339 }

When an incident does happen, good teams write a blameless postmortem. It starts with a short summary of the impact: here, payments failed for 18 minutes, affecting about 2,300 users, with zero double charges. Then a precise timeline, from the deploy, to the alert, to the rollback, to recovery.

<div class="slide"><table><thead><tr><th scope="col">Section</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Summary</td><td>Payments failed for 18 min; 2,300 users affected; 0 double charges</td></tr><tr><td>Timeline</td><td>10:02 deploy · 10:05 alert · 10:11 rollback started · 10:20 recovered</td></tr><tr><td>Root causes</td><td>Config change cut DB connection pool to 5; no canary for config</td></tr><tr><td>What went well</td><td>Burn-rate alert fired in 3 min; idempotency prevented duplicates</td></tr><tr><td>Action items</td><td>Canary config changes (owner: Ana, due 15 Nov) · alert on pool saturation</td></tr></tbody></table></div>

Next, the root causes: a configuration change shrank the database connection pool to five, and configuration changes were not rolled out gradually. Then what went well, and finally concrete action items, each with an owner and a due date. Blameless means we ask how the system allowed a mistake, not who made it. People who fear blame hide information, and hidden information causes the next incident.

### Quick check

{{ask 13/5}}
