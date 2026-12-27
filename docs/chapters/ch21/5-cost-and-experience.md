---
title: "Cost and experience"
description: "Chapter 21, lesson 5 of System Design: From Zero to Advanced."
chapter: 21
lesson: 5
---

# Cost and experience

{{where}}

### Bandwidth: the biggest bill { #s34 data-t=1834 }

For video platforms, bandwidth is usually the biggest bill. Imagine 1 million learners, each watching 40 minutes of video per day, at an average of two and a half megabits per second. Each learner downloads 40 times 60 seconds times 2.5 megabits: 750 megabytes per day. Across a million learners, 750 terabytes per day, about 22 and a half petabytes per month.

<div class="slide sums"><p class="soft">1 million learners × 40 min of video per day at ~2.5 Mbit/s average</p><p>Per viewer: 40 × 60 s × 2.5 Mbit/s = 6,000 Mbit = 750 MB/day</p><p>Total: 750 TB/day ≈ 22.5 PB/month</p><p class="key">At an illustrative $0.01-0.02 per GB at this volume → $225,000-$450,000/month</p><p class="key">Levers: better codecs (AV1 ≈ -30%), per-title ladders, sensible default quality</p></div>

At large-volume CDN prices, say one to two cents per gigabyte, illustratively, that is roughly 225,000 to 450,000 dollars a month. The levers: more efficient codecs, like AV1, which can save around 30%; per-title ladders, which give lectures fewer bits; and sensible default qualities. A 10% saving here is worth more than the entire server bill.

### Storing media over its lifetime { #s35 data-t=1900 }

Media should move between storage classes over its lifetime, with the lifecycle rules from [Chapter 16](../ch16/index.md). The master upload is needed only if we ever re-transcode, for example to a new codec, so it moves to archive storage after 30 days. Popular renditions stay in standard storage, behind the CDN.

<div class="slide"><table><thead><tr><th scope="col">Data</th><th scope="col">Where</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Master upload</td><td>Standard → archive after 30 days</td><td>Needed only to re-transcode (new codec)</td></tr><tr><td>Popular renditions</td><td>Standard storage + CDN</td><td>Read constantly</td></tr><tr><td>Long-tail renditions</td><td>Infrequent-access class</td><td>Rarely watched, still instant</td></tr><tr><td>Deleted by owner</td><td>Removed everywhere + CDN purge</td><td>Privacy and legal requests</td></tr></tbody></table></div>

Rarely watched renditions, the long tail, move to the cheaper infrequent access class, still available instantly. And when an owner deletes a video, it is removed everywhere, including a CDN purge, to honor privacy and legal requests.

### Multi-CDN and building your own { #s36 data-t=1946 }

Large platforms often use several CDNs at once. A routing layer sends each viewer to the provider performing best, or cheapest, in their region. If one CDN has an outage, traffic shifts to another, and having alternatives improves price negotiations. The very largest go further.

<div class="slide"><ol><li>Multi-CDN: route each viewer to the best-performing / cheapest CDN in their region</li><li>Survives a CDN outage; improves negotiating power</li><li>Very large platforms place their own cache servers inside ISPs (e.g. Netflix Open Connect)</li><li>Requires: consistent cache keys, tokens, and logs across providers</li></ol></div>

Netflix’s Open Connect places Netflix’s own cache servers inside internet service providers’ networks, close to viewers, which benefits both sides. Multi-CDN requires consistency: the same cache keys, the same token checks, and combined logs across providers.

### Measuring viewer experience (QoE) { #s37 data-t=1993 }

How do we know viewers are happy? With quality of experience metrics, measured inside the player, a form of real user monitoring from [Chapter 18](../ch18/index.md). Video start time: from pressing play to the first frame, ideally under two seconds. Rebuffering ratio: the share of watch time spent stalled, ideally under half a percent.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Meaning</th><th scope="col">Good target (rough)</th></tr></thead><tbody><tr><td>Video start time</td><td>Press play → first frame</td><td>&lt; 2 s</td></tr><tr><td>Rebuffering ratio</td><td>% of watch time spent stalled</td><td>&lt; 0.5%</td></tr><tr><td>Average bitrate / resolution</td><td>Quality actually delivered</td><td>Higher is better</td></tr><tr><td>Playback failures</td><td>% of attempts that never start</td><td>&lt; 0.5%</td></tr><tr><td>CDN hit ratio</td><td>Requests served from edge</td><td>&gt; 95%</td></tr></tbody></table></div>

Research has consistently found that viewers abandon quickly when videos stall or start slowly. Average delivered bitrate tells us the quality people actually get. Playback failures count attempts that never start. And the CDN hit ratio tells us how well caching works. These become the SLIs for a video platform.

### Quick check

{{ask 21/5}}
