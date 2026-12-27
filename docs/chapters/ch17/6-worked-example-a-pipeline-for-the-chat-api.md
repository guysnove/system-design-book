---
title: "Worked example: a pipeline for the chat API"
description: "Chapter 17, lesson 6 of System Design: From Zero to Advanced."
chapter: 17
lesson: 6
---

# Worked example: a pipeline for the chat API

{{where}}

### The task: a pipeline for the chat API: requirements { #s43 data-t=2093 }

This chapter’s worked example: a pipeline for the chat API. Developers should get feedback within ten minutes of pushing. A change should reach production within an hour of merging. We want many deployments a day, during working hours when people are awake, with no downtime. A bad release should affect at most 5% of users, for at most ten minutes.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Target</th></tr></thead><tbody><tr><td>Feedback to developers</td><td>Under 10 minutes from push</td></tr><tr><td>Lead time to production</td><td>Under 1 hour</td></tr><tr><td>Deploys</td><td>Many per day, during working hours, no downtime</td></tr><tr><td>Bad release impact</td><td>≤ 5% of users for ≤ 10 minutes</td></tr><tr><td>Rollback</td><td>Automatic, under 2 minutes</td></tr></tbody></table></div>

And rollback must be automatic, within two minutes. Let’s build the pipeline that meets these numbers.

### Step 1: The pipeline stages { #s44 data-t=2127 }

Step one: the stages. On every pull request, linting and unit tests run in about four minutes, meeting our ten-minute feedback target. After merge, the pipeline builds the image, scans it, signs it, and tags it with the commit ID. Integration and contract tests run against real Postgres and Redis containers, in about six minutes.

<figure markdown="span">![The pipeline of the chat app. A pull request gets quick checks, 4 minutes. After the merge to main: build, scan and sign the image; integration and contract tests, 6 minutes; staging with full tests, 10 minutes; and then production, 5%, 25% and 100% of users, in 30 minutes, judged automatically.](../../assets/fig/17-44.webp){ width=1280 height=439 loading=lazy }</figure>

The same image goes to staging, where end-to-end tests run for about ten minutes. Then production, with a canary: 5%, then 25%, then 100%, automatically judged, over about 30 minutes. Total lead time from merge to everyone: about 50 minutes, under our one-hour target.

### The canary steps, as configuration { #s45 data-t=2176 }

Here is how the canary steps can be written as configuration, in the style of Argo Rollouts. Send 5% of traffic to the new version, wait ten minutes, and run an analysis comparing error rate and p99 latency, like our canary judge. If the analysis passes, move to 25%, wait another ten minutes, and then go to 100%.

```{ .yaml }
# Argo Rollouts-style canary strategy for chat-api
strategy:
  canary:
    steps:
      - setWeight: 5
      - pause: { duration: 10m }
      - analysis: { templates: [ { templateName: error-rate-and-p99 } ] }
      - setWeight: 25
      - pause: { duration: 10m }
      - setWeight: 100
# analysis fails → traffic returns to stable automatically
```

If any analysis fails, traffic automatically returns to the stable version. The release process itself is code: reviewed, versioned, and identical every time.

### Step 2: Keeping the pipeline fast { #s46 data-t=2217 }

Step two: keeping the pipeline fast, because slow pipelines push developers back toward big, rare changes. At first, 1,800 unit tests, run one after another, take nine minutes. Splitting them across four parallel jobs brings that to about two and a half minutes. Caching downloaded libraries between runs saves another minute and a half.

<div class="slide sums"><p class="soft">1,800 unit tests, run one after another: 9 min</p><p>Run in 4 parallel jobs: ≈ 2.5 min</p><p>Cache downloaded libraries between runs: -1.5 min</p><p>Only rebuild changed image layers: build 5 min → 1 min</p><p class="key">Feedback 15 min → 4 min: developers wait less, merge smaller changes</p></div>

And Docker’s layer cache rebuilds only the layers that changed, cutting image builds from five minutes to one. Feedback drops from 15 minutes to four. That matters more than it seems: when feedback is fast, developers stay focused, and naturally merge smaller changes. Treat the pipeline’s speed as a product feature.

### Step 3: A bad release, caught automatically { #s47 data-t=2268 }

Step three: a bad release. Version 1.44 contains a bug that breaks message sending for users with very long names. The pipeline sends 5% of traffic to it. By minute four, the canary judge sees errors at 3.2%, against a baseline of 0.2%. It immediately routes 0% to the canary. It marks the release failed, and notifies the team with the evidence.

