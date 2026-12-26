# Chapter 30: start the chat service, then measure it with 1, 10 and 50 clients at once.
import asyncio, os, statistics, subprocess, sys, time, httpx
here = os.path.dirname(os.path.abspath(__file__))
srv = subprocess.Popen([sys.executable, "-c",
    "import uvicorn; from app import build; "
    "uvicorn.run(build({'c%d' % i: {'u%d' % j for j in range(50)} for i in range(100)}), port=8099, log_level='warning')"],
    cwd=os.path.join(here, "chat_service"))
async def user(client, me, n, times, errors):
    for k in range(n):
        chat, u = f"c{k % 100}", f"u{k % 50}"
        t = time.perf_counter()
        a = await client.post(f"/chats/{chat}/messages", json={"text": f"hello {k}"}, headers={"x-user": u, "idempotency-key": f"{me}-{k}"})
        b = await client.get(f"/chats/{chat}/messages", params={"after": 0, "limit": 20}, headers={"x-user": u})
        times.append((time.perf_counter() - t) * 1000)
        errors += [r.status_code for r in (a, b) if r.status_code >= 400]
async def run(clients, each):
    times, errors = [], []
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8099", timeout=30, limits=httpx.Limits(max_connections=100)) as c:
        t0 = time.perf_counter()
        await asyncio.gather(*[user(c, f"{clients}-{i}", each, times, errors) for i in range(clients)])
        took = time.perf_counter() - t0
    times.sort(); p = lambda q: times[min(len(times) - 1, int(len(times) * q))]; pairs = len(times) / took
    print(f"{clients:>3} clients: {2 * pairs:5.0f} requests/s | one send+read: mean {statistics.mean(times):6.1f}  median {p(.5):6.1f}  "
          f"p95 {p(.95):6.1f}  p99 {p(.99):6.1f} ms | Little's law: {clients / pairs * 1000:6.1f} ms | errors {len(errors)}")
try:
    time.sleep(3)
    for clients, each in ((1, 600), (10, 200), (50, 100)): asyncio.run(run(clients, each))
finally:
    srv.terminate()
