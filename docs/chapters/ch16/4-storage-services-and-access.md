---
title: "Storage, services and access"
description: "Chapter 16, lesson 4 of System Design: From Zero to Advanced."
chapter: 16
lesson: 4
---

# Storage, services and access

{{where}}

## Storage

### Three kinds of cloud storage { #s29 data-t=1589 }

The cloud offers three kinds of storage. Block storage is like a hard disk plugged into one virtual machine. It is fast, and used for operating system disks and databases. On AWS it is called EBS. File storage is like a shared network drive, with folders and files, that many servers can use at once.

<div class="slide wide"><table><thead><tr><th scope="col">Type</th><th scope="col">Like…</th><th scope="col">Accessed as</th><th scope="col">Use for</th></tr></thead><tbody><tr><td>Block storage</td><td>A hard disk plugged into one VM</td><td>A disk drive (EBS)</td><td>Databases, OS disks</td></tr><tr><td>File storage</td><td>A shared network drive</td><td>Folders and files (EFS)</td><td>Shared files between servers</td></tr><tr><td>Object storage</td><td>An infinite warehouse of labeled boxes</td><td>HTTP: PUT / GET by key (S3)</td><td>Photos, videos, backups, logs, data lakes</td></tr></tbody></table></div>

Object storage is like an infinite warehouse of labeled boxes. You store an object, any file, under a key, with an HTTP `PUT`, and get it back with a `GET`. There are no folders really, just keys like `photos/2026/cat.jpg`. Amazon S3 is the famous example. It is where photos, videos, backups, logs, and data lakes live.

### Block storage performance: IOPS and throughput { #s30 data-t=1644 }

Block storage has two performance numbers. IOPS, input output operations per second, counts small, random reads and writes. Throughput counts megabytes per second, for big sequential reads and writes. A database needs many IOPS, because it reads and writes small pages all over the disk. Video processing needs throughput. Cloud disks let you choose and pay for the level you need.

<div class="slide"><ol><li>IOPS: input/output operations per second (small random reads and writes)</li><li>Throughput: megabytes per second (big sequential reads and writes)</li><li>Databases need IOPS; video processing needs throughput</li><li>Cloud disks let you pay for the performance level you need</li></ol></div>

A slow database in the cloud is often simply a disk with too few IOPS.

### Object storage: the cloud’s workhorse { #s31 data-t=1684 }

Object storage is the workhorse of the cloud. Its size is virtually unlimited, and you pay per gigabyte per month, plus a small charge per request. It is designed for extreme durability: Amazon states 11 nines, 99.999999999%, by storing copies across several zones. The details depend on the storage class: a cheaper single-zone class keeps its copies in one zone, so losing that zone can lose the data. And durability does not protect you from your own mistakes, so turn on versioning for important files. In practice, losing a file because of the storage itself is almost unheard of.

<div class="slide"><ol><li>Virtually unlimited size; you pay per GB-month stored and per request</li><li>Designed for 99.999999999% (11 nines) durability: copies across zones</li><li>Storage classes: hot (standard) → infrequent access → archive (cheapest, slow to read)</li><li>Lifecycle rules: ‘move to archive after 90 days, delete after 7 years’</li><li>Pre-signed URLs: let a phone upload directly, without passing through your servers</li></ol></div>

It offers storage classes: standard for frequently used data, cheaper classes for data read rarely, and archive classes that cost very little, but take minutes or hours to read. Lifecycle rules move data automatically: for example, move to archive after 90 days, and delete after seven years.

And pre-signed URLs let a phone upload a photo directly to storage, with a temporary permission, without the file passing through your own servers. That saves bandwidth and server load, and this chapter’s worked example uses it.

## Managed services

### Managed services: rent the building blocks { #s32 data-t=1757 }

