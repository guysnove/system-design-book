---
title: "Worked example: one million daily users"
description: "Chapter 4, lesson 5 of System Design: From Zero to Advanced."
chapter: 4
lesson: 5
---

# Worked example: one million daily users

{{where}}

### The task: a messaging app with 1 million daily users: assumptions { #s31 data-t=1813 }

This is the worked example of this chapter. We will estimate the infrastructure for our messaging app, with 1 million daily active users. Text messages only, one-to-one, as in [Chapter 1](../ch01/index.md). Step one, always: write down the assumptions. Each user sends 40 messages per day. A typical text message is short, maybe 100 bytes, plus IDs, timestamps, and status, so about 200 bytes stored per message.

<div class="slide"><table><thead><tr><th scope="col">Assumption</th><th scope="col">Value</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Daily active users</td><td>1,000,000</td><td>given</td></tr><tr><td>Messages sent per user per day</td><td>40</td><td>chat apps are used heavily</td></tr><tr><td>Average stored size per message</td><td>200 bytes</td><td>~100 B text + IDs, timestamps</td></tr><tr><td>Peak factor</td><td>5×</td><td>cautious; evening + events</td></tr><tr><td>Receipts per message</td><td>2 (delivered, read)</td><td>from Chapter 2’s example</td></tr><tr><td>Users online at the peak</td><td>30% of DAU</td><td>assumption to verify</td></tr></tbody></table></div>

We use a cautious peak factor of five. Each message causes two receipts, delivered and read. And at the busiest moment, 30% of daily users are online at the same time. Every one of these could be wrong. That is fine. They are written down, so anyone can challenge and update them.

### Step 2: Message volume and RPS { #s32 data-t=1868 }

Step two: volume. 1 million users times 40 messages is 40 million messages per day. 40 million divided by 86,400 is about 463 messages per second on average. Times the peak factor of five: about 2,300 messages per second at the busiest moments. But each message causes more than one operation: Alice’s send, the push to Bob, and two receipts flowing back.

<div class="slide sums"><p>Messages per day = 1,000,000 users × 40 = 40,000,000</p><p>Average = 40,000,000 ÷ 86,400 s ≈ 463 messages per second</p><p class="key">Peak = 463 × 5 ≈ 2,300 messages per second</p><p>Each message → 1 send + 1 delivery push + 2 receipts = 4 events</p><p class="key">Events: 4 × 2,300 ≈ 9,300 per second at peak</p></div>

Four events per message. So the servers must handle roughly 9,300 events per second at peak. Missing multipliers like this is a classic mistake: always ask: “What does one user action really cause?”

### Step 2b: Reading conversation history { #s33 data-t=1920 }

Messages are not only sent. They are read when users open a conversation and scroll through history. Let’s assume each user opens 20 conversations per day. That is 20 million opens per day: about 230 per second on average, and over 1,100 at peak. Each open loads the latest 50 messages, about 10 kilobytes.

<div class="slide sums"><p class="soft">Assume each user opens 20 conversations per day</p><p>Opens: 1,000,000 × 20 = 20,000,000 per day ≈ 230/s · peak ≈ 1,160/s</p><p>Each open loads the latest 50 messages × 200 bytes = 10 KB</p><p class="key">Messages read per day: 20,000,000 × 50 = 1 billion → read:write ≈ 25:1</p><p class="key">Data read per day ≈ 200 GB → cache the hottest 20% ≈ 40 GB of memory</p></div>

So the app reads about 1 billion messages per day, compared with 40 million written: a read to write ratio of about 25 to one. That is 200 gigabytes of reads per day, and caching the hottest 20% needs about 40 gigabytes of memory, a few cache servers. This is why recent conversations are a prime target for caching in [Chapter 7](../ch07/index.md).

### Step 3: Open connections { #s34 data-t=1975 }

Step three: connections. Remember from [Chapter 2](../ch02/index.md) that each online phone keeps one connection open to a chat server. 30% of 1 million is 300,000 open connections at the peak. Suppose one chat server can hold 50,000 open connections. That is an assumption we must test later. 300,000 divided by 50,000 is six servers.

<div class="slide sums"><p>Users online at peak = 30% × 1,000,000 = 300,000</p><p class="soft">Each online phone keeps 1 open connection (Chapter 2)</p><p class="soft">Assume one chat server can hold 50,000 connections</p><p>300,000 ÷ 50,000 = 6 servers</p><p class="key">+ headroom (run at ~60%) and survive 1 server failing → ≈ 11 servers</p></div>

But we do not want to run at 100%. If we aim for about 60%, six divided by 0.6 is ten. Add one spare in case a server fails, and we get about 11 chat servers. Notice that for chat, the number of open connections, not the number of messages, may decide the server count.

### Step 4: Storage { #s35 data-t=2028 }

