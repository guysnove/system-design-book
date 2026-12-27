---
title: "Delivery at scale"
description: "Chapter 17, lesson 5 of System Design: From Zero to Advanced."
chapter: 17
lesson: 5
---

# Delivery at scale

{{where}}

## Delivery at scale

### GitOps: Git as the source of truth for deployments { #s37 data-t=1802 }

A popular way to deploy to Kubernetes is GitOps. The desired state of every environment, which image version, how many replicas, which settings, is stored in a Git repository. To deploy, an engineer, or the pipeline, opens a pull request changing the image tag from 1.42 to 1.43.

<figure markdown="span">![Picture: GitOps: Git as the source of truth for deployments. It shows: pull request; watch; make it match; Engineer; Config repo; GitOps agent (Argo CD, Flux); Cluster; chat-api: image 1.43, replicas 6; inside the cluster; actual state](../../assets/fig/17-37.webp){ width=1280 height=136 loading=lazy }</figure>

An agent running inside the cluster, such as Argo CD or Flux, watches the repository, and continuously makes the cluster match it. To roll back, revert the commit. Every deployment is a reviewed, recorded Git change, and if someone changes the cluster by hand, the agent puts it back, the same drift idea from [Chapter 16](../ch16/index.md).

### Infrastructure changes go through a pipeline too { #s38 data-t=1855 }

Infrastructure changes deserve the same pipeline. When an engineer opens a pull request changing Terraform code, the pipeline automatically runs terraform plan, and posts the result as a comment. The reviewer sees exactly what will be created, changed, or destroyed. After merge, the pipeline applies the change to staging, then production.

<div class="slide"><p class="intro">Terraform from Chapter 16, delivered like application code:</p><ol><li>Pull request → automatic ‘terraform plan’ posted as a comment</li><li>Reviewer reads exactly what will be created, changed, or destroyed</li><li>Merge → pipeline applies to staging, then production</li><li>Policy checks block dangerous changes (public buckets, open databases)</li></ol></div>

And policy checks automatically block dangerous changes, like a public storage bucket or a database open to the internet, before any human even reviews them. Policies written as code are called policy as code.

### Securing the pipeline (software supply chain) { #s39 data-t=1898 }

A pipeline that can deploy to production is a valuable target for attackers. If they can change what the pipeline builds, they reach every user. This is called a software supply chain attack. Defenses: scan dependencies and images for known vulnerabilities on every build.

<div class="slide"><p class="intro">The pipeline can deploy to production — so attackers target it:</p><ol><li>Scan dependencies and images for known vulnerabilities on every build</li><li>Pin versions; record an SBOM (bill of materials: what’s inside)</li><li>Sign artifacts; production runs only signed images</li><li>Pipeline credentials: short-lived, least privilege, no secrets in logs</li></ol></div>

Pin library versions, and record a software bill of materials, an SBOM, listing exactly what is inside each artifact, so when a new vulnerability is announced, you can find affected services in minutes. Sign artifacts in the pipeline, and configure production to run only signed images. And give the pipeline short-lived, least-privilege credentials, never printing secrets into logs. We return to security in [Chapter 19](../ch19/index.md).

## Measuring delivery

### The DORA metrics { #s40 data-t=1954 }

How do we know if a team delivers well? Years of research by the DORA group, published in the book Accelerate and the annual State of DevOps reports, identified four key metrics, and DORA has since added a fifth. Two measure speed. Deployment frequency: how often do we deploy to production? And lead time for changes: how long from a commit to running in production? The other three measure stability.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Question</th><th scope="col">Measures</th></tr></thead><tbody><tr><td>Deployment frequency</td><td>How often do we deploy to production?</td><td>Speed</td></tr><tr><td>Lead time for changes</td><td>Commit → running in production: how long?</td><td>Speed</td></tr><tr><td>Change failure rate</td><td>What % of deployments cause a problem?</td><td>Stability</td></tr><tr><td>Failed deployment recovery time</td><td>When a deployment breaks something, how fast is it fixed?</td><td>Stability</td></tr><tr><td>Deployment rework rate</td><td>What % of deployments are unplanned fixes?</td><td>Stability (newest)</td></tr></tbody></table></div>

Change failure rate: what percentage of deployments cause a problem? Failed deployment recovery time, which used to be called time to restore service: when a deployment breaks something, how quickly is it fixed? And the newest, deployment rework rate: how many deployments were unplanned, made only to fix a problem in production? The most important finding: speed and stability tend to go together. Speed and stability are not enemies. Small batches, automation, and fast rollback improve both.

### Where does lead time go? { #s41 data-t=2007 }

To improve lead time, measure where it goes. In this example team, a commit waits 26 hours for someone to review it, two more hours until merge, one hour in the pipeline, and then three and a half days for the weekly release. The total is about five days, but only about one hour is actual automated work. The rest is waiting.

<div class="slide sums"><p class="soft">Commit → waiting for review: 26 hours</p><p class="soft">Review → merge: 2 hours</p><p class="soft">Merge → pipeline finished: 1 hour</p><p class="soft">Waiting for the weekly release: 3.5 days</p><p class="key">Total ≈ 5 days, of which only ~1 hour is actual automated work</p><p class="key">Fix the waiting first: faster reviews, release on demand</p></div>

So the biggest win is not a faster test runner, but faster reviews, and releasing on demand instead of weekly. This kind of analysis is called value stream mapping, and it often surprises teams.

## Platform engineering

### Platform engineering: paved roads { #s42 data-t=2049 }

As companies grow, a new problem appears: 50 teams, each building their own pipelines, deployment scripts, and monitoring, with lots of duplicated and inconsistent work. Platform engineering answers with a paved road: a platform team offers ready-made templates, so creating a new service, with its pipeline, security scans, canary deployment, and dashboards, takes ten minutes.

<div class="slide sides"><div><b>The problem</b><ul><li>50 teams each building their own pipeline, monitoring, deploy scripts</li><li>Lots of duplicated, inconsistent work</li></ul></div><div><b>The paved road</b><ul><li>A platform team offers templates: new service + pipeline + dashboards in 10 minutes</li><li>Teams may leave the road, but the road is the easy way</li></ul></div></div>

Teams may leave the road if they truly need to, but the paved road is the easy way, so most stay on it. Netflix and Spotify are well-known examples of this approach.

### Quick check

{{ask 17/5}}
