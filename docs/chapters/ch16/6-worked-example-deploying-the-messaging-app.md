---
title: "Worked example: deploying the messaging app"
description: "Chapter 16, lesson 6 of System Design: From Zero to Advanced."
chapter: 16
lesson: 6
---

# Worked example: deploying the messaging app

{{where}}

### The task: deploying the messaging app: requirements { #s48 data-t=2581 }

This chapter’s worked example: deploying the messaging app to the cloud. Requirements: 2 million daily users, mostly in Europe. Peak traffic of 8,000 requests per second at nine in the evening, falling to 1,000 at four in the morning. 40 terabytes of photos and videos, growing 3 terabytes a month, with 60 terabytes downloaded monthly. 99.95% availability, surviving a zone failure.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Number / constraint</th></tr></thead><tbody><tr><td>Users</td><td>2 million daily, mostly in Europe</td></tr><tr><td>Peak traffic</td><td>8,000 requests/s at 21:00; 1,000 at 04:00</td></tr><tr><td>Media</td><td>40 TB stored, growing 3 TB/month; 60 TB/month downloaded</td></tr><tr><td>Availability</td><td>99.95%; survive a zone failure</td></tr><tr><td>Data protection</td><td>EU personal data stays in the EU</td></tr><tr><td>Budget</td><td>Under $8,000/month</td></tr></tbody></table></div>

Personal data of European users must stay in the European Union. And a budget under 8,000 dollars a month. Every decision below traces back to one of these lines.

### Step 1: The architecture in one region { #s49 data-t=2628 }

Step one: the architecture, in the Frankfurt region to satisfy the data protection requirement. Users’ API requests go to a load balancer, spread across public subnets in three zones. Behind it, the chat API runs as containers on a managed container service, in private subnets across three zones, with autoscaling. Sessions and online presence live in a managed Redis cache.

<figure markdown="span">![The chat app in the cloud. Users in the EU get photos and videos from a CDN, which gets missing files from object storage. When a file is uploaded there, resize functions run. All other requests go to a load balancer over three zones, then to the chat containers. They use Redis, a managed Postgres in several zones, and a queue for push notifications.](../../assets/fig/16-49.webp){ width=1280 height=598 loading=lazy }</figure>

Messages live in a managed Postgres database, with the multi-AZ setting on, so a synchronous standby waits in another zone. Photos and videos go to object storage in the same region, served to users through a content delivery network. Uploads trigger serverless resize functions. And push notifications are sent through a managed queue. Each choice is managed, so a small team can run it.

### Step 1b: The network plan { #s50 data-t=2689 }

Here is the network plan, in a VPC of 10.0.0.0/16. Three public subnets, one per zone, hold only the load balancer and the NAT gateways. Three private app subnets hold the chat containers, and three private data subnets hold Postgres and Redis.

<div class="slide wide"><table><thead><tr><th scope="col">Subnet</th><th scope="col">Zone A</th><th scope="col">Zone B</th><th scope="col">Zone C</th><th scope="col">Contains</th></tr></thead><tbody><tr><td>Public</td><td>10.0.1.0/24</td><td>10.0.2.0/24</td><td>10.0.3.0/24</td><td>Load balancer, NAT gateways</td></tr><tr><td>Private app</td><td>10.0.11.0/24</td><td>10.0.12.0/24</td><td>10.0.13.0/24</td><td>Chat API containers</td></tr><tr><td>Private data</td><td>10.0.21.0/24</td><td>10.0.22.0/24</td><td>10.0.23.0/24</td><td>Postgres, Redis</td></tr></tbody></table></div>

Security groups allow the internet to reach only the load balancer, the load balancer to reach only the app, and the app to reach only the data. Every zone has the same layout, so losing one zone loses one third, never a whole layer.

### Step 2: Sizing compute and autoscaling { #s51 data-t=2731 }

Step two: sizing compute. A load test shows one four-core container handles about 1,000 requests per second at 60% CPU. We measure; we don’t guess. At the peak of 8,000 requests per second, we need eight containers. To survive losing one of three zones, we need the remaining two-thirds to carry the peak, so 12.

<div class="slide sums"><p class="soft">One 4-vCPU container handles ~1,000 requests/s at 60% CPU (measured by load test)</p><p>Peak 8,000 req/s → 8 containers; + 1 zone failure (lose ⅓) → 12</p><p>Night 1,000 req/s → minimum 3 (one per zone)</p><p class="key">Autoscale: target 60% CPU · min 3 · max 30</p><p class="key">Average ≈ 6 containers over the day</p></div>

At night, 1,000 requests per second need one, but we keep a minimum of three, one per zone. So the autoscaling policy targets 60% CPU, with a minimum of three and a maximum of 30, leaving room for surprises. Averaged over the day, about six containers run. Without autoscaling, we would pay for 12 all day long.

### Step 3: Uploading a photo the cloud way { #s52 data-t=2786 }

Step three: uploading a photo, the cloud way. The phone tells the chat API it wants to upload a 3-megabyte photo. The API returns a pre-signed URL, valid for five minutes, for one specific key. The phone uploads the photo directly to object storage. The photo never passes through our containers, saving their bandwidth and CPU.

<figure markdown="span">![Uploading a photo directly. The phone tells the chat API that it wants to upload 3 MB. The API gives it a special address that works for 5 minutes. The phone sends the photo straight to object storage. That starts a resize function, which saves 3 sizes and removes the location data. Then the phone sends the message with the key of the photo.](../../assets/fig/16-52.webp){ width=1280 height=444 loading=lazy }</figure>

