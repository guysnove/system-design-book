---
title: "Tiers and the life of a request"
description: "Chapter 3, lesson 2 of System Design: From Zero to Advanced."
chapter: 3
lesson: 2
---

# Tiers and the life of a request

{{where}}

## Architectures

### Two-tier architecture { #s9 data-t=489 }

Now, the classic arrangements. The simplest is two-tier architecture. The client application talks directly to the database. This was common for office software in the 1990s: a desktop program on each computer, all connected to one shared database on the office network. It is simple, but look at the problems.

<figure markdown="span">![Picture: Two-tier architecture. It shows: Simple: only two kinds of; component; Desktop app; Every client holds database; UI + business logic; credentials; SQL; Logic copied into every client; hard to update; Database must accept; Database; connections from everyone; shared](../../assets/fig/03-09.webp){ width=1280 height=513 loading=lazy }</figure>

Every client needs the database password, so anyone who inspects the app can get full access to all the data. The business rules live inside every copy of the client, so changing a rule means updating every installed app. And the database must accept connections from everyone, which is dangerous on the open internet.

Two-tier still makes sense for small internal tools on a trusted network. For a public app, it is almost always a mistake.

### Three-tier architecture { #s10 data-t=547 }

The fix is to put a middle tier between them. This is three-tier architecture, the standard shape of web and mobile applications. The presentation tier shows information and collects input. The logic tier, our application servers, applies every business rule and security check. And the data tier stores data safely. The usual rule: each tier talks only to its neighbor. This is a design choice, not a law of nature. Some systems let a tier skip its neighbor, for example a phone uploading a photo straight to storage, but only through a deliberate, protected path.

<figure markdown="span">![Picture: Three-tier architecture. It shows: Presentation: shows data,; collects input; Logic: rules, validation,; security checks; Data: stores and retrieves; reliably; HTTPS / API; SQL; Presentation tier; Logic tier; Data tier; Each tier talks only to its; browser mobile app; application servers; database; neighbor](../../assets/fig/03-10.webp){ width=1280 height=346 loading=lazy }</figure>

The browser never talks to the database. Now the database password lives only on our servers. A rule changes in one place, the logic tier, and every user gets it instantly. And each tier can be scaled separately: if the logic tier is busy, we add more application servers, without touching the database.

This is the same shape as [Chapter 1](../ch01/index.md)’s messaging app, and the bank with its teller, back office, and vault.

### Each tier grows on its own { #s11 data-t=608 }

One more benefit of the tiers deserves a picture. The presentation tier scales by itself, for free: every new user brings their own phone or laptop to run it. The logic tier, if it is stateless, scales by adding identical application servers side by side. That is horizontal scaling from [Chapter 1](../ch01/index.md).

<figure markdown="span">![Picture: Each tier grows on its own. It shows: App server 1; Millions of clients; App server 2; Database; one bigger machine; App server 3](../../assets/fig/03-11.webp){ width=1280 height=507 loading=lazy }</figure>

The data tier is the hardest to scale, because it holds the state, and copies of state must agree with each other. Early on, teams usually give the database one bigger machine, which is vertical scaling, and later use replicas and partitioning, which we will study in [Chapter 11](../ch11/index.md).

So a good rule of thumb is: push work out of the database wherever you safely can.

### N-tier: adding specialized layers { #s12 data-t=660 }

As systems grow, the three tiers get split further. This is called N-tier architecture, where N simply means some number of layers. A load balancer appears in front of several application servers, sharing the traffic. A content delivery network stores static files on servers close to users around the world.

<figure markdown="span">![Picture: N-tier: adding specialized layers. It shows: CDN; static files near users; Cache; Clients; Load balancer; App servers; Database; Search service](../../assets/fig/03-12.webp){ width=1280 height=661 loading=lazy }</figure>

A cache keeps frequently read data in fast memory, so the database does less work. And specialized services appear, like a search engine for the product catalog. Each new layer solves a specific problem, and each one adds cost, network hops, and new ways to fail. So we add a layer only when a requirement demands it.

Over the next six chapters, you will learn each of these building blocks in depth.

## Request lifecycle

### The request-response lifecycle { #s13 data-t=713 }

Let’s put it together and follow one request through its full life. First, the browser does what we learned in [Chapter 2](../ch02/index.md): a [DNS](../../glossary.md#dns){.term} lookup, then [TCP](../../glossary.md#tcp){.term} and TLS handshakes, usually reusing an open connection. Then it sends: get /products/42. The web server decrypts the request, reads the path, and decides where it goes.

<figure markdown="span">![Picture: The request-response lifecycle. It shows: GET /products/42; decrypt, parse, route; forward request; authenticate - validate; SELECT  FROM products WHERE id=42; row: Desk lamp, $25, stock 3; build JSON / HTML; 200 OK + body; response (compressed, encrypted); render the page](../../assets/fig/03-13.webp){ width=1280 height=568 loading=lazy }</figure>

Paths under products go to the application server, so it forwards the request. The application code runs. First, who is this user? Is the request well-formed? Never skip this step. Then it asks the database for product 42, and gets back a row: desk lamp, 25 dollars, three in stock.

The application turns that data into a response, either a JSON document for an app, or an HTML page for a browser, and returns it with status 200. The web server compresses and encrypts the response and sends it back, and the browser draws the page. On a healthy system, this whole journey takes tens to a few hundred milliseconds.

Every arrow on this diagram is a place where time is spent and something can fail, which is how engineers look at it when a page is slow.

### A tiny application server in Python { #s14 data-t=800 }

Here is that lifecycle in a tiny program, using only Python’s standard library. A dictionary called products stands in for the database. The Shop class handles get requests. It takes the last part of the path, so /products/42 becomes 42, and looks up the product. If it exists, the status is 200. If not, 404.

```{ .python }
from http.server import BaseHTTPRequestHandler, HTTPServer
import json, threading, urllib.request
PRODUCTS = {"42": {"name": "Desk lamp", "price": 25.0, "stock": 3}}
class Shop(BaseHTTPRequestHandler):
    def do_GET(self):
        pid = self.path.split("/")[-1]            # "/products/42" -> "42"
        product = PRODUCTS.get(pid)
        self.send_response(200 if product else 404)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(product or {"error": "not found"}).encode())
    def log_message(self, *args): pass            # keep output quiet
server = HTTPServer(("127.0.0.1", 8080), Shop)
threading.Thread(target=server.serve_forever, daemon=True).start()
print(urllib.request.urlopen("http://127.0.0.1:8080/products/42").read().decode())
try: urllib.request.urlopen("http://127.0.0.1:8080/products/7")
except Exception as e: print(e)
```

```{ .text .output title="Output" }
{"name": "Desk lamp", "price": 25.0, "stock": 3}
HTTP Error 404: Not Found
```

Then it sends a header saying the body is JSON, and writes the body. These two lines start the server on port 8080, listening in the background. Finally, we act as a client. Requesting product 42 returns the lamp as JSON. Requesting product seven returns the error 404, not found.

Real frameworks like FastAPI, Django, or Spring do the same thing with more features: routing, validation, security, and database access. But underneath, it is always this: read the request, do the work, write the response.

### Quick check

{{ask 3/2}}
