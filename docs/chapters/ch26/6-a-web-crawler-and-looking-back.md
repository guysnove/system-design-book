---
title: "A web crawler, and looking back"
description: "Chapter 26, lesson 6 of System Design: From Zero to Advanced."
chapter: 26
lesson: 6
---

# A web crawler, and looking back

{{where}}

## Web crawler

### Web crawler: architecture { #s68 data-t=3126 }

A bonus design, short but classic: a web crawler, the system search engines use to fetch pages across the web, and a great exercise in queues, deduplication, and politeness. The crawler’s heart is the URL frontier: a set of queues of addresses to fetch, ordered by priority, like how important or how stale a page is, and organized per website.

<figure markdown="span">![A web crawler. The URL frontier is a queue of addresses, with a separate queue for each host. Fetchers take addresses, respect robots.txt and don’t ask one host too often. A parser takes the text and the links from each page. Pages go to a store. New links are checked against the ones already seen, and only unseen ones go back to the frontier.](../../assets/fig/26-68.webp){ width=1280 height=526 loading=lazy }</figure>

Fetchers take addresses from the frontier, check each site’s robots.txt rules, and download pages. A parser extracts the text and the links. Pages go to a page store, feeding the indexer of [Chapter 22](../ch22/index.md). New links are checked against the set of addresses already seen, and content hashes detect duplicate pages under different addresses. Only unseen links return to the frontier. A loop that grows by itself, which is exactly why it needs limits.

### Web crawler: politeness and scale { #s69 data-t=3177 }

Let’s size it. A billion pages in about 30 days is about 386 pages per second, which sounds modest. The constraint is politeness: at most one request to a given website every few seconds, respecting robots.txt, so we don’t overload anyone’s server, a rate limiter, pointed outward.

<div class="slide sums"><p class="soft">Target: 1 billion pages in ~30 days → ≈ 386 pages/s</p><p>Politeness: at most 1 request per host every few seconds; obey robots.txt</p><p>So: millions of hosts in parallel, never many requests to one host</p><p class="key">‘Seen’ set: 1B URLs × ~8 B fingerprints ≈ 8 GB, or a Bloom filter ≈ 1.2 GB at 1% false positives</p><p class="soft">Traps: infinite calendars, session IDs in URLs → depth and per-site limits</p></div>

So the crawler fetches from millions of different sites in parallel, never many requests to one site, which is why the frontier keeps a queue per host. To remember a billion seen addresses, storing eight-byte fingerprints takes about 8 gigabytes; a Bloom filter, a compact probabilistic set, needs about 1.2 gigabytes at a 1% false positive rate.

And beware crawler traps, like infinite calendar pages or session IDs in addresses: limit depth and pages per site.

### Web crawler: keeping pages fresh { #s70 data-t=3241 }

Pages change, so a crawler must revisit them. Re-crawl priority combines a page’s importance with how often it changed in the past: a news homepage every few minutes, an old blog post every few months. Revisits use conditional requests with `ETag` or `Last-Modified` values, from [Chapter 21](../ch21/index.md), so unchanged pages cost only a tiny 304 response.

<div class="slide"><p class="intro">The web changes constantly:</p><ol><li>Re-crawl priority = importance × how often the page changed before</li><li>News homepages: minutes · old blog posts: months</li><li>Conditional requests (ETag / If-Modified-Since, Ch 21) → cheap 304s</li><li>Sitemaps and push notifications from sites (e.g. IndexNow) help</li></ol></div>

And sites can help, through sitemaps and protocols that notify search engines of changes. Freshness is a scheduling problem: our fifth design again.

## Looking back

### What all five designs had in common { #s71 data-t=3284 }

What did all five designs share? Atomic conditional writes appeared in unique short codes, rate limit counters, and job claims. Idempotency keys appeared in notifications, scheduler retries, and link creation. Separating the read path from the write path protected redirects. Bulkheads and priorities protected login codes from marketing campaigns.

<div class="slide"><table><thead><tr><th scope="col">Idea</th><th scope="col">Where it appeared</th></tr></thead><tbody><tr><td>Atomic conditional writes</td><td>Unique short codes, rate counters, job claims</td></tr><tr><td>Idempotency keys</td><td>Notifications, scheduler retries, link creation</td></tr><tr><td>Separate read path from write path</td><td>Shortener redirects vs creation</td></tr><tr><td>Bulkheads and priorities</td><td>Notification queues, scheduler priorities</td></tr><tr><td>Fail open vs fail closed, chosen deliberately</td><td>Rate limiter, notifications</td></tr></tbody></table></div>

And choosing deliberately between failing open and failing closed shaped the rate limiter and notifications. Five different services, the same small set of ideas.

### Six designs, one table { #s72 data-t=3326 }

Here are all six designs in one table. The URL shortener’s hardest trap is keeping redirects available forever, solved with caching, replicas, and unique codes. The rate limiter’s is races and edge bursts, solved with atomic scripts and token buckets. The ID generator’s is duplicates from clocks or machine numbers, solved with the time, machine, and sequence layout, plus leases.

<div class="slide"><table><thead><tr><th scope="col">Design</th><th scope="col">Hardest trap</th><th scope="col">Key tool</th></tr></thead><tbody><tr><td>URL shortener</td><td>Availability of redirects forever</td><td>Cache + replicas; unique codes</td></tr><tr><td>Rate limiter</td><td>Races and edge bursts</td><td>Atomic scripts; token bucket</td></tr><tr><td>ID generator</td><td>Duplicates from clocks / machine IDs</td><td>Time + machine + sequence; leases</td></tr><tr><td>Notifications</td><td>Duplicates, delays, annoyance</td><td>Idempotency; priority queues; caps</td></tr><tr><td>Scheduler</td><td>Lost or doubled jobs; 9:00 herd</td><td>Leases; idempotent runs; buckets</td></tr><tr><td>Crawler</td><td>Overloading sites; infinite loops</td><td>Per-host queues; dedupe; limits</td></tr></tbody></table></div>

Notifications fight duplicates, delays, and annoyance, with idempotency, priority queues, and frequency caps. The scheduler fights lost or doubled jobs and the nine o’clock herd, with leases, idempotent runs, and time buckets. And the crawler must not overload sites or loop forever, using per-host queues, deduplication, and limits.

### Quick check

{{ask 26/6}}
