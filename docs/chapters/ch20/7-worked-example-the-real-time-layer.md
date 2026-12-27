---
title: "Worked example: the real-time layer"
description: "Chapter 20, lesson 7 of System Design: From Zero to Advanced."
chapter: 20
lesson: 7
---

# Worked example: the real-time layer

{{where}}

### The task: the real-time layer for the messaging app: requirements { #s49 data-t=2374 }

This chapter’s worked example: the real-time layer for the messaging app. 10 million concurrent connections at peak. Delivery to an online recipient in the same region within 300 milliseconds at p99. Messages must never be lost or duplicated, and must stay in order within each chat. Presence and typing are best effort, at most five seconds stale. And the team deploys daily, without users noticing. Different data, different guarantees.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Target</th></tr></thead><tbody><tr><td>Concurrent connections at peak</td><td>10 million</td></tr><tr><td>Message delivery latency (online recipient, same region)</td><td>p99 &lt; 300 ms</td></tr><tr><td>Messages</td><td>Never lost, never duplicated, in order per chat</td></tr><tr><td>Presence and typing</td><td>Best effort, ≤ 5 s stale</td></tr><tr><td>Deploys</td><td>Daily, without user-visible disruption</td></tr></tbody></table></div>

### Step 1: Capacity estimate (runnable) { #s50 data-t=2408 }

Step one: a capacity estimate, from a small script. Assumptions: 10 million connections; 200,000 per gateway, a conservative number to be confirmed by load testing; 30 kilobytes per connection; heartbeats every 30 seconds; each user sending one message per minute; and three recipients on average. Results: 50 gateways if each one is completely full. That leaves no room for trouble, so we plan for losing one of three zones. The gateways that remain must hold all 10 million connections, and stay at most 80% full. That takes 32 gateways in each zone: 96 in total.

```{ .python }
concurrent = 10_000_000; per_gateway = 200_000; mem_per_conn_kb = 30
heartbeat_s = 30; msgs_per_user_per_min = 1; avg_recipients = 3

# gateways needed: 50 if completely full
# plan for losing 1 of 3 zones, with the rest at most 80% full:
#   10,000,000 / (200,000 * 0.8) = 63 left -> 32 per zone -> 96
# memory per full gateway: 5.7 GB for connections
# heartbeats: 333,333 pings/s in total (at most 6,667 per gateway)
# messages sent: 166,667/s  -> deliveries: 500,000/s
# if one full gateway restarts: 200,000 reconnects; over 60s with jitter
#   = 3,333/s (vs 200,000 in the same second)
```

About 5.7 gigabytes of memory per gateway for connections. 333,000 heartbeats per second in total, but only 6,600 per gateway. 167,000 messages sent per second, becoming 500,000 deliveries. And draining a gateway over 60 seconds turns 200,000 simultaneous reconnects into about 3,000 per second.

### Step 2: The architecture { #s51 data-t=2470 }

Step two: the architecture. 10 million phones connect through layer four load balancers, balancing by connection count, to 96 gateways spread across three zones. Gateways forward messages to the stateless chat service, and refresh the session registry and presence, in a Redis cluster with expiry times.

<figure markdown="span">![The whole chat system. 10 million phones connect through load balancers to 96 gateways in 3 zones, with WebSockets. The gateways send heartbeats to a registry in Redis, and messages to the chat service. The chat service orders the messages of each chat in partitions, which are saved in a sharded database. Offline users are reached through the push services of Apple and Google.](../../assets/fig/20-51.webp){ width=1280 height=490 loading=lazy }</figure>

The chat service writes each message to a partition chosen by chat ID, which assigns per-chat sequence numbers and preserves order, stores it in the messages database, sharded by chat, and sends push notifications to offline members. Gateways stay thin; everything durable lives behind them.

### Step 3: Ada sends to a group of 6 { #s52 data-t=2518 }

Step three: Ada sends a message to a group of six. Her gateway forwards it to the chat service, which checks that she is a member, and stores it as message 1042 in chat 7. Only after storing does Ada get her acknowledgment: one tick.

<figure markdown="span">![Ada sends a message to a group. It goes through gateway 7 to the chat service, which checks her membership, stores it as number 1042, and confirms. The registry says where the 5 other members are: 3 are online, on gateways 3 and 12, and 2 are offline. The message goes to the 3 phones. The other 2 get push notifications.](../../assets/fig/20-52.webp){ width=1280 height=556 loading=lazy }</figure>

The chat service asks the registry where the other five members are: three are online, on gateways three and 12, and two are offline. It delivers to those two gateways, which push to the three phones, and sends push notifications to the two offline members.

Measured end to end, the delivery to online members typically takes a few tens of milliseconds inside one region.

### Step 3b: Presence and typing decisions { #s53 data-t=2564 }

Here are the presence and typing decisions, written down. Heartbeats every 30 seconds, with a 70-second presence expiry. Presence is sent only for chats on screen, and groups larger than 50 show counts instead of individual dots. Typing is throttled to once every three seconds, never stored, and sent only to members with the chat open.

