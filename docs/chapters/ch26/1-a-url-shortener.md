---
title: "A URL shortener"
description: "Chapter 26, lesson 1 of System Design: From Zero to Advanced."
chapter: 26
lesson: 1
---

# A URL shortener

{{where}}

### URL shortener: requirements and estimates { #s7 data-t=266 }

Design one: a URL shortener, like the services that turn a very long web address into a short one. Requirements: users create short links, optionally with a custom alias and an expiry date, and anyone can follow a short link to be redirected. Let’s say a hundred million new links per month.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Value</th></tr></thead><tbody><tr><td>Create short link (optional custom alias, expiry)</td><td>100 M new links/month</td></tr><tr><td>Redirect short → long</td><td>Reads ≈ 100× writes → ~4,000/s avg, peaks 40,000/s</td></tr><tr><td>Latency for redirects</td><td>p99 &lt; 50 ms</td></tr><tr><td>Availability</td><td>99.99% for redirects (broken links hurt everyone)</td></tr><tr><td>Storage: 100 M/month × 500 bytes × 12 months × 5 years</td><td>≈ 3 TB</td></tr></tbody></table></div>

Reads are much more common than writes, often a hundred times: about 4,000 redirects per second on average, with peaks perhaps ten times higher. Redirects should take under 50 milliseconds at p99, and be extremely available, because a broken short link, printed on a poster, can never be fixed.

Storage: a hundred million links a month, about 500 bytes each, kept five years: about 3 terabytes. Small. The challenge is availability and read speed, not size.

### URL shortener: the numbers, worked out { #s8 data-t=321 }

Let’s work out the numbers, [Chapter 4](../ch04/index.md) style. A hundred million new links a month, divided by about 2.6 million seconds per month, is about 40 creates per second, with peaks of perhaps 400. Reads, a hundred times more: about 4,000 redirects per second on average, and 40,000 at peak.

<div class="slide sums"><p class="soft">Writes: 100 M/month ÷ 2.6 M s/month ≈ 40 creates/s (peaks ~400/s)</p><p>Reads: ×100 → ≈ 4,000 redirects/s average, ~40,000/s peak</p><p>Hot set: 20% of links get ~80% of clicks; cache 20 M hot links × 500 B ≈ 10 GB</p><p class="key">→ fits in one Redis node’s memory; replicate it for availability</p><p class="key">Bandwidth: 40,000/s × ~500 B redirect responses ≈ 20 MB/s — small</p></div>

If, as usual, about 20% of links get 80% of clicks, caching the 20 million hottest links, at 500 bytes each, needs about 10 gigabytes: it fits comfortably in one Redis node’s memory, replicated for availability. Bandwidth: 40,000 small redirect responses per second is only about 20 megabytes per second. So this design is about latency and availability, not raw size. Estimates tell you where not to spend effort.

### URL shortener: API and data model { #s9 data-t=382 }

The API is tiny. `POST /links` with the long URL, and optionally an alias and an expiry, returns the short link. `GET /{code}` redirects to the long URL with an HTTP redirect status. The data model is one table: an ID, a unique code, the long URL, the owner, and timestamps.

```{ .text }
POST /links            { "url": "https://…", "alias": "sale26"?, "expires_at"? }
  → 201 { "short": "https://sho.rt/FXsl" }
GET  /{code}           → 301 or 302, Location: https://…

links(
  id          BIGINT PRIMARY KEY,      -- from the ID generator (Design 3)
  code        TEXT UNIQUE,             -- base62(id) or custom alias
  long_url    TEXT,
  owner_id    BIGINT, created_at, expires_at
)
```

The unique constraint on `code` guarantees no two links ever share a short code, enforced by the database atomically, as in [Chapter 14](../ch14/index.md). That one constraint is our main correctness tool.

### URL shortener: which database? { #s10 data-t=424 }

Which database? A relational database gives unique constraints, transactions, and familiarity, and 3 terabytes fits comfortably on one well-sized primary with replicas, sharded by code later if needed. A key-value store also fits perfectly, because the main access pattern is a pure “get by key”, and it scales horizontally with no effort, with conditional writes providing uniqueness. Both are good answers. What matters is explaining why, from the access patterns, as [Chapter 6](../ch06/index.md) taught.

