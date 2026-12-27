---
title: "Worked example: following one message"
description: "Chapter 2, lesson 4 of System Design: From Zero to Advanced."
chapter: 2
lesson: 4
---

# Worked example: following one message

{{where}}

## Worked example

### Practical demonstration { #s28 data-t=1994 }

Now let’s use everything together. We will follow one message in a WhatsApp-style messaging app, step by step. An important note: WhatsApp publicly documents some things, such as end-to-end encryption and the meaning of its check marks, but not every detail of its servers.

<div class="slide sums"><p>What happens when you send a WhatsApp message?</p><p class="soft">A simplified educational model — not WhatsApp’s internal design</p></div>

So this is a simplified educational model of how such an app works, built from the protocols we just learned.

### Step 1: Opening the app: connecting once { #s29 data-t=2025 }

Step one happens before Alice even types. When she opens the app, it needs to reach the chat server. It asks DNS for the server’s address, and usually gets an answer from a cache within milliseconds. Then it opens a connection: a TCP handshake, or QUIC, followed by a TLS handshake.

<figure markdown="span">![How Alice’s phone connects. It asks the DNS resolver for the address of chat.example.com and gets 203.0.113.7. It makes a TCP or QUIC connection to the chat server, then a TLS handshake. It sends its login token: I am Alice. The server says welcome, and the connection stays open for messages.](../../assets/fig/02-29.webp){ width=1280 height=495 loading=lazy }</figure>

Her phone checks the server’s certificate, so she knows she is talking to the real service. Next, the app proves who Alice is, using a login token stored on her phone. And then, the key design decision: the connection stays open. Remember network address translation? The server cannot easily open a connection into Alice’s phone.

So the phone keeps one long-lived connection, like a WebSocket, and the server can push messages down it at any moment. By paying the setup cost of several round trips once, every later message only needs to travel one way.

### Step 2: Encrypting on the phone { #s30 data-t=2090 }

Step two. Alice types, are you free tonight, and taps send. Before anything leaves her phone, the app encrypts the message so that only Bob’s phone can decrypt it. WhatsApp states that it uses end-to-end encryption based on the Signal protocol. This is different from TLS. TLS protects each hop: phone to server, and server to phone.

<figure markdown="span">![Alice’s phone encrypts a message for Bob. It goes through a TLS tunnel to the chat server, which sees only scrambled bytes, and through a second TLS tunnel to Bob’s phone. Only Bob can decrypt it. So there are two locks: end-to-end encryption inside, and TLS around each hop.](../../assets/fig/02-30.webp){ width=1280 height=403 loading=lazy }</figure>

But the server itself could read what passes through it. With end-to-end encryption, the server only relays scrambled bytes. It knows who is sending to whom, but not what was said. So the message travels with two locks: the end-to-end lock, which only Bob can open, inside the TLS lock that protects each connection.

This is a good example of layering again, with different layers protecting against different threats.

### Step 3: Crossing the internet { #s31 data-t=2147 }

Step three. The encrypted message is small, a few hundred bytes, so it fits in one or two packets. They go over Wi-Fi to the home router, which rewrites the source address with the home’s public IP address. Then into the internet provider’s network, across backbone links, possibly under an ocean, and into the data center.

<figure markdown="span">![The hops of one message, in order: Alice’s phone, Wi-Fi router, internet provider, backbone, data center router, and then the chat server on port 443.](../../assets/fig/02-31.webp){ width=1280 height=412 loading=lazy }</figure>

At every hop, a router reads only the destination IP address and picks the next link. Inside the data center, the packets reach the chat server’s machine, and the port number, 443, delivers them to the chat program. TCP or QUIC puts the bytes in order, TLS decrypts the outer layer, and the server sees a message addressed to Bob.

### Step 4: The server’s job { #s32 data-t=2200 }

Step four. The server first stores the message safely, then acknowledges it to Alice. According to WhatsApp’s help pages, one gray check mark means the message was sent. Notice the save-then-confirm rule from [Chapter 1](../ch01/index.md). Next, the server asks: is Bob connected right now? If his phone holds an open connection, the server simply pushes the message down it. No polling needed.

<figure markdown="span">![Alice’s phone sends to the chat server, and the server confirms with one check mark. The server stores the message in the message store. If Bob is connected, it pushes the message to his phone. If not, the message waits, and a push notification wakes his phone.](../../assets/fig/02-32.webp){ width=1280 height=472 loading=lazy }</figure>

This is the advantage of keeping connections open. If Bob’s phone is offline, or asleep, the server keeps the message in a queue for him, and asks the phone operating system’s push notification service, run by Apple or Google, to wake Bob’s phone. When the app wakes up, it reconnects and downloads what it missed.

