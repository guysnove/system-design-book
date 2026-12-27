---
title: "REST: resources, methods and status codes"
description: "Chapter 5, lesson 2 of System Design: From Zero to Advanced."
chapter: 5
lesson: 2
---

# REST: resources, methods and status codes

{{where}}

### REST: thinking in resources { #s9 data-t=507 }

The most common style for web APIs is called REST, short for Representational State Transfer, described by Roy Fielding in his doctoral dissertation in the year 2000. Its main ideas are simple. First, everything is a resource: a thing with an address. Product 42 lives at `/products/42`. Order 7731 lives at `/orders/7731`.

<div class="slide"><p class="intro">REST (Representational State Transfer) principles:</p><ol><li>Everything is a resource with an address: /products/42, /orders/7731</li><li>Use HTTP methods for the action: GET, POST, PUT, PATCH, DELETE</li><li>Stateless: each request carries everything needed</li><li>Responses say whether they can be cached</li><li>Uniform, predictable structure across the whole API</li></ol></div>

Addresses use nouns, not verbs. Second, the action comes from the HTTP method. We do not create an endpoint called `/createOrder`. We send a `POST` to `/orders`. Third, requests are [stateless](../../glossary.md#stateless){.term}, as in [Chapter 3](../ch03/index.md): each one carries everything the server needs, including who the caller is. Fourth, responses say whether they may be cached, and for how long.

And fifth, the whole API follows the same predictable structure, so once you learn one part, you can guess the rest. Many real APIs follow these ideas loosely rather than perfectly, and that is fine. Predictability is the real goal.

### HTTP methods { #s10 data-t=587 }

HTTP offers a small set of methods, also called verbs. `GET` reads a resource. It must never change anything. `POST` creates something new, like an order, or triggers an action. Each `POST` may create another new thing. `PUT` replaces a resource entirely with what you send. `PATCH` changes only some fields, like updating just your email address. And `DELETE` removes a resource.

<div class="slide wide"><table><thead><tr><th scope="col">Method</th><th scope="col">Meaning</th><th scope="col">Example</th><th scope="col">Safe?</th><th scope="col">Idempotent?</th></tr></thead><tbody><tr><td>GET</td><td>Read</td><td>GET /products/42</td><td>yes</td><td>yes</td></tr><tr><td>HEAD</td><td>Read headers only</td><td>HEAD /products/42</td><td>yes</td><td>yes</td></tr><tr><td>OPTIONS</td><td>Ask what is allowed</td><td>OPTIONS /products</td><td>yes</td><td>yes</td></tr><tr><td>POST</td><td>Create / trigger</td><td>POST /orders</td><td>no</td><td>no</td></tr><tr><td>PUT</td><td>Replace entirely</td><td>PUT /carts/9/items/42</td><td>no</td><td>yes</td></tr><tr><td>PATCH</td><td>Change some fields</td><td>PATCH /users/981</td><td>no</td><td>not always</td></tr><tr><td>DELETE</td><td>Remove</td><td>DELETE /carts/9/items/42</td><td>no</td><td>yes</td></tr></tbody></table></div>

Look at the last two columns, because they matter a lot for reliability. A safe method only reads, and does not ask the server to change anything. In this table, `GET` is the safe one you will use every day. HTTP defines three more safe methods: `HEAD`, which fetches only the headers; `OPTIONS`, which asks what is allowed; and `TRACE`, a testing tool that is usually switched off. An idempotent method has the same effect whether you send it once or five times. Deleting the same item twice leaves it deleted. Putting the same value twice leaves the same value.

But sending `POST` for an order twice creates two orders. This is why, when a network request times out, clients can safely retry a `GET`, a `PUT`, or a `DELETE`, but must be very careful with a `POST`. We will fix that problem in the next lesson with [idempotency](../../glossary.md#idempotency){.term} keys.

### PUT vs PATCH { #s11 data-t=661 }

`PUT` and `PATCH` are often confused, so let’s see the difference. A stored user has a name, an email, and a city. `PUT` means: replace the whole resource with exactly this. If the client sends only name and email, the city is gone, because it was not in the replacement. `PUT` is idempotent: sending the same body twice gives the same result.

```{ .text title="Stored user" }
{ "name": "Ada", "email": "ada@mail.example", "city": "Lagos" }
```

```{ .text title="PUT /v1/users/981 — replace the whole resource" }
body:   { "name": "Ada", "email": "ada@new.example" }
result: { "name": "Ada", "email": "ada@new.example" }      ← city is gone!
```

```{ .text title="PATCH /v1/users/981 — change only what you send" }
body:   { "email": "ada@new.example" }
result: { "name": "Ada", "email": "ada@new.example", "city": "Lagos" }
```

`PATCH` means: change only the fields I send. Sending just the new email leaves the name and city untouched. `PATCH` is what most edit screens actually want. Whether a `PATCH` is idempotent depends on the operation: “set the email to this value” is, but “add one to a counter” is not.

When designing, pick the method whose meaning matches what the client is really doing.

### Anatomy of a request and response { #s12 data-t=716 }

Let’s read a full request carefully. The first line has the method, `GET`, and the path, `/v1/products`. After the question mark come query parameters, which filter or shape the result: category lamps, sorted by price, at most 20 items. Then headers. The `Authorization` header proves who is calling. The `Accept` header says “please answer in JSON”.

```{ .text title="Request" }
GET /v1/products?category=lamps&sort=price&limit=20 HTTP/1.1
Host: api.shop.example
Authorization: Bearer eyJhbGciOi…
Accept: application/json
```

```{ .text title="Response" }
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: max-age=60

{ "items": [ { "id": 42, "name": "Desk lamp", "price": 25.00 } ], "next_cursor": "eyJpZCI6NDJ9" }
```

The response starts with the status, `200 OK`. The `Content-Type` header says the body is JSON. The `Cache-Control` header says this answer may be reused for 60 seconds. And the body contains the items, plus a `next_cursor`, which the client sends back to get the following page.

A simple rule of thumb: the path says which resource, query parameters filter it, headers carry information about the request itself, and the body carries the data.

### Headers worth knowing { #s13 data-t=777 }

Headers carry information about the request or response, rather than the data itself. Here are the ones worth knowing. `Content-Type` describes the format of the body. `Accept` tells the server which formats the client understands. `Authorization` carries credentials. `Idempotency-Key`, as we will see, makes retries safe.

<div class="slide"><table><thead><tr><th scope="col">Header</th><th scope="col">Direction</th><th scope="col">What it says</th></tr></thead><tbody><tr><td>Content-Type</td><td>both</td><td>Format of the body, e.g. application/json</td></tr><tr><td>Accept</td><td>request</td><td>Formats the client can read</td></tr><tr><td>Authorization</td><td>request</td><td>Credentials, e.g. Bearer &lt;token&gt;</td></tr><tr><td>Idempotency-Key</td><td>request</td><td>Unique key so retries don’t repeat actions</td></tr><tr><td>Cache-Control</td><td>response</td><td>Whether and how long the response may be reused</td></tr><tr><td>ETag</td><td>response</td><td>A fingerprint of this version of the resource</td></tr><tr><td>Retry-After</td><td>response</td><td>How long to wait before trying again (429, 503)</td></tr><tr><td>X-Request-ID</td><td>both</td><td>Correlates a request across logs and services</td></tr></tbody></table></div>

On the response side, `Cache-Control` says whether and for how long the response may be reused. `ETag` is a fingerprint of the resource’s current version, which enables a clever trick we will see next. `Retry-After` tells a client how long to wait after a 429 or 503.

And a request ID travels with the request through every service, so engineers can follow one request across many logs. Names that start with `X-` were a convention for custom headers, and you will still see them often.

### Conditional requests: “has it changed?” { #s14 data-t=840 }

Here is a neat HTTP feature that saves [bandwidth](../../glossary.md#bandwidth){.term} and time. The first time an app requests product 42, the response includes an ETag, say v7, a fingerprint of this version. The app stores both the product and the fingerprint. Next time, the app asks: “Give me product 42, if it does not match v7.”

<figure markdown="span">![Asking again without downloading again. The mobile app asks for product 42. The API sends the full product, 8 KB, with the tag v7, and the app stores both. Later the app asks again and says it has v7. The API sees that v7 is still current, and answers 304 Not Modified with almost no data. The app uses its stored copy.](../../assets/fig/05-14.webp){ width=1280 height=502 loading=lazy }</figure>

If nothing changed, the server replies 304, “not modified”, with no body at all. The app reuses its stored copy. Instead of 8 kilobytes, almost nothing crosses the network. ETags can also prevent lost updates: a client can say “update this only if it is still version v7”, and get an error if someone else changed it first. That is optimistic concurrency, which we study in [Chapter 14](../ch14/index.md).

### Status codes you must know { #s15 data-t=899 }

Status codes tell the client what happened, in a way programs can act on. They come in families. Codes that start with 2 mean success: 200, “OK”; 201, “created”, after a `POST`; 204, “no content”, often after a `DELETE`. Codes that start with 4 mean the client made a mistake, so retrying the same request will not help.

<div class="slide"><table><thead><tr><th scope="col">Code</th><th scope="col">Name</th><th scope="col">Use it when…</th></tr></thead><tbody><tr><td>200</td><td>OK</td><td>Request succeeded (reads, updates)</td></tr><tr><td>201</td><td>Created</td><td>A new resource was created (POST)</td></tr><tr><td>204</td><td>No Content</td><td>Succeeded, nothing to return (DELETE)</td></tr><tr><td>400</td><td>Bad Request</td><td>The client sent invalid data</td></tr><tr><td>401</td><td>Unauthorized</td><td>Who are you? Missing or invalid credentials</td></tr><tr><td>403</td><td>Forbidden</td><td>We know who you are — you may not do this</td></tr><tr><td>404</td><td>Not Found</td><td>No such resource</td></tr><tr><td>409</td><td>Conflict</td><td>Clashes with current state (e.g. out of stock)</td></tr><tr><td>429</td><td>Too Many Requests</td><td>Rate limit exceeded — slow down</td></tr><tr><td>500 / 503</td><td>Server Error / Unavailable</td><td>Our fault — client may retry later</td></tr></tbody></table></div>

400, “bad request”, means invalid data. 401 means: we do not know who you are. 403 means: we know who you are, and you are not allowed. People mix those two up constantly. 404 means “not found”. 409 means a conflict with the current state, like buying something out of stock. 429, “too many requests”, means you hit a rate limit. Slow down.

And codes that start with 5 mean the server failed. That is our fault, and a client may retry later. Choosing the right code matters, because client code makes decisions based on it: show an error, ask the user to log in, or wait and retry.

### Quick check

{{ask 5/2}}
