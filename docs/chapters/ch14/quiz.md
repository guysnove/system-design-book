---
title: "Quiz and practice"
description: "Chapter 14 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 14
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Race conditions come from “check then act” on shared data. The cure is to make the check and the act one atomic step.
2. Prefer atomic, conditional updates in the database. Choose optimistic concurrency when conflicts are rare, and pessimistic locking when they are frequent. Prevent deadlocks with a consistent lock order.
3. Across machines, use leases with fencing tokens, leader election, and consensus algorithms like Raft, through proven services such as etcd or ZooKeeper, rather than building your own.

!!! warning "People often say"

    **“Wrapping the code in a transaction makes it safe from races.”**

    Not necessarily. Under the common default, read committed, two transactions can both read the same stock and both sell it. Safety depends on the isolation level. Use conditional updates, row locks with `SELECT … FOR UPDATE`, or serializable isolation.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Two requests both read stock = 1, both subtract, and both write zero. What is this bug called, and what is the simplest fix?"

    A race condition, specifically a lost update caused by “check then act”. The simplest fix is one atomic conditional update: `stock = stock - 1`, where `stock > 0`, then check how many rows were affected.

??? question "A worker’s lease expired during a long pause, but when it wakes, it still tries to write. What prevents corruption?"

    Fencing tokens. Each lock grant comes with an increasing number, and the storage rejects any write carrying a token lower than the highest it has seen.

??? question "Why do Raft and ZooKeeper clusters usually have three or five nodes, rather than two or four?"

    Decisions need a majority. Three nodes tolerate one failure, and five tolerate two. Four nodes need three for a majority, so they still tolerate only one failure, and two nodes tolerate none. Odd numbers give the most safety per machine.

## Check yourself

{{quiz}}

## Practice

Design a meeting room booking system for a company of 5,000 people. How do you prevent two bookings of the same room at the same time? Would you choose optimistic or pessimistic concurrency, and why, based on how often conflicts happen? How do you handle a tentative hold that expires? And which background job, if any, needs leader election?
