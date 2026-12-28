---
title: "The cloud and its regions"
description: "Chapter 16, lesson 1 of System Design: From Zero to Advanced."
chapter: 16
lesson: 1
---

# The cloud and its regions

{{where}}

## Foundations

### What is “the cloud”? { #s4 data-t=186 }

What is the cloud? Physically, it is someone else’s data centers: enormous buildings full of servers, networks, and storage, run by a provider. The largest are Amazon Web Services, Microsoft Azure, and Google Cloud. What makes it a cloud is how you get them. You rent resources on demand, through an API or a web console.

<div class="slide sides"><div><b>Someone else’s data centers</b><ul><li>Huge buildings full of servers, run by a provider</li><li>AWS, Microsoft Azure, Google Cloud, and others</li></ul></div><div><b>Rented on demand, through an API</b><ul><li>Ask for a server → running in about a minute</li><li>Give it back → stop paying</li></ul></div><div><b>Pay for what you use</b><ul><li>Per second, per request, per gigabyte</li><li>Like electricity from the grid instead of your own generator</li></ul></div></div>

Ask for a server, and it is running in about a minute. Give it back, and you stop paying. And you pay for what you use: per second of server time, per request, per gigabyte stored or transferred. It is like buying electricity from the grid, instead of running your own generator.

You don’t need to buy for your peak, and you don’t need to build a power plant to start.

### Buying vs renting: capex vs opex { #s5 data-t=239 }

Why did companies move to the cloud? Partly money. Buying servers means a large payment up front: 20 servers at 8,000 dollars each is 160,000 dollars, before any user arrives. Accountants call this a capital expense. And you must buy enough for your biggest peak. If average usage is 25%, three-quarters of that hardware sits idle most of the time.

<div class="slide sums"><p class="soft">Buy: 20 servers × $8,000 = $160,000 up front, sized for the peak (capital expense)</p><p>Average use 25% → three-quarters of that money sits idle most of the time</p><p>Rent: pay monthly for what runs (operating expense); scale down at night</p><p class="key">Steady, predictable, huge workloads can be cheaper to own</p><p class="key">Variable or uncertain workloads are usually cheaper to rent</p></div>

Renting turns this into an operating expense: you pay monthly for what actually runs, and scale down at night. This doesn’t mean the cloud always wins. Very large, steady, predictable workloads can be cheaper on owned hardware, and a few large companies have moved some systems back out of the cloud.

But for variable or uncertain workloads, especially for new products, renting is usually cheaper, and much faster.

### Scalability vs elasticity { #s6 data-t=301 }

