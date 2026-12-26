---
title: "Quiz and practice"
description: "Chapter 10 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 10
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Distributed systems face partial failure. Messages are lost, delayed, duplicated, and reordered. Slow looks the same as dead. And clocks disagree.
2. Replication gives availability, capacity, and locality, but forces a choice between strong and eventual consistency, with useful middle guarantees like read your own writes.
3. CAP says that during a partition, each operation must choose consistency or availability, and PACELC adds that even without partitions, we trade latency against consistency. Choose per operation, by business consequence.

!!! warning "People often say"

    **“CAP means pick any two, so we will choose consistency and availability.”**

    Partitions are not optional. They happen to every distributed system. The real decision is what each operation does during one: refuse or wait, staying consistent, or proceed and possibly diverge, staying available.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A request from node A to node B times out. What could have happened?"

    The request may have been lost. Or B processed it and the reply was lost. Or B is still working slowly. Or B crashed, before or after applying it. From A, they all look the same.

??? question "There are three replicas, and every write is confirmed by two. What is the smallest read quorum that always meets the latest completed write?"

    The rule is W plus R must be greater than N. 2 + R > 3 means R = 2.

??? question "During a partition between regions, should a ticket website let both regions sell the last seat? Which CAP choice is that?"

    No. It should refuse, or wait until the regions can coordinate. That is choosing consistency, CP, because selling the same seat twice costs real money and trust.

## Check yourself

{{quiz}}

## Practice

Design replication for a global note taking app, where users edit notes on a phone and a laptop, sometimes offline. Decide which data needs strong consistency and which can be eventual. Decide what happens when two devices edit the same note while offline. And describe the app’s behavior during a partition between regions.