Storage emits an “object created” event, which triggers the resize function. It saves three sizes, and strips location data for privacy, as in [Chapter 15](../ch15/index.md)’s pipeline. Then the phone sends the chat message, containing just the photo’s key. Downloads later come from the content delivery network, not from our servers.

### Step 4: The monthly cost estimate (runnable, illustrative prices) { #s53 data-t=2838 }

Step four: the cost estimate, from a small Python script, using round, illustrative prices. Real prices vary by provider, region, and date, so always check the provider’s pricing calculator. Six app containers on average: about 745 dollars. Managed Postgres with a standby: about 1,000. Redis: about 330. The load balancer: about 40. 40 terabytes of object storage: about 920.

```{ .text }
App servers (4 vCPU, on-demand)        6 x   124.10  = $      745
Managed Postgres primary+standby       1 x  1022.00  = $    1,022
Redis cache (2 nodes)                  1 x   328.50  = $      328
Load balancer                          1 x    41.90  = $       42
Object storage (TB-month)             40 x    23.00  = $      920
CDN data out (TB)                     60 x    40.00  = $    2,400
Data out from region (TB)              5 x    90.00  = $      450
NAT gateway                            2 x    47.85  = $       96
Logs and metrics                       1 x   600.00  = $      600
TOTAL (on-demand)                                       $    6,603
With 1-yr commitment on servers                         $    6,305
```

The content delivery network, delivering 60 terabytes: about 2,400 dollars, the single biggest item. Data leaving the region: 450. NAT gateways: about 100. Logs and metrics: 600. The total is about 6,600 dollars a month, under our 8,000 budget. Notice the lesson: in a media-heavy app, bandwidth and storage cost far more than servers.

### Step 5: Cost improvements { #s54 data-t=2906 }

Step five: cost improvements, starting with the biggest items. Photos older than 90 days are rarely viewed, so a lifecycle rule moves them to the infrequent access class, saving about 350 dollars a month. Serving smaller, modern image formats cuts content delivery traffic by around 30%, saving about 700. A one-year commitment on the always-on containers saves about 300.

<div class="slide"><table><thead><tr><th scope="col">Change</th><th scope="col">Saving / month</th><th scope="col">Trade-off</th></tr></thead><tbody><tr><td>Media older than 90 days → infrequent-access class</td><td>≈ $350</td><td>Slightly higher cost per read</td></tr><tr><td>Serve smaller, modern image formats (WebP/AVIF)</td><td>≈ $700 of CDN</td><td>Re-encoding work</td></tr><tr><td>1-year commitment for the baseline containers</td><td>≈ $300</td><td>Committed spend</td></tr><tr><td>Log sampling + 14-day retention for debug logs</td><td>≈ $250</td><td>Less detail for old incidents</td></tr></tbody></table></div>

And sampling logs, while keeping debug logs only 14 days, saves around 250. Together, about 1,600 dollars a month, roughly a quarter of the bill, with modest trade-offs. Cost optimization is ordinary engineering: measure, find the biggest item, improve it, repeat.

### Step 6: Surviving failures { #s55 data-t=2961 }

Step six: surviving failures. A zone failure is handled automatically: the load balancer, the containers, and the database standby are spread across three zones, as in [Chapter 13](../ch13/index.md). For a regional failure, we choose pilot light disaster recovery in a second European region, keeping data in the EU. Database snapshots and continuous backups, and the media, are replicated there.

<div class="slide"><ol><li>Zone failure: load balancer + containers + Postgres standby across 3 zones → automatic</li><li>Region failure: Terraform rebuilds in a second EU region; DB snapshots + media replicated there</li><li>Pilot-light DR (Ch 13): RPO ≈ 5 min, RTO ≈ 1 hour, ≈ +$600/month</li><li>Quarterly drill: rebuild the region from code and time it</li></ol></div>

Because everything is infrastructure as code, Terraform can rebuild the whole environment in the second region. That gives roughly five minutes of possible data loss, about one hour to recover, for around 600 dollars more a month. And every quarter, the team rebuilds the region from code in a drill, and times it. Infrastructure as code turns disaster recovery from a hope into a repeatable command.

### Step 7: A well-architected review of our design { #s56 data-t=3022 }

Finally, step seven: we review our own design with the well-architected questions. Security: private subnets, least-privilege roles, and encryption are in place; open item, add a web application firewall. Reliability: three zones, a multi-zone database, and a pilot light region; open item, run the first drill.

<div class="slide"><table><thead><tr><th scope="col">Pillar</th><th scope="col">Our answer</th><th scope="col">Open item</th></tr></thead><tbody><tr><td>Security</td><td>Private subnets, least-privilege roles, encryption on</td><td>Add a web application firewall</td></tr><tr><td>Reliability</td><td>3 zones, multi-AZ DB, pilot-light DR region</td><td>Run the first DR drill</td></tr><tr><td>Performance</td><td>Load-tested sizing, CDN for media</td><td>Measure p99 from users</td></tr><tr><td>Cost</td><td>≈ $6,600 → ≈ $5,000 after improvements</td><td>Tag all resources by team</td></tr><tr><td>Operations</td><td>Everything in Terraform</td><td>Dashboards and alerts (Ch 18)</td></tr></tbody></table></div>

Performance: sizing from load tests, and a content delivery network for media; open item, measure p99 latency from real users. Cost: about 6,600 dollars, falling to about 5,000 after improvements; open item, tag everything by team. And operations: everything is in Terraform, with dashboards and alerts coming in [Chapter 18](../ch18/index.md). A good design always ends with an honest list of open items.
