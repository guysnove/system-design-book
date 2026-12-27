---
title: "Worked example: the shop’s API"
description: "Chapter 5, lesson 6 of System Design: From Zero to Advanced."
chapter: 5
lesson: 6
---

# Worked example: the shop’s API

{{where}}

### The task { #s37 data-t=2305 }

This is the worked example of this chapter. We will design the REST API for the online shop from [Chapter 3](../ch03/index.md), step by step, and then run a small working version in Python.

<div class="slide sums"><p>Designing the REST API for an online shop</p><p class="soft">Resources → endpoints → examples → errors → protection → versioning</p></div>

### Step 1: Find the resources (nouns) { #s38 data-t=2321 }

Step one: find the resources. Read the requirements and underline the nouns. Users browse products. Each user has a cart, which contains cart items, and each item refers to a product with a quantity. Users place orders, and each order is paid by a payment. These six nouns become our resources. Notice we are not thinking about database tables yet.

<figure markdown="span">![The resources of the shop API. A user has one cart, and a cart contains cart items. Each cart item refers to a product. A user also has orders, and an order is paid by a payment.](../../assets/fig/05-38.webp){ width=1280 height=403 loading=lazy }</figure>

Resources describe what clients see, which may differ from how we store things inside.

### Step 2: Endpoints { #s39 data-t=2358 }

Step two: endpoints. Browsing products is a paginated `GET` on `/v1/products`, with optional filters. A single product has its own address. For the cart, notice a small trick: `/v1/cart`, with no ID. The server already knows the user from their token, so the user can only ever see their own cart.

<div class="slide"><table><thead><tr><th scope="col">Method + path</th><th scope="col">Purpose</th><th scope="col">Success</th></tr></thead><tbody><tr><td>GET /v1/products?category=&amp;cursor=</td><td>Browse products (paginated)</td><td>200</td></tr><tr><td>GET /v1/products/{id}</td><td>Product details</td><td>200 / 404</td></tr><tr><td>GET /v1/cart</td><td>View my cart</td><td>200</td></tr><tr><td>PUT /v1/cart/items/{product_id}</td><td>Set quantity of an item</td><td>200</td></tr><tr><td>DELETE /v1/cart/items/{product_id}</td><td>Remove an item</td><td>204</td></tr><tr><td>POST /v1/orders (Idempotency-Key)</td><td>Check out the cart</td><td>201 / 409</td></tr><tr><td>GET /v1/orders/{id}</td><td>Order status</td><td>200 / 403 / 404</td></tr></tbody></table></div>

Setting an item’s quantity uses `PUT`, because it is idempotent: setting quantity to 2, twice, still gives 2. Removing uses `DELETE`, returning 204. Checkout is a `POST` to `/v1/orders`, with an idempotency key, returning 201, or 409 if something is out of stock. And reading an order checks authorization: you get 403 if it is someone else’s order. Seven endpoints cover the whole shopping journey.

### Step 3: Request and response examples { #s40 data-t=2418 }

Step three: write real examples for every endpoint. Adding two lamps: a `PUT` to the cart item for product 42, with quantity 2. The response returns the whole updated cart, including the total, calculated by the server from database prices, never from anything the client sent. Checkout: a `POST` with an idempotency key, the chosen shipping address, and a saved payment method.

```{ .text title="Add 2 lamps to the cart" }
PUT /v1/cart/items/42
Authorization: Bearer eyJ…
{ "quantity": 2 }

← 200 OK  { "items": [ { "product_id": 42, "name": "Desk lamp", "quantity": 2, "unit_price": 25.00 } ], "total": 50.00 }
```

```{ .text title="Check out" }
POST /v1/orders
Idempotency-Key: 9b2e7c1a-…
{ "shipping_address_id": 3, "payment_method_id": "pm_77" }

← 201 Created  { "order_id": 7731, "status": "PAID", "total": 50.00 }
```

