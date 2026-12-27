---
title: "Quiz and practice"
description: "Chapter 19 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 19
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Threat-model with the CIA triad and STRIDE, and never trust anything that crosses a trust boundary.
2. Authenticate strongly, with slow password hashes, multi-factor authentication or passkeys, and short-lived tokens, and authorize every single request.
3. Build defense in depth: TLS and encryption at rest, safe coding against injection, cross-site scripting, request forgery, and SSRF, rate limits, and audit logs.

!!! warning "People often say"

    **“We use HTTPS and have a login page, so we are secure.”**

    HTTPS and login are only the beginning. Most real breaches come from missing authorization checks, like our opening story, from misconfiguration, like public storage buckets, and from stolen or reused credentials. Security comes from layers, applied consistently.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A logged-in user changes `/orders/501` to `/orders/502`, and sees someone else’s order. What is the bug, and the fix?"

    Broken access control, an insecure direct object reference: the user is authenticated, but not authorized. Check ownership on every request, return not found, and test it automatically.

??? question "Why hash passwords with scrypt, Argon2, or bcrypt, with a salt, instead of plain SHA-256?"

    Because they are deliberately slow and use salts. If hashes leak, attackers can try only a few guesses per second per core, instead of millions, and identical passwords produce different hashes.

??? question "Your link preview server fetches any URL it is given. What attack does this allow, and can you name two defenses?"

    Server-side request forgery, reaching internal services or cloud metadata. Defenses include blocking internal address ranges after name resolution, running the fetcher in an isolated network with no permissions, and requiring the token-protected metadata service.

## Check yourself

{{quiz}}

## Practice

Threat-model a school homework submission system. Draw its components and trust boundaries. Walk through STRIDE for students, teachers, and administrators. Design the authorization: who can see, grade, or change a submission? And pick the three defenses you would build first, explaining why.
