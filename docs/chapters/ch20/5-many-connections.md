---
title: "Many connections"
description: "Chapter 20, lesson 5 of System Design: From Zero to Advanced."
chapter: 20
lesson: 5
---

# Many connections

{{where}}

### What limits connections per server? { #s36 data-t=1729 }

How many connections can one server hold? Idle connections are cheap but not free. Memory: each connection needs buffers, TLS state, and session data, perhaps 10 to 50 kilobytes. File descriptors: each socket uses one, and the operating system’s default limit is often very low, so it must be raised, to a million or more.

<div class="slide"><table><thead><tr><th scope="col">Resource</th><th scope="col">Limit / tuning</th><th scope="col">Typical number</th></tr></thead><tbody><tr><td>Memory</td><td>Buffers + TLS + state per connection</td><td>~10-50 KB each</td></tr><tr><td>File descriptors</td><td>One per socket; raise OS limit (ulimit)</td><td>Set to 1M+</td></tr><tr><td>CPU</td><td>TLS handshakes, heartbeats, messages</td><td>Handshakes dominate during reconnect storms</td></tr><tr><td>Ports / NAT</td><td>Load balancer and NAT connection tables</td><td>Watch limits at the LB</td></tr><tr><td>Programming model</td><td>Event loop / lightweight processes, not 1 thread per connection</td><td>Erlang, Go, Node, async Python</td></tr></tbody></table></div>

CPU is mostly spent on TLS handshakes and heartbeats, and handshakes dominate during reconnect storms, as we’ll see. Load balancers and NAT devices have their own connection tables. And the programming model matters most: one thread per connection doesn’t scale, while event loops or lightweight processes, like Erlang, Go, Node, or async Python, can hold hundreds of thousands of connections per server. WhatsApp famously ran millions of connections per server on Erlang.

### Choosing the heartbeat interval { #s37 data-t=1792 }

How often should heartbeats be sent? Mobile carrier NAT devices and proxies silently drop connections that look idle, often after somewhere between 30 seconds and a few minutes. A shorter heartbeat detects dead connections sooner, and keeps the NAT entry alive. But every heartbeat wakes the phone’s radio, which drains the battery.

<div class="slide sums"><p class="soft">Mobile NATs and proxies drop idle connections after ~30 s to a few minutes</p><p>Shorter heartbeat → detects dead connections sooner, keeps NAT open</p><p>…but wakes the phone’s radio more often → battery drain</p><p class="key">Common choice: 25-60 s; adapt per network; presence TTL ≈ 2-3 heartbeats</p></div>

So most apps choose somewhere between 25 and 60 seconds, sometimes adapting to the network they observe, and set the presence expiry to about two or three heartbeats. It’s a trade-off between freshness, reliability, and battery life.

### Load balancing long-lived connections { #s38 data-t=1837 }

Load balancing long-lived connections is different. Balance by the number of open connections, not by requests, since one connection may last for hours. When you add a new server, it starts empty, while the old ones stay full, because existing connections don’t move. To rebalance, the busiest servers can gently ask some clients to reconnect, a few at a time.

<div class="slide"><ol><li>Balance by number of connections (least connections), not requests</li><li>New servers start empty → old ones stay full; rebalance slowly (ask some clients to reconnect)</li><li>Idle timeouts at every layer must exceed the heartbeat interval</li><li>Layer 4 (TCP) or layer 7 (WebSocket-aware) both work</li></ol></div>

Every layer, load balancer, proxy, and NAT, has an idle timeout, and they must all be longer than the heartbeat interval, or connections will be silently cut. Both layer four and WebSocket-aware layer seven load balancers can work.

### Build or buy the real-time layer? { #s39 data-t=1884 }

Should you build all this yourself? Managed real-time services, like Pusher, Ably, AWS API Gateway WebSockets, or Azure Web PubSub, hold the connections for you, and you publish messages through an API. Real-time databases, like Firebase or Supabase, push data changes directly to listening clients.

<div class="slide"><table><thead><tr><th scope="col">Option</th><th scope="col">Examples</th><th scope="col">Good when</th></tr></thead><tbody><tr><td>Managed real-time service</td><td>Pusher, Ably, AWS API Gateway WebSockets, Azure Web PubSub</td><td>Small team, moderate scale</td></tr><tr><td>Real-time database</td><td>Firebase Realtime DB / Firestore listeners, Supabase Realtime</td><td>Apps built around synced data</td></tr><tr><td>Self-built gateways</td><td>Go/Erlang/Node services + Redis/NATS</td><td>Huge scale, custom protocol, cost control</td></tr></tbody></table></div>

Building your own gateways makes sense at very large scale, when you need a custom protocol, or when per-message pricing would become very expensive. Many products start managed, and build their own later, which is exactly the kind of decision [Chapter 16](../ch16/index.md) taught us to make with numbers.

### Deploying without a reconnect storm { #s40 data-t=1931 }

Deployments are dangerous for stateful servers. Suppose we restart a gateway holding 200,000 connections. If all clients reconnect immediately, the other gateways face 200,000 TLS handshakes in about one second, and the database receives 200,000 catch-up queries at once. That can trigger the cascading failure from [Chapter 13](../ch13/index.md): a reconnect storm, the thundering herd again. Instead, drain the server.

<div class="slide sums"><p class="soft">Restart a gateway holding 200,000 connections</p><p>All clients reconnect immediately: 200,000 TLS handshakes + resyncs in ~1 s</p><p>→ CPU spike, database flooded with ‘messages after #N’ → cascading failure</p><p class="key">Drain instead: stop new connections, tell clients ‘reconnect within 60 s’ + random jitter</p><p class="key">200,000 ÷ 60 s ≈ 3,300 reconnects/s — easily absorbed</p></div>

Stop accepting new connections, and tell connected clients to reconnect within 60 seconds, each at a random moment, using jitter. 200,000 over 60 seconds is about 3,300 reconnects per second, easily absorbed. Clients should also use [exponential backoff](../../glossary.md#backoff){.term} with jitter when reconnecting after failures.

### Real-time across regions { #s41 data-t=1991 }

For a global app, users connect to the nearest region: Ada to Europe, Bruno to the United States. Short connections mean fast handshakes and low latency for each of them. When Ada messages Bruno, the European chat service stores the message, and forwards it over a cross-region bus to the American side, which delivers it.

<figure markdown="span">![Two regions. Ada is connected to the EU gateways and the EU chat service. Bruno is connected to the US gateways and the US chat service. A message bus between the regions carries messages across the Atlantic in about 80 ms.](../../assets/fig/20-41.webp){ width=1280 height=553 loading=lazy }</figure>

Crossing the Atlantic adds about 80 milliseconds, unavoidable physics. Each chat usually has a home region that assigns its sequence numbers, so ordering stays simple, a pattern from [Chapter 13](../ch13/index.md)’s active-active discussion.

### Quick check

{{ask 20/5}}
