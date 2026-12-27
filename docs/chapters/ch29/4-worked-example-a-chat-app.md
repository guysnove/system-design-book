---
title: "Worked example: a chat app"
description: "Chapter 29, lesson 4 of System Design: From Zero to Advanced."
chapter: 29
lesson: 4
---

# Worked example: a chat app

{{where}}

### Chat app: Step 1: requirements (agreed with the interviewer) { #s23 data-t=1031 }

Worked example one: design a chat app, like WhatsApp. We’ll run the full framework, as you would in a 45-minute interview, reusing the book’s chapters as building blocks. Step one: requirements, agreed with the interviewer. Functional: one-to-one and group chats, up to 500 members; sent, delivered, and read receipts; offline delivery, with history available on new devices; and best-effort presence.

<div class="slide"><table><thead><tr><th scope="col">Functional</th><th scope="col">Non-functional</th></tr></thead><tbody><tr><td>1:1 and group chats (≤ 500 members)</td><td>100 M daily users; mostly mobile</td></tr><tr><td>Sent / delivered / read receipts</td><td>Delivery p99 &lt; 500 ms when online</td></tr><tr><td>Offline delivery; history on new devices</td><td>Never lose an acknowledged message; order per chat</td></tr><tr><td>Online presence (best effort)</td><td>99.99% availability for sending</td></tr><tr><td>Out of scope: calls, E2EE details, search</td><td>Global users</td></tr></tbody></table></div>

Non-functional: a hundred million daily users, mostly mobile; delivery within 500 milliseconds at p99 when the recipient is online. Never lose an acknowledged message, and keep order within each chat; very high availability for sending; and users worldwide. Out of scope, agreed explicitly: calls, the details of end-to-end encryption, and search. Saying what’s out of scope protects your time.

### Chat app: Step 2: estimates { #s24 data-t=1082 }

Step two: estimates. A hundred million daily users, 40 messages each: 4 billion messages a day, about 46,000 per second on average, and perhaps 150,000 at peak. Storage: 4 billion messages at about 200 bytes is about 800 gigabytes per day, 300 terabytes a year: we must shard.

<div class="slide sums"><p class="soft">100 M DAU × 40 messages/day = 4 B messages/day ≈ 46,000/s avg, ~150,000/s peak</p><p>Storage: 4B × ~200 B ≈ 800 GB/day ≈ 300 TB/year → must shard</p><p>Concurrent connections at peak ≈ 30 M → at ~200k per gateway ≈ 150 gateways</p><p class="key">Group fan-out: avg 3 recipients → ~450,000 deliveries/s at peak</p></div>

Connections: perhaps 30 million concurrent at peak; at around 200,000 per gateway, from [Chapter 20](../ch20/index.md), about 150 gateways, before adding spare capacity for failures. And with an average of three recipients per message, about 450,000 deliveries per second at peak. Each number has a conclusion: shard the storage, use persistent connections, and plan for fan-out.

### Chat app: saying what the numbers mean { #s25 data-t=1137 }

And say what each number means. 150,000 messages per second at peak: one database primary can’t take those writes, so shard by chat ID. 300 terabytes a year: tiered storage, with recent messages hot, and older ones in cheaper storage. 30 million connections: persistent gateways, not [polling](../../glossary.md#polling){.term}, from [Chapter 20](../ch20/index.md).

<div class="slide"><ol><li>150k msgs/s peak → one database can’t take the writes → shard by chat_id</li><li>300 TB/year → tiered storage: recent hot, older cold (Ch 21)</li><li>30 M connections → persistent gateways, not polling (Ch 20)</li><li>450k deliveries/s → fan-out work dominates, design for it</li></ol></div>

And 450,000 deliveries per second: fan-out work dominates, so the design must optimize delivery. Numbers become decisions, out loud.

### Chat app: Step 3: API and data model { #s26 data-t=1179 }

Step three: the API and data model. Real-time traffic uses [WebSocket](../../glossary.md#websocket){.term} frames, from [Chapter 20](../ch20/index.md): `send`, with a client ID and the chat; an acknowledgment with the assigned sequence; pushed messages; receipts; and resume after reconnecting. Ordinary REST endpoints create chats and page through history.

```{ .text }
WebSocket frames (Ch 20):
  send {client_id, chat_id, text} → ack {client_id, seq}
  msg  {chat_id, seq, sender, text}    recv {chat_id, upto_seq}
  resume {chat_id: last_seq, …}
REST: POST /chats · GET /chats/{id}/messages?after=seq&limit=50

messages(chat_id, seq, sender, body, client_id, ts)   PK (chat_id, seq)   ← shard by chat_id
chats(chat_id, type, members…) · memberships(user_id, chat_id, role, last_read_seq)
sessions (Redis): user → [gateway, connection] with TTL
```

The messages table is keyed by chat and sequence, and sharded by chat ID, so a chat’s history lives together and ordering is simple. Memberships store each user’s role and last read sequence, for receipts. And a session registry in Redis maps users to their gateway connections, with expiry. Five minutes, and the core is defined.

### API design tips for interviews { #s27 data-t=1232 }

Some quick API tips for interviews, from [Chapter 5](../ch05/index.md). Name resources, not actions: `POST /chats/{id}/messages`, rather than `POST /sendMessage`. Include idempotency keys on writes that might be retried. Paginate every list, with cursors. And mention authentication once (“All endpoints take a bearer token”), then move on.

<div class="slide"><ol><li>Name resources, not actions: POST /chats/{id}/messages</li><li>Include idempotency keys on writes that might be retried</li><li>Paginate every list with cursors</li><li>Mention auth once (‘all endpoints take a bearer token’) and move on</li></ol></div>

The API step should take five minutes, not 15: it’s the foundation, not the main event.

### Chat app: Step 4: high-level design { #s28 data-t=1269 }

Step four: the high-level design. Phones hold WebSocket connections through layer four load balancers to stateful gateways. Numbered flow. One: the gateway forwards a send to the stateless chat service. Two: it checks membership, assigns the next sequence for the chat, and stores the message in the sharded messages store, then acknowledges the sender.

<figure markdown="span">![The chat design in an interview, with numbered steps. 1. Phones connect through a load balancer to gateways, which hold the WebSockets. 2. The chat service stores the message in a database sharded by chat. 3. It asks the session registry where the others are. 4. It delivers through their gateways. 5. Offline users get push notifications.](../../assets/fig/29-28.webp){ width=1280 height=513 loading=lazy }</figure>

Three: it asks the session registry where the recipients are connected. Four: it delivers through their gateways. Five: offline recipients get a push notification, and catch up with resume when they reconnect. This is enough to explain the whole system in two minutes. Now we earn the senior signals in the deep dives.
