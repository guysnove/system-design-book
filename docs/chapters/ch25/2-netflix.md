---
title: "Netflix"
description: "Chapter 25, lesson 2 of System Design: From Zero to Advanced."
chapter: 25
lesson: 2
---

# Netflix

{{where}}

### Netflix: the product and its demands { #s18 data-t=740 }

Case study two: Netflix, which connects Chapters 13, 16, and 21: reliability, the cloud, and video delivery. The product: streaming films and series to hundreds of millions of members, in most countries of the world. In the evening, video streaming makes up a large share of all downstream internet traffic in many regions, with Netflix one of the biggest contributors.

<div class="slide"><ol><li>Hundreds of millions of members, in most countries</li><li>Evening peaks: a large share of all downstream internet traffic in some regions</li><li>Instant start, no buffering, on thousands of device types</li><li>Personalized home page for every member</li></ol></div>

Video must start instantly, without buffering, on thousands of device types, from phones to televisions. And every member sees a personalized home page, the recommendation systems of [Chapter 22](../ch22/index.md). Two very different problems: a control plane of services, and a data plane of video bytes.

### Netflix: hypothesis: pressing play { #s19 data-t=781 }

Our hypothesis for pressing play, using Chapters 5 and 21. The TV app calls the API gateway: “play title 8123”, including device and network information. The playback service checks the member’s entitlement, and which formats and codecs this TV supports. It returns a manifest, a decryption license, and a ranked list of nearby caches.

<figure markdown="span">![Pressing play on Netflix, as we imagine it. The TV app asks the API gateway for title 8123, with information about the device and network. The playback service checks if the user may watch, and which formats the TV supports. It returns the playlist, a license and a list of nearby caches, the best first. The TV gets the segments from the best cache, and changes if it becomes slow.](../../assets/fig/25-19.webp){ width=1280 height=388 loading=lazy }</figure>

The player streams segments from the best cache, adapting bitrate as the network changes, and switching caches if one becomes slow. Netflix has open-sourced pieces of this world over the years, including Zuul, an API gateway, and Eureka, a service registry. The control plane makes a decision in milliseconds; the data plane then carries gigabytes.

### Netflix: documented { #s20 data-t=835 }

What has Netflix documented? In its 2016 announcement about completing its cloud migration, Netflix explained that after a major database corruption in 2008 halted DVD shipments for days, it decided to move to Amazon Web Services, rebuilding as many small cloud services, a migration that took about seven years. But video itself doesn’t stream from AWS.

<div class="slide sides"><div><b>The cloud move (Netflix blog, 2016)</b><ul><li>After a major database corruption in 2008, Netflix moved to AWS</li><li>Announced completion of the migration in early 2016</li></ul></div><div><b>Open Connect (Netflix)</b><ul><li>Netflix’s own CDN: cache servers placed inside ISPs and exchange points</li><li>Video bytes come from Open Connect, not from AWS</li></ul></div><div><b>Chaos engineering (Netflix tech blog, since 2011)</b><ul><li>Chaos Monkey randomly terminates production instances</li><li>Inspired the discipline described in Ch 13</li></ul></div></div>

Netflix built Open Connect, its own content delivery network, placing cache servers inside internet providers’ networks and at exchange points, close to viewers, as we mentioned in [Chapter 21](../ch21/index.md). And Netflix famously published Chaos Monkey, a tool that randomly terminates production servers, so engineers must build services that survive it. That idea grew into the chaos engineering we studied in [Chapter 13](../ch13/index.md).

### Netflix: two planes (documented split, hypothesis details) { #s21 data-t=898 }

So Netflix’s design has two planes. The control plane, in the cloud, handles everything except video: logging in, browsing, recommendations, and the playback request. The data plane, Open Connect caches near viewers, delivers the video segments themselves, over HTTP, as in [Chapter 21](../ch21/index.md).

<figure markdown="span">![Two halves of Netflix. A TV or phone talks to the control plane in the cloud for login, browsing, recommendations and licenses. When you press play, the control plane picks the best caches nearby. The device then gets the segments over HTTP from an Open Connect cache inside the internet provider’s network. These caches are filled at night from the encoded catalog.](../../assets/fig/25-21.webp){ width=1280 height=573 loading=lazy }</figure>

