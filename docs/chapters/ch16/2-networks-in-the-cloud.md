---
title: "Networks in the cloud"
description: "Chapter 16, lesson 2 of System Design: From Zero to Advanced."
chapter: 16
lesson: 2
---

# Networks in the cloud

{{where}}

### A virtual private cloud (VPC) { #s14 data-t=721 }

Inside the cloud, your resources live in your own private network, called a virtual private cloud, or VPC. It is isolated from every other customer, with its own range of private addresses, for example 10.0.0.0/16, which gives about 65,000 addresses. The VPC is divided into subnets, smaller address ranges, each inside one zone.

<figure markdown="span">![A private network in the cloud. Traffic from the internet comes through the internet gateway to the public subnet, with the load balancer. From there it goes to a private subnet with the app servers, and from there to a private data subnet with the databases and caches.](../../assets/fig/16-14.webp){ width=1280 height=561 loading=lazy }</figure>

A public subnet has a route to the internet through an internet gateway. Only things that must be reachable from the internet live here, like the [load balancer](../../glossary.md#load-balancer){.term}. Private subnets have no direct route from the internet. The application servers live in a private subnet, and the databases and caches in an even more restricted data subnet.

This is defense in depth: an attacker on the internet cannot even reach the database’s address. Traffic must pass through the load balancer, and then the application, each with its own rules.

### Reading network addresses (CIDR) { #s15 data-t=791 }

Network addresses in the cloud are written in CIDR notation, which looks scary but is simple. 10.0.0.0/16 means the first 16 bits are fixed, so every address starts with 10.0. That leaves 65,536 addresses, for the whole VPC. /24 fixes 24 bits, leaving 256 addresses, a good size for one subnet.

<div class="slide wide"><table><thead><tr><th scope="col">Range</th><th scope="col">Meaning</th><th scope="col">Addresses</th><th scope="col">Used for</th></tr></thead><tbody><tr><td>10.0.0.0/16</td><td>First 16 bits fixed: 10.0.x.x</td><td>65,536</td><td>The whole VPC</td></tr><tr><td>10.0.1.0/24</td><td>First 24 bits fixed: 10.0.1.x</td><td>256</td><td>Public subnet, zone A</td></tr><tr><td>10.0.11.0/24</td><td>10.0.11.x</td><td>256</td><td>Private app subnet, zone A</td></tr><tr><td>0.0.0.0/0</td><td>No bits fixed: every address</td><td>all</td><td>‘Anywhere on the internet’</td></tr></tbody></table></div>

So 10.0.1.0/24 could be the public subnet in zone A, and 10.0.11.0/24 the private app subnet in zone A. And 0.0.0.0/0 fixes no bits at all, meaning every address: anywhere on the internet. When you see it in a firewall rule, check twice.

### Security groups: firewalls around each resource { #s16 data-t=851 }

Subnets are one layer. Security groups are another: a virtual firewall around each resource, listing exactly which traffic may come in. The load balancer’s group allows HTTPS on port 443 from anyone on the internet. The app servers’ group allows port 8080, but only from the load balancer’s group.

<div class="slide"><table><thead><tr><th scope="col">Security group</th><th scope="col">Allow inbound</th><th scope="col">From</th></tr></thead><tbody><tr><td>lb-sg (load balancer)</td><td>TCP 443 (HTTPS)</td><td>0.0.0.0/0 — anyone on the internet</td></tr><tr><td>app-sg (app servers)</td><td>TCP 8080</td><td>lb-sg only</td></tr><tr><td>db-sg (database)</td><td>TCP 5432 (Postgres)</td><td>app-sg only</td></tr><tr><td>Everything else</td><td>Denied by default</td><td></td></tr></tbody></table></div>

And the database’s group allows port 5432, only from the app servers’ group. Notice that rules can refer to other groups, not just addresses, so they keep working when servers come and go. Everything else is denied by default. This is the principle of [least privilege](../../glossary.md#least-privilege){.term} applied to the network: allow only what is needed, nothing more. We go deeper into security in [Chapter 19](../ch19/index.md).

### How private servers reach the internet: NAT { #s17 data-t=908 }

But app servers in a private subnet sometimes need to reach the internet: to call a payment provider, or download security updates. For that, we use a NAT gateway, short for network address translation, placed in a public subnet. The app server sends its request through the NAT gateway, which forwards it, and passes the answer back.

<figure markdown="span">![An app server in a private subnet can reach the payment provider and download updates through a NAT gateway in the public subnet. It works only from inside to outside. The internet cannot start a connection to the app server.](../../assets/fig/16-17.webp){ width=1280 height=343 loading=lazy }</figure>

It works in one direction only: the private server can start connections outward, but nobody on the internet can start a connection inward. Like a company mailroom: employees can send letters out, but strangers cannot walk into the office. One warning for later: NAT gateways charge for every gigabyte passing through, a common surprise on cloud bills.

### Cloud load balancers: layer 4 vs layer 7 { #s18 data-t=962 }

Cloud providers offer managed load balancers, from [Chapter 8](../ch08/index.md), in two main kinds. A network load balancer works at layer four: it looks only at addresses and ports. It is extremely fast, handles millions of connections, and works with any protocol, such as games or voice calls. But it has no idea what a URL is.

<div class="slide sides"><div><b>Network load balancer (layer 4)</b><small>Looks only at IP addresses and ports</small><ul><li>Extremely fast, millions of connections</li><li>Any TCP/UDP protocol (games, MQTT, VoIP)</li><li>No idea what a URL is</li></ul></div><div><b>Application load balancer (layer 7)</b><small>Understands HTTP</small><ul><li>Routes /api to one group, /images to another</li><li>Terminates HTTPS, checks health by URL</li><li>WebSockets, HTTP/2</li></ul></div></div>

An application load balancer works at layer seven: it understands HTTP. It can route `/api` to one group of servers and `/images` to another, handle HTTPS encryption, check health using a URL, and support WebSockets for our chat. Most web systems use an application load balancer.

### Quick check

{{ask 16/2}}
