---
title: "Quiz and practice"
description: "Chapter 6 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 6
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Model data in tables with primary keys, foreign keys, and constraints. Normalize first, so each fact lives in one place, and denormalize deliberately, for measured read problems.
2. Indexes make reads fast, at a cost to writes. Transactions, with their ACID guarantees, keep data correct through crashes and concurrency.
3. Choose databases by access pattern. A relational database is the strong default, and NoSQL specialists earn their place when requirements demand them.

!!! warning "People often say"

    **“NoSQL is faster and more modern, so it is better.”**

    Every database is fast for the access patterns it was designed for, and awkward for others. Cassandra will not help with flexible reporting queries, and PostgreSQL handles enormous workloads very well. Let the requirements decide.

## Think it through

Try to answer in your own words before you open each answer.

??? question "The profile query, a user’s newest posts, is slow, and `EXPLAIN` shows a full scan of the posts table. What do you add?"

    A composite index on `posts`, `user_id` first, then `created_at` descending: the equality column first, then the sort column.

??? question "Why increase the like count with `like_count = like_count + 1` inside a transaction, rather than reading it into the app, adding one, and writing it back?"

    Because reading and writing in the app loses updates when two likes happen at the same moment. The database’s own increment, in the same transaction as the insert, keeps the count exact.

??? question "Name one strength and one weakness of designing a separate Cassandra table for each query."

    Strength: each planned query reads a single partition, so it stays fast at huge scale. Weakness: data is duplicated across tables, and new, unplanned questions are hard to answer.

## Check yourself

{{quiz}}

## Practice

Design the database for an online course platform with students, courses, lessons, enrollments, and quiz attempts. Write the `CREATE TABLE` statements, the three most important queries, and the indexes they need. Then try it for real in SQLite with Python, and use `EXPLAIN QUERY PLAN` to confirm your indexes are used.
