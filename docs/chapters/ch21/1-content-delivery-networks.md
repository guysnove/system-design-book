---
title: "Content delivery networks"
description: "Chapter 21, lesson 1 of System Design: From Zero to Advanced."
chapter: 21
lesson: 1
---

# Content delivery networks

{{where}}

### A CDN: copies close to viewers { #s4 data-t=186 }

A content delivery network, or CDN, which we first met in [Chapter 8](../ch08/index.md), solves both problems. The origin keeps the master copy of every file. The CDN operates hundreds of edge locations, also called points of presence, in cities around the world.

<figure markdown="span">![A CDN. The origin has the master copy. Three edges, in São Paulo, Mumbai and Frankfurt, each fetch it once. People in Brazil, India and Germany get it from the edge near them, about 10 ms away.](../../assets/fig/21-04.webp){ width=1274 height=786 loading=lazy }</figure>

The first time someone in Brazil requests a video segment, the São Paulo edge fetches it from the origin, once, and keeps a copy. Every following viewer in Brazil gets it from São Paulo, about 10 milliseconds away, instead of 200. And the origin sends each file once per edge, instead of once per viewer.

50,000 viewers might cause only a few hundred requests to the origin. Large CDN providers include Cloudflare, Akamai, Fastly, Amazon CloudFront, and Google’s Cloud CDN. Netflix and others also build their own.

### An analogy: newspaper distribution { #s5 data-t=251 }

An analogy. Imagine a newspaper with one printing press, where every reader must drive to the press to collect their copy. Long trips, and a traffic jam at the press every morning. Real newspapers deliver bundles to local newsstands overnight. Readers walk to the corner, and the press prints once for everyone.

<div class="slide sides"><div><b>One printing press</b><ul><li>Every reader drives to the press for their copy</li><li>Long trips, huge traffic jam at the press</li></ul></div><div><b>Local newsstands</b><ul><li>Trucks deliver bundles to newsstands overnight</li><li>Readers walk to the corner; the press prints once</li></ul></div></div>

A CDN’s edges are the newsstands; the origin is the press. The difference: a CDN stocks a newsstand only after the first reader in that neighborhood asks.

### How a viewer reaches the nearest edge { #s6 data-t=290 }

How does a viewer reach the nearest edge? Two main techniques. With DNS-based routing, from [Chapter 2](../ch02/index.md), our domain name points to the CDN’s DNS service, which answers each lookup with the address of a nearby, healthy edge, based on where the request came from. With anycast, many edge locations all announce the same IP address to the internet.

<div class="slide sides"><div><b>DNS-based routing</b><ul><li>video.example.com → CDN’s DNS answers with the IP of a nearby, healthy edge</li><li>Uses the location of the viewer’s DNS resolver</li></ul></div><div><b>Anycast</b><ul><li>Many edges announce the SAME IP address</li><li>Internet routing (BGP) carries packets to the nearest one automatically</li></ul></div></div>

The internet’s routing system, called BGP, naturally delivers each packet to the nearest location announcing it. If an edge fails, it stops announcing, and traffic flows to the next nearest. Many CDNs combine both techniques.

### Cache hit, cache miss { #s7 data-t=340 }

Let’s follow an edge at work. The first viewer requests segment five of lesson 21, at 720p. The edge doesn’t have it: a cache miss. It fetches it from the origin, which replies with the file and a header saying it may be cached for a year. The edge stores it and sends it on. That first viewer waited 180 milliseconds.

<figure markdown="span">![A miss, then a hit. A viewer asks the edge for a piece of a lesson. The edge does not have it, so it gets 1.5 MB from the origin and keeps a copy, and the viewer waits 180 ms. The next viewer asks for the same piece and gets it from the edge in 12 ms.](../../assets/fig/21-07.webp){ width=1280 height=496 loading=lazy }</figure>

The next viewer requests the same segment. Now it’s a cache hit, served directly from the edge in 12 milliseconds. The most important number for a CDN is the cache hit ratio: the percentage of requests served from the edge. For video and images, good systems reach 95% or more. Every miss costs latency for the viewer and load on the origin.

### Why every percent of hit ratio matters { #s8 data-t=395 }

Let’s see why every percent of hit ratio matters. Suppose the CDN delivers 150 gigabits per second to viewers. With a 90% hit ratio, the origin must serve the other 10%: 15 gigabits per second, more than our original server’s link. With 99%, the origin serves only 1.5 gigabits per second.

<div class="slide sums"><p class="soft">CDN serves 150 Gbit/s to viewers</p><p>Hit ratio 90% → origin serves 10% = 15 Gbit/s</p><p>Hit ratio 99% → origin serves 1% = 1.5 Gbit/s</p><p class="key">Going from 90% to 99% cuts origin load and egress cost 10×</p></div>

Going from 90 to 99% sounds like a small improvement, but it cuts the origin’s load, and its egress cost, by ten times. That’s why so much of this chapter is about protecting the hit ratio.

### Origin shield: protecting the origin { #s9 data-t=442 }

With hundreds of edges, a popular new video could cause hundreds of simultaneous misses, all hitting the origin at once: the cache stampede from [Chapter 7](../ch07/index.md), at global scale. The fix is an origin shield: a middle layer of regional caches. Edges that miss ask the shield, not the origin.

<figure markdown="span">![An origin shield. Edges A, B and C all miss. They don’t ask the origin, but a shield cache in their region. The shield sends only one request to the origin.](../../assets/fig/21-09.webp){ width=1280 height=659 loading=lazy }</figure>

The shield also combines identical simultaneous requests into one, a technique called request collapsing. Now the origin sees just one request per file per shield. This tiered caching often raises the overall hit ratio from the origin’s point of view to 99% or more.

### Quick check

{{ask 21/1}}
