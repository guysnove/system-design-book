---
title: "Infrastructure as code, and cost"
description: "Chapter 16, lesson 5 of System Design: From Zero to Advanced."
chapter: 16
lesson: 5
---

# Infrastructure as code, and cost

{{where}}

## Infrastructure as code

### Infrastructure as code (Terraform) { #s37 data-t=2012 }

Clicking through a web console to build infrastructure is slow, error-prone, and impossible to review. The professional approach is infrastructure as code: describe your infrastructure in text files, kept in version control, like application code. Here is Terraform, a popular tool. This block declares a storage bucket called chat media prod.

```{ .hcl }
resource "aws_s3_bucket" "media" {
  bucket = "chat-media-prod"
}
resource "aws_db_instance" "chat" {
  engine              = "postgres"
  instance_class      = "db.r6g.large"
  multi_az            = true          # standby in another zone
  backup_retention_period = 14         # days
  publicly_accessible = false
}
# $ terraform plan   → shows exactly what will change
# $ terraform apply  → makes reality match the code
```

This block declares a Postgres database: its size, multi AZ true, which keeps a standby in another zone, 14 days of backups, and not publicly accessible. Every important setting is visible, and reviewable by a colleague. Terraform plan shows exactly what would change, before anything happens. Terraform apply makes reality match the code.

The benefits are huge: environments can be recreated identically, changes are reviewed and recorded, and a disaster recovery region can be built from the same files. Similar tools include AWS CloudFormation, Pulumi, and the AWS CDK.

### Separate environments, separate accounts { #s38 data-t=2085 }

Infrastructure as code makes environments consistent. The same Terraform code, with different settings, builds a development environment, small and switched off at night, a staging environment that looks like production but smaller, and production itself. Best practice is to put each environment in a separate cloud account.

<figure markdown="span">![Picture: Separate environments, separate accounts. It shows: Dev account; small, off at night; Same Terraform code; Staging account; different settings; like production, smaller; Production account; few people can change it](../../assets/fig/16-38.webp){ width=1118 height=785 loading=lazy }</figure>

A mistake in development, or a leaked development key, cannot touch production, and only a few people, or only the deployment pipeline, can change production at all. It is the bulkhead idea from [Chapter 13](../ch13/index.md), applied to permissions.

### Pets vs cattle: immutable infrastructure { #s39 data-t=2128 }

A famous comparison: pets versus cattle. Pets are servers with names, like chat server 03, patched and adjusted by hand for years. Nobody knows exactly what is installed on them, and losing one is a crisis. Cattle are identical servers, built from the same image or container, and never repaired by hand.

<div class="slide sides"><div><b>Pets</b><small>Servers with names, nursed back to health</small><ul><li>‘chat-server-03’ patched by hand for years</li><li>Nobody knows exactly what is installed</li><li>Losing it is a crisis</li></ul></div><div><b>Cattle</b><small>Identical servers, replaced, never repaired</small><ul><li>Built from an image or container</li><li>To change: build a new image, replace servers</li><li>Losing one is routine</li></ul></div></div>

To change anything, you build a new image, and replace the servers. Losing one is routine; autoscaling simply creates another. This is called immutable infrastructure, and it is what makes autoscaling, fast recovery, and reliable deployments possible. In the cloud, treat servers as cattle.

### Keeping code and reality in sync { #s40 data-t=2176 }

Terraform remembers what it created in a state file, stored remotely, for example in a bucket, and locked, so two engineers cannot apply changes at the same moment, a concurrency lesson from [Chapter 14](../ch14/index.md). Drift happens when someone changes a setting by hand in the web console.

<div class="slide"><ol><li>Terraform keeps a ‘state’ file: what it created, stored remotely and locked</li><li>Drift: someone changes a setting by hand in the console</li><li>terraform plan reveals drift; the code wins on the next apply</li><li>Rule: no hand changes in production — change the code, review, apply</li></ol></div>

