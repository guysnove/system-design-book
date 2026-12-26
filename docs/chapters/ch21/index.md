---
title: "21. Content delivery and media systems"
description: "Chapter 21 of System Design: From Zero to Advanced."
chapter: 21
---

# 21. Content delivery and media systems

{{chapter_header}}

Images and video make up most of the bytes travelling across the internet. Delivering them quickly, to millions of people, on every kind of device and network, without an enormous bill, is its own branch of system design. In fact, any video you watch online is a good example of everything in this chapter.
{ .lead }

### Launch day for a video lesson { #s1 data-t=31 }

An education startup publishes a new video lesson, and 50,000 learners around the world press play in the first hour. All videos are served from one origin server in Frankfurt, connected to the internet with a ten gigabit per second link. Learners in Germany are happy. Learners in Brazil and India stare at a spinning wheel. Let’s do the math.

<figure markdown="span">![Picture: Launch day for a video lesson. It shows: Learners in Brazil; spinning wheel…; 200 ms away; 150 ms away; Learners in India; One origin server; Frankfurt, 10 Gbit/s link; 10 ms away; Learners in Germany; fine; 50,000 viewers x 3 Mbit/s = 150 Gbit/s needed](../../assets/fig/21-01.webp){ width=1280 height=709 loading=lazy }</figure>

50,000 viewers, each watching at 3 megabits per second, need 150 gigabits per second. The server’s link carries ten. No amount of faster code can fix this. And for distant viewers, every request also travels 200 milliseconds each way.

By the end of this chapter, you will know how [content delivery networks](../../glossary.md#cdn){.term} and adaptive streaming solve exactly this problem, and you will be able to design a video platform that plays smoothly for learners everywhere.

## By the end of this chapter you can

- Explain how a content delivery network works: edge locations, routing, cache hits and misses, and the origin shield.
- Control caching precisely, with HTTP headers, [versioned URLs](../../glossary.md#versioned-url){.term}, and invalidation.
- Optimize images, with modern formats, the right sizes, and on-the-fly resizing.
- Design a complete video pipeline: upload, [transcoding](../../glossary.md#transcoding){.term}, packaging, and [adaptive bitrate streaming](../../glossary.md#adaptive-bitrate){.term}.
- Estimate bandwidth costs, and measure what viewers actually experience.

Our demonstration designs a video lesson platform, like the ones that deliver online courses.

### Words you will meet in this chapter { #s3 data-t=145 }

A few words first. The origin is where the master copy lives. An edge, or point of presence, is a CDN location near users that keeps copies. A hit means the content was found in the cache; a miss means it had to be fetched from further away. TTL, time to live, is how long a cached copy may be used.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Origin</td><td>Where the master copy of the content lives</td></tr><tr><td>Edge / PoP</td><td>A CDN location near users that keeps copies</td></tr><tr><td>Hit / miss</td><td>Found in the cache / had to fetch from further away</td></tr><tr><td>TTL</td><td>How long a cached copy may be used</td></tr><tr><td>Transcoding</td><td>Converting video into other sizes and bitrates</td></tr><tr><td>Rendition / segment</td><td>One version of a video / a few-second piece of it</td></tr></tbody></table></div>

Transcoding converts a video into other sizes and bitrates. A rendition is one version of a video, and a segment is a piece of a few seconds. All of these appear in this chapter.

{{lessons}}
