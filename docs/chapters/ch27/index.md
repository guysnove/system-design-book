---
title: "27. Object-oriented design"
description: "Chapter 27 of System Design: From Zero to Advanced."
chapter: 27
---

# 27. Object-oriented design

{{chapter_header}}

Until now, we’ve designed systems made of services, databases, and queues. In this chapter, we zoom in, inside one service, to the design of the code itself: how to split it into objects with clear responsibilities, so that it stays easy to understand, test, and change for years. This is also a common interview format, often called low-level design.
{ .lead }

### The function that grew { #s1 data-t=33 }

In year one, our messaging app has a function called `send_notification`. It has 40 lines. It sends a push notification. It’s easy to read, and everyone understands it. By year three, the same function has grown to 900 lines.

<div class="slide sides"><div><b>Year 1: one function, 40 lines</b><small>send_notification(user, text)</small><ul><li>Sends a push notification</li><li>Easy to read</li><li>Everyone understands it</li></ul></div><div><b>Year 3: the same function, 900 lines</b><small>if channel == ‘sms’ … elif ‘email’ … elif ‘whatsapp’ …</small><ul><li>12 channels, 30 flags, nested ifs</li><li>Every change breaks something else</li><li>Nobody dares touch it</li></ul></div></div>

12 channels, 30 flags, and `if` statements nested five levels deep: if the channel is SMS, else if email, else if this country, unless that setting. Every change breaks something else, so nobody dares touch it, and new features take weeks. The code works. Its design failed.

By the end of this chapter, you’ll know how to design code that grows by adding pieces, instead of by stuffing one function, and you’ll design a parking lot system step by step, a classic interview question.

## By the end of this chapter you can

- Explain the core ideas: objects and classes, encapsulation, abstraction, inheritance, and polymorphism.
- Prefer [composition](../../glossary.md#composition){.term} over inheritance, and know why.
- Apply the five SOLID principles.
- Use common design patterns: strategy, observer, factory, adapter, decorator, and state.
- Run a complete object-oriented design exercise, from requirements to working code.

The examples are runnable Python.

### Words you will meet in this chapter { #s3 data-t=130 }

A few words first. A class is a blueprint, and an object is a thing built from it. A method is something an object does; a field is something it knows. An interface is a promise of methods, without the code behind them. Coupling measures how much classes depend on each other’s details: we want it low.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Class / object</td><td>A blueprint / a thing built from it</td></tr><tr><td>Method / field</td><td>Something an object does / something it knows</td></tr><tr><td>Interface</td><td>A promise of methods, without the code behind them</td></tr><tr><td>Coupling</td><td>How much classes depend on each other’s details</td></tr><tr><td>Cohesion</td><td>How well a class’s parts belong together</td></tr><tr><td>Refactoring</td><td>Improving code structure without changing behavior</td></tr></tbody></table></div>

Cohesion measures how well a class’s parts belong together: we want it high. And refactoring means improving code structure without changing what it does.

{{lessons}}
