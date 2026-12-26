---
title: "Quiz and practice"
description: "Chapter 16 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 16
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. The cloud is on-demand, pay-per-use infrastructure, rented through an API. The provider secures the cloud itself; securing what you put in it is your job.
2. Build on regions and zones, private networks, least privilege access, and managed services, and define it all as code.
3. Choose compute by workload, virtual machines, containers, Kubernetes, or serverless, and design for cost from the first day, especially data transfer and storage.

!!! warning "People often say"

    **“Moving to the cloud automatically makes a system cheaper and more reliable.”**

    A server copied as-is into a single cloud zone is just as fragile, and often more expensive. The cloud provides the tools: zones, autoscaling, managed services, and flexible pricing. The savings and reliability come from how you design and operate with them.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Your database must not be reachable from the internet. Where do you put it, and what controls who can connect?"

    In a private subnet with no route from the internet, protected by a security group that allows its port only from the app servers’ security group.

??? question "A nightly video encoding batch job can be interrupted and restarted. Which pricing model fits it best?"

    Spot, or preemptible, capacity. It can be up to about 90% cheaper, and the occasional interruption is fine for restartable batch work.

??? question "Why use a pre-signed URL for photo uploads, instead of sending photos through your API servers?"

    The phone uploads directly to object storage. That saves your servers’ CPU and bandwidth, scales automatically, and the permission is temporary and limited to one key.

## Check yourself

{{quiz}}

## Practice

Plan a cloud deployment for an online course platform, with videos and quizzes. Choose a region and justify it, and draw the network with its subnets. Choose compute for the web application, and for video transcoding. Estimate the monthly cost with a provider’s pricing calculator, and find the biggest item. And write the permissions the transcoding job needs, and nothing more.