Real systems have many chat servers, so first they must find which one holds Bob’s connection. That is a distributed systems problem we will solve in [Chapter 20](../ch20/index.md).

### Step 5: Delivery and read receipts { #s33 data-t=2266 }

Step five. Bob’s phone receives the message and decrypts it with a key that never left his device. The message appears on his screen. His app then sends a small message back: delivered. The server forwards it to Alice, and her single check mark becomes two.

<figure markdown="span">![How the check marks appear. Alice’s phone sends an encrypted message to the chat server, which answers that it is stored: one check mark. The server pushes the message to Bob’s phone, which decrypts it and sends a delivered receipt: two check marks. When Bob opens the chat, a read receipt comes back: two blue check marks.](../../assets/fig/02-33.webp){ width=1280 height=562 loading=lazy }</figure>

When Bob actually opens the conversation, his app sends a read receipt, and Alice’s check marks turn blue. Notice that receipts are just more tiny messages, flowing over the same long-lived connections, in the opposite direction.

The whole journey, from Alice tapping send to Bob’s phone buzzing, can take well under a second when both are online, because the expensive steps, DNS, handshakes, and login, were done in advance.

### Step 6: How long did that take? { #s34 data-t=2319 }

Let’s estimate the timing, using the latency ideas from earlier. Assume Alice is 40 milliseconds one way from the server, and Bob is 30. Both phones already have open connections, so DNS, TCP, and TLS are not on the critical path. Alice’s message reaches the server in 40 milliseconds. Storing it takes, say, five. Pushing it to Bob takes 30.

<div class="slide sums"><p class="soft">Assume: Alice → server 40 ms one way · server → Bob 30 ms one way</p><p class="soft">Connections already open, so no DNS, TCP, or TLS on the critical path</p><p>Alice → server: 40 ms</p><p>Server stores the message: ~5 ms</p><p>Server → Bob (push): 30 ms</p><p class="key">Message on Bob’s screen ≈ 40 + 5 + 30 = 75 ms</p><p class="key">Delivered receipt back to Alice: 30 + 40 = 70 ms more → ✓✓ after ≈ 145 ms</p><p class="soft">If Bob were offline: push notification + reconnect + TLS → often 1s or more</p></div>

So the message appears on Bob’s screen after about 75 milliseconds. Faster than a blink. Bob’s delivered receipt travels the reverse path, 30 plus 40 milliseconds, so Alice sees two check marks after roughly 145 milliseconds. But if Bob had been offline, the delay would include waking his phone through a push service, reconnecting, and fresh handshakes, often a second or more. Open connections are what make messaging feel instant.

### What can go wrong on the network? { #s35 data-t=2384 }

As always, let’s ask what can fail. If a single packet is lost, the transport layer resends it. The app never notices. If Alice walks into a tunnel and the connection drops, the message stays marked as not sent on her phone. When she reconnects, the app retries.

<figure markdown="span">![Alice’s phone enters a tunnel and loses its connection to the chat server. A lost packet is sent again by TCP or QUIC. If the connection drops, the app reconnects and sends the unsent messages again. Message IDs catch duplicates. QUIC can keep a connection when the phone changes from Wi-Fi to mobile data.](../../assets/fig/02-35.webp){ width=1280 height=444 loading=lazy }</figure>

But what if the server did receive the message, and only the acknowledgment was lost? The retry would send it twice. So each message carries a unique ID created on the phone, and the server ignores a second copy with the same ID. This idea, making a repeated action harmless, is called idempotency, and you will meet it formally in [Chapter 9](../ch09/index.md).

Finally, phones constantly switch between Wi-Fi and mobile networks, which changes their IP address. With TCP, the connection breaks. QUIC was designed to let a connection survive that change. Every one of these behaviors comes directly from the protocols in this chapter.

## Looking back

### Three key takeaways { #s36 data-t=2454 }

Let’s summarize. One: data crosses many independent networks as packets, and routers forward them hop by hop, using IP addresses. Two: the protocols stack in layers. DNS finds the address. TCP, UDP, or QUIC deliver the data. TLS secures it. And HTTP, WebSockets, or gRPC give it meaning.

<div class="slide"><ol><li>Data crosses many independent networks in packets; routers forward them hop by hop using IP addresses</li><li>Layers stack: DNS finds the address, TCP/UDP/QUIC transport, TLS secures, HTTP and friends carry meaning</li><li>Latency (distance, round trips) dominates small messages; bandwidth dominates large transfers</li></ol></div>

Three: latency, driven by distance and the number of round trips, dominates small messages, while bandwidth dominates large transfers. Good designs reduce round trips and keep connections open.
