---
title: "The architecture"
description: "Chapter 30, lesson 3 of System Design: From Zero to Advanced."
chapter: 30
lesson: 3
---

# The architecture

{{where}}

### Relay: the architecture { #s20 data-t=906 }

Step four: the architecture. Apps reach two front doors. REST calls and media go through the edge, with the CDN, web application firewall, and denial of service protection, to the API gateway, which authenticates and rate limits. Real-time WebSockets go through layer four load balancers to 75 stateful gateways.

<figure markdown="span">![The whole Relay system. Apps use two ways in. REST and media go through the edge to the API gateway. WebSockets go through a load balancer to 75 gateways. Both lead to the chat service, which stores messages in a sharded database. Media are in object storage. Through an outbox, message events go to Kafka, and from there to the push service and to the spam and safety model.](../../assets/fig/30-20.webp){ width=1280 height=542 loading=lazy }</figure>

Both front doors call the stateless chat service, which enforces the rules, assigns sequence numbers, and stores messages in the sharded messages store, before acknowledging. Through the outbox, every stored message becomes an event in Kafka. Consumers react independently: push notifications for offline users, and the spam and safety models. Media flows directly between apps and object storage, through the edge.

Notice the shape: a thin, fast, synchronous core for sending, and everything else asynchronous, the event-driven architecture of [Chapter 15](../ch15/index.md).

{{simulation}}

### Realtime routing in detail { #s21 data-t=975 }

Real-time routing in detail. For small chats, the chat service looks up each recipient in the session registry, user to gateway and connection, with a 70-second expiry refreshed by heartbeats, and sends directly to the right gateways.

<figure markdown="span">![Two ways to deliver. For small chats, the chat service asks the session registry where each user is connected, and sends straight to that gateway. For groups with more than 100 members, it publishes to a channel for the chat, and the gateways that listen to it deliver the message.](../../assets/fig/30-21.webp){ width=1280 height=649 loading=lazy }</figure>

For groups with more than a hundred members, it publishes once to the chat’s channel, and every gateway with members of that chat delivers locally, the per-gateway fan-out from [Chapter 29](../ch29/index.md). A threshold chosen by measurement, written in configuration, so it can be tuned.

### Group management { #s22 data-t=1012 }

Group management deserves care, because membership is security. Each group has roles: owner, admin, and member, and only admins add or remove people. Joins and leaves are written into the chat log as system events, with sequence numbers like any message, so every device sees the same history of who was there. New members see history only from the point they joined.

<div class="slide"><p class="intro">Membership is security-critical:</p><ol><li>Roles: owner, admin, member; only admins add/remove</li><li>Join/leave are events in the chat log (seq numbers too)</li><li>New members see history from their join point only</li><li>Removal takes effect before the next message is fanned out</li></ol></div>

And a removal takes effect before the next message is fanned out, so a removed person never receives what was said about them afterwards. That’s why the membership cache is invalidated immediately, as we saw.

### Relay: services and team ownership { #s23 data-t=1054 }

Services, and the teams that own them. The real-time team owns the gateways: connections, routing, and presence. The messaging team owns the chat service and notifications. The media team owns uploads, processing, and CDN addresses. The trust and safety team owns spam models, reports, and blocks. And the platform team owns the paved road: pipelines, observability, infrastructure as code, and service templates.

<div class="slide"><table><thead><tr><th scope="col">Service / component</th><th scope="col">Responsibility</th><th scope="col">Team (Conway, Ch 15)</th></tr></thead><tbody><tr><td>Gateways</td><td>Connections, routing, presence</td><td>Realtime</td></tr><tr><td>Chat service</td><td>Membership, ordering, storage</td><td>Messaging</td></tr><tr><td>Media service</td><td>Uploads, processing, CDN URLs</td><td>Media</td></tr><tr><td>Notifications</td><td>Push, email; preferences</td><td>Messaging</td></tr><tr><td>Safety</td><td>Spam models, reports, blocks</td><td>Trust &amp; Safety</td></tr><tr><td>Platform</td><td>CI/CD, observability, IaC, templates</td><td>Platform</td></tr></tbody></table></div>

We split services only where scaling or team ownership differs, the lesson of [Chapter 12](../ch12/index.md); everything else stays together as modular code inside services.

### When the recipient is offline { #s24 data-t=1098 }

When the recipient is offline. The chat service finds no connection for Bruno in the registry. The message event, already published through the outbox, is consumed by the notification service, which sends a push notification through Apple or Google, with a collapse key per chat, so ten messages don’t create ten notifications.

<figure markdown="span">![Bruno is offline. The registry says that he is not connected. The message event is already in Kafka. The notification service reads it, and his phone shows: new message from Ada. He opens the app, which connects and says that it has chat 7 up to 1041. The chat service sends everything from 1042.](../../assets/fig/30-24.webp){ width=1280 height=445 loading=lazy }</figure>

When Bruno opens the app, it connects, and resumes from sequence 1041 in chat 7, receiving everything since. The push was only a nudge; the messages store was the reliable path, exactly as [Chapter 20](../ch20/index.md) taught.

### Presence: online and “last seen” { #s25 data-t=1139 }

Presence, meaning “online” and “last seen”, should be cheap, approximate, and private. “Online” simply means you have a live connection in the registry, refreshed by heartbeats. “Last seen” is stored to the minute, and updated at most once a minute, so millions of tiny changes don’t flood the system.

<div class="slide"><p class="intro">Cheap, approximate, and private:</p><ol><li>Online = has a live connection in the registry (heartbeat refreshes TTL)</li><li>‘Last seen’ stored coarsely (to the minute), updated at most once a minute</li><li>Pushed only to open chats, not to every contact</li><li>Privacy setting: hide last seen; then you can’t see others’ either</li></ol></div>

Presence changes are pushed only to chats that are currently open on someone’s screen, not to every contact, which cuts traffic enormously. And there’s a privacy setting: hide your last seen, and in return you can’t see others’. Presence is a great example of choosing “good enough” over “perfectly exact”.

### Quick check

{{ask 30/3}}
