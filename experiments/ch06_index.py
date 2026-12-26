# Chapter 6: how much does an index help? One million rows in SQLite.
import random, sqlite3, time
random.seed(1)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE posts (id INTEGER PRIMARY KEY, user_id INTEGER, body TEXT)")
db.executemany("INSERT INTO posts (user_id, body) VALUES (?, ?)", ((random.randint(1, 100_000), "hi") for _ in range(1_000_000)))
def timed(q):
    t = time.perf_counter(); n = len(db.execute(q).fetchall())
    return f"{n} rows in {(time.perf_counter() - t) * 1000:.3f} ms"
q = "SELECT * FROM posts WHERE user_id = 4242"
print("without index:", db.execute("EXPLAIN QUERY PLAN " + q).fetchone()[3], "->", timed(q))
db.execute("CREATE INDEX idx_posts_user ON posts(user_id)")
print("with index:   ", db.execute("EXPLAIN QUERY PLAN " + q).fetchone()[3], "->", timed(q))
