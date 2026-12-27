---
title: "YouTube"
description: "Chapter 25, lesson 4 of System Design: From Zero to Advanced."
chapter: 25
lesson: 4
---

# YouTube

{{where}}

### YouTube: the product and its demands { #s45 data-t=1935 }

Case study four: YouTube, which combines the media pipelines of [Chapter 21](../ch21/index.md) with the databases of Chapters 6 and 11, and the recommendations of [Chapter 22](../ch22/index.md). The product: anyone can upload, so huge volumes of new video arrive every minute, from phones and studios alike. Every upload must be transcoded into many formats and resolutions.

<div class="slide"><ol><li>Anyone can upload; huge volumes of new video every minute</li><li>Every upload transcoded into many formats and resolutions</li><li>Billions of views per day, on every device and network</li><li>Recommendations drive much of what people watch</li></ol></div>

Videos are viewed billions of times per day, on every device and network. And recommendations drive much of what people watch. Unlike Netflix’s curated catalogue, YouTube’s catalogue grows without limit, and most of it is rarely watched: a long tail problem.

### YouTube: documented { #s46 data-t=1970 }

What has been documented? Around 2019, YouTube reported that more than 500 hours of video were uploaded every minute. A good example of why dates matter: such numbers keep growing, so always quote them with a year.

<div class="slide sides"><div><b>Upload scale (YouTube, ~2019)</b><ul><li>Reported: more than 500 hours of video uploaded every minute</li><li>Numbers grow — always check the date</li></ul></div><div><b>Vitess (created at YouTube ~2010; open source)</b><ul><li>Sharding and connection pooling layer for MySQL</li><li>Now a CNCF graduated project used by many companies</li></ul></div><div><b>Custom video chips (Google, 2021)</b><ul><li>‘Argos’ video coding units (VCUs) for transcoding</li><li>Reported large efficiency gains vs general CPUs</li></ul></div></div>

To scale its MySQL databases, YouTube engineers created Vitess, around 2010: a layer that sits in front of many MySQL servers, pooling connections and routing queries to the right shard, so applications see one database. Vitess was open-sourced, and is now a graduated Cloud Native Computing Foundation project, used by other large companies. [Chapter 11](../ch11/index.md)’s sharding, as a product.

And in 2021, Google described Argos, custom chips called video coding units, built to transcode YouTube’s uploads far more efficiently than general-purpose processors. When one workload is enormous and stable, building specialized hardware can pay off.

### YouTube: hypothesis: from upload to watchable { #s47 data-t=2040 }

Our hypothesis for the upload path, built from [Chapter 21](../ch21/index.md)’s pipeline. A creator uploads with resumable, multipart uploads into raw storage. Two kinds of work start in parallel: checks, for content policy, copyright, and safety, and the transcode farm, which splits the video into chunks and produces many renditions in parallel.

<figure markdown="span">![A YouTube upload, as we imagine it. The creator’s video goes to a raw store. Two things start at the same time. Checks for policy, copyright and safety write to the video’s metadata, which feeds search and recommendations. A transcode farm makes many versions in parallel and sends the segments to edge caches.](../../assets/fig/25-47.webp){ width=1280 height=479 loading=lazy }</figure>

A popular approach is to make a low resolution version available first, and add higher qualities as they finish. Metadata, the title, owner, and processing status, lives in sharded MySQL, consistent with Vitess. Segments flow to edge caches. And the video enters the search and recommendation indexes, through the change pipelines of Chapters 22 and 23.

### YouTube: deep dive: the long tail (hypothetical numbers) { #s48 data-t=2094 }

Deep dive: the long tail. Let’s use hypothetical numbers to reason. Suppose 1% of videos receive 80% of views, while most videos are watched rarely. Popular videos are cached at the edge everywhere, with every rendition ready.

<div class="slide sums"><p class="soft">Suppose 1% of videos get 80% of views; the rest are rarely watched</p><p>Popular videos: cached at the edge everywhere, all renditions ready</p><p>Long tail: fewer renditions pre-made; cheaper storage classes; fetched from origin on demand</p><p class="key">Storage cost is dominated by the tail; bandwidth cost by the head</p><p class="key">Different policies for head and tail — not one rule for every video</p></div>

