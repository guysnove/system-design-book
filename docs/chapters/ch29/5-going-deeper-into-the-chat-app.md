---
title: "Going deeper into the chat app"
description: "Chapter 29, lesson 5 of System Design: From Zero to Advanced."
chapter: 29
lesson: 5
---

# Going deeper into the chat app

{{where}}

### Chat app: deep dive 1: ordering and reliability { #s29 data-t=1320 }

Deep dive one: ordering and reliability, likely the interviewer’s first question. Order: each chat’s [sequence numbers](../../glossary.md#sequence-number){.term} are assigned by a single owner, the leader for that chat’s shard, so there are no conflicts. No duplicates: the client ID is an idempotency key, enforced by a unique constraint. No loss: store before acknowledging, with replication to at least one standby.

<div class="slide"><table><thead><tr><th scope="col">Concern</th><th scope="col">Design</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Ordering</td><td>Per-chat sequence assigned by one owner (chat’s shard leader)</td><td>10, 14</td></tr><tr><td>No duplicates</td><td>client_id = idempotency key; UNIQUE(chat_id, client_id)</td><td>13</td></tr><tr><td>No loss</td><td>Store before ack; replicas (sync to 1 standby)</td><td>10, 13</td></tr><tr><td>Offline / reconnect</td><td>resume from last_seq per chat</td><td>20</td></tr><tr><td>Receipts</td><td>Acks → delivered; last_read_seq → read (batched)</td><td>20</td></tr></tbody></table></div>

Offline and reconnects: clients resume from their last sequence per chat. And receipts: delivery acknowledgments produce “delivered”, and the last read sequence, batched, produces “read”. Each line points to a chapter: in an interview, that’s what technical depth sounds like.

### Chat app: deep dive 2: storage choice { #s30 data-t=1370 }

Deep dive two: which database? A wide-column store like Cassandra, or ScyllaDB, with the chat ID as partition key and the sequence as clustering key, gives fast range reads per chat, and scales horizontally for heavy writes. Assigning sequences needs care: lightweight transactions, or a small owner service per chat.

<div class="slide sides"><div><b>Wide-column (Cassandra / ScyllaDB)</b><ul><li>Partition key chat_id, clustering key seq → range reads by chat</li><li>Write-heavy friendly, horizontal scale</li><li>Seq assignment needs care (LWT or an owner service)</li></ul></div><div><b>Sharded relational (Postgres + Vitess/Citus)</b><ul><li>Transactions + UNIQUE constraints per shard</li><li>Familiar tooling</li><li>More operational work at 300 TB/year</li></ul></div></div>

A sharded relational database, like Postgres with Citus, or MySQL with Vitess, gives transactions and unique constraints within each shard, and familiar tooling, with more operational work at 300 terabytes a year. Either is defensible. The interview score comes from the reasoning: access pattern by chat, write-heavy, ordered ranges. That’s Chapters 6 and 11.

### Data model traps interviewers notice { #s31 data-t=1427 }

Interviewers notice a few data model traps. Sharding by user ID when the main query is by chat ID, forcing every history read to visit many shards. Using a single global auto-increment ID across shards, a bottleneck. And storing a growing list inside one row, like all of a chat’s messages, which eventually becomes enormous.

<div class="slide sides"><div><b>Traps</b><ul><li>Sharding by user_id when queries are by chat_id</li><li>A global auto-increment ID across shards</li><li>Storing a growing list inside one row (all members, all messages)</li></ul></div><div><b>Better</b><ul><li>Shard by the key your hottest query uses</li><li>Per-chat sequence or Snowflake-style IDs (Ch 26)</li><li>Separate rows per item; paginate</li></ul></div></div>

Better: shard by the key your hottest query uses. Use per-chat sequences, or Snowflake-style IDs, from [Chapter 26](../ch26/index.md). And store one row per item, with pagination. Get the data model right, and the rest of the design usually follows.

### Chat app: deep dive 3: what fails, and what happens { #s32 data-t=1476 }

Deep dive three: failures, a senior signal. A gateway crashes: clients reconnect with jitter to other gateways, and resume, losing nothing. A chat service instance dies: it’s stateless, so the load balancer routes elsewhere, and the client’s retry with the same client ID is safe.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">Behavior</th></tr></thead><tbody><tr><td>Gateway crashes</td><td>Clients reconnect with jitter to other gateways; resume; nothing lost</td></tr><tr><td>Chat service instance dies</td><td>Stateless — LB routes to others; client retries with same client_id</td></tr><tr><td>Shard leader fails</td><td>Replica promoted (fencing/term); brief write errors; retries succeed</td></tr><tr><td>Region outage</td><td>Clients reconnect to another region; chats’ home region fails over</td></tr><tr><td>Huge group message storm</td><td>Group fan-out via pub/sub per gateway; backpressure on slow clients</td></tr></tbody></table></div>

A shard leader fails: a replica is promoted, with terms preventing split brain; writes fail briefly, and retries succeed. A region fails: clients reconnect to another region, and each chat’s home region fails over. And a huge group message storm uses publish-subscribe per gateway, with backpressure for slow clients, from [Chapter 20](../ch20/index.md). Reliability isn’t a box; it’s a list of answered “what ifs”.

### Chat app: deep dive 4: groups of 500 { #s33 data-t=1530 }

Deep dive four, if time allows: groups of up to 500. Fanning out per recipient means looking up 500 members’ gateways, and sending 500 copies. Simple, and fine for small groups, but costly for busy large ones.

<div class="slide sides"><div><b>Fan-out per recipient</b><ul><li>Look up 500 members’ gateways; send 500 copies</li><li>Simple; fine for small groups</li><li>Costly for busy large groups</li></ul></div><div><b>Fan-out per gateway (pub/sub)</b><ul><li>Publish once to ‘chat:7’</li><li>Each subscribed gateway delivers to its local members</li><li>~150 gateways max per message, not 500 sends</li></ul></div></div>

Fanning out per gateway with publish-subscribe means publishing once to the channel of the chat, such as `chat:7`; each gateway with members of that chat receives one copy, and delivers locally. At most our 150 gateways receive it, regardless of group size. Mentioning both, with a size threshold, shows exactly the trade-off thinking interviewers look for.

### Chat app: deep dive 5: presence and multi-device { #s34 data-t=1575 }

Deep dive five: presence and multiple devices. Presence uses heartbeats every 30 seconds, and a 70-second expiry in Redis, sending updates only for chats on screen, to avoid the presence storm from [Chapter 20](../ch20/index.md). Last seen is written on disconnect, or when the expiry fires, filtered by privacy settings.

<div class="slide"><ol><li>Presence: heartbeat every 30 s, TTL 70 s in Redis; send only for chats on screen (Ch 20)</li><li>Last seen: write on disconnect or TTL expiry; privacy settings filter per viewer</li><li>Multi-device: registry lists all devices; each tracks its own last_seq</li><li>Read state syncs across a user’s devices as events</li></ol></div>

For multiple devices, the registry lists all of a user’s connections, and each device tracks its own last sequence for resuming. Read positions sync across a user’s devices as events. Short answers like these, given confidently, show you’ve thought beyond the happy path.

### Chat app: deep dive 6: photos and videos { #s35 data-t=1622 }

Deep dive six: photos and videos. The phone asks the media API for permission to upload, receives a pre-signed URL, from [Chapter 16](../ch16/index.md), and uploads directly to object storage, so the chat servers never carry large files. Then it sends an ordinary message containing just the media key and a small thumbnail. Recipients download the file through the CDN, from [Chapter 21](../ch21/index.md).

<figure markdown="span">![Sending a photo in the chat design. The phone asks the media API for an upload, and gets a special address. It sends the photo straight to object storage. Then it sends a message to the chat service with only the key of the photo and a small preview. The others download the photo when they need it.](../../assets/fig/29-35.webp){ width=1280 height=396 loading=lazy }</figure>

In an interview, two sentences like this cover a feature that would otherwise eat ten minutes.

### Chat app: Step 6: wrap-up (what a strong ending sounds like) { #s36 data-t=1663 }

Step six: the wrap-up. A strong ending sounds like this: “The riskiest parts are the gateway fleet and hot group chats; I’d load-test those first. I chose availability for sending and strong ordering per chat, while read receipts are eventually consistent. Next steps would be end-to-end encryption, media through pre-signed uploads and a CDN, and on-device search.

<div class="slide"><ol><li>‘The riskiest parts are the gateway fleet and hot group chats — I’d load-test those first.’</li><li>‘I chose availability for sending, strong per-chat ordering; read receipts are eventually consistent.’</li><li>‘Next: end-to-end encryption, media via pre-signed uploads + CDN, search on-device.’</li><li>‘I’d measure delivery p99, connection success, and acked-message durability as SLIs.’</li></ol></div>

And I’d measure delivery p99, connection success, and acknowledged-message durability as indicators.” In under a minute, it shows priorities, trade-offs, and operability.

### Chat app: the interviewer’s twist: “now make it global” { #s37 data-t=1706 }

A common twist: “Now make it global.” Put gateways in several regions, so users connect to the nearest, for fast handshakes. Each chat gets a home region, which assigns its sequence numbers, keeping ordering simple. Messages between regions travel over a cross-region bus, adding perhaps 80 to 150 milliseconds. Data residency rules may require choosing a home region based on users’ countries.

<div class="slide"><table><thead><tr><th scope="col">Concern</th><th scope="col">Answer</th></tr></thead><tbody><tr><td>Latency for distant users</td><td>Gateways in several regions; users connect to the nearest (Ch 16, 20)</td></tr><tr><td>Where a chat lives</td><td>Each chat has a home region that assigns sequences</td></tr><tr><td>Cross-region delivery</td><td>Forward over a cross-region bus (~80-150 ms extra)</td></tr><tr><td>Data residency</td><td>Home region chosen per user’s country where required (Ch 19)</td></tr><tr><td>Region failure</td><td>Promote another region as home for affected chats</td></tr></tbody></table></div>

And if a region fails, another is promoted as the home for affected chats. Twists test whether your design can evolve, and a good design can absorb them with a few sentences.

### Quick check

{{ask 29/5}}