Netflix has described filling its caches during off-peak hours, predicting what each location will need tomorrow, so popular titles are already nearby before anyone presses play. When you press play, the control plane chooses suitable caches for your device and network, and the player streams from them, adapting bitrate as it goes. Our diagram simplifies; the split itself is what Netflix has described.

### Netflix: deep dive: why put caches inside ISPs? { #s22 data-t=951 }

Deep dive: why place caches inside internet providers? Let’s estimate with hypothetical numbers. An internet provider with a million subscribers, and 200,000 of them watching in the evening. At 5 megabits per second each, that’s one terabit per second. Without a local cache, all of it crosses expensive links into the provider’s network, at peak time.

<div class="slide sums"><p class="soft">HYPOTHETICAL ISP: 1 million subscribers, 200,000 of them watching in the evening</p><p>200,000 concurrent streams × 5 Mbit/s = 1 Tbit/s</p><p>Without a local cache: 1 Tbit/s crosses expensive links into the ISP’s network</p><p class="key">With a local cache at ~95% hit ratio: only ~50 Gbit/s crosses — mostly overnight fill</p><p class="key">Better for viewers (closer), for the ISP (less transit), and for Netflix (less CDN cost)</p></div>

With a cache inside the provider, at a 95% hit ratio, only about 50 gigabits per second crosses, and much of the cache filling happens overnight, when links are quiet. Viewers get a closer source, the provider saves transit costs, and Netflix saves CDN costs. The hit ratio math from [Chapter 21](../ch21/index.md), at the scale of a nation.

### Netflix: engineering for failure { #s23 data-t=1004 }

Netflix’s reliability practices are well documented. Chaos Monkey kills instances randomly in production. In conference talks, Netflix engineers have described exercising failover between AWS regions, shifting all traffic away from a failing region. As an illustration of graceful degradation, consider a hypothetical: if the personalized recommendations service fails, the home page can still show a generic popular row, rather than an error.

<div class="slide"><table><thead><tr><th scope="col">Practice</th><th scope="col">Idea</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Chaos Monkey (DOCUMENTED)</td><td>Kill instances randomly in production</td><td>Ch 13</td></tr><tr><td>Regional failover (DOCUMENTED in talks)</td><td>Shift traffic away from a failing AWS region</td><td>Ch 13, 16</td></tr><tr><td>Fallbacks (HYPOTHESIS example)</td><td>Recs service down → show a generic popular row</td><td>Ch 13 degradation</td></tr><tr><td>Per-title encoding (DOCUMENTED, 2015)</td><td>Encoding ladder tuned per title</td><td>Ch 21</td></tr></tbody></table></div>

And Netflix’s 2015 blog post on per-title encoding, tuning the ladder to each title’s complexity, saves bandwidth for simple content, as in [Chapter 21](../ch21/index.md).

### Netflix: personalization goes beyond the list (documented: tech blog, 2017) { #s24 data-t=1054 }

Netflix’s personalization goes beyond which titles appear. In a 2017 tech blog post, Netflix described personalizing the artwork itself: the same film might be shown with different images to different members, for example featuring an actor a member watches often. These choices are learned from engagement, with careful online experiments.

<div class="slide"><ol><li>Not only WHICH titles you see, but WHICH artwork for each title</li><li>Different images tested for different members (e.g. a favorite actor)</li><li>Learned from engagement, with careful online experiments</li><li>Experimentation culture: changes proven by A/B tests (Ch 22)</li></ol></div>

Netflix has written extensively about its experimentation culture, where product changes are proven with A/B tests, the evaluation discipline of [Chapter 22](../ch22/index.md). Even an image is a data-driven product decision.

### Netflix: hypothetical: preparing for a huge premiere { #s25 data-t=1097 }

Imagine, hypothetically, preparing for a huge worldwide premiere released at one moment. Video can be pre-positioned in caches days in advance, during quiet hours, so the data plane is ready. The control plane is scaled up ahead of time, and the login and playback spike is load-tested, as in Chapters 16 and 20.

