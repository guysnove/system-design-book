---
title: "Ports, TCP and HTTP"
description: "Chapter 2, lesson 2 of System Design: From Zero to Advanced."
chapter: 2
lesson: 2
---

# Ports, TCP and HTTP

{{where}}

### Ports and sockets { #s13 data-t=777 }

An IP address gets a packet to the right machine. But one server may run many programs at once: a web application, a database, an administration tool. Which program should receive the packet? That is the job of a port number. A port is a number from 0 to 65,535 that identifies a program on the machine.

<figure markdown="span">![Alice’s app, on port 51734, sends to port 443 on one server. That server has three programs: the web app on port 443, the database on port 5432 and the admin login on port 22. The port number says which program gets the data.](../../assets/fig/02-13.webp){ width=1280 height=484 loading=lazy }</figure>

If the IP address is the street address of an apartment building, the port is the apartment number. Some ports are well known by convention: 80 for plain web traffic, 443 for secure web traffic, 22 for remote administration. A socket is one end of a conversation: an IP address plus a port.

Alice’s app gets a temporary port, say 51734, and connects to port 443 on the server. The combination of both ends, plus the protocol, uniquely identifies the connection. That is how one server can hold thousands of separate conversations at once, all on port 443.

When programmers write networking code, they literally open a socket, send bytes into it, and read bytes out of it.

### Sockets in a few lines of Python { #s14 data-t=862 }

