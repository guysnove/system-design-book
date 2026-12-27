---
title: "Faster connections and latency"
description: "Chapter 2, lesson 3 of System Design: From Zero to Advanced."
chapter: 2
lesson: 3
---

# Faster connections and latency

{{where}}

### HTTP/1.1, HTTP/2 and HTTP/3 { #s20 data-t=1357 }

HTTP itself has evolved. In version 1.1, which is still everywhere, a connection handles one request at a time. A web page with a hundred images needs either many connections or a long queue. HTTP/2 keeps TCP, but lets many requests and responses travel at the same time over one connection, interleaved in small frames. It also compresses the repeated headers.

<div class="slide wide"><table><thead><tr><th scope="col">Version</th><th scope="col">Runs on</th><th scope="col">Key idea</th><th scope="col">Problem it solves</th></tr></thead><tbody><tr><td>HTTP/1.1</td><td>TCP</td><td>Text messages, one at a time per connection</td><td>Simple and universal</td></tr><tr><td>HTTP/2</td><td>TCP</td><td>Many requests in parallel on one connection</td><td>Fewer connections; header compression</td></tr><tr><td>HTTP/3</td><td>QUIC over UDP</td><td>Independent streams; faster setup</td><td>One lost packet no longer blocks all streams</td></tr></tbody></table></div>

Pages load faster with fewer connections. But remember TCP’s weakness: one lost packet holds up everything behind it, and now everything means every parallel request on that connection. HTTP/3 fixes this by replacing TCP with a newer protocol called QUIC, which runs on top of UDP.

QUIC builds its own reliability, but per stream, so a lost packet only delays its own request. It also combines the connection setup and the encryption handshake, saving round trips, and it can survive a phone switching from Wi-Fi to mobile data. The good news for application developers: the requests and responses look the same. The improvement happens underneath.

### Head-of-line blocking, pictured { #s21 data-t=1442 }

Let’s picture the problem HTTP/3 fixes. With HTTP/2, three responses, an image, a script, and some text, share one TCP connection. But TCP only knows about one ordered stream of bytes.

<figure markdown="span">![Picture: Head-of-line blocking, pictured. It shows: HTTP/2 over TCP: one; ordered byte stream; A lost packet in A blocks B; and C too; Stream A: image; packet lost; HTTP/3 over QUIC: each; stream ordered separately; Stream B: script; Only A waits; B and C are; waiting…; delivered](../../assets/fig/02-21.webp){ width=1280 height=447 loading=lazy }</figure>

If a packet belonging to the image is lost, TCP refuses to hand over anything that came after it, even the complete script and text, until the lost packet is resent. That is called head-of-line blocking. QUIC keeps each stream’s order separately. A lost packet in the image stream only delays the image. The script and the text are delivered immediately.

On a clean network, the difference is small. On a lossy mobile network, where packets are lost often, it can make pages and apps noticeably faster.

### REST, WebSockets, and gRPC { #s22 data-t=1499 }

Applications build their own conversation styles on top of these protocols. You will meet three constantly. REST is the most common style for web APIs. It treats data as resources with addresses, like messages/42, and uses HTTP methods to read or change them. It is simple, readable, and works everywhere. Its limitation: the client must ask. The server cannot speak first.

<div class="slide sides"><div><b>REST</b><small>Resources over plain HTTP</small><ul><li>Client asks, server answers</li><li>URLs name things: /messages/42</li><li>Readable JSON, easy to debug</li><li>Default for public APIs</li></ul></div><div><b>WebSockets</b><small>A connection that stays open</small><ul><li>Starts as HTTP, then ‘upgrades’</li><li>Both sides can send any time</li><li>Server can push instantly</li><li>Chat, live dashboards, games</li></ul></div><div><b>gRPC</b><small>Fast calls between services</small><ul><li>Built on HTTP/2</li><li>Compact binary messages (Protocol Buffers) -</li><li>Strict contracts, generated code</li><li>Service-to-service traffic, streaming</li></ul></div></div>

