---
title: "Quiz and practice"
description: "Chapter 4 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 4
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Turn vague wishes into measurable requirements, and write down your constraints and assumptions.
2. A few formulas cover most estimates. Requests per second is the daily count divided by 86,400, times a peak factor. Storage is items, times size, times copies. And bits are bytes times eight.
3. Aim for the right order of magnitude, then let each number drive a design decision.

!!! warning "People often say"

    **“An estimate is useless unless it is exact.”**

    Beginners sometimes refuse to estimate because they do not know the real numbers. But a rough estimate with clear assumptions is enormously better than none. It tells you whether you need one server or a thousand. And once the system is live, you replace the assumptions with real measurements, and refine.

## Think it through

Try to answer in your own words before you open each answer.

??? question "An app has 3 million monthly active users and 600,000 daily active users. What is its stickiness, and is that high or low for a chat app?"

    600,000 divided by 3 million is 20%. That is low for a chat app, where 50% or more is common.

??? question "A service receives 10 million requests per day, with a peak factor of four. What is the peak requests per second?"

    10 million divided by 86,400 is about 116 per second on average. Times four, about 460 at peak.

??? question "One gigabyte is uploaded every minute, all day long. What bandwidth is that, in megabits per second?"

    One gigabyte per 60 seconds is about 16.7 megabytes per second. Times eight is about 133 megabits per second. Don’t forget the eight.

## Check yourself

{{quiz}}

## Practice

Estimate a photo sharing app with 5 million daily users. Write your assumptions first: uploads per user, photo size, views per photo, and the peak factor. Then compute peak upload and view rates, storage per year with three copies, and outbound bandwidth. Finally, write the design consequence of each number.