Step four: storage. 40 million messages times 200 bytes is 8 billion bytes, which is 8 gigabytes per day. Times 365: about 2,920 gigabytes, or roughly 2.9 terabytes per year. With three copies for safety, 8.8 terabytes, and with indexes and metadata, perhaps 11 terabytes per year. That fits on a small number of database servers today.

<div class="slide sums"><p>Per day: 40,000,000 messages × 200 bytes = 8,000,000,000 bytes = 8 GB</p><p>Per year: 8 GB × 365 = 2,920 GB ≈ 2.9 TB</p><p class="key">3 copies for safety: ≈ 8.8 TB per year</p><p class="key">+ indexes and metadata (+30%): ≈ 11 TB per year</p></div>

But if users keep their history forever, it grows every year, and faster as the user base grows. This tells us early that we will eventually need to split the data across machines, the subject of [Chapter 11](../ch11/index.md).

### Step 4b: Can one database keep up? { #s36 data-t=2078 }

Let’s check the database against our numbers. At peak, about 2,300 messages per second are written, and receipts update message status, roughly double that again. Suppose, as an assumption to verify, that one well-tuned database server handles 5,000 to 10,000 simple writes per second. In year one, we need about 6,900 writes per second at peak.

<div class="slide sums"><p class="soft">Peak writes: ≈ 2,300 messages/s (+ receipts updating status ≈ 4,600/s)</p><p class="soft">Assume one well-tuned database primary handles ~5,000-10,000 simple writes/s</p><p>Year 1: ≈ 6,900 writes/s at peak → near the limit, little headroom</p><p class="key">Year 3 (×4): ≈ 27,600 writes/s → one machine is not enough</p><p class="soft">Plan from day one: batch receipts, and design for partitioning (Chapter 11)</p></div>

That works, but it is near the limit, with little headroom. In year three, four times more: about 27,600. One machine will not be enough. The estimate gives us two early decisions: reduce writes, for example by grouping receipts together, and design the data so it can later be split across several database servers. Discovering this on paper costs nothing. Discovering it in production, during an outage, costs a lot.

### Step 5: Bandwidth (and a surprise) { #s37 data-t=2139 }

Step five: bandwidth. 8 gigabytes of text per day, divided by 86,400 seconds, is about 93 kilobytes per second. Times eight is under one megabit per second on average, and under 4 megabits at peak. Even if protocols triple it, that is tiny. A home internet connection could carry it.

<div class="slide sums"><p>Text in: 8 GB/day ÷ 86,400 ≈ 93 KB/s × 8 ≈ 0.74 Mbit/s average</p><p class="key">Peak × 5 ≈ 3.7 Mbit/s — even ×3 for protocol overhead, tiny</p><p class="soft">What if 10% of messages were photos of 200 KB?</p><p>4,000,000 photos × 200 KB = 800 GB/day</p><p class="key">800 GB ÷ 86,400 × 8 ≈ 74 Mbit/s average in · 292 TB stored per year</p><p class="soft">Media is 100× the text → separate media storage + CDN</p></div>

Now a question a good engineer always asks: what if the requirements change? Suppose 10% of messages become photos, about 200 kilobytes each. That is 4 million photos per day, times 200 kilobytes: 800 gigabytes per day. About 74 megabits per second coming in, before anyone even views them, and 292 terabytes of new storage per year.

One small feature, photos, is 100 times bigger than all the text. This is why real messaging systems treat media completely separately, with object storage and content delivery networks. Estimation does not just size the system. It tells you where the real design problems are.

### The estimate as a tiny Python script { #s38 data-t=2216 }

It is worth turning an estimate into a tiny script. At the top, each assumption becomes a named constant, with a comment explaining it. Then each formula is one line: messages per day, average and peak requests per second, and storage per day and per year. Notice the division by `1e9`, which is Python’s way to write one billion. It converts bytes to gigabytes.

```{ .python }
DAU = 1_000_000            # daily active users
MSGS_PER_USER = 40         # messages sent per user per day
BYTES_PER_MSG = 200        # text + IDs + timestamps
PEAK_FACTOR = 5            # busiest second vs average
SECONDS_PER_DAY = 86_400

msgs_per_day = DAU * MSGS_PER_USER
avg_rps = msgs_per_day / SECONDS_PER_DAY
peak_rps = avg_rps * PEAK_FACTOR
storage_day_gb = msgs_per_day * BYTES_PER_MSG / 1e9
storage_year_tb = storage_day_gb * 365 / 1000

print(f"messages/day:   {msgs_per_day:,}")
print(f"average writes: {avg_rps:,.0f} per second")
print(f"peak writes:    {peak_rps:,.0f} per second")
print(f"storage:        {storage_day_gb:.1f} GB/day, {storage_year_tb:.2f} TB/year")
```

```{ .text .output title="Output" }
messages/day:   40,000,000
average writes: 463 per second
peak writes:    2,315 per second
storage:        8.0 GB/day, 2.92 TB/year
```

