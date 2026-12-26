---
title: "8. Load balancing and traffic management"
description: "Chapter 8 of System Design: From Zero to Advanced."
chapter: 8
---

# 8. Load balancing and traffic management

{{chapter_header}}

Caching, in the last chapter, reduced the work each request causes. But sooner or later, there are simply more requests than one machine can handle. In this chapter, we learn how to spread traffic across many machines, and how to keep serving users when some of those machines fail.
{ .lead }

### A supermarket with one checkout { #s1 data-t=26 }

Picture a supermarket on a Saturday morning with only one checkout open. The cashier works as fast as possible, but the queue keeps growing. Shoppers wait 20 minutes, and some simply leave their trolleys and walk out. The shop opens two more checkouts. Now someone must direct shoppers: you go to checkout two, you go to three.

<figure markdown="span">![Picture: A supermarket with one checkout. It shows: Checkout 2; closed; Shoppers queue; Checkout 1; growing…; the only one; Checkout 3](../../assets/fig/08-01.webp){ width=1280 height=505 loading=lazy }</figure>

And if a till breaks, nobody should be sent there. That person directing the queue is exactly what a [load balancer](../../glossary.md#load-balancer){.term} does for servers. By the end of this chapter, you will know how they decide where each request goes, and how they detect broken servers.

## By the end of this chapter you can

- Explain why a single server becomes overloaded, with numbers.
- Describe what a load balancer does, at layer four and at layer seven.
- Compare the main algorithms for choosing a server: round robin, [least connections](../../glossary.md#least-connections){.term}, and weighted distribution.
- Explain [health checks](../../glossary.md#health-check){.term}, reverse proxies, horizontal and vertical scaling, and [autoscaling](../../glossary.md#autoscaling){.term}.
- Route users around the world to the right region.

Our demonstration scales a web application from one server to many, step by step.

{{lessons}}
