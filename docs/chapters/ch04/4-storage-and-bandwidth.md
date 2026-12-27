---
title: "Storage and bandwidth"
description: "Chapter 4, lesson 4 of System Design: From Zero to Advanced."
chapter: 4
lesson: 4
---

# Storage and bandwidth

{{where}}

### Estimating storage { #s23 data-t=1349 }

Storage estimates follow one simple formula: storage per day equals the number of items created per day, times the size of each item. Suppose users upload 50,000 photos a day, each about 2 megabytes. 50,000 times 2 megabytes is 100,000 megabytes, which is 100 gigabytes per day. Times 365 days is 36,500 gigabytes, or about 36 and a half terabytes per year.

<div class="slide sums"><p class="soft">Storage per day = items created per day × size of each item</p><p>Example: 50,000 new photos/day × 2 MB each</p><p>= 100,000 MB = 100 GB per day</p><p class="key">Per year: 100 GB × 365 = 36,500 GB ≈ 36.5 TB</p><p class="key">Keep 3 copies for safety: 36.5 × 3 ≈ 110 TB per year</p><p class="soft">Don’t forget: indexes, metadata, backups (+20-50%)</p></div>

But serious systems keep several copies of data on different machines, so a disk failure loses nothing. With three copies, that is about 110 terabytes a year. And databases add indexes, metadata, and backups on top, often 20 to 50% more. Always ask: how long do we keep the data? Keeping it forever means this number grows every single year.

### Retention and storage tiers { #s24 data-t=1414 }

Storage estimates depend on retention: how long each kind of data is kept. And not all data needs the same, expensive storage. Recent messages, which users read constantly, belong in a fast database on solid state drives. Old messages, rarely read, can move to a much cheaper storage tier. Logs are usually kept for weeks, not forever.

<div class="slide wide"><table><thead><tr><th scope="col">Data</th><th scope="col">Kept for</th><th scope="col">Where</th><th scope="col">Relative cost</th></tr></thead><tbody><tr><td>Recent messages (30 days)</td><td>always</td><td>Fast database (SSD)</td><td>high</td></tr><tr><td>Older messages</td><td>years</td><td>Cheaper storage tier</td><td>low</td></tr><tr><td>Server logs</td><td>14-90 days</td><td>Log system, then deleted</td><td>medium</td></tr><tr><td>Backups</td><td>30 days</td><td>Object storage, other region</td><td>low</td></tr><tr><td>Deleted accounts’ data</td><td>per privacy law</td><td>Removed on schedule</td><td></td></tr></tbody></table></div>

Backups are kept for a set period, in a different region, in case of disaster. And privacy laws often require deleting data when a user deletes their account. Splitting data into hot and cold tiers like this can cut storage costs dramatically, and it is a common requirement question: what must be fast, and what just must not be lost?

### Estimating bandwidth { #s25 data-t=1467 }

Bandwidth is the same idea, per second, and converted to bits. Take the photo example: 100 gigabytes uploaded per day. 100 gigabytes divided by 86,400 seconds is about 1.16 megabytes per second. Times eight, about 9.3 megabits per second coming in. Small. But photos are uploaded once and viewed many times.

<div class="slide sums"><p class="soft">Bandwidth = bytes transferred per second × 8 (bits)</p><p class="soft">Uploads: 100 GB per day (from the storage example)</p><p>100 GB ÷ 86,400 s ≈ 1.16 MB/s × 8 ≈ 9.3 Mbit/s average inbound</p><p>Each photo viewed 20 times on average → outbound = 20 × inbound</p><p class="key">≈ 185 Mbit/s average outbound · × 3 peak factor ≈ 560 Mbit/s</p><p class="soft">Reads dominate → serve images from a CDN (Chapter 21)</p></div>

If each photo is viewed 20 times, outbound traffic is 20 times larger: about 185 megabits per second on average, and with a peak factor of three, over half a gigabit per second. This is a pattern you will see constantly: reads are much bigger than writes.

That observation leads directly to design decisions, like serving images from a content delivery network close to users, which we will study in [Chapter 21](../ch21/index.md).

### Estimating cache memory: the 80/20 rule { #s26 data-t=1530 }

One more estimate you will need soon: how much memory for a cache? A useful rule of thumb is the eighty-twenty rule. In many systems, roughly 20% of the data receives about 80% of the reads. Popular products, recent messages, trending videos. Suppose the shop reads 50 gigabytes of distinct product data per day.

<div class="slide sums"><p class="soft">Often ~20% of the data receives ~80% of the reads</p><p>Example: the shop reads 50 GB of distinct product data per day</p><p class="key">Cache the hottest 20%: 0.2 × 50 GB = 10 GB of memory</p><p>10 GB fits in one cache server’s RAM (servers often have 64+ GB)</p><p class="soft">Serves most reads from memory: ~100 ns instead of ~1 ms+ from the database</p></div>