WebSockets solve that. A WebSocket starts as an ordinary HTTP request that asks to upgrade the connection. After that, the connection stays open, and both sides can send messages at any time. That is ideal for chat, live sports scores, and multiplayer games. The cost: the server must keep many long-lived connections open, which changes how we scale.

[Chapter 20](../ch20/index.md) is all about this. gRPC, created at Google, is designed for programs calling programs, usually inside a company’s own systems. It runs on HTTP/2, sends compact binary messages instead of text, and generates code from a shared contract, so both sides always agree on the message format.

It is fast and strict, but harder to read by eye, and less convenient directly from a web browser. So a typical design might use REST for its public API, WebSockets for live updates to apps, and gRPC between its internal services. Choosing is a trade-off, just like everything else in system design.

### How a WebSocket starts { #s23 data-t=1611 }

Let’s look at how a WebSocket actually begins, because it shows protocols cooperating. The client sends a normal HTTP request, but with special headers saying: I would like to upgrade this connection to the WebSocket protocol. If the server agrees, it answers with status code 101, switching protocols. From this moment, the same TCP connection, usually protected by TLS, stops speaking HTTP.

```{ .text title="Client asks to upgrade" }
GET /chat HTTP/1.1
Host: chat.example.com
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==
```

```{ .text title="Server agrees" }
HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
```

```{ .text title="From now on: messages both ways, any time" }
→ {"type": "send", "to": "bob", "text": "Free tonight?"}
← {"type": "ack", "id": "m-81f2"}
← {"type": "message", "from": "bob", "text": "Yes!"}
```

Now both sides exchange small messages in either direction, whenever they like. The client sends a chat message. The server acknowledges it. And a moment later, the server pushes a new message from Bob, without the client asking. Because the upgrade starts as ordinary HTTP on port 443, WebSockets work through most firewalls and corporate networks.

### Latency vs bandwidth { #s24 data-t=1674 }