For the long tail, it can make sense to pre-make fewer renditions, store them in cheaper storage classes, from [Chapter 21](../ch21/index.md), and fetch them from the origin when someone asks. Storage cost is dominated by the enormous tail; bandwidth cost by the popular head. So a smart platform applies different policies to each, rather than one rule for every video. This is reasoning from distributions, not averages, a skill that transfers everywhere.

### YouTube: hypothesis: counting views at enormous scale { #s49 data-t=2144 }

A deceptively simple feature: counting views. The naive design adds one to a counter in the videos table on every view. For a viral video, that’s one hot row receiving millions of writes, the hot partition problem of [Chapter 11](../ch11/index.md). And bots can inflate counts trivially.

<div class="slide sides"><div><b>✗ Naive</b><small>UPDATE videos SET views = views + 1</small><ul><li>One row per video: hot rows on viral videos (Ch 11)</li><li>Millions of writes per second to a few rows</li><li>Bots inflate counts</li></ul></div><div><b>✓ Event pipeline</b><ul><li>Log a view event; aggregate in a stream job (Ch 23)</li><li>Update displayed counts every few seconds/minutes</li><li>Validate views (spam filtering) before counting</li></ul></div></div>

Our hypothesis: log a view event, aggregate in a streaming job, and update the displayed count every few seconds or minutes. Before counting, validate views, filtering spam and bots, the AI and data work of Chapters 23 and 24. YouTube has publicly noted that view counts may update with a delay while views are verified, consistent with this kind of design.

### YouTube: Content ID (documented product; matching details hypothesis) { #s50 data-t=2193 }

Content ID is YouTube’s documented system for copyright: rights holders provide reference files, and uploads are compared against them. How the matching works internally is our hypothesis: reference files are turned into compact audio and video fingerprints, signatures robust to re-encoding and small edits, and indexed.

<figure markdown="span">![Finding copies of protected videos. Rights holders give reference files, and fingerprints of their sound and picture go into an index. Each new upload also gets a fingerprint, and a matcher looks for a similar one. If there is a match, the owner’s rule applies: block, track or earn money from it.](../../assets/fig/25-50.webp){ width=1280 height=593 loading=lazy }</figure>

Each new upload is fingerprinted and searched against the index, similar to the vector nearest-neighbor search of [Chapter 22](../ch22/index.md). When there’s a match, the rights holder’s chosen policy applies, which YouTube documents as blocking, tracking, or monetizing the video. A good example of search, machine learning, and policy combined into one pipeline, running on every upload.

### YouTube: hypothesis: live streams vs uploads { #s51 data-t=2245 }

Live streams differ sharply from uploads. Uploaded video is processed in batch: chunks in parallel, taking minutes, and popular segments are cached for a long time. Live video must be processed in real time, keeping up every second, and its segments are only seconds old. If an upload’s chunk fails, it’s retried.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">Uploaded video</th><th scope="col">Live stream</th></tr></thead><tbody><tr><td>Processing</td><td>Batch: chunks in parallel, take minutes</td><td>Real time: must keep up every second</td></tr><tr><td>Caching</td><td>Popular segments cached long</td><td>Segments new every few seconds</td></tr><tr><td>Failure cost</td><td>Retry a chunk</td><td>Missed moments are gone forever</td></tr><tr><td>Latency choice</td><td>Not relevant</td><td>Standard vs low-latency (Ch 21)</td></tr></tbody></table></div>

If a live stream fails, those moments are gone forever, so redundancy matters more: duplicate ingest paths, and redundant encoders. And creators choose between standard and low-latency modes, the trade-off from [Chapter 21](../ch21/index.md).

### YouTube: newer codecs (documented use of VP9 and AV1; numbers hypothetical) { #s52 data-t=2286 }

YouTube has publicly discussed serving newer codecs, VP9 and AV1, to devices that support them, while older devices still receive H.264. Suppose, hypothetically, AV1 saves about 30% of bandwidth at similar quality. But it’s much more expensive to encode. So where should it be applied first? To the most-watched videos.

<div class="slide sums"><p class="soft">YouTube serves VP9 and AV1to devices that support them</p><p>Suppose AV1 saves ~30% bandwidth vs H.264 at similar quality</p><p>…but encoding is much more expensive → apply first to the most-watched videos</p><p class="key">Encode cost paid once; bandwidth savings paid back on every view</p></div>