Caching the hottest 20% means 10 gigabytes of memory. 10 gigabytes fits comfortably in a single server’s memory, since servers commonly have 64 gigabytes or more. And it would let most reads be answered from memory, which our latency table showed is far faster than a database round trip.

The eighty-twenty split is not a law of nature, so we check it against real access patterns once the system is live.

### Growth projections { #s27 data-t=1588 }

Systems are built to last years, so we also project growth. Suppose a product has 1 million daily users and 3 terabytes of new data in its first year, and expects to double every year. Year two: 2 million users, 6 terabytes added, nine in total. Year three: 4 million users, 21 terabytes in total. Year four: 45.

<div class="slide wide"><table><thead><tr><th scope="col">Year</th><th scope="col">Daily users (2× per year)</th><th scope="col">Data added that year</th><th scope="col">Total stored</th></tr></thead><tbody><tr><td>Year 1</td><td>1 million</td><td>3 TB</td><td>3 TB</td></tr><tr><td>Year 2</td><td>2 million</td><td>6 TB</td><td>9 TB</td></tr><tr><td>Year 3</td><td>4 million</td><td>12 TB</td><td>21 TB</td></tr><tr><td>Year 4</td><td>8 million</td><td>24 TB</td><td>45 TB</td></tr></tbody></table></div>

Notice that data accumulates, so the total grows faster than the yearly amount. A useful rule: design the architecture so it can handle about ten times the current load without a complete redesign, but only buy the hardware you need for the next few months.

Cloud computing makes adding capacity quick, so we do not have to buy year four’s servers in year one.

### Estimating cost (illustrative prices) { #s28 data-t=1641 }

Estimates also turn into money. The prices here are illustrative assumptions. Real prices vary by provider and change over time, so always check the current price list. 16 application servers at an assumed 150 dollars per month is 2,400 dollars. 11 terabytes of database storage, at an assumed ten cents per gigabyte per month, is about 1,100.

<div class="slide sums"><p class="soft">Assumed prices — always check your provider’s current price list</p><p>App servers: 16 × $150 per month = $2,400</p><p>Database storage: 11 TB × 1,000 GB × $0.10 per GB-month = $1,100</p><p>Chat servers, cache, backups, monitoring: say + $3,000</p><p class="key">≈ $6,500 per month in year one</p><p class="soft">Compare with the budget: $20,000 → fits, with room to grow</p></div>

Add chat servers, cache, backups, and monitoring, say 3,000 more, and we land around 6,500 dollars per month. Compare with the business requirement from earlier: a budget of 20,000 dollars a month. It fits, with room to grow. If it had not fit, we would revisit the requirements or the design before writing any code, when change is cheapest.

### Back-of-the-envelope rules { #s29 data-t=1701 }

A back-of-the-envelope calculation is a quick estimate, small enough to fit on the back of an envelope. Five habits make them trustworthy. Write every assumption down, with its number. If someone disagrees with 40 messages per user per day, they can change that one number, and redo the math. Round aggressively. 347 requests per second is really just about 350.

<div class="slide"><p class="intro">Estimates you can trust come from habits:</p><ol><li>Write every assumption down, with its number</li><li>Round aggressively — keep one or two significant digits</li><li>Watch the units: bytes vs bits, per day vs per second</li><li>Sanity-check against something you know</li><li>Add headroom: plan for peak, failures, and growth</li></ol></div>

Extra digits give a false sense of precision. Watch the units. Bytes versus bits, per day versus per second, megabytes versus gigabytes. Write the units at every step. Sanity-check results against something you know. If your chat app needs more bandwidth than all of Netflix, something went wrong. And add headroom. Plan for the peak, for one machine failing, and for growth.

A common practice is to run servers at no more than about 50 to 70% of their capacity at peak.

### Headroom for failure: N + 1 { #s30 data-t=1769 }

Headroom deserves one picture. Suppose three servers share the peak load, each 60% busy. Now server three fails. Its share moves to the other two, and they jump to 90%, dangerously close to full, where latency explodes.

<figure markdown="span">![A load balancer shares requests between three servers, each 60% busy. Server 3 fails, and the other two jump to 90%. So keep spare capacity on every server.](../../assets/fig/04-30.webp){ width=1280 height=509 loading=lazy }</figure>

So capacity plans include spares: if the load needs N servers, run at least N plus one, so that losing any one server still leaves enough capacity. Larger systems plan for losing a whole data center building, which in cloud terms is called an availability zone, as we will see in Chapters 13 and 16.

### Quick check

{{ask 4/4}}
