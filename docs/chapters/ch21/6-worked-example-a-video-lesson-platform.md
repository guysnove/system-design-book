---
title: "Worked example: a video lesson platform"
description: "Chapter 21, lesson 6 of System Design: From Zero to Advanced."
chapter: 21
lesson: 6
---

# Worked example: a video lesson platform

{{where}}

### The task: a video lesson platform: requirements { #s38 data-t=2045 }

This chapter’s worked example: a video lesson platform, like the ones that deliver online courses. 1 million daily learners worldwide, many on mobile. A catalog of 20,000 lessons of 30 to 60 minutes, with 200 new ones each week. Videos must start in under two seconds, with rebuffering below half a percent, and subtitles.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Target</th></tr></thead><tbody><tr><td>Learners</td><td>1 million daily, worldwide, many on mobile</td></tr><tr><td>Catalog</td><td>20,000 lessons, 30-60 min each; 200 new per week</td></tr><tr><td>Experience</td><td>Start &lt; 2 s, rebuffering &lt; 0.5%, subtitles</td></tr><tr><td>Paid lessons</td><td>Links must not be shareable</td></tr><tr><td>Publishing</td><td>New lesson playable within 30 min of upload</td></tr></tbody></table></div>

Paid lessons must not be shareable by copying a link. And a newly uploaded lesson must be playable within 30 minutes.

### Step 1: The architecture { #s39 data-t=2083 }

Step one: the architecture. Instructors upload master files to an upload bucket with resumable uploads. An event starts the transcode and package pipeline, which runs chunked, in parallel, and writes HLS renditions and subtitle files to the media origin. The media origin sits behind an origin shield, and the CDN’s edges serve everything, checking signed URLs on every request.

<figure markdown="span">![The lesson platform. An instructor uploads to a bucket, an event starts transcoding and packaging, and the result goes to the media origin. From there it goes through an origin shield to the CDN edges. The learner app gets the segments from the CDN edges, which check signed addresses. The lesson API decides who may watch, and gives out the tokens.](../../assets/fig/21-39.webp){ width=1280 height=599 loading=lazy }</figure>

The learner’s app asks the lesson API for permission to play. The API checks the learner’s entitlement, whether they bought the course, and returns a short-lived playback token. Then the adaptive player streams segments directly from the nearest edge. The API handles small requests; the CDN handles almost all the bytes.

### Step 2: Publishing within 30 minutes { #s40 data-t=2142 }

Step two: can we publish within 30 minutes? A 50-minute lesson arrives as a four gigabyte master file. The pipeline splits it into 300 chunks of ten seconds. With five renditions each, that is 1,500 transcode jobs. Each job takes about 20 seconds on one worker. With a hundred workers in parallel, transcoding takes about five minutes.

<div class="slide sums"><p class="soft">A 50-minute lesson, 4 GB master</p><p>Split into 300 chunks of 10 s; 5 renditions each = 1,500 jobs</p><p>Each job ≈ 20 s on one worker; 100 workers in parallel → ≈ 5 minutes</p><p>+ upload processing, packaging, subtitles, checks ≈ 10 minutes</p><p class="key">≈ 15 minutes end to end — within the 30-minute target, with headroom</p></div>

Adding upload processing, packaging, subtitles, and automatic quality checks, around ten more minutes. About 15 minutes end to end, well within our target. Since 200 lessons a week is modest, workers can run on spot instances from [Chapter 16](../ch16/index.md), which suit interruptible batch work perfectly.

### Step 3: Caching rules for every kind of file { #s41 data-t=2195 }

Step three: caching rules for every kind of file. Segments never change, so they are cached for a year, marked immutable. The signed token in the URL is excluded from the cache key, otherwise every learner would get a separate copy, and the hit ratio would collapse. Rendition playlists are cached for a day.

<div class="slide"><table><thead><tr><th scope="col">File</th><th scope="col">Cache-Control</th><th scope="col">Cache key notes</th></tr></thead><tbody><tr><td>Segments (.ts / .m4s)</td><td>public, max-age=31536000, immutable</td><td>Path only; tokens excluded from key</td></tr><tr><td>Rendition playlists (VOD)</td><td>public, max-age=86400</td><td>Path only</td></tr><tr><td>Master playlist</td><td>public, max-age=300</td><td>Path only</td></tr><tr><td>Subtitles (.vtt)</td><td>public, max-age=86400</td><td>Versioned name on edits</td></tr><tr><td>Lesson API responses</td><td>private, no-store</td><td>Never cached at the CDN</td></tr></tbody></table></div>

The master playlist is cached for five minutes, so a corrected ladder spreads quickly. Subtitles are cached for a day, with versioned names when edited. And the lesson API’s personal responses are private, and never cached at the CDN. Writing these rules down prevents the two classic mistakes: caching too little, and caching personal data.

### Step 4: Pressing play { #s42 data-t=2246 }

