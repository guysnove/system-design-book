---
title: "How load balancing works"
description: "Chapter 8, lesson 2 of System Design: From Zero to Advanced."
chapter: 8
lesson: 2
---

# How load balancing works

{{where}}

## How it works

### Layer 4 vs Layer 7 load balancing { #s8 data-t=412 }

Load balancers work at one of two layers, using the layer model from [Chapter 2](../ch02/index.md). A layer four load balancer works at the transport layer. It looks only at [IP addresses](../../glossary.md#ip-address){.term} and ports, and forwards whole [TCP](../../glossary.md#tcp){.term} or [UDP](../../glossary.md#udp){.term} connections to a backend, without reading what is inside.

<div class="slide sides"><div><b>Layer 4 (transport)</b><small>Looks at IP addresses and ports</small><ul><li>Forwards TCP/UDP connections</li><li>Doesn’t read the HTTP request</li><li>Extremely fast, very high throughput</li><li>Any protocol: databases, games, MQTT</li></ul></div><div><b>Layer 7 (application)</b><small>Reads the HTTP request</small><ul><li>Routes by path, host, header, cookie</li><li>/api → API servers, /images → image servers</li><li>Can terminate TLS, retry, rewrite, cache</li><li>More work per request; HTTP-aware</li></ul></div></div>

That makes it extremely fast, and it works for any protocol, including databases and game traffic. A layer seven load balancer works at the application layer. It actually reads each HTTP request: the path, the host name, headers, and cookies. So it can make smart decisions: send requests for `/api` to the API servers, and requests for `/images` to the image servers.

It can also terminate [TLS](../../glossary.md#tls){.term}, retry failed requests on another server, and add headers. The [trade-off](../../glossary.md#tradeoff){.term} is more work per request. Many large systems use both: a layer four tier at the very front for raw speed, and layer seven behind it for smart routing.

### Layer 7 routing in practice { #s9 data-t=486 }

Here is layer seven routing in practice. One load balancer receives everything. Requests for the main website go to the web pool. Requests for the API host go to the API pool, and image paths go to the image pool. Each pool can be scaled independently, sized for its own load.

<figure markdown="span">![A layer 7 load balancer reads the host name and the path of each request. Requests for shop.example go to the web servers, paths that start with /v1/ go to the API servers, and paths that start with /images/ go to the image storage.](../../assets/fig/08-09.webp){ width=1280 height=628 loading=lazy }</figure>

This is also how a gradual migration works: route one path, say `/v1/search`, to a brand new service, while everything else still goes to the old one. We will use that trick again for microservices in [Chapter 12](../ch12/index.md).

### Reverse proxies { #s10 data-t=527 }

We met reverse proxies in [Chapter 3](../ch03/index.md). A reverse proxy receives requests on behalf of servers. It is called reverse because an ordinary proxy acts on behalf of clients, while this one acts on behalf of servers. It terminates TLS, so certificates live in one place.

<figure markdown="span">![Clients connect over HTTPS to a reverse proxy, such as Nginx, HAProxy or Envoy. The proxy sends plain HTTP to the app servers in a private network. It keeps the certificates in one place, compresses, caches, and hides the servers behind it.](../../assets/fig/08-10.webp){ width=1280 height=346 loading=lazy }</figure>

It compresses responses, can cache them, and absorbs slow clients on poor mobile connections, so application workers are not tied up waiting. It also hides the servers: clients never learn their addresses, and attacks hit the proxy first. A layer seven load balancer is simply a reverse proxy with several backends and a policy for choosing between them.

Popular software for this includes Nginx, HAProxy, and Envoy, and every cloud provider offers managed load balancers that do the same jobs without you running the software.

### Where can load balancing happen? { #s11 data-t=591 }

So far, a dedicated load balancer sits between clients and servers. Clients only know its address, and it is the central place for TLS, limits, and logs. The cost is an extra network hop, and the need to make the load balancer itself redundant. Inside a company’s own systems, there is another option: client-side load balancing.

<div class="slide sides"><div><b>Dedicated load balancer</b><small>A separate box or managed service</small><ul><li>Clients only know one address</li><li>Central place for TLS, limits, logs</li><li>One more hop; must itself be redundant</li></ul></div><div><b>Client-side load balancing</b><small>The caller chooses</small><ul><li>Client gets the list of servers (service discovery)</li><li>Picks one itself — no extra hop</li><li>Common between internal services; ‘service mesh’ sidecars</li></ul></div></div>

The calling service fetches the current list of healthy servers from a service registry, which we will meet as service discovery in [Chapter 10](../ch10/index.md), and picks one itself. No extra hop. Many organizations run a small helper process next to each service, called a sidecar, that does this automatically, an approach called a service mesh.

Public traffic almost always enters through a dedicated load balancer, while internal traffic may use either approach.

## Algorithms

### Round robin { #s12 data-t=651 }

Now, how does the load balancer choose a server? The simplest algorithm is round robin: take turns. Request one goes to server one, request two to server two, request three to server three, then back to server one. It needs no information about the servers, and spreads requests evenly by count.

<figure markdown="span">![Round robin. The load balancer sends requests in turn: 1, 4 and 7 to server 1; 2, 5 and 8 to server 2; 3, 6 and 9 to server 3.](../../assets/fig/08-12.webp){ width=1262 height=716 loading=lazy }</figure>

Round robin works well when every request costs about the same, and every server is the same size. Its weakness is that it ignores how busy each server actually is. If one request is a slow report that takes ten seconds, the server handling it keeps receiving its full share of new requests anyway, and those queue up behind the slow one.

### Least connections { #s13 data-t=701 }

Least connections is smarter. The load balancer tracks how many requests each server is currently handling, and sends each new request to the server with the fewest. Server one has seven open requests, server two has two, server three has five, so the next request goes to server two.

<figure markdown="span">![Least connections. Server 1 has 7 open requests, server 2 has 2, and server 3 has 5. The load balancer sends the next request to server 2, the least busy one.](../../assets/fig/08-13.webp){ width=1262 height=716 loading=lazy }</figure>

A server stuck with slow requests automatically receives fewer new ones, because its count stays high. This adapts to uneven request costs without any configuration. A related algorithm, least response time, also considers how quickly each server has been answering.

The cost is small: the load balancer must keep counts, which is easy for one load balancer but approximate when several load balancers share the same servers.

### The power of two random choices { #s14 data-t=756 }

Least connections needs an accurate, up-to-date count for every server, which becomes awkward when many independent load balancers share hundreds of servers, each with a slightly different view. A surprisingly effective alternative is called the power of two random choices. Pick two servers at random, and send the request to whichever of the two is less busy.

<figure markdown="span">![Four servers with 6, 2, 4 and 5 open requests. The load balancer picks two at random, here servers 2 and 4, compares them, and sends the request to server 2, the less busy one.](../../assets/fig/08-14.webp){ width=1156 height=786 loading=lazy }</figure>

Here, servers two and four were picked, and server two, with fewer requests, wins. Research has shown that this simple rule spreads load dramatically better than picking one server at random, and comes close to checking every server, while needing far less coordination. Nginx, for example, offers it as an option.

It is a lovely example of a small idea from theory making a big difference in practice.

### Simulating round robin vs least connections { #s15 data-t=812 }

Let’s test this claim with a small simulation, written in Python. Three servers, each with two workers. About 55 requests arrive per second. 95% of requests are fast, 50 milliseconds, and 5% are slow, half a second, like a heavy report.

```{ .python }
import random
def simulate(policy, n=50_000, servers=3, workers=2, rate=55, seed=7):
    random.seed(seed)
    slots = [[0.0] * workers for _ in range(servers)]   # when each worker slot becomes free
    ends = [[] for _ in range(servers)]                 # finish times of each server's requests
    t, rr, lat = 0.0, 0, []
    for _ in range(n):
        t += random.expovariate(rate)                   # ~55 requests/second arrive
        dur = 0.5 if random.random() < 0.05 else 0.05   # 5% slow (500 ms), 95% fast (50 ms)
        open_conns = [sum(e > t for e in ends[i][-50:]) for i in range(servers)]
        s = rr % servers if policy == "round robin" else open_conns.index(min(open_conns))
        rr += 1
        k = slots[s].index(min(slots[s]))               # earliest free worker on that server
        start = max(t, slots[s][k]); slots[s][k] = start + dur
        ends[s].append(start + dur)
        if dur < 0.1: lat.append(start + dur - t)      # latency of the FAST requests only
    lat.sort()
    return [lat[int(len(lat) * q)] * 1000 for q in (0.5, 0.95, 0.99)]
for policy in ("round robin", "least connections"):
    p50, p95, p99 = simulate(policy)
    print(f"{policy:<18} p50 {p50:5.0f} ms   p95 {p95:5.0f} ms   p99 {p99:5.0f} ms")
```

```{ .text .output title="Output" }
round robin        p50    50 ms   p95   360 ms   p99   567 ms
least connections  p50    50 ms   p95   132 ms   p99   301 ms
```

For each request, the policy picks a server: round robin takes turns, while least connections counts each server’s unfinished requests and picks the smallest. Then the request waits for that server’s earliest free worker, and we record how long the fast requests took in total, including any waiting. The real results, for the fast requests: the median is 50 milliseconds either way.

But with round robin, the ninety-fifth [percentile](../../glossary.md#percentile){.term} is 360 milliseconds, because fast requests keep getting stuck behind slow ones. With least connections, it drops to 132, and the ninety-ninth percentile nearly halves. Same servers, same traffic. Only the choosing rule changed. This is why least connections is a popular default for uneven workloads.

{{simulation}}

### Weighted distribution { #s16 data-t=890 }

Sometimes servers are not equal. In weighted distribution, each server gets a weight, and receives traffic in proportion to it. Two big servers with weight four, and one with weight one. Out of nine requests, the big servers get four each, and the small one gets one, about 11%. Weights have another powerful use: releasing new software safely.

<figure markdown="span">![A load balancer with weights 4, 4 and 1. Two big servers get about 44% of the requests each. A third server with the new version gets only about 11%, as a careful test.](../../assets/fig/08-16.webp){ width=1271 height=723 loading=lazy }</figure>

Put the new version on one server with a small weight, so it receives perhaps 1 or 5% of real traffic. Watch its error rate. If it behaves, increase the weight step by step. If not, set its weight to zero, and almost nobody was affected. This is called a canary release, and [Chapter 17](../ch17/index.md) covers it in depth.

### Hash-based routing and sticky sessions { #s17 data-t=942 }

Some situations need the same user to keep reaching the same server. Hash-based routing computes a hash of something stable, like the client’s IP address or user ID, and uses it to pick a server. The same user always lands on the same server, which helps when servers keep useful per-user data in memory.

<div class="slide sides"><div><b>Hash-based routing</b><small>hash(client IP or user ID) → server</small><ul><li>The same user always reaches the same server</li><li>Useful for per-server caches or stateful servers</li><li>Consistent hashing limits reshuffling (Ch 11)</li></ul></div><div><b>Sticky sessions (affinity)</b><small>A cookie pins a user to a server</small><ul><li>Old apps that keep sessions in memory</li><li>Uneven load if some users are heavy</li><li>Server dies → its users lose their session</li><li>Prefer stateless servers instead</li></ul></div></div>

Consistent hashing, from [Chapter 11](../ch11/index.md), keeps this mapping stable when servers are added. Sticky sessions, also called session affinity, do something similar with a cookie: the load balancer remembers which server a user first reached, and keeps sending them there. It rescues old applications that store sessions in server memory.

But it causes uneven load, and when a server dies, its users lose their sessions anyway. As [Chapter 3](../ch03/index.md) argued, the better fix is stateless servers with a shared session store.

### Quick check

{{ask 8/2}}
