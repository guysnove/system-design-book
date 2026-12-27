---
title: "Estimates, API and data"
description: "Chapter 30, lesson 2 of System Design: From Zero to Advanced."
chapter: 30
lesson: 2
---

# Estimates, API and data

{{where}}

## Step 2: estimates

### Relay: estimates { #s12 data-t=506 }

Step two: estimates, [Chapter 4](../ch04/index.md) style. 20 million daily users, 50 messages each: a billion messages a day, about 11,600 per second on average, perhaps 35,000 at peak. With two and a half recipients on average, about 87,000 deliveries per second at peak.

<div class="slide sums"><p class="soft">20 M DAU × 50 messages/day = 1B messages/day ≈ 11,600/s avg → ~35,000/s peak</p><p>Deliveries (avg 2.5 recipients) ≈ 87,000/s peak</p><p>Text storage: 1B × 250 B ≈ 250 GB/day → ~90 TB/year (×3 replicas)</p><p>Media: 5% of messages × 1.5 MB ≈ 75 TB/day uploaded → object storage</p><p class="key">Connections: 8 M ÷ 200k = 40 full gateways → 75 to survive a zone loss</p></div>

Text storage: a billion messages at about 250 bytes, 250 gigabytes a day, around 90 terabytes a year, times three replicas. Media is far bigger: if 5% of messages carry a photo or video averaging one and a half megabytes, about 75 terabytes a day uploaded, so [object storage](../../glossary.md#object-storage){.term} with lifecycle tiers is essential.

And connections: 8 million divided by 200,000 per gateway is 40 full gateways, or 75 once we plan for losing a zone. Each number already implies a design choice.

### Estimates: the read side { #s13 data-t=569 }

Now the read side. If each user opens chats ten times a day, that’s 200 million history loads a day, about 2,300 per second, perhaps 7,000 at peak. Most opens only need the last 50 messages, so caching recent pages for active chats pays off.

<div class="slide sums"><p class="soft">History loads: 20 M users ×10 chat opens/day = 200 M/day ≈ 2,300/s → ~7,000/s peak</p><p>Most opens need only the last 50 messages → cache recent pages per active chat</p><p>Receipts: every delivered message → 1 delivered + 1 read event ≈ 2× message rate (batched)</p><p class="key">Media views: ~3 per media message → ~150 M views/day ≈ 225 TB/day via CDN</p></div>

Receipts roughly double the event rate, one delivered and one read event per message, so they must be batched, as [Chapter 20](../ch20/index.md) warned. And media: if each photo or video is viewed about three times, that’s around 150 million views and 225 terabytes a day through the [CDN](../../glossary.md#cdn){.term}. Bandwidth, again, will dominate the bill.

### Estimates: connections and gateways { #s14 data-t=618 }

Next, connections. At peak, about 40% of daily users are connected at once: 8 million open connections. If one gateway node holds 200,000 connections, an assumption we must measure, that’s 40 nodes, all completely full. To survive losing one of three zones, with the remaining nodes at most 80% full, we need 25 nodes in each zone: 75.

<div class="slide sums"><p class="soft">Peak concurrent users ≈ 40% of DAU = 8 M connections</p><p>Assume 200,000 connections per gateway node (to be measured!)</p><p>8 M ÷ 200k = 40 nodes, completely full</p><p>After losing 1 of 3 zones, stay ≤ 80% full → 25 nodes per zone = 75</p><p class="key">Heartbeats: 8 M ÷ 30 s ≈ 267,000 small messages per second</p></div>

And heartbeats: 8 million connections, each pinging every 30 seconds, is about 267,000 tiny messages per second, even when nobody is chatting. Idle connections are not free; this number shapes the gateway design.

## Step 3: API and data

### Relay: API surface { #s15 data-t=661 }

Step three: the API surface. Real-time traffic uses WebSocket frames, from [Chapter 20](../ch20/index.md): `send`, with a client ID, the chat, and text or a media key; an acknowledgment with the sequence; pushed messages; delivery and read receipts; typing; and resume after reconnecting. REST endpoints, from Chapters 5 and 28, create chats, manage members, and page through history with cursors.

```{ .text }
Realtime (WebSocket, Ch 20):
  send{client_id, chat_id, text|media_key} → ack{client_id, seq}
  msg{chat_id, seq, …} · recv{chat_id, upto} · read{chat_id, upto} · typing · resume{…}
REST (Ch 5, 28):
  POST /chats · POST /chats/{id}/members · GET /chats/{id}/messages?after=&limit=
  POST /media/uploads → pre-signed URL (Ch 16)
  POST /reports · POST /blocks · DELETE /me (GDPR, Ch 19)
Errors: problem+json with trace_id (Ch 28) · Idempotency-Key on all POSTs
```

Media uploads receive pre-signed URLs. Safety endpoints handle reports and blocks, and a delete account endpoint supports data protection rights. All errors use the problem details format with a trace ID, and every `POST` carries an idempotency key.

### API errors, designed on purpose { #s16 data-t=712 }

Errors are part of the API, designed on purpose. Not a member of the chat: 404, exactly the same answer as for a chat that does not exist, so outsiders learn nothing, the rule from [Chapter 19](../ch19/index.md). The app shows “This chat is not available”. The same idempotency key again: success, with the original message, so a retry never creates a duplicate. Rate limited: 429, with a `Retry-After` header telling the client how long to wait.

<div class="slide"><table><thead><tr><th scope="col">Situation</th><th scope="col">Response</th><th scope="col">Client does</th></tr></thead><tbody><tr><td>Not a member of the chat</td><td>404 Not Found (Ch 19)</td><td>Show ‘This chat is not available’</td></tr><tr><td>Same idempotency key again</td><td>200 + original message</td><td>Treat as success</td></tr><tr><td>Rate limited</td><td>429 + Retry-After</td><td>Wait, then retry</td></tr><tr><td>Message too long / bad media</td><td>400 + reason</td><td>Show the reason; don’t retry</td></tr><tr><td>Server overloaded</td><td>503</td><td>Retry with backoff + jitter (Ch 13)</td></tr></tbody></table></div>

A message that’s too long, or broken media: 400 with a reason, and the client should not retry, because it will fail again. Server overloaded: 503, and the client retries with backoff and jitter, from [Chapter 13](../ch13/index.md). Clear errors make clients behave well under stress.

### Relay: data model and where each piece lives { #s17 data-t=758 }

The data model, with each piece in the store that fits it, the polyglot persistence of [Chapter 6](../ch06/index.md). Messages go into a wide-column store, or sharded SQL, partitioned by chat ID with the sequence ordering them, for ordered ranges per chat. Chats, members, and users live in replicated PostgreSQL, where relations and constraints matter.

<div class="slide wide"><table><thead><tr><th scope="col">Data</th><th scope="col">Store</th><th scope="col">Key / partitioning</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Messages</td><td>Wide-column or sharded SQL</td><td>chat_id (+ seq)</td><td>Ordered ranges per chat</td></tr><tr><td>Chats, members, users</td><td>PostgreSQL (replicated)</td><td>chat_id / user_id</td><td>Relations, constraints</td></tr><tr><td>Sessions, presence</td><td>Redis cluster</td><td>user_id, TTL</td><td>Fast, ephemeral</td></tr><tr><td>Media</td><td>Object storage + CDN</td><td>content key</td><td>Huge, immutable</td></tr><tr><td>Events</td><td>Kafka</td><td>chat_id</td><td>Fan-out, analytics, ML</td></tr><tr><td>Search (v2)</td><td>Per-user index</td><td>user_id</td><td>Search your own data</td></tr></tbody></table></div>

Sessions and presence live in a Redis cluster, with expiry times. Media lives in object storage behind a CDN. Events flow through Kafka, keyed by chat. And in version 2, search uses a per-user index, because people only ever search their own messages. Six stores, each with a reason.

Choosing one database for everything would be simpler, and would fail at least one requirement.

### The messages table, precisely { #s18 data-t=814 }

The messages table, precisely. Partitioned by chat ID, a Snowflake-style identifier from [Chapter 26](../ch26/index.md). A sequence number per chat, assigned by the chat’s owner. The sender. The client ID for idempotency. A kind: text, media, or a system message like “Ada joined”. The body, or a media key. And the creation time.

```{ .sql }
messages (                                   -- partition key: chat_id
  chat_id    BIGINT,        -- Snowflake-style ID (Ch 26)
  seq        BIGINT,        -- per-chat, assigned by the chat's owner
  sender_id  BIGINT,
  client_id  TEXT,          -- idempotency
  kind       SMALLINT,      -- text | media | system
  body       TEXT,          -- or media_key
  created_at TIMESTAMPTZ,
  PRIMARY KEY (chat_id, seq),
  UNIQUE (chat_id, client_id)
)
```

The primary key on chat and sequence makes history reads a fast range scan, and the unique constraint makes retries safe. If the interviewer, or a reviewer, asks how ordering, pagination, or idempotency work, the answer is in these two lines.

### How many shards? { #s19 data-t=860 }

How many shards? Year-one text data is about 90 terabytes, 270 with three replicas. Keeping each shard to about 2 terabytes keeps recovery and rebalancing fast, so 90 divided by two is 45, rounded up to 64 logical shards, leaving room to grow. At peak, 35,000 writes per second across 64 shards is about 550 per shard, comfortable.

<div class="slide sums"><p class="soft">Year-1 text data ≈ 90 TB (× 3 replicas = 270 TB raw)</p><p>Target ≤ 2 TB per shard for fast recovery and rebalancing</p><p>90 ÷ 2 ≈ 45 → round up to 64 logical shards (room to grow)</p><p class="key">Peak writes 35,000/s ÷ 64 ≈ 550/s per shard — comfortable</p><p class="soft">Many logical shards on fewer nodes; move shards as nodes are added (Ch 11)</p></div>

Start with many logical shards placed on fewer machines, and move shards as machines are added, the technique from [Chapter 11](../ch11/index.md), so resharding never requires splitting data under pressure.

### Quick check

{{ask 30/2}}