Now two numbers that every system designer must understand: latency and [bandwidth](../../glossary.md#bandwidth){.term}. Picture a water pipe. Latency is how long it takes for the first drop to travel from one end to the other. It is a delay, measured in milliseconds.

<figure markdown="span">![Picture: Latency vs bandwidth. It shows: Latency: how long one bit; takes to arrive (delay); Bandwidth: how many bits per; second fit (capacity); Round trip time (RTT) = there; and back; Receiver; Small messages: latency; matters most - Big files:; bandwidth matters most](../../assets/fig/02-24.webp){ width=1280 height=372 loading=lazy }</figure>

Bandwidth is how wide the pipe is: how much water, or data, can flow per second, measured in megabits or gigabits per second. A wide pipe does not make the first drop arrive sooner. And a short pipe does not let more water through.

Engineers often talk about round trip time, the time to go there and back, because almost every exchange needs a reply. Here is the practical rule. For small things, like a chat message or an API call, latency dominates, and the number of round trips is what you must minimize. For big things, like videos or backups, bandwidth dominates. Let’s put numbers on it.

### Where does latency come from? { #s25 data-t=1740 }

Where does latency actually come from? Engineers split it into four parts. Propagation delay is the time for the signal to travel the distance. It depends only on distance and the medium. You cannot negotiate with physics. Transmission delay is the time to push all the bits of a packet onto the link.

<div class="slide"><p class="intro">Four kinds of delay add up on every hop:</p><ol><li>Propagation — signal travelling the distance (speed of light in the medium)</li><li>Transmission — pushing all the bits onto the link (size ÷ bandwidth)</li><li>Processing — routers and servers reading and handling the packet</li><li>Queuing — waiting in line behind other packets when links are busy</li></ol></div>

That is size divided by bandwidth, so this is where bandwidth enters. Processing delay is the time routers and servers spend reading and handling the packet. And on the server, this includes your own code, and database queries. Queuing delay is waiting in line.

When a link or a server is busy, packets and requests wait their turn, like cars at a toll booth. This one is special: it is small when a system is lightly loaded, and grows dramatically as it approaches full capacity.

That is why systems feel fine at 60% load and terrible at 95%, a pattern we will meet again in load balancing.

### Worked example: how long does it take? { #s26 data-t=1810 }

Let’s calculate. Light in optical fiber travels at roughly 200,000 kilometers per second, about two thirds of its speed in a vacuum. Suppose Alice in Lagos talks to a server in London, roughly 5,000 kilometers away in a straight line. Real cables take longer routes, so this is a best case. One way: 5,000 divided by 200,000 is 0.025 seconds. 25 milliseconds.

<div class="slide sums"><p class="soft">Light in optical fiber travels about 200,000 km per second</p><p class="soft">Lagos → London ≈ 5,000 km (cable route is longer in reality)</p><p>One way: 5,000 km ÷ 200,000 km/s = 0.025 s = 25 ms</p><p>Round trip: 2 × 25 ms = 50 ms minimum — before any routing delays</p><p>New HTTPS connection: TCP handshake (1RTT) + TLS 1.3 (1RTT) + request (1 RTT)</p><p class="key">≈ 3 × 50 ms = 150 ms — distance dominates for small messages</p><p>Sending a 5 MB video at 20 Mbit/s: 5 × 8 = 40 Mbit ÷ 20 Mbit/s = 2s</p><p class="key">Total ≈ 0.15 s setup + 2 s transfer — here bandwidth dominates</p></div>

A round trip is double that: 50 milliseconds at the very minimum, before adding any time spent inside routers. No amount of money can beat the speed of light. Now count round trips for a brand new secure connection. One for the TCP handshake. One for the TLS handshake. One for the actual request and response.

Three round trips, times 50 milliseconds, is about 150 milliseconds. For a tiny chat message, almost all of that time is distance. That is why apps reuse connections, and why companies place servers closer to their users. Now a big file: a five megabyte video over a 20 megabit per second connection. Careful with units. Bytes versus bits.

One byte is eight bits. So 5 megabytes is 40 megabits. 40 divided by 20 is two seconds. The total is about 2.15 seconds, and here, bandwidth dominates. A faster connection would help a lot. Moving the server closer would barely help.

Being able to do this kind of quick estimate is a superpower in system design, and [Chapter 4](../ch04/index.md) will practice it much more.

{{simulation}}

### Putting the layers together { #s27 data-t=1928 }

Let’s step back and see how these pieces stack. This layered model is the most useful mental map of networking. At the bottom, the link layer moves data one hop, over Wi-Fi, a cable, or a cellular radio. Above it, IP handles addresses and routing across networks.

<div class="slide"><table><thead><tr><th scope="col">Layer</th><th scope="col">Job</th><th scope="col">Examples</th></tr></thead><tbody><tr><td>Application</td><td>What the programs say to each other</td><td>HTTP, WebSockets, gRPC, DNS</td></tr><tr><td>Security</td><td>Encrypt and authenticate</td><td>TLS</td></tr><tr><td>Transport</td><td>Which program; reliability or speed</td><td>TCP, UDP, QUIC</td></tr><tr><td>Internet</td><td>Addressing and routing between networks</td><td>IP (IPv4, IPv6)</td></tr><tr><td>Link</td><td>One hop over a physical medium</td><td>Wi-Fi, Ethernet, cellular, fiber</td></tr></tbody></table></div>

Above that, the transport layer: TCP, UDP, or QUIC, which deliver data to the right program, reliably or quickly. TLS adds encryption. And at the top, application protocols like HTTP define what the programs actually say. Each layer only relies on the one below it, and hides its details from the one above.

Your app does not care whether the bytes cross Wi-Fi or an ocean cable. This separation is an architectural principle you will see again and again: build systems in layers, with clear responsibilities, just like our client, server, and database.

### Quick check

{{ask 2/3}}
