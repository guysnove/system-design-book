---
title: "Deep dives: media, safety and search"
description: "Chapter 30, lesson 5 of System Design: From Zero to Advanced."
chapter: 30
lesson: 5
---

# Deep dives: media, safety and search

{{where}}

### Deep dive C: media { #s32 data-t=1448 }

Deep dive C: media. The phone asks the media API for a pre-signed upload address, and uploads directly to a raw bucket, so 75 terabytes a day never pass through our servers. An event triggers processing: malware scanning, resizing images into a few sizes, stripping GPS location data, and [transcoding](../../glossary.md#transcoding){.term} videos into a small ladder, from [Chapter 21](../ch21/index.md).

<figure markdown="span">![A photo in Relay, in four steps. 1. The phone asks the media API for a special address. 2. It sends the photo straight to a raw bucket. 3. An event starts the processing: scan, resize, remove the GPS data. The result goes to the media bucket, and from there to the CDN. 4. Phones view the photo through the CDN, with signed addresses.](../../assets/fig/30-32.webp){ width=1280 height=662 loading=lazy }</figure>

Results land in a media bucket with lifecycle tiers, served through the CDN with signed addresses, so only chat members can view them. With end-to-end encryption, a later phase, files would be encrypted on the phone before upload, and processing would move onto devices.

### Deep dive D: the realtime tier sized { #s33 data-t=1500 }

Deep dive D: sizing the real-time tier, from [Chapter 20](../ch20/index.md). 8 million concurrent connections, at 200,000 per gateway, to be confirmed by load testing, is 40 gateways. It is tempting to add half and stop at 60. But if one zone fails, only 40 remain, and they would be 100% full, with no room for a single reconnect. So we plan backwards: after losing a zone, the rest should be at most 80% full. That gives 75 gateways, 25 in each of three zones.

<div class="slide sums"><p class="soft">8 M concurrent ÷ 200k per gateway (to be confirmed by load test) = 40</p><p>60 gateways? Lose a zone → 40 left → 100% full. Not enough.</p><p>75 gateways, 25 per zone. Lose a zone → 50 left → 80% full ✓</p><p>Heartbeats every 30 s → 267k/s total, ~3,600/s per gateway</p><p class="key">Deploy: drain 5 at a time over 60 s with jitter → ~9,000 reconnects/s</p></div>

Heartbeats every 30 seconds mean about 267,000 per second in total, but only around 3,600 per gateway. On a normal day, each gateway holds about 107,000 connections. During deploys, draining five gateways at a time over 60 seconds with jitter produces about 9,000 reconnects per second across the fleet: comfortably absorbed. Without draining, it would be more than half a million reconnects at once.

| Situation | Gateways running | Room for | How full |
|---|---|---|---|
| Normal day | 75 | 15 million | 53% |
| Normal deploy, five draining | 70 | 14 million | 57% |
| One zone fails | 50 | 10 million | 80% |

If a zone is down, deploys wait until it is back.

### Deep dive E: safety and spam { #s34 data-t=1554 }

Deep dive E: safety. Two layers. On the send path, cheap rules and a fast model, within a 30-millisecond budget, from [Chapter 24](../ch24/index.md), catch obvious spam. Off the critical path, streaming detectors consume message events, looking for patterns like many messages to new contacts in five minutes, from [Chapter 23](../ch23/index.md).

<figure markdown="span">![Safety in Relay. Rules and a fast model check each message while it is sent, in at most 30 ms. At the same time, message events flow to detectors that watch, for example, how many new contacts someone writes to. Both can start actions: limit, label or review. Reviewers decide, and their decisions train the next model.](../../assets/fig/30-34.webp){ width=1280 height=489 loading=lazy }</figure>

Actions are graded: reversible rate limits first, warning labels, and a review queue. Reviewers’ decisions become labels for retraining. And users can always report and block. Safety designed as a system, with humans in the loop, not as a single model.

### Deep dive: search in v2 { #s35 data-t=1599 }

Deep dive: search, planned for version 2, from [Chapter 22](../ch22/index.md). An indexer consumes message events, and builds inverted indexes partitioned by user ID, because a user only ever searches their own chats. When Ada searches for “dinner”, only her partition is queried, filtered to chats she’s still a member of. Partitioning by user keeps queries small and private.

<figure markdown="span">![Search in Relay. Message events go to an indexer, which adds the words to a search index, divided by user. When a user searches for dinner, the search looks only at the chats of this user.](../../assets/fig/30-35.webp){ width=1280 height=640 loading=lazy }</figure>

With end-to-end encryption in phase three, the server can no longer read messages, so search moves onto devices, which is exactly why the roadmap orders these phases carefully.

### Deep dive: Relay’s rate limits { #s36 data-t=1641 }

Deep dive: rate limits, using [Chapter 26](../ch26/index.md)’s [token buckets](../../glossary.md#token-bucket){.term}. Verification text messages: three per phone number per hour, against SMS pumping fraud. Sending: up to 30 messages in a quick burst, then 30 per minute, which stops runaway clients without bothering real people. Messages to non-contacts: 50 a day for new accounts, the single most effective anti-spam rule. Media uploads: a hundred per hour.

<div class="slide"><table><thead><tr><th scope="col">Action</th><th scope="col">Limit</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Sign-up / verification SMS</td><td>3 per phone per hour</td><td>SMS pumping fraud (Ch 26)</td></tr><tr><td>Send message</td><td>burst of 30, then 30/min, per user</td><td>Spam, runaway clients</td></tr><tr><td>Messages to non-contacts</td><td>50/day for new accounts</td><td>Spam waves</td></tr><tr><td>Media uploads</td><td>100/hour per user</td><td>Storage abuse</td></tr><tr><td>Login attempts</td><td>5 per 15 min per account</td><td>Credential stuffing (Ch 19)</td></tr></tbody></table></div>

And login attempts: five per 15 minutes per account, against credential stuffing. Each limit names the threat it addresses, and each starts in shadow mode, logging before blocking.

### Quick check

{{ask 30/5}}