Terraform plan reveals the difference, and the next apply puts the code’s version back, which can surprise whoever made the manual change. So teams adopt a simple rule: no hand changes in production. Change the code, get it reviewed, and apply it. In an emergency, a hand change is allowed, but it must be copied into the code immediately afterwards.

## Cost

### Paying for compute: three pricing models { #s41 data-t=2225 }

Now money. Compute can be bought three ways. On demand is full price, with no commitment: start and stop anytime. It suits spiky or brand new workloads. Commitments, called reserved instances or savings plans, give discounts up to about 70%, in exchange for promising a level of usage for one or three years.

<div class="slide wide"><table><thead><tr><th scope="col">Model</th><th scope="col">Discount vs on-demand</th><th scope="col">Catch</th><th scope="col">Use for</th></tr></thead><tbody><tr><td>On-demand</td><td>0% (full price)</td><td>None: start and stop anytime</td><td>Spiky or new workloads</td></tr><tr><td>Commitment (reserved / savings plans)</td><td>Up to ~70%</td><td>Commit to 1 or 3 years of usage</td><td>Steady baseline</td></tr><tr><td>Spot / preemptible</td><td>Up to ~90%</td><td>Can be taken back with ~2 min warning</td><td>Batch jobs, CI, stateless workers</td></tr></tbody></table></div>

They suit your steady baseline: the servers you always run. Spot, or preemptible, capacity is the provider’s spare capacity, at discounts up to about 90%. The catch: it can be taken back with only a couple of minutes’ warning. It suits batch jobs, build pipelines, and stateless workers that can be interrupted.

A common strategy: commitments for the baseline, on demand for daily peaks, and spot for interruptible work.

### Where cloud bills surprise people { #s42 data-t=2284 }

Where do cloud bills surprise people? The biggest surprise is data transfer. Sending data into the cloud is usually free, but sending data out to the internet, or between regions, costs per gigabyte. A video app can pay more for bandwidth than for servers. NAT gateways charge per hour and per gigabyte, so heavy outbound traffic from private servers adds up quickly.

<div class="slide"><ol><li>Data transfer OUT to the internet and between regions (data IN is usually free)</li><li>NAT gateways: charged per hour and per GB processed</li><li>Idle resources: forgotten test servers, unattached disks, old snapshots</li><li>Over-sized machines running at 5% CPU</li><li>Logs: storing every debug line forever</li><li>Managed service markup at large scale</li></ol></div>

Idle resources: test servers nobody turned off, disks left behind after their server was deleted, and years of old snapshots. And over-sized machines, running at 5% CPU. Logs, when every debug line is stored forever. And at large scale, the markup on managed services. The cloud makes spending as easy as it makes scaling.

That is why cost must be designed, not discovered at the end of the month.

### Cost control habits (FinOps) { #s43 data-t=2346 }

The practice of managing cloud costs is called FinOps. Six habits go a long way. Tag every resource with its team and environment, so you can see who spends what. Set budgets with alerts, for example at 80% of the monthly budget, and enable anomaly detection. Right-size: a machine averaging 8% CPU can probably be half the size.

<div class="slide"><table><thead><tr><th scope="col">Habit</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Tag everything</td><td>team=chat, env=prod → see who spends what</td></tr><tr><td>Budgets and alerts</td><td>Alert at 80% of the monthly budget; anomaly detection</td></tr><tr><td>Right-size</td><td>Average CPU 8% → move to a machine half the size</td></tr><tr><td>Turn off what sleeps</td><td>Dev and test environments off at night and weekends (-65% hours)</td></tr><tr><td>Use CDN and caching</td><td>Serve repeat downloads from the edge, not the region</td></tr><tr><td>Review monthly</td><td>Top 10 cost items, with owners</td></tr></tbody></table></div>

Turn off what sleeps: development and test environments can be switched off at night and on weekends, cutting their hours by about two thirds. Use content delivery networks and caching to serve repeat downloads from the edge, which is cheaper than from the region. And review the top ten cost items every month, each with an owner. Cost is a design requirement, just like latency.