Let’s make sockets concrete with a tiny program you can run on your own computer. We create a [TCP](../../glossary.md#tcp){.term} socket, bind it to port 5050 on this machine, and tell it to listen. This is the server side. The `handle` function waits for a client to connect. `accept` returns a new socket for that one conversation.

```{ .python }
import socket, threading
srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)  # a TCP socket
srv.bind(("127.0.0.1", 5050)); srv.listen()             # listen on port 5050
def handle():
    conn, addr = srv.accept()                            # wait for a client
    data = conn.recv(1024)                               # read bytes
    conn.sendall(b"got: " + data)                        # reply
    conn.close()
threading.Thread(target=handle).start()

cli = socket.create_connection(("127.0.0.1", 5050))     # TCP handshake
print("client socket:", cli.getsockname())
cli.sendall(b"hi Bob")
print("server said:", cli.recv(1024))
cli.close()
```

```{ .text .output title="Output" }
client socket: ('127.0.0.1', 36196)
server said: b'got: hi Bob'
```

It reads up to 1,024 bytes, sends back a reply, and closes the connection. We run it in the background on a separate thread. Now the client side. `create_connection` performs the TCP handshake with port 5050. Then we print the client’s own socket: its address and the temporary port the operating system picked for it.

The client sends the bytes “hi Bob” and reads the reply. When we ran it, the client got temporary port 36196, and the server answered “got: hi Bob”. Every web server, database, and chat server is built on exactly these operations: listen, accept, receive, send. Libraries hide them from you, but they are always there underneath.

### TCP: reliable, ordered delivery { #s15 data-t=941 }

Since IP only promises best effort, most applications use a protocol on top of it called TCP, the Transmission Control Protocol. TCP turns unreliable packets into a reliable, ordered stream of bytes. Here is how. First, the two sides set up a connection with a short exchange called the three-way handshake. The client says, “Let’s talk.”

<figure markdown="span">![A TCP conversation between client and server. First three messages to connect: SYN, SYN-ACK, ACK. The client sends parts 1 and 2, and the server confirms both. Part 3 gets lost and no confirmation comes, so the client sends part 3 again, and the server confirms it.](../../assets/fig/02-15.webp){ width=1280 height=568 loading=lazy }</figure>

The server answers, “Yes, can you hear me?” The client confirms. This costs one full round trip before any real data flows. Then data flows. Every piece is numbered, and the receiver acknowledges what it has received. Because of the numbers, the receiver can put pieces back in order, and throw away duplicates.

If an acknowledgment does not come back in time, the sender assumes the piece was lost, and sends it again. TCP also slows down when the network is congested, so that it does not overwhelm the routers. The result: your program writes bytes in, and the other side reads exactly the same bytes, in the same order.

The price is extra round trips, and the fact that one lost packet holds up everything behind it until it is resent. Remember that cost. It comes back with [HTTP](../../glossary.md#http){.term} version 3.

### TCP vs UDP { #s16 data-t=1032 }

TCP has a simpler sibling, called [UDP](../../glossary.md#udp){.term}, the User Datagram Protocol. Let’s compare them. TCP is reliable and ordered, but pays for it with setup time, and with waiting when something is lost. UDP just sends packets. No handshake, no acknowledgments, no resending, no ordering. That sounds worse, so why use it? Think about a live video call.

<div class="slide sides"><div><b>TCP</b><small>Reliable, ordered, connection-based</small><ul><li>Handshake before data</li><li>Lost data is resent</li><li>Bytes arrive in order</li><li>Used by: web pages, APIs, email, file transfer</li></ul></div><div><b>UDP</b><small>Fast, simple, no guarantees</small><ul><li>No handshake, just send</li><li>Lost packets stay lost</li><li>No ordering</li><li>Used by: live calls, games, DNS queries, QUIC</li></ul></div></div>

If a packet with a fortieth of a second of audio is lost, resending it is pointless. By the time it arrives, the moment has passed. It is better to skip it and keep going. The same is true for fast online games. So the rule of thumb is: when every byte must arrive correctly, use TCP.

When timeliness matters more than completeness, UDP is often better. And as you will see shortly, modern protocols sometimes build their own smarter reliability on top of UDP.

### HTTP: the language of the web { #s17 data-t=1099 }

On top of TCP sits the protocol you use every day without seeing it: HTTP, the Hypertext Transfer Protocol. It was designed for web pages, but today almost every app uses it to talk to servers. HTTP is a request and response protocol. The client sends a request. The first line has a method, which is the action, here `GET`, meaning read.

```{ .text title="Request (client → server)" }
GET /messages?since=1042 HTTP/1.1
Host: chat.example.com
Authorization: Bearer eyJhbGciOi...
Accept: application/json
```

```{ .text title="Response (server → client)" }
HTTP/1.1 200 OK
Content-Type: application/json

[{"id": 1043, "from": "bob", "text": "Yes, 7pm?"}]
```

Then the path, which is the resource we want: the messages since number 1042. Then come headers: extra information, like which site we want, who we are, and what format we accept. The server replies with a response. The first line holds a status code. 200 means “OK”. You may know 404, “not found”, and 500, “server error”.

Then headers, then the body, here a list of messages in JSON format. Each request stands on its own. The server does not have to remember previous requests, which makes HTTP simple to scale. We will study methods and status codes properly in [Chapter 5](../ch05/index.md).

### Reusing connections saves round trips { #s18 data-t=1176 }

Here is why connection reuse matters so much. Suppose the server is 50 milliseconds away, and an app screen needs ten small requests. If the app opens a brand new secure connection for each request, each one costs three round trips: TCP, [TLS](../../glossary.md#tls){.term}, and the request itself. Ten times three times 50 is one and a half seconds. The user notices that.

<div class="slide sums"><p class="soft">Server round trip time: 50 ms · the app makes 10 small requests</p><p>New HTTPS connection for every request: 3 round trips each</p><p class="key">10 × 3 × 50 ms = 1,500 ms</p><p>One connection, kept open and reused: 2 round trips once, then 1 per request</p><p class="key">2 × 50 ms + 10 × 50 ms = 600 ms</p><p>With HTTP/2 sending all 10 at once on the open connection:</p><p class="key">≈ 2 × 50 + 1 × 50 ms = 150 ms — ten times faster than the first approach</p></div>

If the app keeps one connection open and reuses it, a feature HTTP calls keep-alive, it pays the two setup round trips once, and then just one round trip per request. That is 600 milliseconds. And with HTTP/2, all ten requests can travel at the same time over that one connection. Roughly three round trips in total, about 150 milliseconds.

Same server, same network, ten times faster, purely by reducing round trips. This idea is worth remembering for every design you make.

### HTTPS = HTTP + TLS encryption { #s19 data-t=1246 }

Plain HTTP has a serious problem: every router on the way can read and even change the messages. On public Wi-Fi, that is dangerous. HTTPS solves this. It is the same HTTP, carried inside an encrypted channel created by a protocol called TLS, Transport Layer Security. After the TCP handshake, the client and server do a TLS handshake.

<figure markdown="span">![How a secure connection starts. Alice’s app says hello, with the ciphers it supports and its key share. The server answers with its certificate and its own key share. The app checks the name and the signer of the certificate. Both sides work out the same secret key. After that, the HTTP request and response are encrypted.](../../assets/fig/02-19.webp){ width=1280 height=444 loading=lazy }</figure>

The client says hello, and lists the encryption methods it supports. The server answers with its choice, and with its certificate. A certificate is a digital document saying: this key belongs to chat.example.com, signed by a trusted organization called a certificate authority. The app checks the signature, and checks the name matches.

This proves Alice is talking to the real server, not an impostor. Using a clever technique called key exchange, both sides compute the same secret key, without ever sending that key over the network. In the latest version, TLS 1.3, all of this takes just one extra round trip. From then on, every request and response is encrypted and protected against tampering.

Routers still see the packets and the IP addresses, because they need them for delivery, but not the contents. TLS gives us three things: privacy, integrity, and proof of identity. Today, nearly all web traffic uses HTTPS, and you should treat plain HTTP as unacceptable for anything real.

### Quick check

{{ask 2/2}}
