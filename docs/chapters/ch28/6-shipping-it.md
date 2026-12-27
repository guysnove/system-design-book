---
title: "Shipping it"
description: "Chapter 28, lesson 6 of System Design: From Zero to Advanced."
chapter: 28
lesson: 6
---

# Shipping it

{{where}}

### Packaging and the pipeline { #s42 data-t=2020 }

Packaging, as in Chapters 16 and 17. A small Dockerfile installs dependencies, copies the app, runs as a non-root user, declares a health check, and starts the web server.

```{ .docker }
FROM python:3.12-slim
WORKDIR /srv
COPY pyproject.toml .
COPY app/ app/
RUN pip install --no-cache-dir .
USER 1000
HEALTHCHECK CMD python -c "import urllib.request as u; u.urlopen('http://localhost:8080/healthz')"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]

# CI (Ch 17): lint → unit/API tests (0.3 s) → build image → contract tests
#            → integration tests vs real Postgres → staging → canary
```

The pipeline: lint, then the fast unit and API tests, about a third of a second, build the image, run contract tests against the OpenAPI description, run integration tests against a real Postgres in a container, which also exercise the Postgres adapter with the shared adapter tests, deploy to staging, and release by canary. Every stage maps to a chapter you’ve already learned.

### Versioning what you ship { #s43 data-t=2066 }

Always know exactly what’s running. The image is tagged with the commit ID, the health endpoint reports that version, and every log line carries it. During an incident, the first question, “What changed?”, is answered in seconds, and comparing errors by version, as in [Chapter 18](../ch18/index.md), becomes a simple query.

```{ .text }
image:    registry.example.com/chat-service:9f3c2a1        # commit SHA (Ch 17)
/healthz: {"status": "ok", "version": "9f3c2a1"}
logs:     every line carries version=9f3c2a1

CHANGELOG.md
  9f3c2a1  feat: edit message within 15 min (flag show_edits, off)
  b81e0d4  fix: trim whitespace before length check
  …
```

A short changelog, often generated from commit messages, records what each version added or fixed, and which flags guard new features. Small, frequent, well-labeled releases are what make rollbacks boring.

### Documentation that people actually use { #s44 data-t=2108 }

Documentation that people actually use is short, and answers specific questions. The README: “What is this, and how do I run and test it locally?”, in one page. The API contract: “How do I call it, and what errors can I get?”, generated from code and reviewed. Architecture decision records, from [Chapter 15](../ch15/index.md): “Why is it built this way?” A runbook per alert, from [Chapter 18](../ch18/index.md): “It’s 3 a.m. and alert X fired. What do I do?” And a few C4 diagrams, showing how the service fits with everything else.

<div class="slide"><table><thead><tr><th scope="col">Document</th><th scope="col">Answers</th><th scope="col">Length</th></tr></thead><tbody><tr><td>README</td><td>What is this? How do I run and test it locally?</td><td>1 page</td></tr><tr><td>API contract (OpenAPI)</td><td>How do I call it? What errors can I get?</td><td>Generated + reviewed</td></tr><tr><td>ADRs (Ch 15)</td><td>Why is it built this way?</td><td>1 page per decision</td></tr><tr><td>Runbook (Ch 18)</td><td>It’s 3 a.m. and alert X fired — what do I do?</td><td>1 page per alert</td></tr><tr><td>Architecture diagram (C4 levels 1-3)</td><td>How does it fit with everything else?</td><td>1-3 diagrams</td></tr></tbody></table></div>

Documentation lives in the repository, next to the code, and is updated in the same pull requests.

### Ownership is part of the code { #s45 data-t=2156 }

Ownership is part of the code too. A code owners file says that changes to the domain folder need a review from the chat team. A service catalog entry lists the owner, the on-call rotation, objectives, dashboards, and runbooks. Every alert routes to an owning team.

<div class="slide"><ol><li>CODEOWNERS: changes to app/domain/ need a chat-team review</li><li>Service catalog entry: owner, on-call rotation, SLOs, dashboards, runbooks</li><li>Every alert routes to an owning team (Ch 18)</li><li>Unowned code decays — ‘you build it, you run it’ (Ch 17)</li></ol></div>

Code nobody owns slowly decays: dependencies go stale, alerts go unanswered, and knowledge leaves with the last person who understood it. This is “you build it, you run it”, from [Chapter 17](../ch17/index.md), made explicit.

### Production readiness checklist { #s46 data-t=2195 }

Before real users depend on a service, many teams run a production readiness review. Are objectives defined, with dashboards and burn rate alerts? Does every dependency have timeouts, retries, and breakers, and has the service been load-tested at twice the expected peak? Are health and readiness probes and graceful shutdown in place, with at least three instances across zones? Has security been reviewed, with authorization tests, secrets handling, and scanned dependencies? And are there runbooks, an on-call owner, and a rehearsed rollback? This checklist is, in effect, the whole book in five lines.

<div class="slide"><p class="intro">Before real users depend on it:</p><ol><li>SLOs defined; dashboards and burn-rate alerts exist (Ch 13, 18)</li><li>Timeouts, retries, breakers on every dependency; load-tested at 2× peak</li><li>Health/readiness probes; graceful shutdown; runs as ≥ 3 instances across zones</li><li>Security review: authz tests, secrets, dependencies scanned (Ch 19)</li><li>Runbooks, on-call owner, rollback rehearsed (Ch 17)</li></ol></div>

### Deleting code is part of the job { #s47 data-t=2241 }

Finally, deleting code is part of the job. Remove feature flags once a feature is fully rolled out. Retire old API versions after clients have moved, measuring their remaining traffic first, so you don’t break the last few users of an old app. Drop unused tables and columns, the contract step of [Chapter 17](../ch17/index.md).

<div class="slide"><ol><li>Remove feature flags once fully rolled out</li><li>Retire old API versions after clients migrate (measure their traffic first)</li><li>Drop unused tables and columns (contract step, Ch 17)</li><li>Less code = fewer bugs, faster builds, easier onboarding</li></ol></div>

Less code means fewer bugs, faster builds, and easier onboarding. Good engineering teams celebrate pull requests that remove more lines than they add.

### Quick check

{{ask 28/6}}