### Unit economics: cost per user { #s44 data-t=2402 }

A powerful cost habit is unit economics: dividing the bill by a business number. 6,600 dollars a month for 2 million monthly users is about a third of a cent per user per month. Now the total bill matters less than the trend. If the bill grows 10% while users grow 30, efficiency is improving: good.

<div class="slide sums"><p class="soft">Monthly cloud bill: $6,600 · Monthly active users: 2,000,000</p><p>Cost per user = 6,600 ÷ 2,000,000 = $0.0033 per user per month</p><p class="key">Bill grows 10% but users grow 30% → efficiency improved</p><p class="key">Bill grows 30% but users grow 5% → investigate</p></div>

If the bill grows 30% while users grow five, something is wasteful: investigate. Cost per user, per order, or per message makes cloud spending a business conversation.

## Strategy

### Vendor lock-in and multi-cloud { #s45 data-t=2442 }

A strategic question: vendor lock-in. One approach is to embrace one provider deeply, using its best managed services fully. You build faster, with fewer moving parts. But moving to another provider later becomes expensive. The other approach is to stay portable, using containers, Kubernetes, and open source databases, perhaps even running on several clouds.

<div class="slide sides"><div><b>Embrace one provider deeply</b><ul><li>Use the best managed services fully</li><li>Faster to build, fewer moving parts</li><li>Switching later is expensive</li></ul></div><div><b>Stay portable / multi-cloud</b><ul><li>Containers, Kubernetes, open-source databases</li><li>Negotiating power, regulatory comfort</li><li>Lowest-common-denominator features, double the expertise</li></ul></div></div>

You gain negotiating power, and some regulators like it. But you limit yourself to features all clouds share, and your team needs expertise in several platforms. Most companies choose one primary provider, keep their data in open formats, and avoid lock-in only where it is cheap to do so.

### Hybrid cloud { #s46 data-t=2493 }

Some organizations run a hybrid cloud: partly in the cloud, partly on their own premises. A bank may keep its core ledger in its own data centre for regulatory reasons, while its mobile apps run in the cloud. A factory needs local, low-latency control of its machines. The two sides connect with private links, such as VPNs or dedicated lines.

<div class="slide"><p class="intro">Some systems run partly in the cloud and partly on-premises:</p><ol><li>Banks: core ledger in their own data centre, mobile apps in the cloud</li><li>Factories: machines need local, low-latency control</li><li>Connected with private links (VPN, dedicated lines)</li><li>Costs: two environments to secure and operate</li></ol></div>

The cost is operating and securing two environments. Hybrid is common in large, regulated organizations, and usually unnecessary for a new product.

### A checklist: the well-architected pillars { #s47 data-t=2534 }

The major providers publish well-architected frameworks: checklists for reviewing a cloud design. Their pillars make good questions. Operational excellence: can we deploy, monitor, and recover routinely? Security: least privilege, encryption, and who can delete production? Reliability: what happens when a zone fails, and have we tested it? Performance efficiency: are we using the right resource types, scaling with demand? Cost optimization: do we know what we spend, and why? And sustainability: are we wasting energy on idle resources? Use these questions on every design, including the one we build now.

<div class="slide"><table><thead><tr><th scope="col">Pillar</th><th scope="col">Question to ask</th></tr></thead><tbody><tr><td>Operational excellence</td><td>Can we deploy, monitor, and recover routinely?</td></tr><tr><td>Security</td><td>Least privilege? Encryption? Who can delete production?</td></tr><tr><td>Reliability</td><td>What happens when a zone fails? Tested?</td></tr><tr><td>Performance efficiency</td><td>Right resource types, scaling with demand?</td></tr><tr><td>Cost optimization</td><td>Do we know what we spend, and why?</td></tr><tr><td>Sustainability</td><td>Are we wasting energy on idle resources?</td></tr></tbody></table></div>

### Quick check

{{ask 16/5}}
