---
title: "20. Real-time systems"
description: "Chapter 20 of System Design: From Zero to Advanced."
chapter: 20
---

# 20. Real-time systems

{{chapter_header}}

Until now, most of our systems waited for the client to ask a question, and then answered. But in a chat app, a live sports score, a ride-sharing map, or a multiplayer game, the server must tell the client something the moment it happens, without being asked. In this chapter, we learn how to push information to millions of devices, instantly and reliably.
{ .lead }

### “Are we there yet?” { #s1 data-t=31 }

Imagine a child in the back seat of a car, asking every two minutes: “Are we there yet?” “No.” “Are we there yet?” “No.” That is how our messaging app would work if the phone simply asked the server, every two seconds: “Any new messages?” Almost always, the answer is no. Now multiply.

<figure markdown="span">![Ada’s phone asks the chat server every 2 seconds if there is news. The answers are: no, no, no, yes. With 10 million phones, that makes 5 million requests per second, and most answers are no.](../../assets/fig/20-01.webp){ width=1280 height=434 loading=lazy }</figure>

10 million connected phones, each asking every two seconds, is 5 million requests per second, and nearly all of them get the answer no. That wastes enormous server capacity, drains phone batteries, and still delivers messages up to two seconds late. There must be a better way: the server should simply speak up when there is news.

By the end of this chapter, you will be able to design a real-time layer that delivers messages to 10 million connected users in well under a second.

## By the end of this chapter you can

- Compare the four main ways of getting updates to clients: [polling](../../glossary.md#polling){.term}, long polling, [server-sent events](../../glossary.md#sse){.term}, and [WebSockets](../../glossary.md#websocket){.term}.
- Design connection servers, which hold open connections, and route each message to the right one.
- Implement presence, typing indicators, acknowledgments, and reconnection without losing messages.
- Scale to millions of concurrent connections, and deploy them without disconnecting everyone.
- Know where mobile push notifications, WebRTC, and conflict-free data types fit.

The worked example designs the real-time layer of the messaging app.

### Words you will meet in this chapter { #s3 data-t=138 }

A few words first. Push means the server sends data without being asked. A persistent connection is kept open for minutes or hours, instead of closing after one request. A gateway, or connection server, is a server whose main job is holding those open connections. A heartbeat is a tiny periodic message saying “I’m still here”.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Push</td><td>The server sends data without being asked</td></tr><tr><td>Persistent connection</td><td>A connection kept open for minutes or hours</td></tr><tr><td>Gateway (connection server)</td><td>A server whose job is holding open connections</td></tr><tr><td>Heartbeat</td><td>A tiny periodic ‘I’m still here’ message</td></tr><tr><td>Presence</td><td>Whether a user is online right now</td></tr><tr><td>Fan-out</td><td>Sending one event to many recipients</td></tr></tbody></table></div>

Presence means whether a user is online right now. And [fan-out](../../glossary.md#fan-out){.term} means sending one event to many recipients. We’ll use all of these.

{{lessons}}
