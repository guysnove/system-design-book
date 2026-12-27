---
title: "3. Client-server architecture"
description: "Chapter 3 of System Design: From Zero to Advanced."
chapter: 3
---

# 3. Client-server architecture

{{chapter_header}}

In [Chapter 2](../ch02/index.md), we followed a request across the internet, all the way to the door of a server. In this chapter, we go through that door, and see how the software on the other side is organized.
{ .lead }

### One tap on “Buy now” { #s1 data-t=19 }

Imagine you are shopping online. You found a desk lamp: 25 dollars, three left in stock. You tap “Buy now”. About a second later, you see “Order confirmed”. In that second, the shop checked who you are, checked the stock, charged your card through a bank, created an order, and reduced the stock to two, all without selling the last lamp twice.

<figure markdown="span">![A shopper uses a shop app and presses Buy now. The arrow goes into a box with a question mark.](../../assets/fig/03-01.webp){ width=1209 height=255 loading=lazy }</figure>

Which part of the system did each of those jobs? And how should those parts be arranged so the shop stays fast, safe, and easy to change? That is what client-server architecture is about.

## By the end of this chapter you can

- Explain the difference between frontend and backend, and between a web server and an application server.
- Compare two-tier, [three-tier](../../glossary.md#three-tier){.term}, and N-tier architectures.
- Walk through the complete life of one request, from a tap on the screen to a database and back.
- Explain [stateless](../../glossary.md#stateless){.term} and [stateful](../../glossary.md#stateful){.term} services, one of the most important ideas for scaling.
- Describe a monolithic application, and how it is deployed on a real server.

{{lessons}}