<div class="slide sums"><p class="soft">A hit series releases worldwide at one moment</p><p>Pre-position all episodes in caches days before (off-peak fill)</p><p>Control plane: pre-scale playback and login services; load-test the spike</p><p>Degrade gracefully: simpler home page if recommendations lag</p><p class="key">Live events are harder: content can’t be pre-positioned</p></div>

If recommendations fall behind, the home page degrades to something simpler. Live events are fundamentally harder: content can’t be pre-positioned, because it doesn’t exist yet, so everything must flow in real time, the live streaming challenges of [Chapter 21](../ch21/index.md). Netflix’s move into live events has been a widely discussed new engineering challenge.

### Netflix: data at scale (documented: Apache Iceberg) { #s26 data-t=1149 }

Netflix’s data needs also produced open source tools. Apache Iceberg, one of the lakehouse table formats from [Chapter 23](../ch23/index.md), was created at Netflix, and donated to the Apache Software Foundation. Its creators described the problem: enormous tables stored as files on S3 were slow to query, and unsafe to change while others were reading them.

<div class="slide"><ol><li>Apache Iceberg was created at Netflix, then donated to the Apache Software Foundation</li><li>Problem: huge Hive tables on S3 were slow and unsafe to change</li><li>Iceberg tracks table files, schemas, and snapshots: safe concurrent writes, time travel</li><li>Now a core lakehouse table format across the industry (Ch 23)</li></ol></div>

Iceberg tracks exactly which files make up each table version, with schemas and snapshots, enabling safe concurrent writes, and time travel to older versions. It’s now used across the industry. Again: a company’s hardest internal problem became everyone’s tool.

### Netflix: one API over many services (documented: federated GraphQL, ~2020) { #s27 data-t=1197 }

With hundreds of services, how do apps get data without calling dozens of APIs? Around 2020, Netflix’s tech blog described adopting federated GraphQL for its studio applications: clients send one query to a gateway that presents a single, unified graph. The gateway splits the query across the services that own each part, movies, talent, and productions, and combines the results.

<figure markdown="span">![Studio apps send one query to one GraphQL gateway. Behind it are the movies, talent and production services. To the apps they look like one graph.](../../assets/fig/25-27.webp){ width=1280 height=661 loading=lazy }</figure>

Each team still owns its own service and schema, the database-per-service rule of [Chapter 12](../ch12/index.md), while clients see one coherent API, the GraphQL option from [Chapter 5](../ch05/index.md), at scale.

### Netflix: active-active regions (documented: tech blog, 2013 on) { #s28 data-t=1243 }

Netflix has written, since around 2013, about running active-active across multiple AWS regions: each region serves members, and data is replicated between them, the active-active pattern of [Chapter 13](../ch13/index.md). When one region becomes unhealthy, Netflix described evacuating it: steering its members to the healthy regions, which therefore need spare capacity to absorb them.

<figure markdown="span">![Three regions, US-East, US-West and EU, all serve members and copy their data to each other. If one region has a problem, its members are sent to the other two.](../../assets/fig/25-28.webp){ width=1243 height=725 loading=lazy }</figure>

It’s static stability and N + 1 headroom at the scale of entire regions, and they’ve described practicing it regularly, so it works when needed.

### Netflix: lessons { #s29 data-t=1284 }

Lessons from Netflix. Separate the control plane, small, smart requests, from the data plane, enormous byte volumes, and optimize each differently. And bring content close to users, because the biggest cost in video is moving bytes over distance. Test failure on purpose, continuously, so resilience is proven, not assumed.

<div class="slide"><ol><li>Separate the control plane from the data plane; optimize each differently</li><li>Bring content to users: the biggest cost is bytes over distance (Ch 21)</li><li>Test failure on purpose, continuously (Ch 13)</li><li>Don’t copy blindly: microservices at Netflix’s scale came with large platform teams (Ch 12)</li></ol></div>

And what not to copy blindly: Netflix’s many microservices came with large platform teams and tooling, as [Chapter 12](../ch12/index.md) warned. A ten-person startup copying that architecture would drown in operational work.

### Quick check

{{ask 25/2}}