Step four: pressing play. The app asks the lesson API to play lesson 2107. The learner is entitled, so the API returns the master playlist URL, with a token valid for six hours. The app fetches the master playlist from the nearest edge, a cache hit.

<figure markdown="span">![Pressing play. The learner app asks the lesson API for lesson 2107. The API checks that the learner may watch it, and gives an address with a token for 6 hours. The app gets the playlist and a first small segment in 360p from the CDN edge. The first picture appears after 1.1 seconds. Then the quality rises to 720p and 1080p.](../../assets/fig/21-42.webp){ width=1280 height=444 loading=lazy }</figure>

To start quickly, the player begins with a lower rendition and a short first segment, so the first frame appears in about 1.1 seconds. As the buffer fills and throughput is measured, it climbs to 720p, then 1080p, exactly as in our simulation. Fast start, then best quality.

### Step 4b: Learners on mobile data { #s43 data-t=2294 }

Many learners watch on mobile data, which costs them money. The app defaults to 480p on cellular networks, unless the learner chooses higher. It offers download for offline viewing on Wi-Fi, with encrypted files that expire with the subscription.

<div class="slide"><ol><li>Default to 480p on cellular unless the learner chooses higher</li><li>Offer ‘download for offline’ (encrypted, expires with the subscription)</li><li>Slides-heavy lessons: per-title ladder tops out at 720p, 1.2 Mbit/s</li><li>Audio-only mode for listening on the go</li></ol></div>

Lessons that are mostly slides use a per-title ladder that tops out at 720p and about 1.2 megabits per second, because sharper video adds nothing to a static slide. And an audio-only mode lets learners listen on the go. Respecting users’ data plans is good design, and it also cuts our bandwidth bill.

### Step 5: Costs and savings { #s44 data-t=2340 }

Step five: costs and savings. CDN delivery dominates, at around 300,000 dollars a month in this illustration. Because many lessons are mostly static slides, per-title ladders could cut that by around a quarter. Storage is small by comparison, about 3,000, and can shrink further by archiving rarely watched masters. Transcoding, on spot instances, is about 1,500.

<div class="slide"><table><thead><tr><th scope="col">Item</th><th scope="col">Monthly (illustrative)</th><th scope="col">Saving idea</th></tr></thead><tbody><tr><td>CDN delivery (≈ 22 PB)</td><td>≈ $300,000</td><td>Per-title ladders for slides → -25%</td></tr><tr><td>Storage (20,000 lessons × 5 renditions)</td><td>≈ $3,000</td><td>Archive rarely watched masters</td></tr><tr><td>Transcoding (200 lessons/week)</td><td>≈ $1,500</td><td>Spot instances</td></tr><tr><td>Origin + shield egress</td><td>≈ $5,000</td><td>Hit ratio 95% → 99%</td></tr></tbody></table></div>

And origin egress, around 5,000, falls further as the shield raises the hit ratio. The lesson repeats from [Chapter 16](../ch16/index.md): find the biggest number, and attack it first. Here, it’s bits per minute of video.

### Step 6: The platform’s QoE dashboard { #s45 data-t=2390 }

Step six: the platform’s quality of experience dashboard. Start time at the 90th percentile: 1.4 seconds, alerting above two and a half. Rebuffering: 0.31%, alerting above 0.8. CDN hit ratio for segments: 98.7%. Playback failures: 0.22%, paging someone above 1%.

<div class="slide"><table><thead><tr><th scope="col">Panel</th><th scope="col">Today</th><th scope="col">Alert if</th></tr></thead><tbody><tr><td>Start time p90</td><td>1.4 s</td><td>&gt; 2.5 s for 15 min</td></tr><tr><td>Rebuffering ratio</td><td>0.31%</td><td>&gt; 0.8% for 15 min</td></tr><tr><td>CDN hit ratio (segments)</td><td>98.7%</td><td>&lt; 95%</td></tr><tr><td>Playback failures</td><td>0.22%</td><td>&gt; 1% (page)</td></tr><tr><td>Split by: country · ISP · device · CDN</td><td></td><td>Regional anomalies</td></tr></tbody></table></div>

And every panel can be split by country, internet provider, device, and CDN, because video problems are often regional: one provider in one country having a bad evening. The observability of [Chapter 18](../ch18/index.md), applied to video.

### Step 7: If the CDN has a bad day { #s46 data-t=2440 }

Step seven: what if our CDN has a bad day? A second CDN is configured with the same cache keys, token rules, and caching headers. Traffic steering uses real user metrics from the player, so a struggling region can be moved to the other provider within minutes.

<div class="slide"><ol><li>Second CDN configured with the same keys, tokens, and rules (multi-CDN)</li><li>Steering by real-user metrics: shift a region in minutes</li><li>Origin shield sized for a sudden cold cache on the backup CDN</li><li>Players retry a failed segment on the alternate host</li></ol></div>

The origin shield is sized to survive the backup CDN starting with a cold, empty cache. And players retry a failed segment on an alternate host before giving up. Learners see a short dip in quality, at worst, instead of an error.