Two words that sound alike. Scalability, from [Chapter 1](../ch01/index.md), asks: can the system grow to handle more load? It is a property of the design, achieved with stateless servers and sharded data, and needed for growth over months. Elasticity asks: does capacity follow demand automatically, both up and down? It is an operational property, achieved with [autoscaling](../../glossary.md#autoscaling){.term} and serverless.

<div class="slide sides"><div><b>Scalability</b><small>CAN the system grow to handle more?</small><ul><li>A design property (Ch 1)</li><li>Stateless servers, sharded data</li><li>Needed for growth over months</li></ul></div><div><b>Elasticity</b><small>Does capacity follow demand automatically, up AND down?</small><ul><li>An operational property</li><li>Autoscaling, serverless</li><li>Saves money every single night</li></ul></div></div>

A system can be scalable but not elastic, if a human must add servers by hand. The cloud’s special gift is elasticity: you can shrink every night, and pay less.

### IaaS, PaaS, SaaS: how much do you manage? { #s7 data-t=344 }

Cloud services come in levels, depending on how much you manage. On premises, in your own server room, you manage everything: the building, power, hardware, operating system, and the application. With infrastructure as a service, or IaaS, the provider manages the hardware and network, and gives you virtual machines. You still install and patch the operating system, and run your application.

<div class="slide wide"><table><thead><tr><th scope="col">Model</th><th scope="col">You manage</th><th scope="col">Provider manages</th><th scope="col">Example</th></tr></thead><tbody><tr><td>On-premises</td><td>Everything: building, power, hardware, OS, app</td><td>Nothing</td><td>Your own server room</td></tr><tr><td>IaaS — infrastructure</td><td>OS, runtime, app, data</td><td>Hardware, network, virtualization</td><td>Virtual machines (EC2)</td></tr><tr><td>PaaS — platform</td><td>Your app and data</td><td>Servers, OS, scaling, patching</td><td>App platforms, managed DBs</td></tr><tr><td>SaaS — software</td><td>Just your usage and settings</td><td>The whole application</td><td>Gmail, Slack, Salesforce</td></tr></tbody></table></div>

Amazon’s EC2 is the classic example. With platform as a service, or PaaS, you bring only your application and data. The provider runs the servers, patches them, and scales them. Managed databases are PaaS too: you get a database, without managing the machines under it. With software as a service, or SaaS, you simply use a finished application, like Gmail or Slack.

A useful analogy is pizza: making it at home, buying frozen pizza, ordering delivery, or eating at a restaurant. The higher the level, the less work, and the less control.

{{simulation}}

### The same building blocks, different names { #s8 data-t=417 }

The major providers offer the same building blocks, with different names, which confuses beginners. Virtual machines are EC2 on AWS, Virtual Machines on Azure, and Compute Engine on Google Cloud. Object storage is S3, Blob Storage, and Cloud Storage. Managed relational databases are RDS and Aurora, Azure Database, and Cloud SQL. Serverless functions are Lambda, Azure Functions, and Google’s Cloud Run functions.

<div class="slide wide"><table><thead><tr><th scope="col">Building block</th><th scope="col">AWS</th><th scope="col">Microsoft Azure</th><th scope="col">Google Cloud</th></tr></thead><tbody><tr><td>Virtual machines</td><td>EC2</td><td>Virtual Machines</td><td>Compute Engine</td></tr><tr><td>Object storage</td><td>S3</td><td>Blob Storage</td><td>Cloud Storage</td></tr><tr><td>Managed Postgres/MySQL</td><td>RDS, Aurora</td><td>Azure Database</td><td>Cloud SQL</td></tr><tr><td>Serverless functions</td><td>Lambda</td><td>Functions</td><td>Cloud Run functions</td></tr><tr><td>Managed Kubernetes</td><td>EKS</td><td>AKS</td><td>GKE</td></tr></tbody></table></div>

Managed Kubernetes is EKS, AKS, and GKE. Learn the concepts once, and you can translate them to any provider. In this chapter, we mostly use AWS names, simply because they are the most common.

### The shared responsibility model { #s9 data-t=471 }

An essential idea is the shared responsibility model. The provider is responsible for security of the cloud: physical buildings, guards, power, hardware, the virtualization layer, the global network, and the internals of managed services.

<div class="slide sides"><div><b>Provider: security OF the cloud</b><ul><li>Physical buildings, guards, power</li><li>Hardware, hypervisors, global network</li><li>Managed service internals</li></ul></div><div><b>You: security IN the cloud</b><ul><li>Who can access what (identity and permissions)</li><li>Network rules, encryption settings</li><li>Your code, your data, OS patches on your VMs</li><li>Not leaving storage buckets public!</li></ul></div></div>

You are responsible for security in the cloud: who can access what, network rules, encryption settings, your code and your data, and patching the operating systems of your own virtual machines. Many real data leaks were not caused by hacking the cloud provider. They were caused by customers leaving a storage bucket publicly readable. The cloud gives you strong locks, but you must use them.

## Global infrastructure

### Regions and availability zones { #s10 data-t=519 }

The cloud’s physical layout has two levels. A region is a geographic area, such as Frankfurt in Europe, or Virginia in the United States. Regions are far apart, and independent of each other. Big providers have dozens of regions around the world. Each region contains several availability zones, usually three or more.

<figure markdown="span">![Two regions: Europe in Frankfurt, and US East in Virginia, which is far away and independent. The Europe region has three zones, each with its own power and cooling. The zones are some kilometers apart and joined by fast private links, less than 2 ms.](../../assets/fig/16-10.webp){ width=1280 height=712 loading=lazy }</figure>

A zone is one or more data centers with its own power, cooling, and network, located kilometers away from the other zones, so a fire or flood in one should not affect the others. But zones are close enough, a millisecond or two apart, to be connected by fast private links. This is the physical foundation of the multi-zone designs from [Chapter 13](../ch13/index.md).

### Edge locations: the cloud’s outposts { #s11 data-t=573 }

Besides regions, providers run hundreds of smaller edge locations, in cities all over the world, far more than there are regions. They run the content delivery network we study in [Chapter 21](../ch21/index.md), keeping cached images and video close to users. They also run DNS, protection against denial of service attacks, and small edge functions.

<div class="slide"><ol><li>Hundreds of small sites in cities worldwide, far more than regions</li><li>Run the CDN (Ch 8, 21): cached images and video close to users</li><li>Also DNS, DDoS protection, small edge functions</li><li>Region = where your system lives · Edge = where your users are</li></ol></div>

A simple way to remember: the region is where your system lives; the edge is where your users are. This chapter’s worked example uses both.

### How to choose a region { #s12 data-t=609 }

How do you choose a region? First, latency: choose a region close to most of your users. A user in Europe talking to a server in Australia waits for physics, about 300 milliseconds round trip. Second, law. Data protection rules may require personal data of European residents to stay in Europe, or health data to stay in the country.

<div class="slide"><ol><li>Latency: close to most of your users</li><li>Law and data residency: e.g. EU personal data may need to stay in the EU</li><li>Service availability: newest services reach some regions first</li><li>Price: the same server can cost 10-30% more in some regions</li><li>Disaster recovery: a second region far enough away</li></ol></div>

This is called data residency, and it can decide the region before anything else. Third, not every service exists in every region; the newest services usually reach a few regions first. Fourth, price: the same server can cost 10 to 30% more in some regions.

And fifth, for disaster recovery, choose a second region far enough away not to share the same disasters, but within the same legal area if required.

### Distance costs time { #s13 data-t=669 }

Why does region choice matter so much for speed? Light in optical fiber travels at about 200,000 kilometers per second, so 100 kilometers take about half a millisecond one way, or 1 millisecond there and back. A user in Lisbon reaching Frankfurt, about 1,900 kilometers along fiber routes, waits roughly 20 to 30 milliseconds per round trip. A user in São Paulo, about 10,000 kilometers away, waits about 200 milliseconds.

<div class="slide sums"><p class="soft">Light in fiber ≈ 200,000 km/s → ~1 ms per 100 km, there and back</p><p>Lisbon → Frankfurt ≈ 1,900 km by fiber route → ~20-30 ms round trip</p><p>Sao Paulo → Frankfurt ≈ 10,000 km → ~200 ms round trip</p><p class="key">An app making 5 sequential calls: 5 × 200 ms = 1 second of pure waiting</p></div>

If the app makes five sequential calls, that São Paulo user waits a full second, just for physics. No faster server can fix it. Only moving data or computation closer, with a nearer region, or the edge, helps.

### Quick check

{{ask 16/1}}
