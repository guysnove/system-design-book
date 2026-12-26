# Chapter 8: round robin against least connections. Times are for the fast requests only.
import random
def simulate(policy, n=50_000, servers=3, workers=2, rate=55, seed=7):
    random.seed(seed)
    slots = [[0.0] * workers for _ in range(servers)]   # when each worker becomes free
    ends = [[] for _ in range(servers)]                 # finish times of each server's requests
    t, rr, lat = 0.0, 0, []
    for _ in range(n):
        t += random.expovariate(rate)                   # about 55 requests arrive per second
        dur = 0.5 if random.random() < 0.05 else 0.05   # 5% slow (500 ms), 95% fast (50 ms)
        open_conns = [sum(e > t for e in ends[i][-50:]) for i in range(servers)]
        s = rr % servers if policy == "round robin" else open_conns.index(min(open_conns))
        rr += 1
        k = slots[s].index(min(slots[s]))               # earliest free worker on that server
        start = max(t, slots[s][k]); slots[s][k] = start + dur
        ends[s].append(start + dur)
        if dur < 0.1: lat.append(start + dur - t)
    lat.sort()
    return [lat[int(len(lat) * q)] * 1000 for q in (0.5, 0.95, 0.99)]
for p in ("round robin", "least connections"):
    print(f"{p:17s}  p50 {{:4.0f}} ms   p95 {{:4.0f}} ms   p99 {{:4.0f}} ms".format(*simulate(p)))
