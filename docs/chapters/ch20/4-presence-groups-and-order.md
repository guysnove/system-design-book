---
title: "Presence, groups and order"
description: "Chapter 20, lesson 4 of System Design: From Zero to Advanced."
chapter: 20
lesson: 4
---

# Presence, groups and order

{{where}}

## Presence and typing

### Presence: who is online? { #s28 data-t=1346 }

Presence shows who is online. The simplest reliable design uses heartbeats and expiry times. Bruno’s phone sends a heartbeat every 30 seconds. The gateway refreshes a key in a presence store, like Redis: Bruno online, expiring in 70 seconds. If the phone disappears without saying goodbye, because the battery died or the train entered a tunnel, no more heartbeats arrive.

<figure markdown="span">![Showing who is online. Bruno’s phone sends a ping to the gateway every 30 seconds. The gateway renews the entry, Bruno is online, for 70 seconds. If no ping comes for 70 seconds, the entry ends, and others see: last seen 21:04.](../../assets/fig/20-28.webp){ width=1280 height=357 loading=lazy }</figure>

After 70 seconds, the key expires automatically, and Bruno is shown as last seen at four minutes past nine. The expiry is longer than two heartbeat intervals, so one lost heartbeat doesn’t make users flicker between online and offline. A clean disconnect can update presence immediately.

### The hidden cost of presence { #s29 data-t=1397 }

Presence looks cheap, but has a hidden cost. 10 million online users, each with about 200 contacts, each going online or offline about ten times a day. If every change is pushed to every contact, that is 20 billion events per day, about 230,000 per second, just to update green dots, most of which nobody is looking at.

<div class="slide sums"><p class="soft">10 million online users, each with ~200 contacts</p><p class="soft">Each user goes online/offline ~10 times a day</p><p>Notify every contact on every change: 10M × 10 × 200 = 20 billion events/day ≈ 230,000/s</p><p class="key">Better: send presence only for chats on screen; fetch on open; batch updates</p><p class="key">Large groups: show ‘members online: 37’, not 5,000 individual dots</p></div>

Better designs send presence only for the chats currently on screen, fetch it when a chat is opened, and batch updates. For large groups, show a count, like 37 members online, instead of 5,000 individual dots. Many apps also let users hide their presence entirely, for privacy.

### Typing indicators: ephemeral by design { #s30 data-t=1447 }

Typing indicators are a good example of ephemeral data: useful for a few seconds, then worthless. The app sends a typing signal at most once every three seconds while the user is pressing keys, a technique called throttling. The receiver shows Ada is typing for about five seconds, unless refreshed.

<div class="slide"><ol><li>Send ‘typing’ at most once every 3 s while keys are pressed (throttle)</li><li>Receiver shows it for ~5 s unless refreshed</li><li>Never stored in the database; fire-and-forget; dropping one is fine</li><li>Only to members who have the chat open</li></ol></div>

Typing signals are never stored in the database, never acknowledged, and if one is dropped, nobody notices. And they are sent only to members who have the chat open. Treating different kinds of data with different guarantees is a key real-time design skill: messages must never be lost; typing signals can be lost freely.

### Read receipts in big groups { #s31 data-t=1494 }

Read receipts reveal the same hidden cost as presence. In a group of a thousand members, one message eventually generates a thousand read events. Pushing each read event to every member means a million updates, for a single message. So large groups store read positions, and show a count, read by 312, only when someone opens the message details.

<div class="slide sums"><p class="soft">Group of 1,000 members; 1 message → 1,000 ‘read’ events</p><p>Push each read event to all members: 1,000 × 1,000 = 1,000,000 updates per message!</p><p class="key">Instead: store read positions; show ‘read by 312’ when someone asks</p><p class="key">Batch: send read positions at most every few seconds</p></div>

And clients batch their read positions, sending at most one every few seconds. Always multiply before you design a feature that tells everyone about everything.

## Groups and ordering

### Delivering to groups { #s32 data-t=1534 }

Delivering to groups, the fan-out problem from [Chapter 9](../ch09/index.md), appears again. For small groups, up to a few hundred members, fan out on send: look up each member’s gateway, and push a copy to each online member. Fast and simple.

