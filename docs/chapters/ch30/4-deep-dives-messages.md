---
title: "Deep dives: messages"
description: "Chapter 30, lesson 4 of System Design: From Zero to Advanced."
chapter: 30
lesson: 4
---

# Deep dives: messages

{{where}}

### Deep dive A: one message, end to end { #s26 data-t=1182 }

Deep dive A: one message, end to end. Ada’s phone sends “hi” to chat 7, with client ID `c91`. Gateway 12 forwards it with Ada’s verified identity. The chat service checks membership, takes the next sequence, and inserts the message and an outbox row in one transaction. Ada receives the acknowledgment, sequence 1042, in around 15 milliseconds: one tick.

<figure markdown="span">![A message from Ada to Bruno. Her phone sends hi for chat 7 to gateway 12, which passes it to the chat service. The service checks her membership, gives the message the next number, and stores it with an outbox row in one transaction. Ada gets the confirmation for 1042 after about 15 ms. The registry says that Bruno is on gateway 31, so the message goes there, and his phone confirms. The outbox sends the event to Kafka for safety checks and push.](../../assets/fig/30-26.webp){ width=1280 height=503 loading=lazy }</figure>

The registry says Bruno is on gateway 31, which delivers the message; Bruno’s phone acknowledges, and Ada sees two ticks. Meanwhile, the outbox relay publishes “message sent”, which the safety models, push notifications, and analytics consume, without slowing the sender down. Chapters 5, 6, 9, 13, 14, and 20, in one sequence diagram.

### Deep dive: what Relay caches { #s27 data-t=1239 }

Deep dive: what Relay caches, from [Chapter 7](../ch07/index.md). Membership, per user and chat, in Redis for 30 seconds, but deleted immediately when someone joins or leaves, because stale membership is a security bug. The most recent 50 messages of active chats, as a Redis list per chat, appended on each new message and trimmed.

<div class="slide"><table><thead><tr><th scope="col">Cached item</th><th scope="col">Where</th><th scope="col">Invalidation</th></tr></thead><tbody><tr><td>Membership (user, chat)</td><td>Redis, TTL 30 s</td><td>Delete on join/leave (security!)</td></tr><tr><td>Recent 50 messages of active chats</td><td>Redis list per chat</td><td>Append on new message; trim</td></tr><tr><td>User profiles / names</td><td>Redis + app memory</td><td>TTL 5 min; versioned avatar URLs</td></tr><tr><td>Media</td><td>CDN</td><td>Immutable, content-addressed URLs</td></tr></tbody></table></div>

User profiles and names, cached for five minutes, with versioned avatar addresses. And media in the CDN, with immutable, content-addressed URLs that never need invalidation. Each cache states its invalidation rule; a cache without one is a future bug.

### Deep dive B: correctness guarantees and how each is met { #s28 data-t=1286 }

Deep dive B: every correctness guarantee, and its mechanism. Order per chat: a single sequence owner per chat, the leader of its shard. No duplicates: a unique constraint on chat and client ID, with clients retrying using the same ID. No lost acknowledged messages: store in more than one zone before acknowledging, and use the outbox for events. This covers the loss of a server, a database node, or a zone. Copies to another region arrive about a second later, so a regional disaster is the one exception.

<div class="slide"><table><thead><tr><th scope="col">Guarantee</th><th scope="col">Mechanism</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Order per chat</td><td>One sequence owner per chat (its shard leader)</td><td>10, 14</td></tr><tr><td>No duplicate messages</td><td>UNIQUE(chat_id, client_id) + client retries with same ID</td><td>13, 28</td></tr><tr><td>No lost acked message</td><td>Store (replicated) before ack; outbox for events</td><td>9, 10</td></tr><tr><td>Catch-up after offline</td><td>resume from last seq per chat, per device</td><td>20</td></tr><tr><td>No double-processing downstream</td><td>Consumers dedupe by (chat_id, seq)</td><td>9, 20</td></tr></tbody></table></div>

Catching up after being offline: resume from the last sequence per chat, per device. And no double processing downstream: consumers deduplicate by chat and sequence. A table like this is what reviewers, and interviewers, mean by a rigorous design: each promise has a named mechanism.

### Deep dive: receipts and read state { #s29 data-t=1335 }

Deep dive: receipts and read state. Delivery acknowledgments from devices are batched per chat about every second, and the sender sees two ticks. Read state is simply the last read sequence for each user and chat, updated when the chat is viewed.

<div class="slide"><ol><li>Delivered: device acks → batched per chat every ~1 s → sender sees ✓✓</li><li>Read: last_read_seq per (user, chat), updated when the chat is viewed</li><li>Groups &gt; 100: no per-person receipts pushed; ‘read by N’ on demand (Ch 20)</li><li>Read state syncs to the user’s other devices as events</li></ol></div>

For groups over a hundred, per-person receipts aren’t pushed to everyone; “read by N” is computed on demand, avoiding the million-update storm from [Chapter 20](../ch20/index.md). And read state syncs to the user’s other devices as events, so the unread badge clears everywhere.

### Deep dive: up to four devices per user { #s30 data-t=1371 }

Deep dive: up to four devices per user. Each device registers with its own ID, keys, and push token, visible in the user’s device list. Delivery goes to all connected devices, each acknowledging separately. Each device resumes from its own last sequence per chat, so a laptop that slept all week catches up exactly.

<div class="slide"><table><thead><tr><th scope="col">Concern</th><th scope="col">Design</th></tr></thead><tbody><tr><td>Registration</td><td>Each device has an ID, keys, push token; max 4 (Ch 19 device list)</td></tr><tr><td>Delivery</td><td>Registry lists all connections; each device acks separately</td></tr><tr><td>Catch-up</td><td>Each device resumes from its own last seq per chat</td></tr><tr><td>Logout / lost phone</td><td>Revoke that device’s tokens; close its sockets (Ch 19)</td></tr></tbody></table></div>

And logging out a lost phone revokes that device’s tokens and closes its sockets immediately, the “log out of all devices” design from [Chapter 19](../ch19/index.md).

### Deep dive: notifications that respect people { #s31 data-t=1408 }

Deep dive: notifications that respect people. Collapse notifications per chat, showing a count like “5 new messages”, so a busy group doesn’t create a storm. Muted chats only update the badge, with no sound. And if one of the user’s devices is active right now, skip the push, so they aren’t alerted twice.

<div class="slide"><table><thead><tr><th scope="col">Rule</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Collapse per chat; show count (‘5 new messages’)</td><td>No notification storms</td></tr><tr><td>Muted chats: badge only, no sound</td><td>User control</td></tr><tr><td>Skip push if a device is active right now</td><td>Avoid double alerts</td></tr><tr><td>Preview text optional (privacy setting)</td><td>Lock-screen privacy</td></tr><tr><td>Retry via fallback provider; give up after 24 h</td><td>Messages store is the real source</td></tr></tbody></table></div>

Preview text on the lock screen is optional, a privacy setting. And if the push provider fails, retry through a fallback, but give up after a day, because the messages store, not the notification, is the real source of truth.

### Quick check

{{ask 30/4}}
