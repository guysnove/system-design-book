---
title: "Measuring reliability"
description: "Chapter 13, lesson 1 of System Design: From Zero to Advanced."
chapter: 13
lesson: 1
---

# Measuring reliability

{{where}}

## Foundations

### Reliability vs availability, precisely { #s5 data-t=214 }

We met these two words in [Chapter 1](../ch01/index.md). Let’s make them precise. Availability asks: can I use the system right now? It is the fraction of time, or of requests, in which the system works. It is measured in nines, and it is hurt by crashes, overload, and outages. Reliability asks: does it do the right thing, consistently, over time? It includes correctness and durability: no double charges, no lost data, no corrupted records.

<div class="slide sides"><div><b>Availability</b><small>Can I use it right now?</small><ul><li>Fraction of time (or requests) it works</li><li>Measured in nines: 99.9%, 99.99%</li><li>Hurt by: crashes, overload, outages</li></ul></div><div><b>Reliability</b><small>Does it do the right thing, consistently?</small><ul><li>Correct results, every time it’s used</li><li>Includes durability: no data lost</li><li>Hurt by: bugs, double charges, corrupted data</li></ul></div></div>

It is hurt by bugs and by mishandled failures. A payment system can be highly available and unreliable, if it is always up but occasionally charges twice. Or reliable but not very available. Our goal is both, but when they conflict in a payment system, reliability wins: it is better to refuse a payment than to process it wrongly.

## Measuring reliability

### An analogy: the hospital { #s6 data-t=273 }

Here is an analogy for the whole chapter: a hospital. A hospital cannot simply close when something breaks. So it has backup generators, and several doctors on call. That is redundancy: no single machine or person whose absence stops care. During a disaster, a hospital uses triage: the most urgent patients are treated first, and routine check-ups are postponed.

<div class="slide sides"><div><b>Redundancy</b><ul><li>Backup generators, more than one doctor on call</li><li>No single person or machine whose absence stops care</li></ul></div><div><b>Degradation and shedding</b><ul><li>During a disaster: triage — the most urgent patients first</li><li>Routine check-ups are postponed, emergencies continue</li></ul></div><div><b>Drills</b><ul><li>Fire drills and power-cut tests before a real emergency</li><li>Practice turns panic into routine</li></ul></div></div>

That is graceful degradation and load shedding. And hospitals run fire drills and test their generators before a real emergency, so that when it happens, everyone knows what to do. That is chaos engineering and game days. Keep the hospital in mind; every technique we learn has a twin there.

### MTBF and MTTR: two ways to improve { #s7 data-t=323 }

Two classic measurements help us think. MTBF, the mean time between failures, says how often things break. MTTR, the mean time to recovery, says how quickly we fix them. Availability is roughly MTBF divided by MTBF plus MTTR. Suppose a system fails once every 30 days, which is 43,200 minutes, and each failure takes 60 minutes to fix. That gives about 99.86%.

<div class="slide sums"><p class="soft">MTBF = mean time between failures (how often things break)</p><p class="soft">MTTR = mean time to recovery (how fast we fix them)</p><p>Availability ≈ MTBF ÷ (MTBF + MTTR)</p><p>Fails every 30 days (43,200 min), fixed in 60 min → 43,200 ÷ 43,260 ≈ 99.86%</p><p class="key">Fix in 6 min instead → 43,200 ÷ 43,206 ≈ 99.986%</p><p class="key">Faster recovery is often cheaper than fewer failures</p></div>

Now keep the same failures, but recover in six minutes, perhaps with automatic failover. Availability jumps to about 99.986%. This is an important lesson: making recovery fast is often cheaper and easier than making failures rare. Much of this chapter is about fast, automatic recovery.

### SLI, SLO, SLA { #s8 data-t=383 }