<div class="slide sides"><div><b>Small groups (≤ a few hundred)</b><small>Fan out on send</small><ul><li>Look up each member’s gateway</li><li>Push a copy to each online member</li><li>Fast and simple</li></ul></div><div><b>Huge groups / channels (100,000+)</b><small>Fan out by subscription</small><ul><li>Gateways subscribe to the channel once</li><li>Each gateway pushes to its local subscribers</li><li>Or: notify ‘new messages’ and let clients fetch</li></ul></div></div>

For huge groups or broadcast channels, with a hundred thousand members or more, sending a hundred thousand individual copies through the chat service is slow. Instead, each gateway subscribes to the channel once, receives one copy, and pushes it to its own local subscribers. Or the server just announces new messages, and clients fetch them when they open the channel.

### Keeping messages in order { #s33 data-t=1578 }

Ordering matters in conversation. Messages can arrive out of order, because of different network paths, retries, and multiple servers. The solution: the server assigns each message a sequence number per chat, and clients display messages in sequence order. Don’t use device clocks to order messages; as [Chapter 14](../ch14/index.md) taught, clocks disagree.

<div class="slide"><table><thead><tr><th scope="col">Problem</th><th scope="col">Cause</th><th scope="col">Solution</th></tr></thead><tbody><tr><td>Messages appear out of order</td><td>Different paths, retries, multiple servers</td><td>Server assigns a sequence number per chat</td></tr><tr><td>Two messages at the ‘same’ time</td><td>Clocks differ between devices (Ch 14)</td><td>Order by server sequence, not device clock</td></tr><tr><td>Gaps after reconnect</td><td>Missed pushes</td><td>‘Give me everything after #N’</td></tr><tr><td>Duplicates after retry</td><td>Lost acknowledgement</td><td>Client message ID = idempotency key</td></tr></tbody></table></div>

Gaps after a reconnection are filled by asking for everything after the last sequence number seen. And duplicates, caused by a retry after a lost acknowledgement, are removed using the client’s message ID as an idempotency key. Per-chat sequence numbers also tie into partitioning: putting each chat’s messages on one partition, as with Kafka in [Chapter 9](../ch09/index.md), keeps assigning them cheap.

### “Exactly once” is an illusion we build { #s34 data-t=1634 }

People often ask for exactly-once delivery. Over unreliable networks, it doesn’t exist. Fire and forget gives at most once, and may lose messages. Retrying until acknowledged gives at least once, and may duplicate them, because an acknowledgement can be lost.

<div class="slide sides"><div><b>What the network gives</b><ul><li>At most once (fire-and-forget) — may lose</li><li>At least once (retry until acked) — may duplicate</li><li>Exactly-once delivery is impossible over unreliable links</li></ul></div><div><b>What we build</b><small>Exactly-once EFFECT</small><ul><li>At-least-once delivery (retries)</li><li>+ idempotent handling (client IDs, sequence numbers)</li><li>= each message shown exactly once</li></ul></div></div>

What we build instead is an exactly-once effect: at-least-once delivery with retries, plus idempotent handling using client IDs and sequence numbers, so each message is shown exactly once. It’s the same idea we used for payments in [Chapter 13](../ch13/index.md) and queues in [Chapter 9](../ch09/index.md).

### Slow consumers and backpressure { #s35 data-t=1677 }

What happens when a client can’t keep up? A busy channel produces 200 messages per second, but one phone, on a weak mobile network, can only receive five per second. The gateway’s send buffer for that connection grows, and grows, consuming memory, until the gateway itself is in danger. This is backpressure: the need to push back when a consumer is slow.

<figure markdown="span">![A busy channel produces 200 messages per second, but a phone on a weak network can take only 5. The gateway between them keeps a buffer for each connection. When the buffer is full, it drops unimportant messages, combines several into one, or disconnects the phone, which later catches up.](../../assets/fig/20-35.webp){ width=1280 height=368 loading=lazy }</figure>

Each connection gets a buffer limit. When it is reached, the gateway drops ephemeral data first, like typing indicators, coalesces updates, sending only the latest score instead of every change, and finally disconnects the client, which reconnects and resyncs from its last sequence number. One slow phone must never hurt everyone else on the gateway.

### Quick check

{{ask 20/4}}
