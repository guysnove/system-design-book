# Chapter 11: how many of 100,000 keys move when a fifth server joins four?
import bisect, hashlib
h = lambda s: int(hashlib.md5(s.encode()).hexdigest(), 16)
def ring(nodes, points=100): return sorted((h(f"{n}#{i}"), n) for n in nodes for i in range(points))
def owner(r, key): return r[bisect.bisect(r, (h(key),)) % len(r)][1]
keys = [f"user{i}" for i in range(100_000)]
a, b = ring("ABCD"), ring("ABCDE")
print(f"hash modulo N:      {sum(h(k) % 4 != h(k) % 5 for k in keys) / len(keys):.1%} of keys move")
print(f"consistent hashing: {sum(owner(a, k) != owner(b, k) for k in keys) / len(keys):.1%} of keys move")
