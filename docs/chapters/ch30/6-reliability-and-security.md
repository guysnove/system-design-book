---
title: "Reliability and security"
description: "Chapter 30, lesson 6 of System Design: From Zero to Advanced."
chapter: 30
lesson: 6
---

# Reliability and security

{{where}}

## Step 6: reliability

### Relay: SLOs and error budgets { #s37 data-t=1687 }

Step six: reliability, starting with objectives, from [Chapter 13](../ch13/index.md). Send requests acknowledged successfully: 99.95%, a budget of about 21 minutes a month. Delivery to online recipients within 300 milliseconds: 99%. WebSocket connection success: 99.9%. Media upload success: 99.5%, since users happily retry uploads. And durability: every acknowledged message must later be readable, a hundred percent, checked by continuous auditing. The only exception is the destruction of a whole region, which the disaster plan covers.

<div class="slide"><table><thead><tr><th scope="col">SLI</th><th scope="col">SLO (30 days)</th><th scope="col">Budget</th></tr></thead><tbody><tr><td>Send requests acknowledged successfully</td><td>99.95%</td><td>≈ 21.6 min</td></tr><tr><td>Delivery to online recipient &lt; 300 ms</td><td>99%</td><td>1% of deliveries</td></tr><tr><td>WebSocket connection success</td><td>99.9%</td><td>≈ 43 min</td></tr><tr><td>Media upload success</td><td>99.5%</td><td>users retry happily</td></tr><tr><td>Acked messages later readable</td><td>100% (audited)</td><td>zero, except a region disaster</td></tr></tbody></table></div>

Different journeys, different targets, each with a budget that tells the team when to slow down and fix reliability.

### Relay: failure matrix { #s38 data-t=1737 }

The failure matrix: each failure, its effect, and its mitigation. A gateway crash: its users reconnect with jitter and resume. A chat service instance dies: nothing visible, since it’s stateless and sends are idempotent. A messages shard leader fails: perhaps 10 to 30 seconds of write errors on that shard, until a synchronous replica is promoted, while clients retry.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">Effect</th><th scope="col">Mitigation</th></tr></thead><tbody><tr><td>Gateway crash</td><td>Its users reconnect</td><td>Jittered reconnect + resume (Ch 20)</td></tr><tr><td>Chat service instance</td><td>None visible</td><td>Stateless; LB retries; idempotent sends</td></tr><tr><td>Messages shard leader</td><td>~10-30 s write errors on that shard</td><td>Sync replica promotion; client retries (Ch 10)</td></tr><tr><td>Kafka broker</td><td>Event delay</td><td>Replication factor 3; outbox buffers (Ch 9)</td></tr><tr><td>Zone outage</td><td>⅓ of capacity gone</td><td>N+1 sizing across 3 zones (Ch 13)</td></tr><tr><td>Region outage</td><td>Region unavailable</td><td>Warm standby region; RTO 30 min, RPO ≈ 0–1 s</td></tr></tbody></table></div>

A Kafka broker fails: events are briefly delayed, with replication and the outbox as buffers. A zone outage removes a third of capacity, which our sizing absorbs: the remaining gateways are 80% full. And a regional outage triggers failover to a warm standby region, with a 30-minute recovery target, and at most about one second of messages lost. Writing this matrix is how you discover missing mitigations before users do.

### Disaster recovery plan { #s39 data-t=1795 }

The disaster recovery plan, from [Chapter 13](../ch13/index.md). Two primary regions, Frankfurt and São Paulo, each the home for its own users. Each replicates to a warm standby partner region, staying within the same legal area where data residency requires it. Targets: messages can lose at most about a second, and recover within 30 minutes; media, about five minutes and one hour.

RPO means how much data you may lose. Relay has a different RPO for each kind of failure:

| What fails | Messages that may be lost (RPO) | Why |
|---|---|---|
| One app server | None | It holds no messages of its own |
| One database node | None | Another copy already has every acknowledged message |
| One whole zone | None | We confirm only after two zones have the message |
| A whole region | Up to about 1 second | Copies to the other region arrive slightly later |

At the busiest moment, one second is about 35,000 messages. To promise zero loss here too, we would have to wait for the other region before every check mark, which makes every message slower. That is a choice for the business, so we write it down.

<div class="slide"><table><thead><tr><th scope="col">Item</th><th scope="col">Plan</th></tr></thead><tbody><tr><td>Primary regions</td><td>EU (Frankfurt) and LatAm (São Paulo), each home for its users</td></tr><tr><td>Standby</td><td>Each region warm-replicates to a partner region within the same legal area where required</td></tr><tr><td>RPO / RTO</td><td>Messages: ~1 s / 30 min; media: ~5 min / 1 h</td></tr><tr><td>Backups</td><td>Daily snapshots + point-in-time logs; monthly restore test (Ch 13)</td></tr><tr><td>Drill</td><td>Quarterly region failover game day</td></tr></tbody></table></div>

