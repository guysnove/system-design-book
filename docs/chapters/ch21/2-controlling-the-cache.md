---
title: "Controlling the cache"
description: "Chapter 21, lesson 2 of System Design: From Zero to Advanced."
chapter: 21
lesson: 2
---

# Controlling the cache

{{where}}

### Cache-Control: telling every cache what to do { #s10 data-t=489 }

Caching is controlled with the `Cache-Control` header, which every cache along the way respects: the browser, the CDN, and any proxy. `public, max-age=31536000, immutable` means anyone may cache this for a year, and it will never change. Perfect for versioned files and video segments. `s-maxage` sets a separate lifetime for shared caches like the CDN.

<div class="slide"><table><thead><tr><th scope="col">Header value</th><th scope="col">Meaning</th><th scope="col">Use for</th></tr></thead><tbody><tr><td>public, max-age=31536000, immutable</td><td>Anyone may cache it for a year; it will never change</td><td>Versioned files, video segments</td></tr><tr><td>public, s-maxage=60, max-age=0</td><td>CDN keeps 60 s; browser always re-checks</td><td>News homepage, scores</td></tr><tr><td>no-cache (+ ETag)</td><td>May store, but must re-validate before use</td><td>Frequently updated HTML</td></tr><tr><td>private, no-store</td><td>Never store in shared caches (or at all)</td><td>Account pages, personal data</td></tr></tbody></table></div>

Here, the CDN keeps a news homepage for 60 seconds, while browsers re-check every time. One origin request per minute per edge, no matter how many readers. `no-cache` confusingly means: you may store it, but must check with the server before using it. And `private, no-store` means never keep it in a shared cache. This is essential for personal pages.

Caching a page with one user’s account details at the CDN, and serving it to other users, is a classic and serious security bug.

### Choosing a TTL: freshness vs efficiency { #s11 data-t=556 }

Choosing a TTL is a trade-off between freshness and efficiency. A short TTL, seconds, means changes appear quickly, but more requests miss and reach the origin. Use it for scores, prices, and homepages. A long TTL, days or even a year, gives the highest hit ratio and the lowest cost, but changes need new URLs or purges.

<div class="slide sides"><div><b>Short TTL (seconds)</b><ul><li>Changes appear quickly</li><li>More misses, more origin load</li><li>Scores, prices, homepages</li></ul></div><div><b>Long TTL (days-years)</b><ul><li>Highest hit ratio, cheapest</li><li>Changes need new URLs or purges</li><li>Versioned assets, video segments, images</li></ul></div></div>

Use it for versioned files, video segments, and images. Even a TTL of just one second can protect an origin from a huge spike: a million requests per second become one per second per edge.

### Revalidation with ETags { #s12 data-t=604 }

