# Chapter 10: how often is a read stale? Three replicas, 10,000 write-then-read rounds for each setting.
import random
random.seed(3)
def stale(w, r, n=3, rounds=10_000):
    bad = 0
    for _ in range(rounds):
        fresh = set(random.sample(range(n), w))              # replicas that already have the new value
        bad += not fresh & set(random.sample(range(n), r))   # did the read miss all of them?
    return bad / rounds
for w, r in ((1, 1), (1, 2), (2, 1), (2, 2), (3, 1)):
    print(f"W={w} R={r}  W+R>N: {str(w + r > 3):5}  stale reads: {stale(w, r):6.1%}")
