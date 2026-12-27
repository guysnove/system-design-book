---
title: "SQL"
description: "Chapter 6, lesson 2 of System Design: From Zero to Advanced."
chapter: 6
lesson: 2
---

# SQL

{{where}}

### SQL in five statements { #s11 data-t=569 }

Relational databases speak SQL, the Structured Query Language, which is over 40 years old and still everywhere. Five statements cover most daily work. `CREATE TABLE` defines a table, its columns, types, and constraints. `INSERT` adds rows. `SELECT` asks questions. This one reads: “Give me the ID and body of posts, where the user ID is 1, newest first, at most 20.”

```{ .sql title="CREATE — define a table" }
CREATE TABLE posts (id BIGINT PRIMARY KEY, user_id BIGINT REFERENCES users(id),
                    body TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL);
```

```{ .sql title="INSERT — add rows" }
INSERT INTO posts (id, user_id, body, created_at) VALUES (10, 1, 'Hello world', now());
```

```{ .sql title="SELECT — ask questions" }
SELECT id, body FROM posts WHERE user_id = 1 ORDER BY created_at DESC LIMIT 20;
```

```{ .sql title="UPDATE / DELETE — change or remove" }
UPDATE posts SET body = 'Hello, world!' WHERE id = 10;
DELETE FROM posts WHERE id = 10;
```

Notice SQL is declarative: you describe what you want, not how to find it. The database’s query planner figures out the how. That is a huge advantage. `UPDATE` changes rows, and `DELETE` removes them. Always use them with a `WHERE` clause.

An `UPDATE` without a `WHERE` clause changes every single row in the table, a mistake that has caused many real outages, which is one reason production changes are reviewed and run inside transactions.

### JOIN: combining tables { #s12 data-t=634 }

A join combines rows from two tables, using a matching rule. This query takes each post, finds the user whose ID equals the post’s user ID, and returns the author’s name next to the post body. The result is a new, temporary table. Each post now carries its author’s name, even though the name is stored only once, in the users table.

```{ .sql title="Query" }
SELECT users.name, posts.body
FROM posts
JOIN users ON users.id = posts.user_id
WHERE posts.created_at > '2026-11-01';
```

```{ .text title="Result" }
name  | body
------+---------------
Bayo  | First post!
Ada   | Learning SQL
```

Joins are powerful, and with the right indexes, fast. But joining many large tables can become expensive, and joins across different machines are especially hard. Keep that thought, because it explains a lot about NoSQL databases and about scaling in [Chapter 11](../ch11/index.md).

### Running real SQL with Python and SQLite { #s13 data-t=683 }

You can try SQL right now, because Python includes a small database engine called SQLite. We open a database in memory, and create two tables, users and posts, with a foreign key from posts to users. We insert two users and three posts. Notice the question marks: values are passed separately from the SQL text.

```{ .python }
import sqlite3
db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE);
CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
                    body TEXT NOT NULL, created_at TEXT NOT NULL);
""")
db.execute("INSERT INTO users (id, name, email) VALUES (1, 'Ada', 'ada@mail.example')")
db.execute("INSERT INTO users (id, name, email) VALUES (2, 'Bayo', 'bayo@mail.example')")
db.executemany("INSERT INTO posts (user_id, body, created_at) VALUES (?, ?, ?)",
    [(1, 'Hello world', '2026-11-01'), (2, 'First post!', '2026-11-02'), (1, 'Learning SQL', '2026-11-03')])
for row in db.execute("""SELECT users.name, posts.body FROM posts
                         JOIN users ON users.id = posts.user_id
                         WHERE users.name = 'Ada' ORDER BY posts.created_at"""):
    print(row)
```

```{ .text .output title="Output" }
('Ada', 'Hello world')
('Ada', 'Learning SQL')
```

This is called a parameterized query, and it is essential for security: it prevents an attack called SQL injection, where malicious input is treated as SQL code. Never build queries by gluing strings together. Then we join posts with users, keep only Ada’s posts, and sort by date. The real output: Ada’s two posts, in order.

SQLite is great for learning, testing, and phones. On servers, the same SQL runs on systems like PostgreSQL and MySQL.

### SQL injection: why parameters matter { #s14 data-t=749 }

Let’s see exactly why parameterized queries matter. Suppose code builds SQL by gluing in what the user typed. An attacker types a name containing a quote, followed by `OR 1=1`. The quote ends the string early, and the rest becomes part of the SQL itself. The condition is now always true, and the query returns every user in the database.

```{ .python title="Dangerous: gluing user input into SQL" }
name = request.args["name"]          # attacker types:  x' OR '1'='1
db.execute("SELECT * FROM users WHERE name = '" + name + "'")
# becomes: SELECT * FROM users WHERE name = 'x' OR '1'='1'   → returns EVERY user
```

```{ .python title="Safe: parameterized query" }
db.execute("SELECT * FROM users WHERE name = ?", (name,))
# the input is always treated as data, never as SQL
```

Worse inputs can delete tables or read passwords. This attack, SQL injection, has caused some of the largest data breaches in history. The fix is simple and absolute: always pass user input as parameters, using placeholders like question marks. The database receives the SQL and the values separately, so input is always treated as data, never as code. ORMs do this for you. Never build SQL strings from user input.

### Counting and grouping { #s15 data-t=813 }

SQL can also summarize. `GROUP BY` collects rows into groups, here one group per user, and `COUNT` tells how many rows are in each group. Other functions work the same way: sum, average, minimum, maximum. The result: user 1 wrote two posts, and user 2 wrote one. Reports, dashboards, and leaderboards are built from queries like this.

```{ .sql title="How many posts has each user written?" }
SELECT user_id, COUNT(*) AS post_count
FROM posts
GROUP BY user_id
ORDER BY post_count DESC
LIMIT 3;
```

```{ .text title="Result" }
user_id | post_count
--------+-----------
      1 |          2
      2 |          1
```

But be careful in a live app: counting across billions of rows on every page view is expensive. Later in this chapter, we will see how storing a pre-computed count, called denormalization, solves this.

### Quick check

{{ask 6/2}}