When a cached copy becomes stale, the cache doesn’t have to download the whole file again. The first response carried an `ETag`, a version label, `v57`. We met ETags in [Chapter 14](../ch14/index.md) for [optimistic concurrency](../../glossary.md#optimistic){.term}; here they save bandwidth. The cache asks the origin: “Give me this file, if it is not still v57.”

<figure markdown="span">![Checking an old copy. The browser or edge gets a file of 40 KB with the tag v57. Later the copy is too old, so it asks the origin: is v57 still right? The origin answers: 304, not modified, only about 200 bytes. The stored 40 KB are used again.](../../assets/fig/21-12.webp){ width=1280 height=445 loading=lazy }</figure>

If nothing changed, the origin replies 304, “not modified”, with no body: about 200 bytes instead of 40 kilobytes. The cache reuses its stored copy. Revalidation turns most stale-cache checks into tiny, fast requests.

### Serving stale content on purpose { #s13 data-t=650 }

Two powerful header options let caches serve stale content on purpose. `stale-while-revalidate`: after the 60-second lifetime, the cache keeps serving the old copy instantly, for up to five more minutes, while it fetches a fresh copy in the background. Nobody waits for the refresh.

<div class="slide"><p class="intro">Cache-Control: max-age=60, stale-while-revalidate=300, stale-if-error=86400</p><ol><li>stale-while-revalidate: after 60 s, serve the old copy instantly and refresh in the background</li><li>stale-if-error: if the origin is down, keep serving the old copy for up to a day</li><li>Users get fast responses, and the site survives origin outages</li></ol></div>

`stale-if-error`: if the origin is down, or returns errors, the cache keeps serving its old copy, for up to a day. Users get fast responses, and the site keeps working during an origin outage. This is [graceful degradation](../../glossary.md#graceful-degradation){.term} from [Chapter 13](../ch13/index.md), implemented by a single header.

### Changing cached files: invalidate or version? { #s14 data-t=696 }

How do you change a file that is cached everywhere for a year? Option one: invalidation, also called purging. You tell the CDN to forget a file at every edge. It takes seconds to minutes to spread, and browsers may still hold old copies. It’s useful for emergencies, like removing an image published by mistake.

<div class="slide sides"><div><b>Invalidation (purge)</b><small>‘CDN, forget /app.js everywhere’</small><ul><li>Takes seconds to minutes to reach all edges</li><li>Browsers may still hold old copies</li><li>Good for emergencies (wrong image published)</li></ul></div><div><b>Versioned URLs (cache busting)</b><small>/app.3f9c2a.js — new content, new name</small><ul><li>Old and new never conflict</li><li>Cache everything for a year, safely</li><li>HTML points to the new name; the old one simply fades</li></ul></div></div>

Option two, the professional default: versioned URLs, also called cache busting. Put a fingerprint of the content in the file name, like `app.3f9c2a.js`. New content gets a new name, so old and new copies never conflict, and everything can be cached for a year safely. Only the small HTML page, cached briefly, needs to point to the new names. Build tools do this automatically.

### The cache key: what makes two requests “the same”? { #s15 data-t=755 }

An edge decides whether two requests are the same using a cache key, by default the host, the path, and the query string. That causes surprises. If a marketing link adds `utm_source=newsletter`, the CDN treats it as a different file, and fetches it again from the origin. Strip tracking parameters from the cache key.

<div class="slide"><p class="intro">By default: host + path + query string</p><ol><li>?utm_source=newsletter makes a ‘different’ file → hit ratio drops: strip tracking parameters</li><li>Vary: Accept-Encoding / Accept → separate copies per compression or format</li><li>Never key on cookies for public content</li><li>Normalize: lowercase, sorted parameters, fixed widths (400, 800, 1200)</li></ol></div>

The `Vary` header tells caches to keep separate copies per request header, for example per compression method, or per image format the browser accepts. Use it carefully, since every variation splits the cache. Never include cookies in the key for public content, or every user gets their own copy.

And normalize requests, for example allowing only a few fixed image widths, so the cache isn’t split into thousands of nearly identical versions.

### Compressing text content { #s16 data-t=817 }

Text content, like JavaScript, HTML, CSS, and JSON, compresses extremely well. A one megabyte JavaScript bundle typically shrinks to around 300 kilobytes with gzip, and a bit less with Brotli, a newer algorithm supported by all modern browsers. These are typical figures; the exact ratio depends on content.

<div class="slide wide"><table><thead><tr><th scope="col">Content</th><th scope="col">Uncompressed</th><th scope="col">gzip</th><th scope="col">Brotli</th></tr></thead><tbody><tr><td>JavaScript bundle</td><td>1,000 KB</td><td>≈ 300 KB</td><td>≈ 250 KB</td></tr><tr><td>JSON API response</td><td>200 KB</td><td>≈ 30 KB</td><td>≈ 25 KB</td></tr><tr><td>Images and video</td><td>already compressed</td><td>no gain</td><td>no gain</td></tr></tbody></table></div>

CDNs can compress automatically, and store a copy per compression method, using the `Vary` header we just saw. But images and video are already compressed, so compressing them again wastes CPU for no gain.

### Beyond static files: edge compute and dynamic acceleration { #s17 data-t=863 }

CDNs do more than cache static files. For dynamic API requests that can’t be cached, the edge still helps: the viewer’s slow handshakes happen with the nearby edge, while the edge keeps warm, optimized connections to the origin across the CDN’s own network. This is called dynamic content acceleration.

<figure markdown="span">![A viewer talks to a nearby edge, and the edge keeps a fast, open connection to the origin API. The edge can also run small functions: login checks, redirects, A/B tests and image resizing.](../../assets/fig/21-17.webp){ width=1280 height=351 loading=lazy }</figure>

And edges can run small functions, like Cloudflare Workers, CloudFront Functions, or Fastly Compute: checking tokens, redirecting, splitting A/B tests, or resizing images, close to users. Keep edge code small and fast, and keep the source of truth in the origin.

### Faster connections at the edge { #s18 data-t=912 }

Edges also make connections faster. The TLS handshake, which needs round trips, happens with the nearby edge, about 10 milliseconds away, instead of with a distant origin 200 milliseconds away. HTTP/2 sends many files over one connection.

<div class="slide"><ol><li>TLS handshake terminates at the nearby edge: ~10 ms round trips instead of ~200 ms</li><li>HTTP/2: many files over one connection</li><li>HTTP/3 (QUIC over UDP): faster setup, better on lossy mobile networks</li><li>Connection reuse edge → origin over the CDN’s backbone</li></ol></div>

HTTP/3, built on a protocol called QUIC over UDP, sets up connections faster and handles lossy mobile networks better, because one lost packet doesn’t block everything else. Most CDNs support it. And between the edge and the origin, the CDN reuses warm connections over its own backbone network. The viewer gets the benefits without any change to the origin.

### Quick check

{{ask 21/2}}
