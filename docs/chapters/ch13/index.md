---
title: "13. Reliability, availability and fault tolerance"
description: "Chapter 13 of System Design: From Zero to Advanced."
chapter: 13
---

# 13. Reliability, availability and fault tolerance

{{chapter_header}}

Throughout this book, we kept asking: what happens when this fails? In this chapter, we turn that question into a discipline, with precise definitions, measurable targets, and a toolkit of patterns. This is the chapter where system design meets real-world operations.
{ .lead }

### Two ways to lose a customer’s money { #s1 data-t=26 }

A customer pays 120 dollars of rent through an app. The payment server sends the charge to the bank, and at that exact moment, the server crashes. The customer’s screen shows an error. They tap pay again. Now there are two ways to fail them. If the first charge went through, they may be charged twice, 240 dollars.

<figure markdown="span">![Picture: Two ways to lose a customer’s money. It shows: charge; EXTERNAL; Customer; Payment server; Bank; pays $120 rent; crashes mid-request](../../assets/fig/13-01.webp){ width=1280 height=168 loading=lazy }</figure>

If our system lost track of the first charge, the landlord may never be told the rent was paid. For a payment system, being down for a minute is bad. Being wrong is far worse. By the end of this chapter, you will know how to design a payment system that survives server crashes without ever charging twice or losing a payment.

### Why reliability matters { #s2 data-t=74 }

Before we start, why does reliability deserve a whole chapter? Because downtime is expensive. For a large online shop, every minute of outage can lose thousands of dollars in sales, and, worse, the trust of customers, which takes much longer to win back. And at scale, failure is not rare: it is normal.

<div class="slide sides"><div><b>Cost of downtime</b><ul><li>A large online shop can lose thousands of dollars per minute</li><li>Lost trust lasts longer than the outage</li></ul></div><div><b>Failure is normal at scale</b><ul><li>10,000 disks with a 2% yearly failure rate → about 4 die every week</li><li>Networks drop packets, deploys go wrong, zones lose power</li></ul></div></div>

Imagine 10,000 disks, each with a 2% chance of failing in a year. That is 200 failures a year, about four every single week. Add network glitches, bad deployments, and power cuts, and you see that something, somewhere, is always broken. So the question is never how do we avoid all failures. It is: how do we keep serving users while parts are failing?

## By the end of this chapter you can

- Distinguish reliability from availability, and define the measures engineers use: service level indicators, objectives, and agreements, plus [error budgets](../../glossary.md#error-budget){.term}.
- Use [redundancy](../../glossary.md#redundancy){.term}, [failover](../../glossary.md#failover){.term}, and multi-zone and multi-region deployments.
- Plan disaster recovery with two numbers: [RTO](../../glossary.md#rto-rpo){.term} and RPO.
- Apply the resilience toolkit: timeouts, retries with [exponential backoff](../../glossary.md#backoff){.term}, [circuit breakers](../../glossary.md#circuit-breaker){.term}, and [graceful degradation](../../glossary.md#graceful-degradation){.term}.
- Explain chaos engineering: breaking things on purpose to prove the system survives.

Our demonstration designs a payment processing system that tolerates server failures.

### Words you will meet in this chapter { #s4 data-t=177 }

A few words first, because they are easy to mix up. A fault is one part going wrong: a disk dies, or a network call times out. A failure is when the whole system stops giving users what they need. Fault tolerance means faults happen, but they do not turn into failures.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Fault</td><td>One part goes wrong (a disk dies, a call times out)</td></tr><tr><td>Failure</td><td>The system stops giving users what they need</td></tr><tr><td>Fault tolerance</td><td>Faults happen, but they do not become failures</td></tr><tr><td>Failover</td><td>Switching work from a broken part to a healthy copy</td></tr><tr><td>Degradation</td><td>Working with fewer features instead of not at all</td></tr></tbody></table></div>

Failover means switching work from a broken part to a healthy copy. And degradation means continuing with fewer features, instead of stopping entirely. Our whole goal in this chapter is to stop faults from becoming failures.

{{lessons}}
