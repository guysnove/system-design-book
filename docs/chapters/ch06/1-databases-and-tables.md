---
title: "Databases and tables"
description: "Chapter 6, lesson 1 of System Design: From Zero to Advanced."
chapter: 6
lesson: 1
---

# Databases and tables

{{where}}

## Foundations

### What is a database? { #s3 data-t=118 }

A database is an organized collection of data. In everyday speech we also use the word for the software that manages it, more precisely called a database management system. Your application sends it questions and changes, usually written in a language called SQL.

<figure markdown="span">![An application sends an SQL query to the database engine. The engine plans the work, handles locks and checks, and reads and writes pages on the disk, where the data files and the log are.](../../assets/fig/06-03.webp){ width=1280 height=170 loading=lazy }</figure>

The database engine decides the fastest way to answer each question, coordinates many users changing data at the same time, checks the data obeys its rules, and stores everything durably on disk, in data files plus a special log. Think of a great librarian. You do not walk the shelves yourself.

You ask, and the librarian knows exactly where to look, keeps the catalog up to date, and makes sure two people do not check out the same book.

### Why not just use memory or files? { #s4 data-t=174 }

Why not keep data in the program’s memory, like the Python dictionaries in our earlier examples? Because memory is wiped when the program restarts or crashes, it is limited to one machine, and only that program can see it. Why not write data to files? Finding one customer means reading the whole file.

<div class="slide sides"><div><b>Program memory</b><small>A Python dictionary</small><ul><li>Gone on restart or crash</li><li>Limited by one machine’s RAM</li><li>Only that one program can see it</li></ul></div><div><b>Plain files</b><small>Write JSON to disk</small><ul><li>Finding one record means reading all</li><li>Two writers at once can corrupt the file</li><li>A crash mid-write leaves half a record</li></ul></div><div><b>A database</b><small>Built for this job</small><ul><li>Durable: survives crashes</li><li>Indexes find records fast</li><li>Safe concurrent access + transactions</li><li>Rules (constraints) keep data valid</li></ul></div></div>

If two servers write at once, they can overwrite each other’s changes, or corrupt the file. And if power fails in the middle of a write, you may be left with half a record. A database solves all of these. It is durable. It uses indexes to find records quickly.

It lets many clients read and write safely at the same time, with transactions. And it enforces rules that keep the data valid. Decades of engineering went into these guarantees, which is why we almost never build our own.

## Relational model

### Tables, rows, and columns { #s5 data-t=234 }

The most widely used kind of database is the relational database. It stores data in tables, which look a lot like spreadsheets. This is a table called `users`. Each column describes one attribute, with a name and a type: the ID is a number, the name is text, `joined_at` is a date. Each row is one record, one user.

<div class="slide wide"><table><thead><tr><th scope="col">id</th><th scope="col">name</th><th scope="col">email</th><th scope="col">joined_at</th></tr></thead><tbody><tr><td>1</td><td>Ada</td><td>ada@mail.example</td><td>2026-01-14</td></tr><tr><td>2</td><td>Bayo</td><td>bayo@mail.example</td><td>2026-02-03</td></tr><tr><td>3</td><td>Chen</td><td>chen@mail.example</td><td>2026-03-22</td></tr></tbody></table></div>

Unlike a spreadsheet, the structure is strict. Every row has exactly these columns, and every value must match its column’s type. This fixed structure is called the schema. It is decided in advance, and the database enforces it, which catches many bugs before bad data ever gets stored.

### Where the relational model came from { #s6 data-t=281 }

A little history helps explain why relational databases are designed the way they are. In 1970, Edgar Codd, a researcher at IBM, proposed storing data as relations, which we call tables, based on mathematical set theory. His key idea was independence: programs should describe what data they want, not how to walk through storage to find it.

<div class="slide"><p class="intro">A little history that still shapes every database:</p><ol><li>1970: Edgar F. Codd at IBM proposes storing data as relations (tables)</li><li>Programs say WHAT they want; the system decides HOW to find it</li><li>1970s: SQL and the first relational systems; 1980s-: commercial success</li><li>Today: PostgreSQL, MySQL, SQL Server, Oracle, SQLite — and still growing</li></ol></div>

Before that, programs followed pointers through data structures by hand, and changing the storage layout broke the programs. SQL and the first relational systems followed in the 1970s, and relational databases became the dominant way to store business data. Today, PostgreSQL, MySQL, Microsoft SQL Server, Oracle, and SQLite run a huge share of the world’s software.

