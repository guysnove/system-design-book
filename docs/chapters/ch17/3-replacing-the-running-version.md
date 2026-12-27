---
title: "Replacing the running version"
description: "Chapter 17, lesson 3 of System Design: From Zero to Advanced."
chapter: 17
lesson: 3
---

# Replacing the running version

{{where}}

### Ways to replace the running version { #s23 data-t=1112 }

How do you replace the running version with the new one? The simplest way, recreate, stops everything old and starts everything new. It causes downtime, so it is rarely acceptable for user-facing systems. A rolling update replaces servers a few at a time. While it runs, old and new versions serve traffic together. It is cheap, and the default in [Kubernetes](../../glossary.md#kubernetes){.term}.

<div class="slide wide"><table><thead><tr><th scope="col">Strategy</th><th scope="col">How</th><th scope="col">Rollback</th><th scope="col">Cost</th></tr></thead><tbody><tr><td>Recreate</td><td>Stop all old, start all new</td><td>Redeploy old (slow)</td><td>Downtime!</td></tr><tr><td>Rolling</td><td>Replace servers a few at a time</td><td>Roll back gradually</td><td>Cheap</td></tr><tr><td>Blue-green</td><td>Full new copy; switch traffic at once</td><td>Switch back: seconds</td><td>2× capacity briefly</td></tr><tr><td>Canary</td><td>Send 1-5% of traffic to new; watch; grow</td><td>Route 0% to new</td><td>Needs good metrics</td></tr></tbody></table></div>

Rolling back means rolling again in reverse. Blue-green and canary deployments are safer. Let’s look at each closely.

### A rolling update, in numbers { #s24 data-t=1150 }

Let’s look at a rolling update in numbers. 12 servers run version 1.42. We allow a surge of three extra servers, and zero unavailable, so capacity never drops. The system starts three new servers with version 1.43, waits until their [health checks](../../glossary.md#health-check){.term} pass, and then removes three old ones.

<div class="slide sums"><p class="soft">12 servers running v1.42 · max surge = 3 · max unavailable = 0</p><p>Start 3 new v1.43 servers → wait until healthy → remove 3 old</p><p>Repeat 4 times: 12 → 15 → 12 servers, capacity never drops</p><p class="key">≈ 2 min per round → ≈ 8 minutes total, no downtime</p><p class="soft">During those 8 minutes, BOTH versions serve users</p></div>

It repeats this four times, so the count goes from 12 to 15 and back to 12 each round. At about two minutes per round, the update takes about eight minutes, with no downtime. But notice the last line: during those eight minutes, both versions serve users at the same time.

Every change must be compatible with its neighbor version, especially database and API changes.

### Blue-green deployment { #s25 data-t=1204 }

In a blue-green deployment, there are two complete environments. Blue runs the current version, 1.42, and serves all users. The new version, 1.43, is deployed to green, which is idle. The team tests green thoroughly, with real infrastructure, while users notice nothing. Then the router switches all traffic from blue to green, at once.

<figure markdown="span">![Blue-green deployment. The router sends 100% of users to blue, version 1.42. Green, version 1.43, is installed and tested, but gets 0%. Both use the same database. To release, the router switches to green. To go back, it switches to blue.](../../assets/fig/17-25.webp){ width=1280 height=496 loading=lazy }</figure>

If anything goes wrong, switch back to blue in seconds, because blue is still running, untouched. When green is proven, blue becomes the idle environment for the next release. The costs: double capacity during the switch, and the shared database must work with both versions. More on that soon.

### Canary release { #s26 data-t=1254 }

A canary release is named after the canaries miners once carried underground: if dangerous gas was present, the small bird showed it first, warning the miners in time. Here, the new version receives a small slice of real traffic, say 5%, while the stable version handles the rest.

<figure markdown="span">![Canary release. The router sends 95% of users to the stable version 1.42, and 5% to the new version 1.43. The errors and the speed of both versions are compared.](../../assets/fig/17-26.webp){ width=1280 height=494 loading=lazy }</figure>

The system compares the canary’s metrics with the stable version’s: error rate, latency, and business signals like messages sent. If the canary is healthy, its share grows: 5%, then 25%, then 50%, then 100%. If it looks worse, traffic to it drops to zero, and only 5% of users were briefly affected.

Canary releases test with real users and real data, which no staging environment can fully copy.

### Shadow traffic: testing with real requests, invisibly { #s27 data-t=1310 }

An even more cautious technique is shadow traffic, sometimes called a dark launch. The router sends every request to the stable version, which answers users as usual, and also sends a copy to the new version, whose answers are thrown away. A comparison tool checks whether the new version gives the same results, with no extra errors or latency.

<figure markdown="span">![Shadow traffic. Users get their answers from version 1.42. The router also sends a copy of each request to version 1.43, and its answers are thrown away. The results, errors and speed of both are compared.](../../assets/fig/17-27.webp){ width=1280 height=497 loading=lazy }</figure>

Users are never affected. It is ideal for risky rewrites, like a new search engine. The catch: requests that change data, like sending a message, must not be executed twice, so shadowing works best for read-only requests.

### Automatic canary analysis (runnable) { #s28 data-t=1355 }

The decision can be automatic. Here is the core of a canary judge from our small runnable program. It rolls back if the canary’s error rate is more than twice the baseline’s, or if its p99 latency is more than 20% higher. Otherwise, it promotes. We simulate ten minutes of traffic for two releases.

```{ .python }
def judge(base, canary, max_ratio=2.0, max_p99_increase=0.20):
    if canary["rate"] > max(base["rate"] * max_ratio, 0.001): return "ROLLBACK: error rate"
    if canary["p99"] > base["p99"] * (1 + max_p99_increase):  return "ROLLBACK: latency"
    return "PROMOTE"

# 10 minutes of traffic to each version (simulated), then:
# v1.43 (good)  errors   150/60000 = 0.25%  baseline 0.22%  p99 186 vs 175 ms -> PROMOTE
# v1.44 (bug)   errors  1898/60000 = 3.16%  baseline 0.18%  p99 201 vs 172 ms -> ROLLBACK: error rate
```

Version 1.43 has an error rate of 0.25%, against a baseline of 0.22%, and slightly higher latency, within limits: promote. Version 1.44 has a bug: 3.16% errors, more than ten times the baseline: automatic rollback. No human had to be awake. Tools like Argo Rollouts, Flagger, and Spinnaker do exactly this in production.

{{simulation}}

### Feature flags: deploy is not release { #s29 data-t=1414 }

Feature flags separate two ideas that used to be one. Deploying means putting new code on servers. Releasing means letting users see a feature. With a flag, the new typing indicator code is deployed, but hidden behind a condition: show it only if the flag is enabled for this user. Then the flag is changed at runtime, with no deployment.

```{ .python }
if flags.enabled("typing_indicator", user=current_user):
    show_typing_indicator(chat)

# Flag settings, changed at runtime — no deploy needed:
#   typing_indicator: on for employees            (Monday)
#                     on for 10% of users          (Wednesday)
#                     on for 100%                  (next week)
#                     OFF for everyone, instantly  (if anything goes wrong)
```

On Monday, turn it on for employees only. On Wednesday, for 10% of users. Next week, for everyone. If anything goes wrong, switch it off for everyone, instantly. Flags also allow trunk-based development: unfinished features can be merged into main safely, hidden behind a flag.

One warning: remove old flags once a feature is fully released, or the code fills up with dead branches.

### Canary vs A/B test { #s30 data-t=1471 }

Canaries are sometimes confused with A/B tests. A canary asks: is the new version safe? It compares errors and latency, over minutes or hours, to catch bugs early. An A/B test asks: is the new feature better for users? It shows version A to one group and version B to another, and compares behavior, like messages sent or how many users return, over days or weeks, with statistics.

<div class="slide sides"><div><b>Canary</b><small>Question: is the new version SAFE?</small><ul><li>Compares errors and latency</li><li>Minutes to hours</li><li>Goal: catch bugs early</li></ul></div><div><b>A/B test</b><small>Question: is the new feature BETTER for users?</small><ul><li>Compares behavior: messages sent, retention</li><li>Days to weeks, statistically</li><li>Goal: product decisions</li></ul></div></div>

Both use the same tools, routing and feature flags, but they answer different questions.

### Quick check

{{ask 17/3}}
