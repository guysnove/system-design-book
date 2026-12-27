---
title: "Traffic"
description: "Chapter 4, lesson 2 of System Design: From Zero to Advanced."
chapter: 4
lesson: 2
---

# Traffic

{{where}}

### DAU and MAU { #s12 data-t=685 }

Now, the standard traffic measures. DAU means daily active users: the number of different people who use the product on a given day. MAU means monthly active users: different people who used it at least once in a 30-day period. Each person counts once, no matter how many times they open the app.

<div class="slide sums"><p class="soft">DAU = distinct users active on a given day</p><p class="soft">MAU = distinct users active in a 30-day period</p><p>Example: MAU = 2,000,000 · DAU = 1,000,000</p><p class="key">Stickiness = DAU ÷ MAU = 1,000,000 ÷ 2,000,000 = 50%</p><p class="soft">High (50%+): messaging, social apps — used daily</p><p class="soft">Low (5-15%): travel booking, tax software — used occasionally</p></div>

If an app has 2 million monthly users and 1 million daily users, the ratio DAU divided by MAU is 50%. This ratio is often called stickiness: what fraction of your users come back every day. Messaging and social apps often have high stickiness, people use them daily.

A travel booking site might have a ratio of 5 to 15%, because people book trips a few times a year. For system design, DAU is the more useful number, because daily traffic comes from daily users. MAU matters for things like storage of user accounts.

### From daily users to users online right now { #s13 data-t=755 }

Daily users tell us about a whole day, but servers feel the load of users who are online right now: concurrent users. Here is a neat way to estimate them. Imagine a video lesson app with 1 million daily users, each spending 30 minutes per day in the app. Together they spend 30 million user-minutes per day.

<div class="slide sums"><p class="soft">Example: a video-lesson app · 1,000,000 DAU · each uses it 30 minutes per day</p><p>User-minutes per day = 1,000,000 × 30 = 30,000,000</p><p>Minutes in a day = 24 × 60 = 1,440</p><p class="key">Average online at once = 30,000,000 ÷ 1,440 ≈ 21,000 users</p><p class="key">Peak (× 3 in the evening) ≈ 63,000 concurrent users</p></div>

A day has 24 times 60, 1,440 minutes. 30 million divided by 1,440 is about 21,000 users online at any moment, on average. With an evening peak of three times, about 63,000. This is the same idea as Little’s Law, which we will meet shortly: the number of things in progress equals how fast they arrive, times how long each one stays.

Messaging apps are a special case, because phones keep a connection open in the background even when the user is not looking at the screen. That is why this chapter’s worked example uses a different assumption.

### Numbers to know by heart { #s14 data-t=824 }

Before calculating, a few numbers to know by heart. Kilo means a thousand, mega a million, giga a billion, and tera a trillion. Computers often use powers of two, and two to the tenth, 1,024, is close enough to a thousand for estimates. Two numbers deserve special attention. A day has 86,400 seconds.

<div class="slide"><table><thead><tr><th scope="col">Name</th><th scope="col">Value</th><th scope="col">Handy approximation</th></tr></thead><tbody><tr><td>Thousand (kilo)</td><td>10³ = 1,000</td><td>2¹⁰ = 1,024 ≈ 1 thousand</td></tr><tr><td>Million (mega)</td><td>10⁶</td><td>2²⁰ ≈ 1 million</td></tr><tr><td>Billion (giga)</td><td>10⁹</td><td>2³⁰ ≈ 1 billion</td></tr><tr><td>Trillion (tera)</td><td>10¹²</td><td>1 TB = 1,000 GB</td></tr><tr><td>Seconds in a day</td><td>86,400</td><td>≈ 100,000 for quick math</td></tr><tr><td>Bits in a byte</td><td>8</td><td>MB/s × 8 = Mbit/s</td></tr></tbody></table></div>

For very quick math, many engineers round it to 100,000. And a byte is eight bits. Storage is measured in bytes, but network speeds are measured in bits per second. Forgetting that factor of eight is the most common estimation mistake.

### Requests per second (RPS) { #s15 data-t=870 }

Servers do not care about users per day. They care about requests per second, often written RPS. The basic formula: average requests per second equals requests per day, divided by 86,400. Suppose 1 million daily users each make 30 requests per day, opening screens, refreshing, sending things. That is 30 million requests per day.

<div class="slide sums"><p class="soft">Average RPS = requests per day ÷ 86,400</p><p>1,000,000 DAU × 30 requests per user per day</p><p>= 30,000,000 requests per day</p><p class="key">30,000,000 ÷ 86,400 ≈ 347 requests per second</p><p class="soft">Quick check with 100,000: 30,000,000 ÷ 100,000 = 300 — same order of magnitude ✓</p></div>

30 million divided by 86,400 is about 347 requests per second. On average. A quick sanity check using the rounded day: 30 million divided by 100,000 is 300. Same order of magnitude. Good. But notice the word “average”. Users do not spread their activity evenly over the day, and that is the next problem.

### Reads vs writes { #s16 data-t=930 }

When counting requests, always split them into reads and writes. A write creates or changes data. A read only looks at it. The ratio between them shapes the whole design. A news site might write one article and read it a hundred thousand times. A shop shows product pages roughly a hundred times for every purchase.

<div class="slide sums"><p class="soft">Write = creates or changes data · Read = only looks at data</p><p>News site: 1 article written, read 100,000 times → ratio 100,000:1</p><p>Online shop: product pages viewed ~100× per purchase</p><p>Messaging: each message written once, read a few times</p><p class="key">Read-heavy → caches and read replicas help most</p><p class="key">Write-heavy → partitioning and fast write paths matter most</p></div>

A messaging app is more balanced: every message is written once, and read only a few times. Here is why it matters. Read-heavy systems benefit enormously from caches and read-only copies of the database, which we will study in Chapters 7 and 11. Write-heavy systems cannot be fixed with caching, and need techniques like splitting data across machines and efficient write paths. So when you estimate RPS, estimate reads and writes separately.

### Peak traffic: the day is not flat { #s17 data-t=990 }

Real traffic follows the users’ daily routine. At three in the morning, almost nobody is awake. In the morning, it rises. There are spikes at lunch, and usually a peak in the evening. For many consumer apps, the busiest hour is two to three times the daily average.

<div class="slide"><table><thead><tr><th scope="col">Time of day</th><th scope="col">Share of traffic</th><th scope="col">Requests per second</th></tr></thead><tbody><tr><td>3 a.m.</td><td>very low</td><td>≈ 50</td></tr><tr><td>9 a.m.</td><td>rising</td><td>≈ 400</td></tr><tr><td>1 p.m.</td><td>lunch spike</td><td>≈ 700</td></tr><tr><td>9 p.m.</td><td>evening peak</td><td>≈ 900 (≈ 2.6× average)</td></tr><tr><td>New Year’s midnight</td><td>extreme spike</td><td>5-10× average, for minutes</td></tr></tbody></table></div>

And then there are special moments: New Year’s midnight, a major sports final, a product launch, a flash sale. For a few minutes, traffic can jump five or ten times above average. A system sized for the average would fail every single evening. So we design for the peak, using a peak factor: peak RPS equals average RPS times the peak factor.

If you do not know the real factor, choose a cautious one, say three to five, and write it down as an assumption.

### Quick check

{{ask 4/2}}