An idea from over 50 years ago, still at the center of system design.

### Data types and constraints { #s7 data-t=349 }

Column definitions do more than name a type. They add constraints: rules the database refuses to break. `PRIMARY KEY` means every row has a unique ID. `NOT NULL` and `UNIQUE` on `email` mean every user has an email, and no two users share one. `CHECK` constraints enforce business rules, like “a balance can never be negative”.

<div class="slide"><table><thead><tr><th scope="col">Column definition</th><th scope="col">What the database guarantees</th></tr></thead><tbody><tr><td>id BIGINT PRIMARY KEY</td><td>Every row has a unique id</td></tr><tr><td>email TEXT NOT NULL UNIQUE</td><td>Always present; no two users share it</td></tr><tr><td>balance NUMERIC(12,2) CHECK (balance &gt;= 0)</td><td>Exact money amounts; never negative</td></tr><tr><td>joined_at TIMESTAMPTZ DEFAULT now()</td><td>Filled in automatically if omitted</td></tr><tr><td>user_id BIGINT REFERENCES users(id)</td><td>Must point to a real user (foreign key)</td></tr></tbody></table></div>

Notice the `NUMERIC` type for money: never store money as floating point numbers, which cannot represent amounts like ten cents exactly. Defaults fill in values automatically. And `REFERENCES` creates a foreign key, which we will look at next. Every rule you put in the database protects the data from every application that touches it, including buggy ones written years from now.

### NULL: “unknown”, not “empty” { #s8 data-t=402 }

One special value causes many beginner bugs: `NULL`. It means no value, or unknown. It is not zero, and not an empty string. If Ada’s phone is `NULL`, we do not know her phone. An empty string might mean we know she has none. Here is the trap. In SQL, comparing anything with `NULL` gives unknown, not true.

```{ .text title="NULL means ‘no value / unknown’" }
phone = NULL   ← we don't know Ada's phone
phone = ''     ← we know she has none (empty string)
```

```{ .sql title="A classic trap" }
SELECT * FROM users WHERE phone = NULL;     -- returns NOTHING, ever
SELECT * FROM users WHERE phone IS NULL;    -- correct
```

So `WHERE phone = NULL` returns nothing, ever. The correct test is `WHERE phone IS NULL`. Because nulls complicate logic, a good habit is to declare columns `NOT NULL` unless there is a real reason a value can be missing.

### Primary keys { #s9 data-t=446 }

Every table needs a primary key: a column, or combination of columns, that uniquely identifies each row and never changes. You could use something from the real world, called a natural key, like an email address. But people change emails, phone numbers get reassigned, and some identifiers are private.

<div class="slide sides"><div><b>Natural key</b><small>Something from the real world</small><ul><li>Email, national ID, phone number</li><li>Can change (people change emails)</li><li>May be private or not truly unique</li></ul></div><div><b>Surrogate key</b><small>An ID the system invents</small><ul><li>Auto-increment number: 1, 2, 3…</li><li>Or random UUID: 3f2a9c…</li><li>Never changes, means nothing outside</li></ul></div></div>

So most systems use a surrogate key: an ID the system invents, which has no meaning outside the database and never changes. The simplest is an auto-incrementing number. In distributed systems, many teams prefer random IDs, such as UUIDs, or time-ordered IDs, which can be generated on any machine without asking a central counter.

The [trade-off](../../glossary.md#tradeoff){.term}: sequential numbers are compact and fast, but reveal how many records exist, and need coordination across machines.

### Foreign keys and relationships { #s10 data-t=509 }

Data is connected. A user writes many posts, and each post has exactly one author. This is a one-to-many relationship. We store it by putting the author’s ID in each post, in a column called `user_id`. That column is a foreign key: a reference to a primary key in another table.

<figure markdown="span">![Two kinds of relations. One-to-many: many posts point to one user, through the column user_id. Many-to-many: a join table called enrollments points to both students and courses, with one row for each student in each course.](../../assets/fig/06-10.webp){ width=1280 height=529 loading=lazy }</figure>

The database guarantees every post points to a real user, and can refuse to delete a user who still has posts. Some relationships are many-to-many. A student takes many courses, and a course has many students. We cannot store a list inside one column, so we add a third table, called a join table, here `enrollments`.

Each row says: this student is in this course. Following foreign keys to combine tables is what the word “relational” is about, and it is done with a join.

### Quick check

{{ask 6/1}}
