---
title: "Continuous delivery"
description: "Chapter 17, lesson 2 of System Design: From Zero to Advanced."
chapter: 17
lesson: 2
---

# Continuous delivery

{{where}}

### Three terms, carefully { #s17 data-t=816 }

Now three terms that are often confused. Continuous integration, as we saw: merge small changes often, and build and test each one automatically. Continuous delivery goes further: every change that passes the pipeline is ready to release at any moment, already packaged and tested in a production-like environment. A human decides when, and presses “deploy”.

<div class="slide"><table><thead><tr><th scope="col">Practice</th><th scope="col">Meaning</th><th scope="col">Last step to production</th></tr></thead><tbody><tr><td>Continuous integration</td><td>Merge small changes often; build and test each automatically</td><td></td></tr><tr><td>Continuous delivery</td><td>Every passing change is READY to release at any moment</td><td>A human presses ‘deploy’</td></tr><tr><td>Continuous deployment</td><td>Every passing change IS released automatically</td><td>No human step</td></tr></tbody></table></div>

Continuous deployment goes all the way: every passing change is released to production automatically, with no human step. Companies like Amazon and Netflix deploy thousands of times a day this way. The abbreviation CD can mean either of the last two, so ask which one people mean.

### A deployment pipeline { #s18 data-t=867 }

Here is a deployment pipeline. A commit triggers the build and the fast unit tests. In about two minutes, the developer knows if something basic is broken. Fast checks run first, so most problems are found quickly. The build produces an artifact, for example the container image `chat-api:1.42`, stored in a registry. This artifact is built once, and never rebuilt.

<figure markdown="span">![A delivery pipeline. A commit is built and unit-tested in 2 minutes, and becomes one image, version 1.42, which is built only once. The same image goes to staging for bigger tests, and then to production, first for a few users and then for all.](../../assets/fig/17-18.webp){ width=1280 height=521 loading=lazy }</figure>

The same artifact is deployed to staging, where slower integration and end-to-end tests run, and then promoted to production, gradually, with a canary. Building once is a key rule: if you rebuild for production, you are releasing something you never tested. Only the configuration differs between environments.

### Naming what you ship { #s19 data-t=921 }

How do we name artifacts? For services deployed many times a day, a tag based on the commit ID is ideal: it says exactly which code is inside, and can never be confused with another build. For libraries and public APIs, semantic versioning is common: major, minor, and patch, like 2.4.1. A patch increase means a bug fix.

<div class="slide sides"><div><b>Commit-based tag</b><ul><li>chat-api:9f3c2a1 — exactly which code is inside</li><li>Perfect for services deployed many times a day</li></ul></div><div><b>Semantic version</b><ul><li>MAJOR.MINOR.PATCH, e.g. 2.4.1</li><li>MAJOR = breaking change · MINOR = new feature · PATCH = fix</li></ul></div></div>

A minor increase means a new, compatible feature. A major increase means a breaking change, warning users to read the release notes before upgrading. Never reuse a tag for different contents.

### Build once, configure per environment { #s20 data-t=966 }

So what stays the same, and what changes? The artifact stays the same everywhere: the container image, with its code and libraries. It is tested once, and trusted everywhere. The configuration differs: the database address, the log level, the number of replicas, the secrets fetched from the secrets manager, and feature flag settings.

<div class="slide sides"><div><b>Same in every environment</b><small>The artifact</small><ul><li>Container image chat-api:1.42</li><li>Code, libraries, dependencies</li><li>Tested once, trusted everywhere</li></ul></div><div><b>Different per environment</b><small>Configuration (injected at start)</small><ul><li>Database address, log level</li><li>Number of replicas</li><li>Secrets from the secrets manager (Ch 16)</li><li>Feature flag settings</li></ul></div></div>

Configuration is injected when the application starts, usually as environment variables, never baked into the image. This separation is one of the principles of the well-known twelve-factor app guidelines.

### Environments and what they are for { #s21 data-t=1007 }

Most teams use several environments. A developer’s local environment is for writing and trying code quickly, with fake or tiny data. The CI environment is created fresh for each test run, and thrown away afterwards. Staging is the final check in a setup as close as possible to production, with realistic but anonymized data, never real customers’ personal data.

<div class="slide wide"><table><thead><tr><th scope="col">Environment</th><th scope="col">Purpose</th><th scope="col">Data</th><th scope="col">Who uses it</th></tr></thead><tbody><tr><td>Local / dev</td><td>Write and try code quickly</td><td>Fake or tiny sample</td><td>One developer</td></tr><tr><td>CI</td><td>Automated tests on every change</td><td>Created per test run</td><td>The pipeline</td></tr><tr><td>Staging</td><td>Final check in a production-like setup</td><td>Realistic, anonymized</td><td>Pipeline, QA</td></tr><tr><td>Production</td><td>Real users</td><td>Real data</td><td>Everyone</td></tr></tbody></table></div>

And production serves real users. An important truth: staging is never exactly like production. Its traffic, data volume, and user behavior differ. That is why gradual production releases, like canaries, are still needed after staging.

### A pipeline as code (GitHub Actions) { #s22 data-t=1056 }

Pipelines are also written as code, kept in the repository. This is GitHub Actions. On every push to `main`, the `build` job checks out the code, installs libraries, runs the unit tests, builds the container image, tagged with the commit’s unique ID, and pushes it to the registry. The `deploy-staging` job runs only after `build` succeeds.

```{ .yaml }
on: { push: { branches: [main] } }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pip install -r requirements.txt && pytest -q        # unit tests
      - run: docker build -t $REGISTRY/chat-api:${{ github.sha }} .
      - run: docker push $REGISTRY/chat-api:${{ github.sha }}
  deploy-staging:
    needs: build
    steps: [ { run: ./deploy.sh staging ${{ github.sha }} && ./e2e.sh staging } ]
  deploy-prod:
    needs: deploy-staging
    environment: production            # can require an approval (delivery)
    steps: [ { run: ./canary.sh ${{ github.sha }} } ]
```

It deploys that exact image to staging, and runs end-to-end tests. The `deploy-prod` job runs after staging, and starts a canary release. The `environment: production` line can require a person to approve, which gives continuous delivery. Remove the approval, and it becomes continuous deployment. The whole path to production is now visible, reviewable, and repeatable.

### Quick check

{{ask 17/2}}
