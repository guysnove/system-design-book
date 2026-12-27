---
title: "Protecting and changing APIs"
description: "Chapter 5, lesson 5 of System Design: From Zero to Advanced."
chapter: 5
lesson: 5
---

# Protecting and changing APIs

{{where}}

## Protecting APIs

### The API gateway { #s29 data-t=1804 }

As a backend grows into several services, clients should not need to know about each one. An [API gateway](../../glossary.md#api-gateway){.term} is a single front door for all API traffic. Its first job is routing. A request for `/products` goes to the catalog service. A request for `/orders` goes to the order service. Clients see one API, even though several services sit behind it.

<figure markdown="span">![Mobile apps, a web app and partners all enter through one API gateway. It sends /products to the catalog service, /orders to the orders service and /users to the users service. The gateway also checks who is calling, limits the number of requests, and handles TLS, logs and metrics in one place.](../../assets/fig/05-29.webp){ width=1280 height=479 loading=lazy }</figure>

Because every request passes through it, the gateway is the natural place for common jobs: checking authentication once, enforcing rate limits, handling [TLS](../../glossary.md#tls){.term}, and recording logs and metrics. Each service can then focus on its business logic.

The trade-offs: the gateway is an extra network hop, adding a little [latency](../../glossary.md#latency){.term}, and since everything passes through it, it must be highly available, or it becomes a single point of failure. Products like Kong, cloud API gateway services, and Envoy-based gateways all play this role.

### Backend for frontend (BFF) { #s30 data-t=1875 }

A related pattern deserves a name: backend for frontend, or BFF. Different clients have different needs. A phone on a slow network wants small responses and few round trips. A desktop web page wants rich data, like reviews, in one go.

<figure markdown="span">![Two gateways, one for each kind of app. The mobile app uses a mobile backend with small answers, which calls the catalog and orders services. The web app uses a web backend for rich pages, which calls catalog, orders and reviews.](../../assets/fig/05-30.webp){ width=1280 height=549 loading=lazy }</figure>

So instead of one general API, each kind of client gets its own thin backend layer, owned by the team that builds that client. The mobile BFF calls the catalog and order services, and combines the results into exactly what one phone screen needs, in one round trip. The web BFF does the same for web pages.

It solves the same problem as GraphQL, in a different way. The cost is more code to maintain, so it is worth it mainly when clients really differ.

### Rate limiting: the token bucket { #s31 data-t=1932 }

Rate limiting protects an API from being overwhelmed, whether by a buggy client stuck in a loop, a bot, or an attack. The most popular algorithm is the token bucket. Imagine each client has a bucket that holds up to 20 tokens, and ten new tokens drip in every second. Every request takes one token.

<figure markdown="span">![A token bucket. It holds up to 20 tokens and gets 10 new ones every second. Each client request takes one token and is allowed. If the bucket is empty, the request gets 429 Too Many Requests, with a header that says when to try again. So the average is 10 per second, with short bursts of up to 20.](../../assets/fig/05-31.webp){ width=1280 height=419 loading=lazy }</figure>

If a token is available, the request is allowed. So a client can make a quick burst of up to 20 requests, but on average, only ten per second. If the bucket is empty, the request is rejected immediately with status 429, “too many requests”, and usually a `Retry-After` header saying when to try again.

Limits can be set per user, per API key, or per [IP address](../../glossary.md#ip-address){.term}, and paid plans often get bigger buckets. When there are many gateway servers, the counts must be shared, usually in a fast store like Redis, a design we will build in [Chapter 26](../ch26/index.md).

### Authentication vs authorization { #s32 data-t=2001 }

Two security words sound alike and mean different things. Authentication answers: who are you? The API checks a credential, a password at login, then usually a token or an API key on each request. If it fails, the answer is 401. Authorization answers: what are you allowed to do? Even after we know this is user 981, may they view order 7731? Only if it is their order, or they are a support agent.

<div class="slide sides"><div><b>Authentication (AuthN)</b><small>WHO are you?</small><ul><li>Check a password, token, or API key</li><li>Result: ‘this is user 981’</li><li>Failure → 401 Unauthorized</li></ul></div><div><b>Authorization (AuthZ)</b><small>WHAT may you do?</small><ul><li>Check permissions for this action</li><li>‘User 981 may view order 7731?’</li><li>Failure → 403 Forbidden</li></ul></div></div>

If not, 403. A very common and serious bug is checking authentication but forgetting authorization. The API confirms that you are logged in, then happily returns any order whose number you type. Attackers simply try order numbers one by one. The rule: every request that touches a resource must check that this caller is allowed to touch this particular resource.

### How API callers prove who they are { #s33 data-t=2065 }

How do callers prove who they are? API keys are long secret strings, given to a partner’s server. They are simple, but they must stay secret, so never put one inside a mobile app, where anyone can extract it. Websites usually use session cookies, which we met in [Chapter 3](../ch03/index.md).

<div class="slide"><table><thead><tr><th scope="col">Method</th><th scope="col">Typical use</th><th scope="col">Note</th></tr></thead><tbody><tr><td>API key</td><td>Server-to-server, partners</td><td>A secret string; never put it in a mobile app</td></tr><tr><td>Session cookie</td><td>Websites after login</td><td>Browser sends it automatically</td></tr><tr><td>Bearer token (e.g. JWT)</td><td>Mobile apps, SPAs, services</td><td>Short-lived; sent in the Authorization header</td></tr><tr><td>OAuth 2.0</td><td>‘Log in with…’, third-party access</td><td>User grants limited access without sharing a password</td></tr></tbody></table></div>

Mobile apps and single-page web apps typically send a bearer token in the `Authorization` header, often a signed format called JWT, and tokens are kept short-lived, so a stolen one soon expires.

And OAuth 2.0 is the standard behind buttons like “Log in with Google”, and behind letting one app access another app’s data on your behalf, without ever giving it your password. [Chapter 19](../ch19/index.md) covers these in depth. For now, remember: always HTTPS, never secrets in URLs, and the shortest practical lifetime for every credential.

### Least privilege: scopes { #s34 data-t=2130 }

Credentials should carry only the permissions they need. This principle is called least privilege. A common way to express it is with scopes attached to a key or token. A partner selling our products needs to read the catalog, nothing else, so its key has only the scope for reading products. The warehouse system can read orders and update inventory.

```{ .text title="Partner key — read-only catalog" }
scopes: products:read
```

```{ .text title="Warehouse system" }
scopes: orders:read  inventory:write
```

```{ .text title="Request outside its scope" }
POST /v1/orders  with partner key
← 403 Forbidden  { "error": { "code": "INSUFFICIENT_SCOPE" } }
```

If the partner’s key is ever used to create an order, the API refuses with 403, “insufficient scope”. Now, if that key is stolen, the damage is limited to reading the public catalog. Always ask: if this credential leaked tomorrow, what could an attacker do? Then shrink the answer.

## Evolving APIs

### API versioning { #s35 data-t=2178 }

APIs must change over time, but clients cannot all update at once. Old versions of a mobile app stay installed on some phones for years. So we must know which changes are safe. Adding is generally safe: a new endpoint, a new optional request field, a new response field. Well-written clients ignore fields they do not understand.

<div class="slide sides"><div><b>Non-breaking changes ✓</b><small>Old clients keep working</small><ul><li>Add a new endpoint</li><li>Add an optional field to a request</li><li>Add a new field to a response</li></ul></div><div><b>Breaking changes ✗</b><small>Old clients fail</small><ul><li>Remove or rename a field</li><li>Change a field’s type or meaning</li><li>Make an optional field required</li><li>Change a status code or URL</li></ul></div><div><b>How to version</b><small>Common approaches</small><ul><li>In the path: /v1/orders → /v2/orders</li><li>In a header: API-Version: 2026-11-01</li><li>Run old and new side by side, then retire v1</li></ul></div></div>

Removing or renaming a field, changing its type or meaning, or making an optional field required, are breaking changes. Old clients will crash or misbehave. When a breaking change is truly needed, we create a new version. The most common way is in the path: `/v1` becomes `/v2`. Some APIs use a header with a version name or date instead.

Both versions run side by side, while clients migrate, and the old one is retired only after announcing a deprecation date, and checking traffic until it is near zero. That is why our shop’s URLs start with `/v1` from day one: it costs nothing, and leaves room to grow.

### Retiring an old version gracefully { #s36 data-t=2255 }

Eventually, old versions must be retired, because running two versions forever costs effort. A respectful process starts with an early announcement and a firm date, often 6 to 12 months ahead. Responses from the old version can carry `Deprecation` and `Sunset` headers, warning any developer who looks at the traffic. Measure who still calls the old version, and contact them directly.

<div class="slide"><p class="intro">A respectful deprecation process:</p><ol><li>Announce early, with a firm retirement date (often 6-12 months)</li><li>Mark responses: Deprecation and Sunset headers, plus docs</li><li>Measure who still calls v1 — contact them directly</li><li>Shut down only when traffic is near zero — with a fallback plan</li></ol></div>

And switch it off only when traffic is near zero, ideally first with a short, temporary shutdown to flush out anyone who missed every message. Breaking a partner’s integration without warning damages trust far more than the cost of running an old endpoint a little longer.

### Quick check

{{ask 5/5}}