<div class="slide"><table><thead><tr><th scope="col">Feature</th><th scope="col">Decision</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Heartbeat</td><td>Every 30 s; presence TTL 70 s</td><td>Battery vs freshness</td></tr><tr><td>Presence fan-out</td><td>Only for chats on screen; counts for groups &gt; 50</td><td>Avoid 230k events/s</td></tr><tr><td>Typing</td><td>Throttled 1 per 3 s, not stored, open-chat members only</td><td>Ephemeral, cheap</td></tr><tr><td>Read receipts</td><td>Batched every 3 s; groups &gt; 100 show counts on demand</td><td>Avoid million-update storms</td></tr></tbody></table></div>

Read receipts are batched every three seconds, and groups over a hundred show counts on demand. Each decision cites the calculation behind it.

### Step 4: What happens when things fail { #s54 data-t=2601 }

Step four: failures. If a gateway crashes, its clients reconnect to other gateways, with jitter, and resync from their last sequence number. Users see a brief “connecting…” message. If a registry entry is stale, delivery to the wrong gateway fails, so the chat service refreshes the lookup, or falls back to a push notification.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">What happens</th><th scope="col">User sees</th></tr></thead><tbody><tr><td>Gateway crashes</td><td>Clients reconnect (jitter) to others; resync after last #</td><td>Brief ‘connecting…’</td></tr><tr><td>Registry entry stale</td><td>Delivery to wrong gateway fails → refresh lookup / push fallback</td><td>Nothing (slight delay)</td></tr><tr><td>Recipient’s ack lost</td><td>Message re-sent; client drops duplicate by #</td><td>Nothing</td></tr><tr><td>Zone outage</td><td>1/3 of gateways gone; others absorb with headroom</td><td>Reconnect within a minute</td></tr></tbody></table></div>

If a recipient’s acknowledgment is lost, the message is sent again, and the client drops the duplicate by its sequence number. And if a whole zone fails, a third of the gateways disappear, and the headroom we planned absorbs their clients within a minute. Because the database is the source of truth, no failure loses a message.

### Step 4b: A daily gateway deploy { #s55 data-t=2651 }

Now the daily deployment. The pipeline tells the load balancer to stop sending new connections to gateway 12. Gateway 12 sends its clients a frame that says “reconnect after a random delay of up to 60 seconds”. Clients spread their reconnections, about 3,300 per second, onto other gateways.

<figure markdown="span">![Updating gateway 12 without trouble. The load balancer stops sending new connections to it. The gateway tells its 200,000 clients to reconnect after a random time between 0 and 60 seconds, so about 3,300 per second move to other gateways. After 90 seconds it is stopped and replaced. Then the next ones follow, 5 at a time.](../../assets/fig/20-55.webp){ width=1280 height=445 loading=lazy }</figure>

After 90 seconds, the old gateway is stopped and replaced with the new version, which joins the load balancer. The pipeline repeats this five gateways at a time. 96 gateways are updated in about half an hour, and the pipeline pauses if a zone is down, and users see, at most, a brief reconnect they never notice, thanks to the local outbox and resume.

### Step 5: Measuring the real-time layer { #s56 data-t=2699 }

Step five: we measure the real-time layer with the tools from [Chapter 18](../ch18/index.md). Delivery latency, from the server receiving a message to the recipient’s acknowledgment: p99 under 300 milliseconds. Connection success rate: 99.9%. Message durability: every acknowledged message must later be readable, checked by continuously sampling.

<div class="slide"><table><thead><tr><th scope="col">SLI</th><th scope="col">Measured how</th><th scope="col">SLO</th></tr></thead><tbody><tr><td>Delivery latency</td><td>Server receive → recipient ack, per message</td><td>p99 &lt; 300 ms</td></tr><tr><td>Connection success</td><td>% of connection attempts that succeed</td><td>99.9%</td></tr><tr><td>Message durability</td><td>Acked messages later readable (audit sample)</td><td>100%</td></tr><tr><td>Gateway saturation</td><td>Connections, buffer memory, CPU per gateway</td><td>&lt; 70% (alert)</td></tr></tbody></table></div>

And gateway saturation: connections, buffer memory, and CPU per gateway, alerting at 70%, which tells us when to add gateways before users feel anything.

### Step 6: What the real-time layer costs { #s57 data-t=2741 }

Step six: what does this real-time layer cost? 96 gateways, each with eight cores and 16 gigabytes, at an illustrative 40 cents an hour, about 28,000 dollars a month. A Redis cluster for the registry and presence, about 4,000. Load balancers and cross-zone traffic, about 3,000.

<div class="slide sums"><p class="soft">96 gateways × 8 vCPU / 16 GB ≈ $0.40/h each → ≈ $28,000/month</p><p class="soft">Redis cluster for registry + presence ≈ $4,000/month</p><p class="soft">Load balancers + cross-zone traffic ≈ $3,000/month</p><p class="key">Total ≈ $35,000/month for 10 M concurrent users ≈ $0.0035 per user</p><p class="soft">Illustrative prices — the real lever is connections per gateway</p></div>

In total, about 35,000 dollars a month to keep 10 million people connected, roughly a third of a cent per user. The biggest lever is connections per gateway: doubling it from 200,000 to 400,000, through careful engineering, would cut the gateway bill in half. Measure, then optimize.
