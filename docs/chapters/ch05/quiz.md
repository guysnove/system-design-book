---
title: "Quiz and practice"
description: "Chapter 5 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 5
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. An API is a contract, covering operations, requests, responses, and errors, and it should be designed before the code.
2. In REST, use nouns for paths, and the correct method and status code. Know which methods are safe and idempotent, and use idempotency keys to make `POST` safe to retry.
3. Protect and evolve APIs with gateways, authentication and authorization on every request, rate limits, and changes that do not break existing clients.

!!! warning "People often say"

    **“If the user is logged in, the request is allowed.”**

    Being logged in only means authenticated: we know who you are. Every single request must also be authorized: may this user access this specific order, this specific account? Forgetting this check is one of the most common, and most damaging, security bugs in real APIs.

## Think it through

Try to answer in your own words before you open each answer.

??? question "After a timeout, which methods can a client safely retry: `GET`, `POST`, `PUT`, or `DELETE`? And why?"

    `GET`, `PUT`, and `DELETE` are idempotent: repeating them has the same effect as doing them once. `POST` is not, unless it carries an idempotency key.

??? question "A logged-in user requests an order that belongs to someone else. Which status code should the API return?"

    403, “forbidden”. The user is authenticated, so it is not 401, but they are not authorized. Some APIs return 404 instead, to avoid revealing that the order exists.

??? question "You rename a response field from `price` to `unit_price`. Is that breaking or non-breaking? What should you do instead?"

    It is breaking, because old clients still read `price`. Add `unit_price` while keeping `price`, which is non-breaking, or introduce a version 2.

## Check yourself

{{quiz}}

## Practice

Design the REST API for a library’s book lending app. List the resources, write six to eight endpoints with methods and success codes, and an error table with at least five cases. Finally, decide which operation needs an idempotency key, and explain why. Hint: think about what would happen if borrowing a book were accidentally sent twice.