Notice there are no card numbers here. The card was saved earlier, directly with the payment provider. The response is 201 with the new order ID. Writing examples like these, before writing code, catches confusing designs early, and becomes the documentation.

### Step 4: The error cases { #s41 data-t=2468 }

Step four: list the error cases, each with a status and a stable error code. Invalid quantity: 400. Missing token: 401. Someone else’s order: 403. Unknown product: 404. Sold out during checkout: 409, so the app can show “Sorry, this item just sold out.” Too many requests: 429.

<div class="slide"><table><thead><tr><th scope="col">Situation</th><th scope="col">Status</th><th scope="col">Error code</th></tr></thead><tbody><tr><td>Quantity is 0 or not a number</td><td>400</td><td>INVALID_QUANTITY</td></tr><tr><td>Missing or expired token</td><td>401</td><td>UNAUTHENTICATED</td></tr><tr><td>Viewing someone else’s order</td><td>403</td><td>FORBIDDEN</td></tr><tr><td>Product doesn’t exist</td><td>404</td><td>PRODUCT_NOT_FOUND</td></tr><tr><td>Lamp sold out during checkout</td><td>409</td><td>OUT_OF_STOCK</td></tr><tr><td>More than 20 requests/s</td><td>429</td><td>RATE_LIMITED</td></tr><tr><td>Payment provider timed out</td><td>503</td><td>PAYMENT_UNAVAILABLE</td></tr></tbody></table></div>

And if the payment provider times out, 503, “service unavailable”, so the app knows it may retry later, safely, thanks to the idempotency key. With this table, the mobile team can build every error screen before the backend is finished.

### Step 5: A working slice in Python { #s42 data-t=2515 }

Step five: let’s implement a small slice of this API, using only Python’s standard library, to see the contract come alive. A dictionary stores orders. The `send` helper writes a status code, the JSON `Content-Type` header, and the JSON body. `POST` creates an order. It reads the JSON body, validates the quantity, and returns 400 if it is less than one.

```{ .python }
from http.server import BaseHTTPRequestHandler, HTTPServer
import json, threading, urllib.error, urllib.request

ORDERS, NEXT_ID = {}, [1]
class API(BaseHTTPRequestHandler):
    def send(self, status, body):
        self.send_response(status); self.send_header("Content-Type", "application/json")
        self.end_headers(); self.wfile.write(json.dumps(body).encode())
    def do_POST(self):                                   # POST /v1/orders -> create
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if data.get("quantity", 0) < 1:
            return self.send(400, {"error": "quantity must be at least 1"})
        oid = NEXT_ID[0]; NEXT_ID[0] += 1
        ORDERS[oid] = {"id": oid, "product_id": data["product_id"], "quantity": data["quantity"], "status": "CREATED"}
        self.send(201, ORDERS[oid])
    def do_GET(self):                                    # GET /v1/orders/{id} -> read
        oid = int(self.path.rsplit("/", 1)[1])
        if oid in ORDERS: self.send(200, ORDERS[oid])
        else: self.send(404, {"error": "order not found"})
    def log_message(self, *args): pass                   # keep output quiet

# start the server, and make a small helper that calls it
server = HTTPServer(("127.0.0.1", 8081), API)
threading.Thread(target=server.serve_forever, daemon=True).start()
def call(method, path, body=None):
    request = urllib.request.Request("http://127.0.0.1:8081" + path, method=method,
                                     data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(request) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())

print(call("POST", "/v1/orders", {"product_id": 42, "quantity": 1}))
print(call("POST", "/v1/orders", {"product_id": 42, "quantity": 0}))
print(call("GET", "/v1/orders/1"))
print(call("GET", "/v1/orders/9"))
```

```{ .text .output title="Output" }
(201, {'id': 1, 'product_id': 42, 'quantity': 1, 'status': 'CREATED'})
(400, {'error': 'quantity must be at least 1'})
(200, {'id': 1, 'product_id': 42, 'quantity': 1, 'status': 'CREATED'})
(404, {'error': 'order not found'})
```

