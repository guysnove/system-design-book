---
title: "28. From architecture to code"
description: "Chapter 28 of System Design: From Zero to Advanced."
chapter: 28
---

# 28. From architecture to code

{{chapter_header}}

A whiteboard diagram doesn’t serve a single user. Somebody has to turn boxes and arrows into folders, files, tests, configuration, and a running service. In this chapter, we bridge that gap: we take one box from our messaging app’s architecture, the chat service, and build it as a small but real, production-shaped codebase, step by step.
{ .lead }

### Same diagram, two codebases { #s1 data-t=33 }

Two teams receive the same architecture diagram. Team A says: “We’ll structure it later.” Six months on, they have one folder with 40 files, SQL inside the HTTP handlers, configuration hard-coded, and secrets committed to the repository. Their tests need a real database, so nobody runs them. Every incident begins with “What is this code even doing?” Team B makes the architecture visible in the code.

<div class="slide sides"><div><b>Team A: ‘we’ll structure it later’</b><ul><li>One folder, 40 files, SQL inside HTTP handlers</li><li>Config hard-coded; secrets in the repo</li><li>Tests need a real database, so nobody runs them</li><li>Every outage starts with ‘what is this doing?’</li></ul></div><div><b>Team B: architecture visible in the code</b><ul><li>Folders mirror the design: domain, adapters, API</li><li>Config from the environment; secrets from a manager</li><li>Fast tests on every commit</li><li>Logs, metrics, health checks from day one</li></ul></div></div>

Folders mirror the design: domain, adapters, and API. Configuration comes from the environment, and secrets from a secrets manager. Fast tests run on every commit, and logs, metrics, and health checks exist from the first day. Same diagram, very different outcomes.

By the end of this chapter, you’ll know how to be team B, and you’ll have seen a real service built that way, with its tests passing.

## By the end of this chapter you can

- Turn an architecture into a project structure that mirrors it.
- Design API contracts first, and map domain errors to the right HTTP responses.
- Handle configuration, secrets, and database [migrations](../../glossary.md#migration){.term} correctly.
- Build in observability, health checks, and [graceful shutdown](../../glossary.md#graceful-shutdown){.term}.
- Package, test, and document a service so other people can run it and change it safely.

The worked example is a working chat service, in about 90 lines of Python, with its tests.

### Words you will meet in this chapter { #s3 data-t=141 }

A few words first. A repository is the project’s code, and a module is one folder of related code. A port is an interface the core needs, and an adapter implements it, from [Chapter 15](../ch15/index.md). A contract is the agreed API: requests, responses, and errors. A migration is a versioned change to the database schema.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Repository / module</td><td>The project’s code / one folder of related code</td></tr><tr><td>Port / adapter</td><td>Interface the core needs / its implementation (Ch 15)</td></tr><tr><td>Contract</td><td>The agreed API: requests, responses, errors</td></tr><tr><td>Migration</td><td>A versioned change to the database schema</td></tr><tr><td>Probe</td><td>An endpoint the platform calls to check health</td></tr><tr><td>Composition root</td><td>The one place where objects are created and wired</td></tr></tbody></table></div>

A probe is an endpoint the platform calls to check health. And the [composition root](../../glossary.md#composition-root){.term} is the one place where objects are created and wired together. We’ll see each in real code.

{{lessons}}
