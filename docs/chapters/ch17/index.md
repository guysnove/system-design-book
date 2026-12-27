---
title: "17. DevOps and CI/CD"
description: "Chapter 17 of System Design: From Zero to Advanced."
chapter: 17
---

# 17. DevOps and CI/CD

{{chapter_header}}

A system design is not finished when it is drawn, or even when it is first deployed. Real systems change every day: new features, bug fixes, and security patches. This chapter is about delivering those changes quickly and safely, again and again, without breaking what already works.
{ .lead }

### Release night { #s1 data-t=28 }

Company A releases its software every three months. 200 changes, written by 30 developers, are deployed together, on a Saturday night at two in the morning, by a tired team following a forty-step checklist. Something breaks. Which of the 200 changes caused it? Nobody knows. The team spends nine hours searching, while customers cannot log in.

<figure markdown="span">![Company A releases every 3 months, 200 changes at once. When something breaks, no one knows which change did it, and the site is down for 9 hours. Company B releases 40 times a day, 1 to 3 small changes each. When something breaks, it was the last change, and it is undone in 2 minutes.](../../assets/fig/17-01.webp){ width=1280 height=605 loading=lazy }</figure>

Company B deploys 40 times a day. Each deployment contains one to three small changes, tested automatically, and released gradually. When something breaks, it is almost certainly the change that just went out, and it is undone in two minutes. Surprisingly, deploying more often made company B safer, not riskier.

By the end of this chapter, you will be able to design a pipeline that takes code from a developer’s laptop to production, safely, many times a day.

## By the end of this chapter you can

- Explain what DevOps means, and why small, frequent changes are safer than big, rare ones.
- Describe [continuous integration](../../glossary.md#ci){.term}, [continuous delivery](../../glossary.md#cd){.term}, and continuous deployment, three ideas with confusingly similar names.
- Design a pipeline that builds, tests, and packages your code once, and promotes that same package through environments.
- Use safe deployment strategies: rolling updates, blue-green, [canary](../../glossary.md#canary){.term} releases, and [feature flags](../../glossary.md#feature-flag){.term}.
- Measure how well a team delivers, using the DORA metrics.

The worked example builds a pipeline for the chat API, with automatic canary analysis and rollback.

### Words you will meet in this chapter { #s3 data-t=146 }

A few words before we begin. A repository, or repo, holds a project’s code and its full history, usually in Git. A branch is a separate line of work, and merging joins it back into the main line. A pipeline is an automatic sequence of steps: build, test, deploy.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Repository (repo)</td><td>The project’s code and its full history, in Git</td></tr><tr><td>Branch / merge</td><td>A separate line of work / joining it back into the main line</td></tr><tr><td>Pipeline</td><td>An automatic sequence: build → test → deploy</td></tr><tr><td>Artifact</td><td>The packaged result of a build, e.g. a container image</td></tr><tr><td>Environment</td><td>A place the software runs: dev, staging, production</td></tr><tr><td>Rollback</td><td>Going back to the previous version</td></tr></tbody></table></div>

An artifact is the packaged result of a build, such as a [container](../../glossary.md#container){.term} image. An environment is a place where the software runs: development, staging, or production. And a rollback means going back to the previous version. We will use all of these constantly.

{{lessons}}
