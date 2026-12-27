---
title: "Quiz and practice"
description: "Chapter 17 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 17
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Small, frequent changes are safer than big, rare ones: less risk per release, obvious causes, and fast fixes.
2. Continuous integration merges and tests constantly, and continuous delivery builds one artifact, once, and promotes it through environments.
3. Release gradually, with canaries, blue-green deployments, and feature flags; change databases with expand and contract; and measure delivery with the DORA metrics.

!!! warning "People often say"

    **“Deploying less often is safer.”**

    The opposite is usually true. Rare releases are big, so they carry more risk, and are harder to debug and undo. Frequent, small, automated releases improve both speed and stability, as the research behind the DORA metrics consistently shows.

## Think it through

Try to answer in your own words before you open each answer.

??? question "What is the difference between continuous delivery and continuous deployment?"

    With continuous delivery, every passing change is ready to release, and a human decides when. With continuous deployment, every passing change is released automatically, with no human step.

??? question "Why should the pipeline build the artifact once, instead of rebuilding it for production?"

    So that production runs exactly the artifact that was tested. Rebuilding could produce something different. Only the configuration should differ between environments.

??? question "You need to rename a database column with zero downtime. What steps do you take?"

    Expand and contract. Add the new column; deploy code that writes both and backfill old rows; deploy code that reads only the new column; and later, drop the old column.

## Check yourself

{{quiz}}

## Practice

Design a pipeline for a mobile banking backend. List the stages and tests, with time budgets for each. Choose a deployment strategy, and the metrics that trigger a rollback. Decide which changes need human approval, and why. And plan an expand and contract migration that splits one address column into street, city, and postcode.
