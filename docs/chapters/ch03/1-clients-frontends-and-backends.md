---
title: "Clients, frontends and backends"
description: "Chapter 3, lesson 1 of System Design: From Zero to Advanced."
chapter: 3
lesson: 1
---

# Clients, frontends and backends

{{where}}

### Clients and servers: a quick recap { #s3 data-t=100 }

A quick recap from the last two chapters. A client starts a conversation by sending a request. A server waits, listens, and sends back a response. One server answers many clients. And remember, these are roles, not kinds of machine. When our server asks the database for data, it is acting as the database’s client.

<figure markdown="span">![A browser and a mobile app send requests to a server, and the server sends a query to the database. So client and server are roles, not machines: here the server is itself the client of the database.](../../assets/fig/03-03.webp){ width=1280 height=419 loading=lazy }</figure>

This pattern, where one side requests and the other responds, is called the client-server model, and nearly every application you use is built on it. This chapter’s question is not whether to use it, but how to arrange the pieces on the server side.

### Frontend vs backend { #s4 data-t=143 }

Software people split an application into two halves. The frontend is everything the user sees and touches: screens, buttons, forms. It runs on the user’s device, in a browser or as a mobile app. The backend is everything that happens behind the scenes, on servers the company controls: business rules, data storage, sending emails, charging cards. Here is the crucial security idea.

<div class="slide sides"><div><b>Frontend</b><small>What the user sees and touches</small><ul><li>Runs on the user’s device</li><li>Screens, buttons, forms</li><li>HTML, CSS, JavaScript · iOS · Android</li><li>Untrusted: users can modify it</li></ul></div><div><b>Backend</b><small>What happens behind the scenes</small><ul><li>Runs on servers you control</li><li>Business rules, data, payments</li><li>Python, Java, Go, Node.js…</li><li>Trusted: the source of truth</li></ul></div></div>

The frontend runs on a device you do not control. A user can open their browser’s developer tools and change anything: the price, the stock count, the user ID. So the frontend can never be trusted with important decisions. It can check that a form looks valid, to be helpful.

But the backend must check everything again, because the backend is the source of truth. A shop that lets the browser decide the price will, sooner or later, sell a lamp for one cent.

### Where is the page built? { #s5 data-t=208 }

There is a design choice hidden inside the frontend: where is the page actually built? In server-side rendering, the server takes an HTML template, fills in the data, like the lamp’s name and price, and sends a finished page. The first view appears quickly, and search engines can read it easily. In client-side rendering, the server first sends a JavaScript application.

<div class="slide sides"><div><b>Server-side rendering</b><small>Server sends a finished page</small><ul><li>Server fills an HTML template with data</li><li>Fast first view, good for search engines</li><li>Every click can mean a new page from the server</li></ul></div><div><b>Client-side rendering</b><small>Server sends data; browser builds the page</small><ul><li>JavaScript app downloads once</li><li>Then fetches JSON from an API</li><li>Smooth, app-like feel; heavier first load</li></ul></div><div><b>Native mobile app</b><small>Installed on the phone</small><ul><li>Screens built into the app</li><li>Talks to the same JSON API</li><li>Updates need an app-store release</li></ul></div></div>

That application then asks the server only for data, as JSON, and builds the page inside the browser. After the first load, moving between screens feels smooth, like an app. The cost is a heavier first download. A native mobile app is the extreme case: the screens are built into the installed app, and it only ever asks the server for data.

Here is the useful insight for system design: if the backend exposes a clean JSON API, the same backend can serve the website, the iPhone app, and the Android app. Many modern systems mix approaches, rendering the first page on the server and the rest in the browser.

### An analogy: the bank { #s6 data-t=284 }

An everyday picture helps. Think of a bank. The customer talks to a teller at a window. That window is the frontend: friendly, visible, and limited. Behind the teller is the back office, which applies the rules: Is there enough money? Is this person who they claim to be? And behind that is the vault and the ledgers, where the money and the records actually live.

<figure markdown="span">![A bank as three parts. The customer talks to the teller window, which is the frontend. The teller passes work to the back office, which has the rules and approvals. Only the back office reaches the vault and ledgers. Customers never walk into the vault.](../../assets/fig/03-06.webp){ width=1280 height=409 loading=lazy }</figure>

The key rule: customers never walk into the vault. Every request goes through the window and the back office. This is exactly the idea behind three-tier architecture, which we will meet in a moment. Where does the analogy break? A bank has a few windows. A web application may handle thousands of requests per second, and can add more windows in seconds.

### Web servers vs application servers { #s7 data-t=338 }

Inside the backend, there are often two different kinds of server program. A web server, such as Nginx or Apache, is specialized software that is extremely good at handling HTTP connections: accepting thousands of them, handling [TLS](../../glossary.md#tls){.term} encryption, and sending files quickly.

<figure markdown="span">![A browser sends HTTPS requests to a web server such as Nginx. Paths that start with /static/ go to stored files: images, CSS and JavaScript. Paths that start with /api/ go to the application server with your code, which uses SQL to read the database.](../../assets/fig/03-07.webp){ width=1280 height=415 loading=lazy }</figure>

Many requests are for static files, things that are the same for every user, like images, style sheets, and JavaScript files. The web server sends those directly from disk, without running any of your code. Requests that need real work, like “show my cart”, are passed on to an application server.

That is where your own code runs: the business logic written in Python, Java, Go, or JavaScript. It talks to the database and builds a dynamic response, different for each user. When a web server forwards requests to other servers like this, it is acting as a reverse proxy.

Splitting the roles is useful: the web server shields your code from slow or malicious connections, and each part can be tuned for its own job. In small projects, both roles often live in one program. In [Chapter 8](../ch08/index.md), the reverse proxy grows into a load balancer.

### How many requests can one app server handle? { #s8 data-t=424 }

How many requests can one application server handle? To answer, we need to know how it works inside. An application server usually runs several workers, which are processes or threads, and each worker handles one request at a time. Some frameworks use a different, asynchronous style, but the principle is similar.

<div class="slide sums"><p class="soft">An app server runs several workers (processes or threads)</p><p class="soft">Each worker handles one request at a time</p><p>Say: 8 workers · each request takes 100 ms of work</p><p>One worker: 1 s ÷ 0.1 s = 10 requests per second</p><p class="key">8 workers × 10 = 80 requests per second per server</p><p class="soft">Requests that arrive while all workers are busy wait in a queue</p><p class="soft">Make requests faster or add servers → more capacity</p></div>

Suppose a server runs eight workers, and each request needs 100 milliseconds of work. One worker can finish ten requests per second. Eight workers can finish about 80 requests per second. That is this server’s capacity. If requests arrive faster than that, they wait in a queue, and the waiting time grows quickly, which is the queuing delay from [Chapter 2](../ch02/index.md).

So there are two ways to get more capacity: make each request faster, for example with better database queries or caching, or add more servers. You will use exactly this kind of calculation in the next chapter.

### Quick check

{{ask 3/1}}