Daily snapshots plus point-in-time logs, with a monthly restore test, because untested backups are only hopes. And a quarterly regional failover game day.

### Data residency: each user has a home region { #s40 data-t=1836 }

Data residency: each user has a home region, chosen at sign-up. Ada’s account and data live in Frankfurt; Bruno’s live in São Paulo. Their gateways connect to their home region. But what about a chat between them? Each chat also has a home, here the region of whoever created it, where its messages are stored and ordered.

<figure markdown="span">![Relay in several regions. Ada’s home is the EU region in Frankfurt, and Bruno’s home is the Latin America region in São Paulo. Chat 7 lives in the region of the person who created it. Messages for people in another region are delivered across regions.](../../assets/fig/30-40.webp){ width=1280 height=551 loading=lazy }</figure>

Messages to Bruno cross regions for delivery, adding some latency. Where the law requires stricter rules, the policy is written down, reviewed with legal experts, and enforced in code. Cross-region chats are one of the hardest real problems in global messaging.

### First game day plan { #s41 data-t=1880 }

The first game day, from [Chapter 13](../ch13/index.md), with hypotheses and metrics. Kill 10% of gateways: clients should resume within a minute, with no lost messages, measured by reconnect time and the durability audit. Freeze a message shard’s leader: failover should finish within 30 seconds.

<div class="slide"><table><thead><tr><th scope="col">Experiment</th><th scope="col">Hypothesis</th><th scope="col">Success metric</th></tr></thead><tbody><tr><td>Kill 10% of gateways</td><td>Clients resume within 60 s; no lost messages</td><td>Reconnect time; durability audit</td></tr><tr><td>Freeze a messages shard leader</td><td>Failover &lt; 30 s</td><td>Write error duration</td></tr><tr><td>Delay Kafka consumers 10 min</td><td>Sends unaffected; push catches up</td><td>Send SLO; consumer lag recovery</td></tr><tr><td>Block push provider</td><td>Fallback provider used</td><td>Push delivery rate</td></tr></tbody></table></div>

Delay Kafka consumers by ten minutes: sending should be unaffected, and push should catch up afterwards, proving the asynchronous design really decouples. And block the push provider: the fallback provider should take over. Each experiment tests one promise in our failure matrix.

## Step 7: security and privacy

### Relay: security and privacy plan { #s42 data-t=1922 }

Step seven: security and privacy, from [Chapter 19](../ch19/index.md). Identity: phone number verification plus passkeys, short-lived tokens, and a device list users can manage. Authorization: membership checks inside the chat service, and just-in-time, audited admin access.

<div class="slide"><ol><li>Identity: phone verification + passkeys; short-lived tokens; device management (Ch 19)</li><li>Authorization: membership checks in the chat service; admin JIT access with audit</li><li>Data: TLS everywhere, mTLS inside, KMS encryption at rest; E2EE as phase 3</li><li>Abuse: rate limits on sign-up, send, and media; SSRF-safe link previews</li><li>Privacy: minimal analytics data; deletion propagates to backups and events</li></ol></div>

Data: TLS everywhere, mutual TLS between services, and encryption at rest with keys in a KMS, with end-to-end encryption planned as phase three, a big project with consequences we explored in [Chapter 25](../ch25/index.md). Abuse: rate limits on sign-up, sending, and media, and link previews fetched safely against SSRF.

And privacy: minimal analytics data, and deletion requests that propagate to backups and event streams.

### Quick STRIDE pass over Relay { #s43 data-t=1978 }

A quick STRIDE pass over Relay, from [Chapter 19](../ch19/index.md). Spoofing: account takeover through a SIM swap, defended by passkeys and re-verification on new devices. Tampering: altered messages in transit, stopped by TLS. Repudiation: someone denying they removed a member, answered by audit events in the chat log.

<div class="slide"><table><thead><tr><th scope="col">Threat</th><th scope="col">Relay example</th><th scope="col">Defense</th></tr></thead><tbody><tr><td>Spoofing</td><td>SIM-swap account takeover</td><td>Passkeys; re-verify on new device</td></tr><tr><td>Tampering</td><td>Altered messages in transit</td><td>TLS / mTLS</td></tr><tr><td>Repudiation</td><td>‘I never removed that member’</td><td>Audit events in the chat log</td></tr><tr><td>Information disclosure</td><td>Reading other chats (IDOR)</td><td>Membership check in domain + tests</td></tr><tr><td>Denial of service</td><td>Connection floods</td><td>Edge protection, per-IP limits</td></tr><tr><td>Elevation of privilege</td><td>Member → group admin</td><td>Role checks on every admin action</td></tr></tbody></table></div>

Information disclosure: reading other people’s chats, the IDOR bug, defended by membership checks in the domain, and automated tests. Denial of service: connection floods, stopped at the edge and by per-address limits. And elevation of privilege: a member acting as an admin, prevented by role checks on every admin action.

### Quick check

{{ask 30/6}}
