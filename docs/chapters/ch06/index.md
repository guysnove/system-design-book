---
title: "6. Databases and data storage"
description: "Chapter 6 of System Design: From Zero to Advanced."
chapter: 6
---

# 6. Databases and data storage

{{chapter_header}}

Every system we have designed so far has a cylinder at the end of its arrows, labeled “database”. In this chapter, we open that cylinder. This is a long and important chapter, because in almost every real system, the database is where the hardest problems live.
{ .lead }

### Two hard questions { #s1 data-t=26 }

Imagine a social app with 2 billion posts. Two questions. First: a user opens Ada’s profile. The app must find Ada’s 20 newest posts among 2 billion, in a few milliseconds. Reading every post to check its author would take minutes. How? Second: someone transfers money in the app, and at that exact moment, the server loses power, halfway through saving.

<figure markdown="span">![A social app with 2 billion posts asks its database for Ada’s 20 newest posts, in 5 ms. A second question: if the power goes out during a save, what survives?](../../assets/fig/06-01.webp){ width=1280 height=426 loading=lazy }</figure>

What is on the disk when it comes back? Half a transfer? Databases are the technology built to answer both questions. By the end of this chapter, you will understand how.

## By the end of this chapter you can

- Explain what a database does that plain files and memory cannot.
- Design relational tables with [primary keys](../../glossary.md#primary-key){.term}, foreign keys, and [indexes](../../glossary.md#index){.term}.
- Write basic [SQL](../../glossary.md#sql){.term}, including joins, and reason about how expensive a query is.
- Explain [normalization](../../glossary.md#normalization){.term}, denormalization, [transactions](../../glossary.md#transaction){.term}, and the four ACID properties.
- Compare relational and [NoSQL](../../glossary.md#nosql){.term} databases, such as PostgreSQL, MySQL, MongoDB, and Cassandra, and choose the right one for a use case.

The worked example designs the database for a social media app.

{{lessons}}