<div class="slide sides"><div><b>Relational (Postgres/MySQL)</b><ul><li>UNIQUE constraints, transactions, familiar</li><li>3 TB fits one well-sized primary + replicas</li><li>Shard by code later if needed (Ch 11)</li></ul></div><div><b>Key-value (DynamoDB, Cassandra)</b><ul><li>Access pattern is pure ‘get by key’</li><li>Scales horizontally with no effort</li><li>Conditional writes provide uniqueness</li></ul></div></div>

### URL shortener: generating short codes (runnable) { #s11 data-t=465 }

How do we make short codes? The simplest reliable way: give each link a unique numeric ID, and write it in base62, using digits, lowercase, and uppercase letters, like converting a number to a very compact alphabet.

```{ .python }
ALPH = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
def base62(n):
    s = ""
    while n: n, r = divmod(n, 62); s = ALPH[r] + s
    return s

# Output:
# 7 chars of base62 = 3,521,614,606,208 possible codes
# id 1 -> 1 · id 61 -> Z · id 62 -> 10 · id 125,000,000,000 -> 2crtgcg
# short code: FXsl -> https://example.com/courses/system-design/chapter-26?utm=mail
# hash-based alternative (first 7 hex of SHA-256): 54cef8f - needs a collision check
```

The real output: seven base62 characters give three and a half trillion possible codes, enough for a hundred million links a month for thousands of years. ID 1 becomes 1, 62 becomes 10, and 125 billion becomes just seven characters. Our program stored a link, got the code `FXsl`, and resolved it back.

The alternative, hashing the URL and taking the first seven characters, can collide: two URLs with the same prefix. So it needs a check and retry. ID-based codes never collide. One concern: sequential IDs make codes guessable, so private links should use random codes instead.

{{simulation}}

### URL shortener: custom aliases and reserved words { #s12 data-t=535 }

Custom aliases, like `sale26`, need care. Validate them: a sensible length, allowed characters only, and nothing offensive. Reserve words that the system itself uses, like `/api`, `/login`, `/admin`, and `/help`, or a user could create an alias that hijacks your own pages. Don’t check whether an alias is free and then insert it, the “check then act” race of [Chapter 14](../ch14/index.md).

<div class="slide"><p class="intro">POST /links { alias: ‘sale26’ }</p><ol><li>Validate: 3-30 chars, base62 + ‘-’, not offensive</li><li>Reserve system paths: /api, /login, /admin, /help…</li><li>Insert relies on the UNIQUE constraint: taken → 409 Conflict, suggest ‘sale26-2’</li><li>Keep custom aliases out of the numeric code space (different length or prefix)</li></ol></div>

Just insert, and let the unique constraint decide: if it’s taken, return 409, “conflict”, and suggest an alternative. And keep custom aliases from colliding with future generated codes, for example by using a different length or a prefix.

### URL shortener: expiry and deletion { #s13 data-t=585 }

Expiry and deletion. On read, if the link has expired, return 410, “gone”, and remove it from the cache. A background job, our scheduler, deletes expired rows in small batches, to avoid overloading the database. An important rule: never reuse codes. A link printed on an old poster must never suddenly point somewhere new, perhaps to a scam.

<div class="slide"><ol><li>On read: if expires_at &lt; now → 410 Gone (and evict from cache)</li><li>Background job (Design 5!) deletes expired rows in small batches</li><li>Never reuse codes: old printed links must not point somewhere new</li><li>Owner deletes a link → purge CDN and cache, return 410</li></ol></div>