One of the biggest benefits of the cloud is managed services: rented versions of the building blocks from this book. A managed relational database, like Amazon RDS or Aurora, Google Cloud SQL, or Azure SQL, handles backups, [failover](../../glossary.md#failover){.term} to a standby, patching, and [read replicas](../../glossary.md#read-replica){.term}. Managed caches handle clustering and failover.

<div class="slide"><table><thead><tr><th scope="col">Building block (chapter)</th><th scope="col">Managed example</th><th scope="col">What the provider does for you</th></tr></thead><tbody><tr><td>Relational DB (Ch 6)</td><td>RDS / Aurora, Cloud SQL, Azure SQL</td><td>Backups, failover, patching, replicas</td></tr><tr><td>Cache (Ch 7)</td><td>ElastiCache, Memorystore</td><td>Clustering, failover</td></tr><tr><td>Queue / stream (Ch 9)</td><td>SQS, Kinesis, Pub/Sub, MSK</td><td>Durability, scaling</td></tr><tr><td>NoSQL (Ch 6, 11)</td><td>DynamoDB, Firestore, Cosmos DB</td><td>Partitioning, replication</td></tr><tr><td>Search (Ch 22)</td><td>OpenSearch Service</td><td>Cluster management</td></tr></tbody></table></div>

Managed queues and streams, managed NoSQL databases that partition and replicate automatically, and managed search clusters. Each one removes work that once needed specialists, and lets a small team run a system that would have needed a large operations group ten years ago. The price: a higher cost per unit than running it yourself, and some dependence on that provider.

### Managed or self-run? { #s33 data-t=1813 }

Should you use the managed service, or run it yourself on virtual machines? Use the managed service when your team is small, when running databases is not your competitive advantage, and when reliability matters more than control. For most teams, that is the default.

<div class="slide sides"><div><b>Use the managed service when…</b><ul><li>Your team is small</li><li>It’s not your competitive advantage</li><li>Reliability matters more than control</li><li>The default choice for most teams</li></ul></div><div><b>Consider self-running when…</b><ul><li>Huge scale makes the markup very costly</li><li>You need a version or setting not offered</li><li>You have specialists to run it 24/7</li><li>Portability across clouds is a hard requirement</li></ul></div></div>

Consider running it yourself when your scale is huge and the markup becomes very expensive, when you need a version or configuration the service does not offer, when you have specialists available around the clock, or when moving between clouds is a hard requirement. A useful question: “Would our customers notice if we were brilliant at running databases?” If not, rent it.

## Identity and access

### Identity and access management (IAM) { #s34 data-t=1861 }

Every action in the cloud, starting a server, reading a file, deleting a database, is an API call that must be authorized. Identity and access management, or IAM, decides who can do what. Applications should not use passwords stored in files. Instead, the chat servers assume a role, called `chat-app`, and automatically receive temporary credentials that expire after a short time.

<figure markdown="span">![The chat app servers take on a role called chat-app, with temporary credentials. The role may read and write the chat-media bucket. The billing database is not in its policy, so access is denied.](../../assets/fig/16-34.webp){ width=1280 height=614 loading=lazy }</figure>

The role has a policy listing exactly what it may do: read and write objects in the chat media bucket, and nothing else. If an attacker breaks into a chat server, they cannot touch the billing database, because the role simply does not allow it. This is least privilege again.

And for humans: require multi-factor authentication, and never use the all-powerful root account for daily work.

### Secrets: where passwords and keys belong { #s35 data-t=1920 }

Some secrets still exist: a database password, or an API key for the payment provider. Where should they live? Never in the code or the Git repository, where anyone with access, or any leak, exposes them. Not inside the container image. And never in a shared spreadsheet or chat message.

<div class="slide sides"><div><b>✗ Wrong places</b><ul><li>Inside the code or the Git repository</li><li>In the container image</li><li>In a shared spreadsheet or chat message</li></ul></div><div><b>✓ A secrets manager</b><small>AWS Secrets Manager, Vault, Key Vault…</small><ul><li>Encrypted, access controlled by IAM roles</li><li>Every read is logged</li><li>Automatic rotation: new DB password every 30 days</li></ul></div></div>

They belong in a secrets manager, such as AWS Secrets Manager, HashiCorp Vault, or Azure Key Vault. Secrets are stored encrypted, access is controlled by IAM roles, every read is logged, and secrets can be rotated automatically, for example a new database password every 30 days, without anyone seeing it.

### Encryption at rest and in transit { #s36 data-t=1971 }

Data should be encrypted in two places. In transit: as it travels between users, load balancers, servers, and databases, protected with TLS, the encryption behind HTTPS. That stops eavesdropping on the network. And at rest: on disks, in databases, in buckets, and in backups.

<div class="slide sides"><div><b>In transit</b><ul><li>TLS (HTTPS) between users, load balancer, servers, databases</li><li>Stops eavesdropping on the network</li></ul></div><div><b>At rest</b><ul><li>Disks, databases, buckets, backups encrypted</li><li>Keys held in a key management service (KMS), access logged</li></ul></div></div>

In the cloud this is usually a single setting, with the keys held in a key management service, which logs every use. If someone steals a disk or a backup file, they get only unreadable data. Turn both on by default.

### Quick check

{{ask 16/4}}
