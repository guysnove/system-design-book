---
title: "Quiz and practice"
description: "Chapter 13 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 13
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Measure reliability with indicators and objectives that reflect user experience. Error budgets balance speed and safety, and every extra nine costs much more.
2. Build redundancy across independent failure domains, with tested failover, and let RTO and RPO, which come from the business, choose your disaster recovery strategy.
3. Use the resilience toolkit, timeouts, backoff with jitter, idempotency, circuit breakers, graceful degradation, and load shedding, and then prove it all works with chaos experiments and game days.

!!! warning "People often say"

    **“The goal is 100% uptime.”**

    100% is impossible, and chasing it freezes progress and wastes money. The goal is the right objective for users and the business, and spending the error budget wisely: on shipping improvements, not on preventable incidents.

## Think it through

Try to answer in your own words before you open each answer.

??? question "The objective is 99.9% over 30 days. How many minutes of complete outage does the error budget allow?"

    0.001 times 43,200 minutes: about 43 minutes.

??? question "The business can lose at most five minutes of orders, and can be down at most one hour. Which disaster recovery strategy fits?"

    With an RPO of five minutes and an RTO of one hour, pilot light or warm standby, with continuous replication. Backup and restore would lose and take too much.

??? question "A payment server crashed after calling the bank, but before saving the result. What prevents a double charge?"

    The payment was durably marked `SUBMITTED` before the call. The retry, or the reconciler, sees that, and asks the bank or resends with the same idempotency key, instead of charging again.

## Check yourself

{{quiz}}

## Practice

Design reliability for a hospital appointment booking system. Write three indicators and objectives, and compute the error budget. Choose RTO and RPO, and a disaster recovery strategy, and justify its cost. List graceful degradations, such as what still works if text message reminders fail. And plan two chaos experiments, each with a hypothesis.
