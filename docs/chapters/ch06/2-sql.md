---
title: "SQL"
description: "Chapter 6, lesson 2 of System Design: From Zero to Advanced."
chapter: 6
lesson: 2
---

# SQL

{{where}}

### SQL in five statements { #s11 data-t=569 }

Relational databases speak SQL, the Structured Query Language, which is over 40 years old and still everywhere. Five statements cover most daily work. Create table defines a table, its columns, types, and constraints. Insert adds rows. Select asks questions. This one reads: give me the ID and body of posts, where the user ID is one, newest first, at most 20.

<figure markdown="span">![Code: SQL in five statements](../../assets/fig/06-11.webp){ width=1280 height=551 loading=lazy }</figure>

Notice SQL is declarative: you describe what you want, not how to find it. The database’s query planner figures out the how. That is a huge advantage. Update changes rows, and delete removes them. Always with a where clause.

An update without a where clause changes every single row in the table, a mistake that has caused many real outages, which is one reason production changes are reviewed and run inside transactions.

### JOIN: combining tables { #s12 data-t=634 }

A join combines rows from two tables, using a matching rule. This query takes each post, finds the user whose ID equals the post’s user ID, and returns the author’s name next to the post body. The result is a new, temporary table. Each post now carries its author’s name, even though the name is stored only once, in the users table.

<figure markdown="span">![Code: JOIN: combining tables](../../assets/fig/06-12.webp){ width=1280 height=422 loading=lazy }</figure>

Joins are powerful, and with the right indexes, fast. But joining many large tables can become expensive, and joins across different machines are especially hard. Keep that thought, because it explains a lot about NoSQL databases and about scaling in [Chapter 11](../ch11/index.md).

### Running real SQL with Python and SQLite { #s13 data-t=683 }

You can try SQL right now, because Python includes a small database engine called SQLite. We open a database in memory, and create two tables, users and posts, with a foreign key from posts to users. We insert two users and three posts. Notice the question marks: values are passed separately from the SQL text.

<figure markdown="span">![Code: Running real SQL with Python and SQLite](../../assets/fig/06-13.webp){ width=1280 height=580 loading=lazy }</figure>

This is called a parameterized query, and it is essential for security: it prevents an attack called SQL injection, where malicious input is treated as SQL code. Never build queries by gluing strings together. Then we join posts with users, keep only Ada’s posts, and sort by date. The real output: Ada’s two posts, in order.

SQLite is great for learning, testing, and phones. On servers, the same SQL runs on systems like PostgreSQL and MySQL.

### SQL injection: why parameters matter { #s14 data-t=749 }

Let’s see exactly why parameterized queries matter. Suppose code builds SQL by gluing in what the user typed. An attacker types a name containing a quote, followed by `OR 1=1`. The quote ends the string early, and the rest becomes part of the SQL itself. The condition is now always true, and the query returns every user in the database.

<figure markdown="span">![Code: SQL injection: why parameters matter](../../assets/fig/06-14.webp){ width=1280 height=339 loading=lazy }</figure>

Worse inputs can delete tables or read passwords. This attack, SQL injection, has caused some of the largest data breaches in history. The fix is simple and absolute: always pass user input as parameters, using placeholders like question marks. The database receives the SQL and the values separately, so input is always treated as data, never as code. ORMs do this for you. Never build SQL strings from user input.

### Counting and grouping { #s15 data-t=813 }

SQL can also summarize. Group by collects rows into groups, here one group per user, and count tells how many rows are in each group. Other functions work the same way: sum, average, minimum, maximum. The result: user one wrote two posts, user two wrote one. Reports, dashboards, and leaderboards are built from queries like this.

<figure markdown="span">![Code: Counting and grouping](../../assets/fig/06-15.webp){ width=1280 height=448 loading=lazy }</figure>

But be careful in a live app: counting across billions of rows on every page view is expensive. Later in this chapter, we will see how storing a pre-computed count, called denormalization, solves this.

### Quick check

{{ask 6/2}}
