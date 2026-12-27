---
title: "Quiz and practice"
description: "Chapter 1 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 1
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. A system is a set of components, each with a clear job, working together toward one goal. System design is deciding those components, their jobs, how they communicate, and where data lives.
2. Requirements come first. Functional requirements say what the system does. Non-functional requirements, such as scalability, reliability, availability, and maintainability, say how well it must do it, and they drive the design.
3. Every design decision is a trade-off. A good engineer names what is gained, what is paid, and why that choice fits the requirements.

!!! warning "People often say"

    **“There is one correct design for every system, and experts simply know it.”**

    In reality, there are many reasonable designs. The design we built in this chapter would be wrong for a hundred million users, and the design for a hundred million users would be wasteful and slow to build for a thousand. A design is only right or wrong relative to its requirements.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Is “messages should be delivered within one second” a functional or a non-functional requirement?"

    It is non-functional. Sending a message is the feature. “Within one second” describes how well that feature performs.

??? question "A service has an availability of 99.9%. Roughly how much downtime does that allow per year?"

    One minus 0.999 is 0.001. Multiply by 8,760 hours, and you get 8.76 hours. About eight hours and 46 minutes per year.

??? question "In our messaging design, why does the server reply “stored” only after the database has saved the message?"

    Because if it replied first, and then crashed before saving, Alice would believe her message was sent, while it was actually lost. Confirming only after storing protects our most important requirement.

## Check yourself

{{quiz}}

## Practice

Design a shared to-do list app for a family, where everyone can add and complete tasks. Write three functional and three non-functional requirements. List what is out of scope. Draw a high-level diagram using this chapter’s shapes. Sketch your tables. And finally, name one weakness of your design and the trade-off you accepted. Follow the same six steps we used for the messaging app.
