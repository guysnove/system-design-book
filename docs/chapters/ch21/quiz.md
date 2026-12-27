---
title: "Quiz and practice"
description: "Chapter 21 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 21
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Content delivery networks put copies near viewers, and the cache hit ratio is king. Protect it with origin shields, clean cache keys, and versioned URLs.
2. For images, serve the right format at the right size, often resized on the fly at the edge.
3. For video, transcode into a ladder, package it into small segments, and let the player adapt to each viewer’s network. Then measure start time and rebuffering.

!!! warning "People often say"

    **“A faster origin server will fix slow video.”**

    For media, the limits are usually distance and bandwidth, not server speed. Caching close to viewers, and adapting quality to each viewer’s network, are what make video start fast and play smoothly.

## Think it through

Try to answer in your own words before you open each answer.

??? question "You deploy a new `app.js`, but users still get the old one for hours. What is the professional fix?"

    Versioned file names with a content fingerprint, cached for a year, while the HTML page, cached only briefly, points to the new name.

??? question "Why is video cut into segments of a few seconds, in several renditions?"

    So the player can switch quality at segment boundaries as the network changes, which is adaptive bitrate streaming, and so CDNs can cache them as ordinary HTTP files.

??? question "Adding signed tokens to segment URLs made your CDN hit ratio collapse. Why, and how do you fix it?"

    Each learner’s token made a unique cache key, so nothing was shared. Exclude the token from the cache key, and verify it at the edge before serving the cached file.

## Check yourself

{{quiz}}

## Practice

Design media delivery for a recipe app. Decide formats, sizes, and cache rules for photos in feeds and in full screen. Design the ladder and segment length for 30-second cooking clips, and decide whether they should autoplay on mobile data. Estimate the monthly bandwidth for 500,000 daily users. And choose the experience metrics for the main dashboard.