The encoding cost is paid once per video; the bandwidth saving is earned on every view. For a video watched a hundred million times, that’s an enormous return; for one watched ten times, it’s a loss. The head and tail reasoning, applied to codecs, and a cousin of the custom chip decision.

### YouTube: recommendations and responsibility (documented, 2019 on) { #s53 data-t=2336 }

YouTube’s recommendations also show the responsibility questions of [Chapter 22](../ch22/index.md) at global scale. Since 2019, YouTube has published updates describing changes to reduce recommendations of borderline content, and adding signals beyond watch time, such as user satisfaction surveys. Whatever one thinks of the results, the design lesson is clear: at this scale, what a recommender optimizes shapes what billions of people see. Policy, human raters, and models must work together, with continuous measurement.

<div class="slide"><ol><li>YouTube has published changes to reduce recommendations of ‘borderline’ content</li><li>Added signals beyond watch time, e.g. user satisfaction surveys</li><li>Shows the feedback-loop risks from Ch 22 at global scale</li><li>Policy, human raters, and models working together</li></ol></div>

### Storing exabytes cheaply: erasure coding (general technique; YouTube use hypothesis) { #s54 data-t=2376 }

Storing huge video libraries raises a storage question. Keeping three full replicas, as in [Chapter 10](../ch10/index.md), stores 3 terabytes for every terabyte of video: 200% overhead. Erasure coding, a general technique used by large storage systems, splits data into, say, six data pieces, and computes three parity pieces.

<div class="slide sums"><p class="soft">3 full replicas: store 3 TB for every 1 TB of video (200% overhead)</p><p>Erasure coding (e.g. 6 data + 3 parity pieces): store 1.5 TB per 1 TB (50% overhead)</p><p>Any 6 of the 9 pieces rebuild the data → survives 3 lost disks</p><p class="key">Cost: reading a lost piece requires reading 6 others — slower repair</p><p class="key">Hot videos: replicas (fast) · long tail: erasure coding (cheap)</p></div>

It stores one and a half terabytes per terabyte, only 50% overhead, and any six of the nine pieces can rebuild the data, surviving three lost disks. The cost: recovering a lost piece requires reading six others, so repair and some reads are slower.

A reasonable hypothesis for any video platform: keep fast replicas for hot videos, and erasure-coded storage for the long tail, the head and tail reasoning one more time.

### YouTube: recommendations (documented, 2016 paper) { #s55 data-t=2435 }

YouTube’s recommendations are among the best documented, thanks to a 2016 Google paper, Deep Neural Networks for YouTube Recommendations. It describes two stages: candidate generation, narrowing millions of videos to hundreds, and ranking, scoring those hundreds with richer features to pick a few dozen.

<div class="slide"><p class="intro">‘Deep Neural Networks for YouTube Recommendations’ (Google, 2016):</p><ol><li>Stage 1, candidate generation: millions of videos → hundreds</li><li>Stage 2, ranking: hundreds → a few dozen, with richer features</li><li>Trained to predict watch time rather than clicks alone</li><li>Exactly the two-stage design of Ch 22</li></ol></div>

The paper also describes optimizing for expected watch time, rather than just the probability of a click, to avoid rewarding misleading thumbnails, the feedback loop concern from [Chapter 22](../ch22/index.md). It’s exactly the two-stage design we studied, and you now understand why it exists.

### YouTube: lessons { #s56 data-t=2480 }

Lessons from YouTube. When a bottleneck is truly yours, like scaling MySQL, build a tool for it, and consider sharing it, as Vitess was. And treat heavy processing as pipelines of parallel chunks. Design for the actual distribution of usage, head and long tail, rather than the average. And optimize recommendations for real value to users.

<div class="slide"><ol><li>Build tools for your hardest bottleneck — then share them (Vitess)</li><li>Treat processing as pipelines with parallel chunks (Ch 21)</li><li>Design for the distribution: head vs long tail</li><li>Optimize recommendations for real value, not clicks (Ch 22)</li></ol></div>

What not to copy: custom chips make sense for one of the largest video workloads on Earth. For almost everyone else, cloud [transcoding](../../glossary.md#transcoding){.term} services are the right answer.

### Quick check

{{ask 25/4}}