<figure markdown="span">![A bad release is stopped. The pipeline sends 5% of real traffic to version 1.44. After 4 minutes the canary judge sees too many errors. It sends 0% to the new version, marks the release as failed, and tells the team. The bug is fixed in the next change.](../../assets/fig/17-47.webp){ width=1280 height=451 loading=lazy }</figure>

Total impact: about 5% of users, for about four minutes, within our requirement, and no one was woken up. The developer writes a fix and a test for long names, and the next small change goes through the pipeline normally.

### Step 3b: Practice the rollback { #s48 data-t=2318 }

Automatic rollback must be tested, just like backups in [Chapter 13](../ch13/index.md). Once a month, the team deploys a deliberately broken build, which fails 3% of requests, behind the canary. They check: was it detected within five minutes, rolled back within two, and did the alert reach the right team? They also roll back a full release by hand, with one command, and time it.

<div class="slide"><p class="intro">Monthly drill on staging and production:</p><ol><li>Deploy a deliberately broken build (returns 500 on 3% of requests) behind the canary</li><li>Check: detected in &lt; 5 min? rolled back in &lt; 2 min? alert reached the right team?</li><li>Roll back a full release manually with one command — time it</li><li>Write down what was confusing, and fix the runbook</li></ol></div>

And they write down anything that was confusing, and fix the runbook. A rollback you’ve never practiced will fail on the worst possible day.

### Step 4: A feature that needs a database change { #s49 data-t=2358 }

Step four: a feature that needs a database change: message reactions. Deployment one, the expand step, creates a new `reactions` table. Nothing uses it yet, so it is completely safe, and can be rolled back. Deployment two adds the code that reads and writes reactions, but hidden behind a feature flag, which is off.

<div class="slide"><p class="intro">Feature: message reactions (e.g. a thumbs-up on a message)</p><ol><li>Deploy 1 (expand): create table reactions — nothing uses it yet</li><li>Deploy 2: code writes reactions, behind flag ‘reactions’ = OFF</li><li>Flag on for employees → 10% → 100% over a week</li><li>Deploy 3: remove flag checks; reactions are just part of the app</li></ol></div>

Then the flag is turned on for employees, then 10% of users, then everyone, over a week, watching the metrics at each stage. Deployment three removes the flag checks, so reactions become an ordinary part of the app. Three small deployments and one gradual release, instead of one big, risky launch.

### Step 5: The team’s DORA metrics, before and after { #s50 data-t=2406 }

Step five: did it work? We compare the team’s four original metrics before and after. Deployment frequency went from once a month to about 15 times a day. Lead time from about three weeks to about an hour.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Before (monthly releases)</th><th scope="col">After (this pipeline)</th></tr></thead><tbody><tr><td>Deployment frequency</td><td>1 per month</td><td>≈ 15 per day</td></tr><tr><td>Lead time for changes</td><td>≈ 3 weeks</td><td>≈ 1 hour</td></tr><tr><td>Change failure rate</td><td>≈ 40%</td><td>≈ 8% (most caught at canary)</td></tr><tr><td>Time to restore</td><td>≈ 6 hours</td><td>≈ 4 minutes (auto rollback)</td></tr></tbody></table></div>

And stability improved too: change failure rate from about 40% to about 8%, with most failures caught by the canary, and time to restore from about six hours to about four minutes, thanks to automatic rollback. Faster and safer, at the same time.

That is the central promise of DevOps, and these illustrative numbers are typical of what teams report after adopting these practices.

### Step 6: The deployment dashboard { #s51 data-t=2452 }

Step six: everyone can see what is happening on a deployment dashboard. At 9:42, a release was promoted after 31 minutes. At 11:05, another was automatically rolled back after four minutes. At 11:40, the fix was promoted. And at 2:18 in the afternoon, a product manager increased the `reactions` flag from 10% to 25%.

<div class="slide wide"><table><thead><tr><th scope="col">Time</th><th scope="col">Version</th><th scope="col">Stage</th><th scope="col">Result</th><th scope="col">Who</th></tr></thead><tbody><tr><td>09:42</td><td>9f3c2a1</td><td>canary 5% → 100%</td><td>✓ promoted (31 min)</td><td>pipeline</td></tr><tr><td>11:05</td><td>b81e0d4</td><td>canary 5%</td><td>✗ auto-rollback at 4 min</td><td>pipeline</td></tr><tr><td>11:40</td><td>c02f9a7</td><td>canary 5% → 100%</td><td>✓ promoted (fix for b81e0d4)</td><td>pipeline</td></tr><tr><td>14:18</td><td>flag: reactions</td><td>10% → 25%</td><td>✓ metrics normal</td><td>Maya (product)</td></tr></tbody></table></div>

When an incident starts, the first question is always: what changed? This dashboard answers it in seconds.
