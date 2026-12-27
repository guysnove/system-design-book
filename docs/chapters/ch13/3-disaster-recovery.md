---
title: "Disaster recovery"
description: "Chapter 13, lesson 3 of System Design: From Zero to Advanced."
chapter: 13
lesson: 3
---

# Disaster recovery

{{where}}

### RTO and RPO { #s23 data-t=1237 }

Disaster recovery planning uses two numbers. The recovery point objective, or RPO, is how much data you can afford to lose, measured in time: the gap between the last safe copy of your data and the disaster. An RPO of one hour means losing up to an hour of transactions is acceptable.

<figure markdown="span">![A timeline: the last good copy, the disaster, the service restored. The time before the disaster is the RPO: how much data you can afford to lose. The time after it is the RTO: how long you can afford to be down.](../../assets/fig/13-23.webp){ width=1280 height=415 loading=lazy }</figure>

An RPO of zero means no committed data may ever be lost. The recovery time objective, or RTO, is how long you can afford to be down: from the disaster until service is restored. An RTO of four hours, or of one minute.

These two numbers come from the business, not from engineers: how much does each hour of downtime cost, and how much does each lost transaction cost? Once they are known, they decide the architecture, as we will see next.

### Backups: the last line of defense { #s24 data-t=1297 }

An important warning: replication is not a backup. If someone runs a bad delete command, every replica faithfully deletes the same data within milliseconds. Replication protects against machines dying, not against mistakes. Backups protect against mistakes. A classic rule is 3-2-1: three copies of the data, on two different kinds of storage, with one copy off-site.

<div class="slide"><p class="intro">Replication is not a backup:</p><ol><li>A bad DELETE replicates to every replica in milliseconds</li><li>3-2-1 rule: 3 copies, 2 kinds of storage, 1 off-site</li><li>Point-in-time recovery: snapshot + logs → restore to 10:41:59</li><li>A backup you never restored is only a hope — test restores regularly</li></ol></div>

Modern databases also offer point-in-time recovery: a nightly snapshot plus the continuous change log lets you restore to any second, for example one second before the bad command. And the most important rule: a backup you have never restored is only a hope. Teams have discovered, during a disaster, that their backups were empty or unreadable.

So good teams restore backups automatically and regularly, and measure how long it takes.

### Disaster recovery strategies { #s25 data-t=1359 }

The AWS Well-Architected Framework describes four common disaster recovery strategies, and they apply on any cloud. Backup and restore: keep backups in another region, and rebuild everything from them after a disaster. Cheapest, but recovery takes hours, and you lose whatever happened since the last backup.

<div class="slide wide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">How</th><th scope="col">RPO</th><th scope="col">RTO</th><th scope="col">Cost</th></tr></thead><tbody><tr><td>Backup &amp; restore</td><td>Restore backups in another region</td><td>hours</td><td>hours to a day</td><td>$</td></tr><tr><td>Pilot light</td><td>Data replicated; minimal servers ready to scale</td><td>minutes</td><td>tens of min</td><td>$$</td></tr><tr><td>Warm standby</td><td>Smaller full copy running, scale up on failover</td><td>seconds-min</td><td>minutes</td><td>$$$</td></tr><tr><td>Multi-site active-active</td><td>Full copies serving traffic everywhere</td><td>≈ 0-seconds</td><td>≈ seconds</td><td>$$$$</td></tr></tbody></table></div>

Pilot light: data is continuously replicated to the other region, and the core infrastructure exists in a minimal form, like a pilot light in a gas heater, ready to be scaled up. Minutes of data loss, tens of minutes to recover. Warm standby: a smaller but fully working copy runs all the time, and scales up on failover.

And multi-site active-active: full copies serving traffic in several regions, with near-zero data loss and recovery in seconds, at the highest cost. The RTO and RPO tell you which row you need, and the cost column tells the business what that choice means.

### Choosing a DR strategy with numbers { #s26 data-t=1429 }

How does a team actually choose a strategy? With rough numbers. Suppose the main region costs 40,000 dollars a month, and downtime costs about 5,000 dollars an hour. Backup and restore adds only a thousand dollars a month, but one disaster with a 24-hour recovery loses about 120,000 dollars.

<div class="slide sums"><p class="soft">Main region costs $40,000 / month; downtime costs ~$5,000 / hour</p><p>Backup &amp; restore: +$1,000/mo · RTO ~24 h → one disaster ≈ $120,000 lost</p><p>Warm standby (25%): +$10,000/mo · RTO ~15 min → ≈ $1,250 lost</p><p>Active-active: +$40,000/mo · RTO ~0</p><p class="key">If a region disaster is rare (say once in 5 years), compare expected loss with yearly cost</p></div>

A warm standby at a quarter capacity adds 10,000 a month, but a 15-minute recovery loses only about 1,250. Active-active doubles the cost, for near-zero downtime. Then you weigh these against how often a regional disaster happens, perhaps once in five years, and against harder costs like reputation and legal obligations.

Banks and hospitals usually pay for warm standby or more. A small startup often chooses backups. There is no single right answer, only an informed trade-off.

### A warm-standby multi-region deployment { #s27 data-t=1495 }

Here is a warm standby across two regions. The primary region serves all traffic at full capacity, with its database. The standby region runs the same software at, say, 20% capacity, with a replica database about a second behind.

<figure markdown="span">![Warm standby. Global DNS sends 100% of users to the primary region, which now fails together with its database. A standby region runs with 20% of the capacity and a replica database that is about 1 second behind. On failover, it grows and gets the users.](../../assets/fig/13-27.webp){ width=1167 height=780 loading=lazy }</figure>

It is tested regularly with a small amount of real traffic, so nobody discovers on the day of a disaster that it does not actually work. When the primary region fails, the replica is promoted, [autoscaling](../../glossary.md#autoscaling){.term} grows the standby to full capacity, and the global DNS, or front door service, redirects users. RPO: about one second, the replication lag.

RTO: perhaps 10 to 15 minutes, mostly scaling up. For most businesses, including many payment systems, this is an excellent balance.

### Active-passive vs active-active regions { #s28 data-t=1553 }

With two regions, there are two main styles. In active-passive, one region serves all traffic, and the other waits, receiving replicated data. It is simpler, because all writes happen in one place, but failover takes minutes, and the standby capacity mostly sits idle.

<div class="slide sides"><div><b>Active-passive</b><small>One region serves; the other waits</small><ul><li>Simple: one place for writes</li><li>Failover takes minutes</li><li>Standby capacity sits mostly idle</li></ul></div><div><b>Active-active</b><small>Both regions serve users</small><ul><li>Users served nearby → lower latency</li><li>Losing a region only shifts traffic</li><li>Hard: conflicting writes in two places</li></ul></div></div>

In active-active, both regions serve users at the same time, usually each serving the users closest to it. Latency is lower, and losing a region simply shifts traffic. But it is much harder, because the same data might be changed in two places at once.

A common compromise: partition users by home region, so each user’s writes go to one region, while reads are served everywhere.

### Quick check

{{ask 13/3}}
