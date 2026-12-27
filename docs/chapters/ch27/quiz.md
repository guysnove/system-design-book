---
title: "Quiz and practice"
description: "Chapter 27 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 27
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Give each class one responsibility, and use polymorphism instead of ever-growing `if`/`else` chains.
2. Prefer composition, follow the SOLID principles, and reach for patterns like strategy, observer, factory, adapter, decorator, and state when the problem they solve actually appears.
3. Use a method: clarify, list use cases, find classes, assign responsibilities, define relationships, then write code and test the edge cases.

!!! warning "People often say"

    **“Good object-oriented design means lots of classes, deep inheritance, and many patterns.”**

    Good design is the simplest structure in which each part has one clear job, and a change stays local. Sometimes that’s three classes, sometimes one function. Complexity is a cost, not a goal.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A function grows a new `else if` branch for every new payment provider. Which principle is violated, and what is the fix?"

    The open/closed principle, and single responsibility. Define a payment provider interface, with one class per provider, often an adapter, chosen by a factory, so new providers add classes instead of editing the function.

??? question "Why might making Square a subclass of Rectangle be a bad idea?"

    It violates Liskov substitution. Setting a square’s width must also change its height, which breaks code written to expect rectangle behavior.

??? question "Several features, push, the unread badge, the spam check, and analytics, all react to each new message. Which pattern fits?"

    The observer pattern. The chat publishes that a message was posted, and independent listeners subscribe, so adding a new reaction never changes the chat class.

## Check yourself

{{quiz}}

## Practice

Design the classes for a library lending system. List the use cases: search, borrow, return, reserve, and pay late fees. Choose classes and responsibilities, and draw a class diagram. Decide where the strategy pattern fits, for fee rules, and the state pattern, for a book copy’s lifecycle. And handle two members reserving the last copy at the same moment.