And when an owner deletes a link, purge it from the [CDN](../../glossary.md#cdn){.term} and cache, and return 410. Correctness for a shortener means a link always means what it meant.

### URL shortener: architecture { #s14 data-t=627 }

The architecture. Clicks first reach an edge layer, which can cache redirects for very popular links, as in [Chapter 21](../ch21/index.md). Misses go through the load balancer to a stateless redirect service. The redirect service looks up the code in Redis, with the cache-aside pattern of [Chapter 7](../ch07/index.md).

<figure markdown="span">![The URL shortener. Clicks go first to an edge cache with popular links. On a miss they go through a load balancer to the redirect service. It looks up the code in Redis, where about 99% are found, and only on a miss in the links database. Requests for new links go to the create service, which writes to the database.](../../assets/fig/26-14.webp){ width=1280 height=475 loading=lazy }</figure>

Because a small share of links receive most clicks, the hit ratio can be very high. Misses read the links database, replicated for availability, and sharded by code if it grows, from Chapters 10 and 11. Creating links goes to a separate create service, which writes to the database.

Separating the read path from the write path lets us scale and protect redirects independently: even if link creation breaks, every existing link keeps working.

### URL shortener: serving clicks worldwide { #s15 data-t=684 }

Clicks come from everywhere, so for low latency worldwide, serve redirects from several regions. Writes go to one primary region; each other region has a read replica and its own cache, the leader-follower replication of [Chapter 10](../ch10/index.md). Redirect data almost never changes after creation, which makes this very effective.

<figure markdown="span">![One primary database in one region takes all writes. It copies them to read replicas with caches in Europe, the Americas and Asia. A new link may need about 1 second to appear far away, so users in the creator’s own region read from the primary.](../../assets/fig/26-15.webp){ width=1215 height=775 loading=lazy }</figure>

One subtlety: a brand new link may take a second to replicate to a distant region. If the creator shares it instantly with a friend abroad, the first click might miss. Handle it by falling back to the primary on a miss, the read-your-own-writes idea from [Chapter 10](../ch10/index.md), before declaring a link not found.

### URL shortener: deep dive: 301 or 302? { #s16 data-t=732 }

A deep dive: which redirect status? 301 means “moved permanently”: browsers and caches may remember it, and skip us next time. That’s cheaper and faster, but we lose click counts for repeat visits, and can’t easily change the destination later.

<div class="slide sides"><div><b>301 Moved Permanently</b><small>Browsers and caches may remember it</small><ul><li>Fewer requests to us: cheaper, faster</li><li>We lose click counts for repeat visits</li><li>Hard to change the destination later</li></ul></div><div><b>302 Found (temporary)</b><small>Every click comes back to us</small><ul><li>Accurate analytics; destination can change</li><li>More load on our servers</li><li>Most link services choose this for analytics</li></ul></div></div>

302 means “found”, for now: every click comes back to us, giving accurate analytics, and destinations can be changed, at the cost of more load. Many link services choose 302 because analytics is their product. A tiny protocol detail, with a real business trade-off.

### URL shortener: abuse and failures { #s17 data-t=776 }

Abuse and failures. Short links hide their destination, so attackers love them for phishing. Scan destinations against block lists, check reports, and disable bad links quickly, the security thinking of [Chapter 19](../ch19/index.md). And rate-limit link creation per user and address, which is our next design.

<div class="slide"><ol><li>Phishing and malware links: scan destinations, block lists, user reports (Ch 19)</li><li>Rate-limit link creation per user and IP (Design 2!)</li><li>Click counting: events → stream aggregation, not UPDATE per click (Ch 23)</li><li>Expired links: lazy check on read + background cleanup</li></ol></div>

Counting clicks with an `UPDATE` per click would create hot rows on viral links, so log click events, and aggregate them in a stream, as YouTube’s view counts in [Chapter 25](../ch25/index.md). And handle expired links lazily, checking expiry on read, plus a background cleanup job, our fifth design.

### URL shortener: click analytics without slowing redirects { #s18 data-t=823 }

Link owners want analytics: how many clicks, from where, and when. But redirects must stay fast. So the redirect service answers immediately, and sends a click event asynchronously, fire and forget, to a stream: the code, time, country, and referring site, never the clicker’s full address, for privacy.

<figure markdown="span">![Counting clicks without slowing them down. The redirect service answers at once, and sends a click event to a topic without waiting. One reader counts clicks per link and minute for the owner’s dashboard. Another stores all raw clicks in the data lake.](../../assets/fig/26-18.webp){ width=1280 height=485 loading=lazy }</figure>

A stream job aggregates clicks per link per minute for the owner’s dashboard, while raw events land in the lake for deeper analysis. If the analytics pipeline is slow, redirects don’t notice. Keeping the critical path minimal is a theme of this whole chapter.

### Quick check

{{ask 26/1}}
