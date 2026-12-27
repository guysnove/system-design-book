---
title: "Polling, server-sent events and WebSockets"
description: "Chapter 20, lesson 2 of System Design: From Zero to Advanced."
chapter: 20
lesson: 2
---

# Polling, server-sent events and WebSockets

{{where}}

### Technique 1: short polling { #s8 data-t=352 }

Technique one: short polling. The phone asks: “Any messages since number 41?” The server answers immediately: “Nothing.” The phone waits two seconds, and asks again. Eventually, the answer contains message 42, which may have arrived up to two seconds earlier. Short polling is very simple, works everywhere, and uses ordinary HTTP.

<figure markdown="span">![Polling. The phone asks for messages after number 41, and gets nothing. It waits 2 seconds and asks again: nothing. After 2 more seconds it asks again and gets message 42, which may have arrived up to 2 seconds ago.](../../assets/fig/20-08.webp){ width=1280 height=496 loading=lazy }</figure>

But it wastes most requests, and adds delay equal to the polling interval. It is fine for things that change slowly, like checking a report’s status every 30 seconds, but not for chat.

### What polling really costs { #s9 data-t=393 }

Let’s calculate what polling really costs. 10 million users polling every two seconds is 5 million requests per second. If each request takes about a millisecond of CPU, for TLS, [authentication](../../glossary.md#authentication){.term}, and a database lookup, that is about 5,000 processor cores kept busy. Yet if each user receives about one message a minute, only around 170,000 of those answers are useful.

<div class="slide sums"><p class="soft">10 M users poll every 2 s → 5M requests/s</p><p>Each request ~1 ms of CPU (TLS, auth, DB lookup) → 5,000 CPU cores busy</p><p>Useful answers: ~170,000/s (one message per user per minute) → 97% wasted</p><p>Average added delay: half the interval = 1 s</p><p class="key">Persistent connections: work happens only when there is news</p></div>

97% of the work is wasted. And messages still wait, on average, half the interval: one second. With persistent connections, the server does work only when there is actually news. That difference is why every large chat system uses push.

### Technique 2: long polling { #s10 data-t=443 }

Technique two: long polling. The phone asks the same question, but the server doesn’t answer immediately. It holds the request open, for up to 30 seconds, until there is something to say. The moment message 42 arrives, the server answers, and the phone immediately asks again. If 30 seconds pass with nothing, the server returns an empty answer, and the phone re-asks.

<figure markdown="span">![Long polling. The phone asks for messages after number 41, and is willing to wait 30 seconds. The server holds the request. When message 42 arrives, it answers at once. The phone asks again immediately. If nothing comes in 30 seconds, the server answers with nothing, and the phone asks again.](../../assets/fig/20-10.webp){ width=1280 height=451 loading=lazy }</figure>

Messages now arrive almost instantly, and there are far fewer wasted requests. Long polling works through almost any proxy or firewall, since it is ordinary HTTP. Its costs: a new request after every message, and servers holding many waiting requests. For years, before WebSockets, this powered web chat.

### Technique 3: server-sent events (SSE) { #s11 data-t=496 }

Technique three: server-sent events, or SSE. The browser makes one ordinary HTTP request, and the server never finishes its response. Instead, it keeps the connection open, and writes a small event whenever there is news: a goal, a score change, a new headline. The browser’s built-in `EventSource` interface even reconnects automatically, and tells the server the last event it received.

<figure markdown="span">![Server-sent events. The browser opens one connection to the scores, and the server keeps its response open. Each time something happens, for example a goal, the server sends another piece of data through it.](../../assets/fig/20-11.webp){ width=1161 height=196 loading=lazy }</figure>

SSE is one-directional: server to client only. The client still sends its own messages with normal requests. It is simple, uses plain HTTP, and is perfect for live scores, notifications, progress bars, and streaming the text of an AI chatbot’s answer word by word, which is exactly how many AI chat interfaces stream responses.

### High-frequency feeds: send the latest, not everything { #s12 data-t=553 }

For high-frequency feeds, like stock prices or live sports statistics, there is an important trick. A price might change 500 times per second. But a phone screen redraws about 60 times per second, and a human reads far more slowly. So the server coalesces: every 250 milliseconds, it sends only the latest price, four updates per second.

<div class="slide sums"><p class="soft">A stock price changes 500 times per second</p><p>A phone screen redraws ~60 times per second; a person reads far slower</p><p>Coalesce: every 250 ms send only the latest price → 4 updates/s</p><p class="key">99% fewer messages, and the user sees the same thing</p></div>

That is 99% fewer messages, and the user sees exactly the same thing. Send the latest state, not every intermediate change, whenever only the current value matters.

### Technique 4: WebSockets { #s13 data-t=595 }

Technique four: WebSockets. The connection starts as an ordinary HTTP request, with a header asking to upgrade to the WebSocket protocol. The server agrees, with status 101, “switching protocols”. From then on, the same TCP connection carries small messages, called frames, in both directions, at any time. The phone sends “hi Bruno”, and receives an acknowledgment.

<figure markdown="span">![A WebSocket. The phone asks to upgrade the connection, and the server agrees: 101 Switching Protocols. After that, both sides send small frames at any time: the phone sends hi Bruno, and the server sends a confirmation, a message from Bruno, and that Bruno is typing. Ping and pong keep the connection alive.](../../assets/fig/20-13.webp){ width=1280 height=496 loading=lazy }</figure>

The server pushes a message from Bruno, then a typing indicator, all on the same connection, with just a few bytes of overhead per frame. Small ping and pong frames keep the connection alive through proxies and detect dead connections. WebSockets are the standard choice for chat, collaboration, and games, where both sides talk frequently.

### What travels over the socket: a small protocol { #s14 data-t=650 }

WebSockets carry raw frames, so you design a small protocol on top. Each frame has a type. `send` carries a client ID, the chat, and the text. `ack` returns the server’s [sequence number](../../glossary.md#sequence-number){.term}. `msg` pushes a new message. `recv` acknowledges receipt up to a sequence number. `typing` is ephemeral.

```{ .text }
→ {"t":"send",   "cid":"c-881", "chat":7, "text":"hi Bruno!"}
← {"t":"ack",    "cid":"c-881", "seq":1042}
← {"t":"msg",    "chat":7, "seq":1043, "from":"bruno", "text":"hey!"}
→ {"t":"recv",   "chat":7, "upto":1043}
← {"t":"typing", "chat":7, "user":"bruno"}
→ {"t":"resume", "chats":{"7":1043, "9":88}}       # after reconnect

# Each frame has a type 't'. Version the protocol; compress (or use a
# binary format like protobuf) when traffic is large.
```

And `resume`, sent after a reconnect, lists the last sequence number seen in each chat. Version this protocol from the start, because old app versions will stay in use for years. And when traffic is large, compress it, or use a compact binary format like protocol buffers instead of JSON.

At 500,000 deliveries per second, saving a hundred bytes per message saves about 50 megabytes per second.

### Choosing a technique { #s15 data-t=705 }

Here is the comparison. Short polling: simple, but latency up to the interval, and a request every few seconds even when idle. Good for slowly changing status. Long polling: low latency, one waiting request per client, and a good fallback when nothing else works. Server-sent events: low latency, server to client only, over plain HTTP. Great for scores, feeds, and streaming.

<div class="slide wide"><table><thead><tr><th scope="col">Technique</th><th scope="col">Direction</th><th scope="col">Latency</th><th scope="col">Cost per idle client</th><th scope="col">Best for</th></tr></thead><tbody><tr><td>Short polling</td><td>client asks</td><td>≤ interval</td><td>Requests every N s</td><td>Slow-changing status</td></tr><tr><td>Long polling</td><td>client asks, server waits</td><td>Low</td><td>One waiting request</td><td>Fallback, simple setups</td></tr><tr><td>Server-sent events</td><td>server → client</td><td>Low</td><td>One open response</td><td>Scores, feeds, AI streaming</td></tr><tr><td>WebSockets</td><td>both ways</td><td>Lowest</td><td>One open connection</td><td>Chat, collaboration, games</td></tr></tbody></table></div>

WebSockets: the lowest latency, both directions, one open connection per client. Best for chat, collaboration, and games. Libraries like Socket.IO and SignalR start with WebSockets, and fall back to long polling automatically when a network blocks them.

{{simulation}}

### Streaming between services: HTTP/2 and gRPC { #s16 data-t=756 }

Between backend services, there is another option. HTTP/2 carries many independent streams over one connection, and gRPC, from [Chapter 5](../ch05/index.md), builds on it to offer streaming: the server can stream many responses to one request, the client can stream many requests, or both at once.

<div class="slide"><ol><li>HTTP/2 multiplexes many streams over one connection</li><li>gRPC streaming: server-streaming, client-streaming, or both ways</li><li>Great between backend services (gateway ↔ chat service)</li><li>Browsers: WebSockets or SSE are still the usual choice</li></ol></div>

That makes gRPC streaming a good fit inside the backend, for example between gateways and the chat service. For browsers and mobile apps talking to the edge, WebSockets and server-sent events remain the usual choices.

### A real WebSocket chat (runnable) { #s17 data-t=798 }

Here is a real WebSocket chat server, a small runnable Python program using the `websockets` library. It keeps a dictionary called `online`, mapping each user to their open connection. When a user connects, the first frame says who they are; in a real system, that would be a verified token.

```{ .python }
online = {}                                   # user -> open connection
async def handler(ws):
    user = await ws.recv(); online[user] = ws   # first frame: who am I
    async for raw in ws:
        msg = json.loads(raw)
        if msg["to"] in online:                 # recipient connected here?
            await online[msg["to"]].send(json.dumps({"from": user, "text": msg["text"]}))
        await ws.send(json.dumps({"ack": msg["id"]}))

# Output (two clients on localhost):
# ada:   got 'hey Ada :)' from bruno in 0.7 ms (pushed, no polling)
# ada:   server ack for ada-0
# bruno: server ack for bruno-0
# bruno: got 'hi Bruno!' from ada in 0.5 ms (pushed, no polling)
```

For every message, if the recipient is connected, the server pushes it to them immediately, and sends an acknowledgment back to the sender. The real output, with two clients, Ada and Bruno, on one machine: Ada receives Bruno’s message in 0.7 milliseconds, pushed by the server, with no polling. Each sender gets an acknowledgment. Notice the `online` dictionary.

It lives in this one server’s memory. That works for one server. With 100 servers, Ada and Bruno will be connected to different machines. Solving that is the heart of real-time system design.

### Securing a WebSocket connection { #s18 data-t=863 }

Security from [Chapter 19](../ch19/index.md) applies to long-lived connections too. Authenticate during the upgrade request, using a token, and reject unauthenticated connections before accepting them. Check the `Origin` header, so other websites cannot open sockets using your user’s cookies.

<div class="slide"><p class="intro">Chapter 19, applied to long-lived connections:</p><ol><li>Authenticate during the upgrade (token), reject before accepting</li><li>Check Origin to block other websites opening sockets as your user</li><li>Re-check authorization on every message (membership can change mid-connection)</li><li>Tokens expire: refresh over the socket or reconnect; close sockets on logout/ban</li></ol></div>

Re-check [authorization](../../glossary.md#authorization){.term} on every message, not just at connection time, because someone removed from a group five minutes ago must stop receiving its messages immediately. And since tokens expire while connections live for hours, refresh them over the socket, or reconnect. Close sockets immediately on logout or ban.

### Quick check

{{ask 20/2}}