Otherwise, it assigns a new ID, stores the order with status `CREATED`, and returns 201 with the order. `GET` reads the ID from the end of the path, and returns 200 with the order, or 404 with an error body. A small helper called `call` sends real HTTP requests to the running server.

Here are the actual results: a valid order is created with 201. Quantity 0 is rejected with 400. Order 1 is found. Order 9 is not found: 404. This is exactly the contract from our tables. A production version would add authentication, idempotency keys, a database, and a framework like FastAPI, which can also generate the OpenAPI documentation automatically.

### Step 6: Where the API lives { #s43 data-t=2602 }

Step six: put the API into the architecture. Apps call with bearer tokens, partners with API keys. Everything enters through the API gateway, which handles TLS, checks credentials, and applies a rate limit of 20 [requests per second](../../glossary.md#rps){.term} per user. Behind it, the shop application implements the version 1 endpoints, using the database.

<figure markdown="span">![The shop API from front to back. Web and mobile apps come with a user token, and partner shops with an API key. Both go through the API gateway, which handles TLS, checks and limits. Behind it is the shop application. It uses a database, exchanges calls with the payment provider, and puts OrderPaid events in a queue for receipt emails.](../../assets/fig/05-43.webp){ width=1280 height=540 loading=lazy }</figure>

The shop calls the payment provider synchronously during checkout, because it must know the result. It receives webhooks for slower payment types. And it publishes an “order paid” event to a queue, so receipt emails are sent asynchronously. Every arrow now has a clear contract, a style, and a reason.

### Step 6b: Checkout, end to end { #s44 data-t=2653 }

Let’s follow checkout through the whole design. The app sends the `POST` with its token and idempotency key. The gateway terminates TLS, verifies the token, checks the rate limit, and forwards the request, telling the shop application which user is calling. The shop checks that it has not already seen this idempotency key, reads the cart, and reserves stock.

<figure markdown="span">![One order through the whole API. The mobile app sends the order with a token and a key. The gateway checks the token and the limit, and forwards it for user 981. The shop app checks that the key is new, reads the cart and reserves stock. It charges 50 dollars at the payment provider, which approves. It puts OrderPaid in the queue, and 201 Created goes back to the app.](../../assets/fig/05-44.webp){ width=1280 height=568 loading=lazy }</figure>

It charges the payment provider, passing its own idempotency key, so a retry can never charge twice. It publishes an “order paid” event to the queue, without waiting for any email to be sent, and returns 201, which flows back through the gateway to the app.

Every concept from this chapter appears in this one request: REST, status codes, authentication, rate limiting, idempotency, synchronous and asynchronous calls.

### Step 7: A year later: evolving the API { #s45 data-t=2714 }

Step seven: a year later, the business wants multiple currencies. Prices must now include a currency. The non-breaking way: keep `price` as it is, and add a new `currency` field. Old app versions ignore the new field, and keep working. The API stays at version 1.

```{ .text title="New requirement" }
Support multiple currencies: prices must include a currency
```

```{ .text title="Non-breaking (stays /v1)" }
{ "price": 25.00, "currency": "USD" }      ← new field added; old apps ignore it
```

```{ .text title="Breaking (needs /v2)" }
{ "price": { "amount": 2500, "currency": "USD" } }   ← type changed: number → object
Run /v1 and /v2 together · announce v1 retirement date · watch v1 traffic fall to ~0
```

Suppose instead the team wants `price` to become an object, with an amount in cents and a currency. That changes the type of an existing field, a breaking change, so it needs version 2. Both versions run side by side, the retirement date for version 1 is announced, and the team watches version 1 traffic fall before turning it off.

Most of the time, a little creativity finds a non-breaking path, which is kinder to everyone.
