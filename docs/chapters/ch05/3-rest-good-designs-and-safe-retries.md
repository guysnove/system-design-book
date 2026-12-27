---
title: "REST: good designs and safe retries"
description: "Chapter 5, lesson 3 of System Design: From Zero to Advanced."
chapter: 5
lesson: 3
---

# REST: good designs and safe retries

{{where}}

### Good error responses { #s16 data-t=972 }

Errors deserve design attention. Here is a bad error response. The status says 200, “OK”, while the body says it failed, with a useless message. Any program checking the status code will think the request succeeded. A good error response uses the correct status code, here 409, “conflict”.

```{ .text title="Bad" }
HTTP/1.1 200 OK
{ "success": false, "msg": "error" }
```

```{ .text title="Good" }
HTTP/1.1 409 Conflict
{
  "error": {
    "code": "OUT_OF_STOCK",
    "message": "Only 0 left of product 42.",
    "request_id": "req_8f3a2c"
  }
}
```

The body has a stable, machine-readable code, `OUT_OF_STOCK`, that client programs can check. A human-readable message for developers. And a request ID, which appears in the server’s logs, so when a customer reports a problem, engineers can find exactly what happened. Use the same error shape everywhere in the API. Consistency is a feature.

### Designing REST URLs { #s17 data-t=1023 }

Let’s practice good REST design with some before and after examples. Do not put verbs in paths, like `/createOrder`. Use `POST /orders`. Do not hide the resource ID in a query, like `/getProduct?id=42`. Give it its own path: `/products/42`. Never use `GET` to change data, like `GET /orders/delete/7`.

<div class="slide"><table><thead><tr><th scope="col">Avoid</th><th scope="col">Prefer</th><th scope="col">Why</th></tr></thead><tbody><tr><td>POST /createOrder</td><td>POST /orders</td><td>Method is the verb; path is the noun</td></tr><tr><td>GET /getProduct?id=42</td><td>GET /products/42</td><td>Resource has its own address</td></tr><tr><td>GET /orders/delete/7</td><td>DELETE /orders/7</td><td>GET must never change data</td></tr><tr><td>GET /order_items_for_order/7</td><td>GET /orders/7/items</td><td>Nesting shows ownership</td></tr><tr><td>GET /products (returns 2M items)</td><td>GET /products?limit=20&amp;cursor=…</td><td>Always paginate lists</td></tr></tbody></table></div>

Browsers, caches, and search engine crawlers assume that `GET` is safe, and may call them automatically. Imagine a crawler deleting every order on your site. Use nesting to show ownership: the items of order 7 live at `/orders/7/items`. And always paginate lists. A request that returns 2 million products will be slow, expensive, and may crash the client.

Return a page of results, and a way to ask for the next one.

### When an operation isn’t a simple noun { #s18 data-t=1089 }

Some operations do not fit neatly into create, read, update, delete. Take canceling an order. One option is a `PATCH` that sets the status to `CANCELLED`. It looks clean, but canceling is not just changing a field: it may trigger a refund, return stock, and send an email.

<div class="slide sides"><div><b>Change a status field</b><small>PATCH /v1/orders/7731</small><ul><li>{ “status”: “CANCELLED” }</li><li>Fine for simple state changes</li><li>But who checks refunds, stock, emails?</li></ul></div><div><b>An action sub-resource</b><small>POST /v1/orders/7731/cancel</small><ul><li>Clear intent: ‘cancel this order’</li><li>Server runs the whole business process</li><li>Common in real APIs (payments, orders)</li></ul></div></div>

Many real APIs, including well-known payment APIs, use an action sub-resource instead: `POST /orders/7731/cancel`. The intent is unmistakable, and the server runs the whole business process, checking whether cancellation is still allowed. Purists may debate it, but clarity beats purity. Use plain resources for plain data, and explicit actions for business processes.

### Filtering, sorting, and choosing fields { #s19 data-t=1144 }

Lists need conventions for filtering and sorting, and a good API uses the same ones everywhere. Filters are query parameters named after fields: the category is lamps, the maximum price is 50, and the item is in stock. Sorting often uses a `sort` parameter, with a minus sign meaning descending order, so `-price` means most expensive first. Free text search often uses a parameter called `q`.

```{ .text title="Filter" }
GET /v1/products?category=lamps&max_price=50&in_stock=true
```

```{ .text title="Sort" }
GET /v1/products?sort=-price          ← minus sign = descending
```

```{ .text title="Search" }
GET /v1/products?q=desk+lamp
```

```{ .text title="Choose fields (smaller responses)" }
GET /v1/products/42?fields=id,name,price
```

And some APIs let clients choose which fields to return, to keep responses small, a lighter version of what GraphQL does. None of these is an official standard, which is exactly why consistency within your own API matters so much.

Remember also that every filter must be backed by an efficient database query, often with an index, or a popular filter can quietly overload the database.

### Pagination: offset vs cursor { #s20 data-t=1205 }

There are two common ways to paginate. Offset pagination says: “Skip 40 items, then give me 20.” It is simple, and lets users jump straight to page 50. But on huge tables, the database still has to step over all the skipped rows, which gets slow.

<div class="slide sides"><div><b>Offset pagination</b><small>?limit=20&amp;offset=40</small><ul><li>Simple: ‘skip 40, give me 20’</li><li>Can jump to page 50 directly</li><li>Slow on huge tables (database still counts skipped rows)</li><li>New items shift pages → duplicates or gaps</li></ul></div><div><b>Cursor pagination</b><small>?limit=20&amp;cursor=eyJpZCIGNDJ9</small><ul><li>Cursor = ‘continue after item 42’</li><li>Fast at any depth (uses an index)</li><li>Stable while new items arrive</li><li>Can’t jump to an arbitrary page</li></ul></div></div>

And if new items arrive while you are paging, items shift between pages, so you can see duplicates or miss some. Cursor pagination says: “Give me the 20 items after this one.” The cursor is an opaque token, usually encoding the last item’s ID or timestamp.

The database can jump straight to that position using an index, so it is fast at any depth, and stable while new items arrive. The trade-off is that you cannot jump to an arbitrary page. Feeds and chat histories almost always use cursors. Our messaging app will too.

### Making POST safe to retry: idempotency keys { #s21 data-t=1267 }

Here is the fix for retrying a `POST`, used by many payment APIs. The client generates a unique random value, called an idempotency key, and sends it in a header with the `POST`. The server creates the order, and remembers the key alongside it. Suppose the reply is lost on the way back. The app times out.

<figure markdown="span">![A safe retry. The mobile app sends an order with a key, 5f1c. The order API creates order 7731 and remembers the key, but its reply gets lost. The app waits too long and sends the order again with the same key. The API finds the key and answers with the same order 7731, not a new one.](../../assets/fig/05-21.webp){ width=1280 height=496 loading=lazy }</figure>

The app retries, with the same key. The server sees it already processed that key, and instead of creating a second order, returns the original result. Now the `POST` behaves idempotently: sending it twice has the same effect as sending it once. This one technique prevents double orders and double charges, and it is a requirement in any API that moves money. [Chapter 9](../ch09/index.md) generalizes it.

{{simulation}}

### Quick check

{{ask 5/3}}