To manage reliability, we must measure it. Google’s Site Reliability Engineering practice popularized three terms. A service level indicator, or SLI, is a measurement of how the service behaves, from the user’s point of view: for example, the percentage of payment requests that succeed, or the ninety-ninth [percentile](../../glossary.md#percentile){.term} latency.

<div class="slide"><table><thead><tr><th scope="col">Term</th><th scope="col">Meaning</th><th scope="col">Payment API example</th></tr></thead><tbody><tr><td>SLI — indicator</td><td>A measurement of service behavior</td><td>% of payment requests that succeed; p99 latency</td></tr><tr><td>SLO — objective</td><td>Your internal target for an SLI</td><td>99.95% succeed over 30 days; p99 &lt; 800 ms</td></tr><tr><td>SLA — agreement</td><td>A contract with customers, with penalties</td><td>99.9% monthly, or service credits are paid</td></tr></tbody></table></div>

A service level objective, or [SLO](../../glossary.md#slo){.term}, is the target the team sets for an SLI: 99.95% of payment requests succeed over 30 days, and p99 latency stays under 800 milliseconds. A service level agreement, or SLA, is a contract with customers, with consequences, such as refunds or service credits, if it is missed.

Notice the SLA is looser than the SLO: 99.9 versus 99.95. Teams aim higher internally than they promise externally, so they get a warning before they owe anyone money.

### Choosing good SLIs { #s9 data-t=454 }

Choosing indicators well matters. Measure what users experience: the success rate of real requests, not whether a server process happens to be running. A server can be running and returning errors to everyone. Use high percentiles for latency, as [Chapter 4](../ch04/index.md) taught, not averages, which hide the slow tail.

<div class="slide"><p class="intro">Measure what users experience:</p><ol><li>Success rate of real requests, not ‘is the server process running’</li><li>Latency at high percentiles (p95, p99), not averages</li><li>Measured as close to the user as possible (load balancer, client)</li><li>Few and meaningful: 2-4 per service</li><li>For data systems: freshness and correctness, too</li></ol></div>

Measure close to the user, for example at the [load balancer](../../glossary.md#load-balancer){.term}, which sees every request, including those that never reached a healthy server. Keep the list short: two to four indicators per service. And for data pipelines, measure freshness, how old the data is, and correctness, not just whether jobs ran.

A good SLI is one where, if it is bad, users are unhappy, and if it is good, they are not.

### Example SLOs for our messaging app { #s10 data-t=509 }

Let’s make this concrete with our messaging app. We start from user journeys, not servers. For sending a message, the indicator is the percentage of send requests answered successfully, with an objective of 99.95%. And latency matters too: 99% of sends acknowledged within 300 milliseconds. For delivery, 99.9% of messages reach an online recipient within two seconds.

<div class="slide"><table><thead><tr><th scope="col">User journey</th><th scope="col">SLI</th><th scope="col">SLO (30 days)</th></tr></thead><tbody><tr><td>Send a message</td><td>% of send requests answered successfully</td><td>99.95%</td></tr><tr><td>Send latency</td><td>% of sends acknowledged within 300 ms</td><td>99%</td></tr><tr><td>Message delivery</td><td>% of messages delivered to an online recipient within 2 s</td><td>99.9%</td></tr><tr><td>Load history</td><td>% of history requests that succeed</td><td>99.9%</td></tr><tr><td>Upload photo</td><td>% of uploads that succeed</td><td>99.5%</td></tr></tbody></table></div>

Loading history gets 99.9%, and photo uploads, which users retry happily, get a looser 99.5%. Notice that different journeys get different targets. The most important features get the strictest objectives, and the strictest objectives cost the most.

### Error budgets { #s11 data-t=563 }

An SLO also creates something useful: an error budget. If the objective is 99.95%, then 0.05% of requests are allowed to fail. That is the budget. With 10 million payment requests a month, that is 5,000 failures. Or, in time, about 21 and a half minutes of complete outage per 30-day month, the same number we calculated in [Chapter 4](../ch04/index.md).

<div class="slide sums"><p class="soft">SLO: 99.95% of requests succeed over 30 days</p><p>Error budget = 100% − 99.95% = 0.05% of requests may fail</p><p class="key">At 10 million requests per month: 0.0005 × 10,000,000 = 5,000 failures allowed</p><p class="key">Or in time: 0.0005 × 43,200 min ≈ 21.6 minutes of full outage</p><p class="soft">Budget left → ship features faster · Budget spent → freeze risky changes, fix reliability</p></div>

Here is why it is powerful. The budget turns reliability into a shared, objective decision. If plenty of budget remains, the team can release features quickly and take reasonable risks. If the budget is spent, the team slows down, freezes risky changes, and works on reliability. It ends the endless argument between moving fast and being careful, by measuring it.

And it reminds everyone that 100% is the wrong target: users cannot tell the difference beyond a point, and every extra nine is very expensive.

### An error budget policy { #s12 data-t=634 }

An error budget only works if everyone agrees in advance what happens when it runs low. This is called an error budget policy. While budget remains, the team ships features at normal speed. If the budget is burning fast, for example if a whole day’s worth is lost in an hour, an alert wakes the on-call engineer.

<div class="slide"><p class="intro">Agreed in advance by product and engineering:</p><ol><li>Budget left → ship features at normal speed</li><li>Budget burning fast → alert the on-call engineer (burn-rate alert)</li><li>Budget spent → freeze risky launches; focus on reliability work</li><li>Big incident → write a blameless postmortem</li></ol></div>

This is called a burn-rate alert. If the budget is fully spent, risky launches are frozen, and the team works on reliability until the budget recovers. And any large incident gets a blameless postmortem: a written analysis of what happened and how to prevent it, focused on fixing systems, not blaming people. This policy turns arguments between speed and safety into a simple, shared rule.

### What each extra nine requires { #s13 data-t=687 }

What does each nine cost? 99%, about seven hours of downtime a month, can be achieved with one server and a person who restarts it. 99.9, about 43 minutes, needs redundant servers, automatic restarts, and good monitoring. 99.95, about 22 minutes, needs multiple zones, automatic failover, and deployments without downtime.

<div class="slide"><table><thead><tr><th scope="col">Target</th><th scope="col">Downtime / month</th><th scope="col">Typically requires</th></tr></thead><tbody><tr><td>99%</td><td>≈ 7.2 hours</td><td>One server, manual recovery</td></tr><tr><td>99.9%</td><td>≈ 43 minutes</td><td>Redundant servers, automatic restarts, good monitoring</td></tr><tr><td>99.95%</td><td>≈ 22 minutes</td><td>Multi-zone, automatic failover, zero-downtime deploys</td></tr><tr><td>99.99%</td><td>≈ 4.3 minutes</td><td>Everything above + fast detection, practiced runbooks, multi-region options</td></tr><tr><td>99.999%</td><td>≈ 26 seconds</td><td>Multi-region active-active, extreme automation, large dedicated teams</td></tr></tbody></table></div>

Four nines, about four minutes, means problems must be detected and fixed within minutes, automatically, with practiced procedures. And five nines, under half a minute a month, generally requires active multi-region systems and serious investment. Choose the target the business genuinely needs. Every nine roughly multiplies the effort.

{{simulation}}

### Dependencies multiply { #s14 data-t=743 }

Here is a subtle but important point. Suppose your service needs five other services to answer each request, and each is 99.9% available. Your request succeeds only if all five succeed, so your availability is at most 0.999 to the power of five: about 99.5%.

<div class="slide sums"><p class="soft">Your service calls 5 dependencies in series, each 99.9% available</p><p>Your availability ≤ 0.999⁵ ≈ 0.995 → 99.5%</p><p>That is about 3.6 hours of outage per month — 5× worse than any one part</p><p class="key">Two redundant copies of one dependency, each 99%: 1 − 0.01² = 99.99%</p><p class="key">Series multiplies failures; parallel redundancy multiplies successes</p></div>

That is around three and a half hours of outage per month, five times worse than any single part. Dependencies in a chain multiply their failures. Redundancy works the other way. With two independent copies of a component, each only 99% available, both must fail at once for an outage: one minus 0.01 squared, which is 99.99%.

So: fewer dependencies in the critical path, and redundant copies of the ones you keep.

### Quick check

{{ask 13/1}}