Running it prints exactly what we calculated by hand: 40 million messages a day, 463 writes per second on average, about 2,300 at peak, and 2.92 terabytes per year. Now, when a product manager asks “What if users send 100 messages a day?”, you change one number, and run it again. Spreadsheets work just as well. What matters is that the assumptions are visible and easy to change.

### Step 6: How many application servers? { #s39 data-t=2275 }

Step six: application servers for the message events. Suppose, as a starting assumption, that one server handles 1,000 events per second. We must check that later with a load test, which we will learn in [Chapter 28](../ch28/index.md). 9,300 divided by 1,000 is about ten servers, if they ran completely full. Aiming for 60% utilization at peak, we need about 16.

<div class="slide sums"><p class="soft">Peak events: ≈ 9,300 per second</p><p class="soft">Assume one server handles 1,000 events/s (verify with a load test, Chapter 28)</p><p>9,300 ÷ 1,000 ≈ 10 servers at 100% busy</p><p class="key">Target 60% busy at peak: 10 ÷ 0.6 ≈ 16 servers</p></div>

And if we reach 4 million users in year three, roughly 64. That number tells us something important about the design: it must scale horizontally, with stateless servers behind load balancers, exactly as we discussed in [Chapter 3](../ch03/index.md).

### Step 6b: The same estimate in year three { #s40 data-t=2324 }

Finally, let’s project the same estimate to year three, assuming users double each year, so 4 million daily users. Peak events grow four times, to about 37,000 per second, needing around 62 application servers. Open connections reach about 1.2 million, so around 40 chat servers. And stored text accumulates to roughly 77 terabytes across the three years.

<div class="slide"><table><thead><tr><th scope="col">Quantity</th><th scope="col">Year 1 (1M DAU)</th><th scope="col">Year 3 (4M DAU)</th></tr></thead><tbody><tr><td>Peak events per second</td><td>≈ 9,300</td><td>≈ 37,000</td></tr><tr><td>App servers (at 60%)</td><td>≈ 16</td><td>≈ 62</td></tr><tr><td>Open connections at peak</td><td>≈ 300,000</td><td>≈ 1,200,000</td></tr><tr><td>Chat servers (50k each, 60%)</td><td>≈ 11</td><td>≈ 40</td></tr><tr><td>Text stored (3 copies + indexes)</td><td>≈ 11 TB</td><td>≈ 77 TB cumulative</td></tr></tbody></table></div>

None of these numbers is frightening for a well-designed system. But they clearly rule out one server and one database. This is how estimation shapes architecture: we now know we need horizontal scaling, partitioned storage, and many chat servers, before we have written a line of code.

### Step 7: The estimate on one page { #s41 data-t=2376 }

Step seven: summarize the estimate on one page, and next to each number, write the design consequence. 2,300 writes per second: a single well-tuned database can handle this for now. 9,300 events per second: around 16 stateless application servers. 300,000 open connections: about 11 chat servers. 11 terabytes a year: plan to partition the data. Text bandwidth: not a concern.

<div class="slide"><table><thead><tr><th scope="col">Quantity</th><th scope="col">Estimate</th><th scope="col">Design consequence</th></tr></thead><tbody><tr><td>Peak message writes</td><td>≈ 2,300/s</td><td>One database is fine for now</td></tr><tr><td>Peak events</td><td>≈ 9,300/s</td><td>≈ 16 stateless app servers</td></tr><tr><td>Open connections</td><td>≈ 300,000</td><td>≈ 11 chat servers (Chapter 20)</td></tr><tr><td>Storage (text)</td><td>≈ 11 TB / year</td><td>Plan partitioning (Chapter 11)</td></tr><tr><td>Bandwidth (text)</td><td>&lt; 5 Mbit/s</td><td>Not a concern</td></tr><tr><td>If photos are added</td><td>≈ 300 TB/year</td><td>Object storage + CDN (Chapter 21)</td></tr></tbody></table></div>

Photos: a completely different storage and delivery system. This table is the bridge from requirements to architecture. Every number has a reason, and every reason leads to a design decision. Remember: the purpose of estimation is better decisions, not perfect numbers.

### Step 8: After launch: check the estimate { #s42 data-t=2431 }

One last step is often skipped. Once the system is live, treat every assumption as a hypothesis, and test it. Measure real daily users, messages per user, message size, and the real peak factor. Compare each measurement with its assumption, and update the calculation. Perhaps users send 60 messages, not 40, but messages are smaller.

<div class="slide"><p class="intro">Estimates are hypotheses. Test them:</p><ol><li>Measure real DAU, messages per user, message size, and peak factor</li><li>Compare each with its assumption — update the spreadsheet</li><li>Watch the resource that is closest to its limit</li><li>Re-estimate every few months, or before big events</li></ol></div>

Then watch whichever resource is closest to its limit. And re-estimate regularly, especially before big events like a marketing campaign or a holiday. Teams that do this rarely get surprised. [Chapter 18](../ch18/index.md) shows how monitoring gives us these real numbers.

{{simulation}}
