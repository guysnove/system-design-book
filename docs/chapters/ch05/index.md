---
title: "5. APIs and communication between services"
description: "Chapter 5 of System Design: From Zero to Advanced."
chapter: 5
---

# 5. APIs and communication between services

{{chapter_header}}

In the last chapters we drew arrows between clients and servers, and estimated how much traffic flows along them. In this chapter, we define exactly what travels along each arrow: the requests, the responses, and the rules both sides agree to follow.
{ .lead }

### Many clients, one backend { #s1 data-t=27 }

Think about an online shop. It has a website, an iPhone app, and an Android app, built by different teams in different programming languages. All three must show the same products, the same prices, and the same orders. Then a partner company wants to sell our products on their site.

<figure markdown="span">![Picture: Many clients, one backend. It shows: EXTERNAL; Website; Payment provider; Shop backend; one API; iPhone app; Courier service; Android app; Partner shop; sells our products](../../assets/fig/05-01.webp){ width=1280 height=565 loading=lazy }</figure>

Our backend must charge cards through a payment provider and book deliveries with a courier company, whose systems we have never seen. How can all of these programs, written by different people, at different times, work together reliably? The answer is a carefully designed [API](../../glossary.md#api){.term}. By the end of this chapter, you will be able to design one.

## By the end of this chapter you can

- Explain what an API is, and why systems need them.
- Design [REST](../../glossary.md#rest){.term} endpoints, using the correct HTTP methods, JSON bodies, and [status codes](../../glossary.md#status-code){.term}.
- Compare three styles of API, REST, GraphQL, and gRPC, and explain synchronous versus asynchronous communication.
- Explain the protective layer around APIs: gateways, [rate limiting](../../glossary.md#rate-limit){.term}, authentication, and authorization.
- Change an API over time, without breaking the apps already installed on millions of phones.

{{lessons}}
