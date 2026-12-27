---
title: "16. Cloud architecture"
description: "Chapter 16 of System Design: From Zero to Advanced."
chapter: 16
---

# 16. Cloud architecture

{{chapter_header}}

Every design we have drawn so far, servers, databases, [caches](../../glossary.md#cache){.term}, and queues, has to run somewhere. Today, most new systems run in the cloud. In this chapter we learn what the cloud really is, its main building blocks, how to put them together safely, and how to keep the bill under control.
{ .lead }

### Two startups, one viral morning { #s1 data-t=28 }

Two small startups each launch a photo app. Startup A bought four servers and put them in a rented rack. Startup B runs in the cloud, with automatic scaling. One morning, a celebrity shares both apps, and traffic jumps 50 times. Startup A’s four servers collapse. Ordering more hardware takes days.

<figure markdown="span">![Two startups get 50 times more traffic. Startup A bought 4 servers, and its site is down for 3 days while it waits for hardware. Startup B uses the cloud with autoscaling. It grows from 4 to 180 servers in 10 minutes, and later goes back to 4.](../../assets/fig/16-01.webp){ width=1280 height=620 loading=lazy }</figure>

By the time it arrives, the excitement has passed, and the users have gone. Startup B’s system notices the load, and within ten minutes grows from four servers to 180. When the excitement fades in the evening, it shrinks back to four, and the company pays for the extra servers only for those hours.

But the cloud is not magic, and not automatically cheap. Startup B’s bill could also explode if it is designed carelessly. By the end of this chapter, you will be able to design a secure, scalable, cost-aware cloud deployment for our messaging app.

## By the end of this chapter you can

- Explain what the cloud is: the service models called IaaS, PaaS, and SaaS, and the shared responsibility model, which says who must secure what.
- Use regions, [availability zones](../../glossary.md#region-zone){.term}, and virtual private networks correctly.
- Choose the right kind of compute: virtual machines, [containers](../../glossary.md#container){.term}, [Kubernetes](../../glossary.md#kubernetes){.term}, or [serverless functions](../../glossary.md#serverless){.term}.
- Choose storage and managed services, and automate everything with infrastructure as code.
- Estimate and control costs.

The worked example deploys the messaging app to the cloud, with a real cost estimate.

### Words you will meet in this chapter { #s3 data-t=141 }

Some words first. A region is a geographic area, and a zone is one independent group of data centers inside it. A VPC is your private network in the cloud, and a subnet is a slice of it. A VM is a rented virtual computer, and a container is a lightweight package of your app.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Region / zone</td><td>A geographic area / one independent data center group inside it</td></tr><tr><td>VPC, subnet</td><td>Your private network in the cloud / a slice of it</td></tr><tr><td>VM, container</td><td>A rented virtual computer / a lightweight package of your app</td></tr><tr><td>Serverless</td><td>Run code without managing any servers; pay per use</td></tr><tr><td>Managed service</td><td>A building block the provider operates for you</td></tr><tr><td>IaC</td><td>Infrastructure described as code files</td></tr></tbody></table></div>

Serverless means running code without managing any servers, paying per use. A managed service is a building block the provider operates for you. And IaC, infrastructure as code, means describing your infrastructure in code files. Each gets its own explanation shortly.

{{lessons}}
