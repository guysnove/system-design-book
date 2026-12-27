---
title: "Beyond WebSockets"
description: "Chapter 20, lesson 6 of System Design: From Zero to Advanced."
chapter: 20
lesson: 6
---

# Beyond WebSockets

{{where}}

### When the app is closed: mobile push notifications { #s42 data-t=2033 }

Phones close background connections to save battery, so when the app is not open, there is no WebSocket. The chat service sees that Bruno is not connected, and puts a notification job on a queue. A push sender passes it to Apple’s push notification service or Google’s Firebase Cloud Messaging, using the device token Bruno’s phone registered earlier.

<figure markdown="span">![Bruno is not connected. The chat service puts the message in a queue for a push sender. The sender uses his device token to call the push service of Apple or Google. That service wakes his phone, which shows a notification.](../../assets/fig/20-42.webp){ width=1280 height=137 loading=lazy }</figure>

These services keep one efficient connection to each phone for all apps, and wake the phone to show the notification. Push delivery is best effort, can be delayed, and should contain minimal content, especially with end-to-end encryption. When Bruno taps it, the app opens a WebSocket and catches up from its last sequence number.

### Designing push notifications well { #s43 data-t=2084 }

Some design rules for push notifications. Keep the payload minimal: new message from Ada, or for end-to-end encrypted chats, just you have new messages, letting the app fetch and decrypt the content itself. Use collapse keys, so four new messages replaces three new messages, instead of stacking dozens of notifications.

<div class="slide"><ol><li>Payload: minimal (‘New message from Ada’), or just ‘You have new messages’ for encrypted chats</li><li>Collapse keys: replace ‘3 new messages’ with ‘4 new messages’, don’t stack</li><li>Respect quiet hours and mute settings; rate limit per user</li><li>Remove device tokens the push service reports as invalid</li></ol></div>

Respect quiet hours and mute settings, and rate limit notifications per user, or people will turn them off entirely. And clean up device tokens that the push service reports as invalid, for example after an app is uninstalled.

### Voice and video calls: WebRTC { #s44 data-t=2127 }

Voice and video calls need even lower latency, and huge bandwidth, so media usually doesn’t pass through our servers at all. Browsers and apps use WebRTC. First, the two devices exchange connection offers and network addresses through a signaling server, which can be our existing WebSocket connection. Then they try to connect directly, peer to peer, with encrypted audio and video.

<figure markdown="span">![A call between Ada and Bruno. First they exchange offers and addresses through our signaling server. Then sound and video go directly from one to the other, encrypted. If a direct connection fails, a relay server passes the data on.](../../assets/fig/20-44.webp){ width=1280 height=579 loading=lazy }</figure>

STUN servers help each device discover its public address. When firewalls prevent a direct connection, a TURN server relays the media, at a bandwidth cost. Group calls usually use a selective forwarding unit, a server that receives each person’s stream once and forwards it to the others.

### Real-time collaboration: OT and CRDTs { #s45 data-t=2178 }

Real-time collaboration, like several people editing one document, adds a new problem: concurrent edits to the same data. Operational transformation, used by Google Docs, sends edits to a central server, which adjusts them for each other. If Ada inserts at position five while Bruno deletes position two, Ada’s insertion is shifted to position four, so both end up with the same text.

<div class="slide sides"><div><b>Operational transformation (OT)</b><small>Central server transforms concurrent edits</small><ul><li>Ada inserts at 5 while Bruno deletes at 2 → shift Ada’s edit to 4</li><li>Used by Google Docs</li><li>Needs a central server to order operations</li></ul></div><div><b>CRDTs (conflict-free replicated data types)</b><small>Data structures that always merge</small><ul><li>Every replica can edit offline</li><li>Merges give the same result in any order</li><li>Used by Figma-like tools, Automerge, Yjs</li></ul></div></div>

Conflict-free replicated data types, or CRDTs, are data structures designed so that edits made anywhere, even offline, always merge to the same result, in any order. Libraries like Automerge and Yjs use them, and design tools have used related ideas. Both approaches connect to the consistency ideas of [Chapter 10](../ch10/index.md).

### Live locations: geospatial real-time { #s46 data-t=2235 }

Ride-sharing and delivery apps stream live locations. Drivers send their GPS position every few seconds. The location service keeps only the latest position, not every point, and updates a geospatial index that divides the map into cells, so finding drivers near a rider is fast. We revisit this idea with Uber in [Chapter 25](../ch25/index.md).

<figure markdown="span">![Drivers send their GPS position every 4 seconds to a location service, which keeps only the latest one. The service updates an index that knows which drivers are in each map cell. A rider who looks at the map gets the position of only one driver.](../../assets/fig/20-46.webp){ width=1280 height=489 loading=lazy }</figure>

A rider watching their car subscribes to just one driver’s updates, coalesced and pushed over a WebSocket. Movement between updates is smoothed on the phone by animation, so the car glides instead of jumping. Real-time design is often as much about what you don’t send as what you do.

### Multiplayer games, briefly { #s47 data-t=2283 }

Multiplayer games push real-time to the extreme. The server is the authority, running the game world at a fixed tick rate, perhaps 30 to 60 times per second. Games often use UDP instead of TCP, because a late position update is useless: better to skip it than wait for a retransmission.

<div class="slide"><ol><li>Server is the authority; runs the world at a fixed ‘tick rate’ (e.g. 30-60 times/s)</li><li>Often UDP: a late position update is useless, so don’t retransmit it</li><li>Client-side prediction: move immediately, correct if the server disagrees</li><li>Players grouped by region and match → each match is a small, stateful shard</li></ol></div>

Client-side prediction moves your character immediately when you press a key, and corrects it quietly if the server disagrees, hiding network latency. And players are grouped by region and by match, so each match is a small, stateful shard on one server, a pattern similar to our chat gateways.

### Testing real-time systems { #s48 data-t=2329 }

Real-time systems need special testing. Connection load tests open a million simulated sockets, mostly idle, with realistic heartbeats, because idle connections are the real load. Churn tests have thousands of clients connecting and disconnecting every second, as happens during a commute. Kill a gateway in the middle of a test, and measure reconnect time and database load.

<div class="slide"><ol><li>Connection load tests: open 1 M simulated sockets, mostly idle, realistic heartbeats</li><li>Churn tests: thousands connecting and disconnecting per second</li><li>Killa gateway mid-test: measure reconnect time and DB load</li><li>Network chaos: add latency, packet loss, and drops (mobile conditions)</li></ol></div>

And add network chaos: latency, packet loss, and dropped connections, simulating mobile conditions. Our capacity estimate’s 200,000 connections per gateway must be proven this way before launch.

### Quick check

{{ask 20/6}}
