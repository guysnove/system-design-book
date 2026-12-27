---
title: "Connection servers and reliable delivery"
description: "Chapter 20, lesson 3 of System Design: From Zero to Advanced."
chapter: 20
lesson: 3
---

# Connection servers and reliable delivery

{{where}}

## Connection servers

### Real-time servers are stateful { #s19 data-t=908 }

This brings a big change from earlier chapters. Normal API servers are stateless: any server can answer any request, each request lasts milliseconds, and we can restart or add servers freely. Real-time connection servers are stateful. Ada’s open connection lives on one specific server, for minutes or hours. To reach Ada, you must reach that server.

<div class="slide sides"><div><b>Normal API servers (Ch 5)</b><small>Stateless</small><ul><li>Any server can answer any request</li><li>Request lasts milliseconds</li><li>Restart or add servers freely</li></ul></div><div><b>Connection servers</b><small>Stateful</small><ul><li>A user’s connection lives on ONE server</li><li>Connection lasts minutes to hours</li><li>Restarting a server disconnects its users</li></ul></div></div>

And restarting that server disconnects everyone on it. So good designs keep connection servers as thin as possible: they hold connections and pass messages, while business logic and data stay in stateless services behind them.

### The real-time architecture { #s20 data-t=952 }

Here is the standard architecture. Clients hold WebSocket connections to [gateway servers](../../glossary.md#gateway-server){.term}, also called connection servers or edge servers. Ada is connected to gateway one, and Bruno to gateway two. When Ada sends a message, gateway one forwards it to the stateless chat service, which checks the rules, membership and limits, and stores it in the messages database.

<figure markdown="span">![Ada and Bruno are connected by WebSocket to different servers: Ada to gateway 1, Bruno to gateway 2. Ada’s message goes from gateway 1 to the chat service, which checks the rules and stores it. The chat service asks the session registry where Bruno is, and sends the message to gateway 2, which has Bruno’s connection.](../../assets/fig/20-20.webp){ width=1280 height=534 loading=lazy }</figure>

Storing first means the message can never be lost, even if delivery fails. Then the chat service asks a session registry, usually Redis: which gateway is Bruno connected to? Gateway two. So it sends the message to gateway two, which pushes it down Bruno’s open connection. If Bruno has several devices, the registry lists all of them, and each receives a copy.

### What the session registry stores { #s21 data-t=1009 }

What exactly does the session registry store? For each user, their active connections: Bruno’s phone is connection 8812 on gateway 12, and his laptop is on gateway three. The entry expires after 70 seconds unless refreshed by heartbeats, so crashed connections clean themselves up.

<div class="slide"><table><thead><tr><th scope="col">Key</th><th scope="col">Value</th><th scope="col">Expiry</th></tr></thead><tbody><tr><td>session:bruno</td><td>{phone: gw-12/conn-8812, laptop: gw-3/conn-201}</td><td>70 s, refreshed by heartbeat</td></tr><tr><td>gw:12:conns</td><td>set of connections on gateway 12</td><td>cleared when gateway leaves</td></tr><tr><td>chat:7:online</td><td>{bruno, chen, dara}</td><td>derived; for presence counts</td></tr></tbody></table></div>

Each gateway also lists its own connections, so if a gateway dies, its entries can be cleared at once. And derived data, like who is online in chat seven, supports presence counts. The registry is a cache of fast-changing truth. If it’s ever wrong, the system must recover gracefully, falling back to storage and push notifications.

### Two ways to route to the right gateway { #s22 data-t=1056 }

There are two common ways to route a message to the right gateway. The first: look up the user’s gateway in a registry, then send the message directly to it. It is precise, but the registry must stay accurate as users connect and disconnect, usually using heartbeats and expiry times. The second: publish-subscribe.

<div class="slide sides"><div><b>Registry + direct send</b><small>Look up user → gateway, then send to that gateway</small><ul><li>Precise: only the right gateway gets it</li><li>Registry must be kept accurate (heartbeats, TTLs)</li><li>Common for 1-to-1 and small groups</li></ul></div><div><b>Pub/sub channels</b><small>Gateways subscribe to channels for their users</small><ul><li>Publish to ‘user:bruno’ or ‘chat:7’</li><li>Broker (Redis pub/sub, NATS, Kafka) fans out</li><li>Natural for big groups and broadcasts</li></ul></div></div>

Each gateway subscribes to channels for the users, or chats, connected to it. The chat service publishes to the channel user:bruno, or chat:7, and a broker, like Redis pub/sub or NATS, delivers it to whichever gateways subscribed. This suits large groups and broadcasts naturally. Many systems combine both.

### Turning database changes into live updates { #s23 data-t=1106 }

Where do live updates come from? Often from data changes. Change data capture, which we study in [Chapter 23](../ch23/index.md), reads the database’s own change log, so every update to the orders table becomes an event, without changing application code. Events flow onto the bus, and gateways push them to the right customer: order 981 is out for delivery.

<figure markdown="span">![A change in the orders database reaches a phone. A change data capture worker reads the database log, and publishes an event: order 981 is out for delivery. The gateways push it to the customer’s phone.](../../assets/fig/20-23.webp){ width=1280 height=160 loading=lazy }</figure>

The event-driven architecture of [Chapter 15](../ch15/index.md), and the real-time layer of this chapter, connect naturally: events inside the backend become pushes to users.

## Reliable delivery

### Sent, delivered, read: acknowledgements { #s24 data-t=1146 }

How do the familiar ticks in messaging apps work? They are acknowledgements. Ada sends a message, with a client-generated ID, c881, which acts as an idempotency key, so a retry never creates a duplicate. The server stores it as message 1042, and acknowledges: Ada sees one tick, sent.

<figure markdown="span">![Confirmations for one message. Ada sends it, and the server stores it as number 1042: one check mark. The server pushes it to Bruno, whose phone confirms: two check marks. When Bruno reads it, his phone reports: read up to 1042. Ada sees blue check marks.](../../assets/fig/20-24.webp){ width=1280 height=496 loading=lazy }</figure>

The server pushes message 1042 to Bruno’s device, which acknowledges receipt. The server tells Ada: two ticks, delivered. When Bruno opens the chat, his app reports read up to 1042, and Ada’s ticks turn blue. Each tick is a separate acknowledgement in a chain. Without acknowledgements, the sender can never know whether a message really arrived.

### One user, several devices { #s25 data-t=1198 }

Users have several devices: a phone, a laptop, a tablet. Each connected device receives its own copy of each message, and each device tracks its own last sequence number. The laptop, which was asleep, catches up from message 1040. The tablet, offline, will catch up when it next connects.

<figure markdown="span">![Bruno has three devices. The chat service pushes message 1043 to his phone, which has seen 1043, and to his laptop, which has seen up to 1040. His tablet is offline. Each device keeps its own position, and what he has read is the same on all of them.](../../assets/fig/20-25.webp){ width=1280 height=580 loading=lazy }</figure>

Some state must sync across devices: when Bruno reads a chat on his phone, the unread badge on his laptop should clear too. So read positions are stored on the server, and changes are pushed to the user’s other devices, like any other event.

With end-to-end encryption, each device also needs its own keys, which is one reason multi-device support arrived late in some encrypted messengers.

### Reconnecting without losing messages { #s26 data-t=1252 }

Connections drop all the time on mobile networks: tunnels, elevators, switching from Wi-Fi to cellular. While Bruno is offline, five messages arrive. They are safely stored in the database, but not delivered. When Bruno’s phone reconnects, it tells the gateway the last message it saw: 1042.

<figure markdown="span">![Catching up after a tunnel. Bruno’s phone loses its connection. Messages 1043 to 1047 are stored, but not delivered. The phone connects again and says: last seen 1042. The gateway gets everything after 1042 from the database, and sends it in order. The phone confirms 1047, and live messages continue.](../../assets/fig/20-26.webp){ width=1280 height=444 loading=lazy }</figure>

The gateway fetches everything after 1042, and sends messages 1043 to 1047, in order. Then it switches back to live pushing. This is why every message needs a sequence number per conversation: it makes catching up simple and exact, and ensures order. Real-time delivery is the fast path; the database is the reliable path.

### Offline-first clients: a local outbox { #s27 data-t=1302 }

Good real-time apps are also offline-first. When Bruno types messages in a tunnel, they go into a local outbox on his phone, shown with a little clock icon. When he reconnects, the app sends each one with its client ID. If one was actually received before the connection dropped, the server recognizes the ID and doesn’t create a duplicate.

<div class="slide"><ol><li>Messages typed offline go into a local outbox on the phone, shown with a clock icon</li><li>On reconnect: send each with its client ID; server dedupes; ticks update</li><li>Local database caches chats → app opens instantly, even offline</li><li>Sync = ‘resume’ from last sequence per chat</li></ol></div>

The phone also keeps a local database of recent chats, so the app opens instantly, even without a network. Then it syncs with resume from the last sequence number in each chat. Real-time and offline are two sides of the same design.

### Quick check

{{ask 20/3}}
