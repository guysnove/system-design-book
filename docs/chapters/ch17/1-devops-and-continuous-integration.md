---
title: "DevOps and continuous integration"
description: "Chapter 17, lesson 1 of System Design: From Zero to Advanced."
chapter: 17
lesson: 1
---

# DevOps and continuous integration

{{where}}

## DevOps

### The wall of confusion { #s4 data-t=187 }

Traditionally, two separate groups looked after software. Developers wrote it, and were rewarded for shipping features fast. Operations ran it, and were rewarded for keeping things stable. Their goals pulled in opposite directions. Developers would throw finished code “over the wall” to operations, who had to run something they didn’t understand, often at night. When it broke, each side blamed the other.

<figure markdown="span">![Developers want to ship features fast. Operations wants to keep things stable. The developers throw their code over the wall to be deployed. Different goals lead to blame, slow releases and fragile systems.](../../assets/fig/17-04.webp){ width=1280 height=522 loading=lazy }</figure>

Releases became slow, rare, and scary. This is sometimes called the wall of confusion.

### DevOps: one team, shared responsibility { #s5 data-t=224 }

DevOps is the answer: a combination of culture and practices that brings development and operations together. First, culture. The phrase “you build it, you run it”, from Amazon, means the team that writes a service also operates it, and shares the on-call duty. Suddenly, developers care a great deal about logs, alerts, and safe deployments. Second, automation.

<div class="slide sides"><div><b>Culture</b><ul><li>‘You build it, you run it’ — developers share on-call</li><li>Blameless learning from incidents (Ch 13)</li></ul></div><div><b>Automation</b><ul><li>Build, test, deploy, and infrastructure (Ch 16) as code</li><li>Machines do the repetitive, error-prone steps</li></ul></div><div><b>Measurement and flow</b><ul><li>Small changes flowing continuously</li><li>Measure speed AND stability, improve both</li></ul></div></div>

Building, testing, deploying, and creating infrastructure are all done by machines, from code. Humans are bad at following forty-step checklists at two in the morning. Machines are excellent at it. Third, measurement and flow: small changes flowing continuously to users, and measuring both speed and stability, to improve both. DevOps is not a job title or a tool. It is a way of working.

### An analogy: the car factory { #s6 data-t=284 }

An analogy from manufacturing. Old car factories built cars, and inspected them at the end. Defects were found after a thousand cars were finished, which meant expensive rework and late delivery. Toyota’s famous production system changed this: quality is checked at every station, and any worker can stop the whole line when they see a defect.

<div class="slide sides"><div><b>Before: build, then inspect at the end</b><ul><li>Defects found after 1,000 cars are built</li><li>Expensive rework, late delivery</li></ul></div><div><b>After: check at every station</b><ul><li>Any worker can stop the line when they see a defect</li><li>Small problems fixed immediately, cheaply</li></ul></div></div>

Small problems are fixed immediately, while they are cheap. DevOps borrows exactly this idea. Every change is checked automatically at each stage of the pipeline, and a red build stops the line until it is fixed.

### Why small changes are safer { #s7 data-t=327 }

Why are small changes safer? Let’s calculate. Suppose each change has a 2% chance of causing a problem. A release of 200 changes has a 98% chance of containing at least one problem: one minus 0.98 to the power 200. It will almost certainly break something. And finding the culprit means searching through 200 changes.

<div class="slide sums"><p class="soft">Each change has, say, a 2% chance of causing a problem</p><p>Release of 200 changes: P(at least one problem) = 1 − 0.98²⁰⁰ ≈ 98%</p><p>…and finding the culprit means searching 200 changes</p><p class="key">Release of 2 changes: 1 − 0.98² ≈ 4% · culprit is one of 2</p><p class="key">Small batches: problems are rarer per release, smaller, and obvious</p></div>

A release of two changes has only about a 4% chance of a problem, and if one appears, the culprit is one of two. Small batches make each release less likely to fail, the damage smaller, and the cause obvious.

This is the same idea as the [error budget](../../glossary.md#error-budget){.term} in [Chapter 13](../ch13/index.md): you cannot avoid all failures, but you can make them small and quick to fix.

## Continuous integration

### Continuous integration (CI) { #s8 data-t=383 }

The first practice is continuous integration, or CI. Developers merge their work into a shared main branch frequently, at least daily, in small pieces. The opposite, where each developer works alone for weeks, ends in a painful merge where everyone’s changes conflict, sometimes called merge hell. Every change triggers a CI server, which automatically builds the code and runs the tests.

<figure markdown="span">![Continuous integration. Two developers often send small changes to one shared main branch in Git. Each change starts the CI server, which builds and tests it. Green after 8 minutes means good. Red means fix it now.](../../assets/fig/17-08.webp){ width=1280 height=501 loading=lazy }</figure>

In a few minutes, the change is marked green, meaning it passed, or red, meaning it failed. The golden rule: if the main branch is red, fixing it is everyone’s top priority. A broken main branch blocks the whole team. Popular CI tools include GitHub Actions, GitLab CI, and Jenkins.

### Git in one picture { #s9 data-t=436 }

If you are new to Git, here is the idea in one picture. Every saved change is a commit, with a unique ID, a message, and a link to the commit before it. Commits on the main line form the shared history: first “send messages”, then “read receipts”.

<figure markdown="span">![Git history as a graph. The main line goes from commit a1, send messages, to commit b2, read receipts, to commit d4. From b2 a branch goes to commit c3, typing indicator. The branch is merged back into main at d4.](../../assets/fig/17-09.webp){ width=1280 height=580 loading=lazy }</figure>

To work on something new, a developer creates a branch: a short side line, here adding a typing indicator. When it is ready and tested, it is merged back into main. Git records who changed what, when, and why, and lets you return to any earlier version. Everything in this chapter is built on top of this history.

### A change, from branch to main { #s10 data-t=480 }

Here is a typical change. A developer pushes a short-lived branch, called `typing-indicator`, with 40 lines of change. The CI system runs the checks: code style, 1,800 tests, and a build. Seven minutes later: all green. The developer opens a pull request, and a colleague reviews it. Reviews catch design problems and share knowledge across the team.

<figure markdown="span">![A pull request. The developer pushes a branch with 40 lines. CI checks it: style, 1,800 tests and the build, in 7 minutes. A reviewer reads it and approves, with one suggestion. The developer merges it into main, and CI builds the version to release.](../../assets/fig/17-10.webp){ width=1280 height=496 loading=lazy }</figure>

After approval, the branch is merged into main, and CI builds the release artifact. Branches live hours or a day or two, not weeks. Small, reviewed, tested changes flow into main all day.

### Trunk-based vs long-lived branches { #s11 data-t=525 }

How long should branches live? With long-lived feature branches, a developer works apart from main for weeks. When they finally merge, the changes conflict with everyone else’s, and integration problems are found late. “It worked on my branch” becomes a common phrase. Trunk-based development means merging into main, also called the trunk, at least daily, in small pieces.

<div class="slide sides"><div><b>Long-lived feature branches</b><small>Weeks apart from main</small><ul><li>Huge, conflicting merges</li><li>Integration problems found late</li><li>‘It worked on my branch’</li></ul></div><div><b>Trunk-based development</b><small>Merge to main (the trunk) at least daily</small><ul><li>Small merges, few conflicts</li><li>Unfinished work hidden behind feature flags</li><li>Strongly linked to high DORA performance</li></ul></div></div>

Unfinished features are hidden behind feature flags, which we’ll see shortly. Conflicts are small and quick to fix. The DORA research found trunk-based development strongly associated with high-performing teams.

### What a good code review looks for { #s12 data-t=569 }

What should a human reviewer look for? Machines already check code style and run the tests, so reviewers can focus on what machines cannot. Is the design right, and does it fit the architecture? Will it be safe to deploy: does it change the database safely, is it behind a flag, will it work alongside the old version? Can we operate it: does it log useful information, emit metrics, and produce clear error messages? And is it understandable to the next person? Keep reviews small, so they are quick and thorough.

<div class="slide"><p class="intro">Machines check style and tests; humans check:</p><ol><li>Is the design right? Does it fit the architecture?</li><li>Will it be safe to deploy? (migrations, flags, backward compatibility)</li><li>Can we operate it? (logs, metrics, error messages)</li><li>Is it understandable to the next person?</li></ol></div>

A 200-line change gets a real review; a 2,000-line change gets a quick “looks good to me”.

### One repository or many? { #s13 data-t=616 }

Should all your services live in one repository, or many? A monorepo keeps everything together. One change can update a shared library and every service that uses it, and tooling is consistent. Google and Meta famously use giant monorepos. But CI must be smart, testing only what a change actually affects.

<div class="slide sides"><div><b>Monorepo</b><small>All services in one repository</small><ul><li>One change can update a library and all its users</li><li>Shared tooling and standards</li><li>Needs smart CI: only test what changed</li></ul></div><div><b>Polyrepo</b><small>One repository per service</small><ul><li>Clear ownership, independent pipelines</li><li>Simple CI per repo</li><li>Cross-service changes need several pull requests</li></ul></div></div>

A polyrepo gives each service its own repository: clear ownership, and a simple, independent pipeline. But a change across several services needs several coordinated pull requests. Both work well. What matters more is small changes, fast pipelines, and clear ownership.

### The testing pyramid { #s14 data-t=664 }

What tests should the pipeline run? Picture a pyramid. At the wide base, thousands of unit tests, each checking one function or class, with no network or database. They run in milliseconds. [Hexagonal architecture](../../glossary.md#hexagonal){.term} from [Chapter 15](../ch15/index.md) makes these easy. In the middle, hundreds of integration tests, which run the service with a real database or queue, usually started in containers.

<div class="slide wide"><table><thead><tr><th scope="col">Level</th><th scope="col">Tests</th><th scope="col">How many</th><th scope="col">Speed</th></tr></thead><tbody><tr><td>Unit tests</td><td>One function or class, no network (Ch 15’s hexagonal core)</td><td>Thousands</td><td>Milliseconds</td></tr><tr><td>Integration tests</td><td>Service + real database / queue in containers</td><td>Hundreds</td><td>Seconds</td></tr><tr><td>Contract tests</td><td>‘My API still matches what consumers expect’</td><td>Dozens</td><td>Seconds</td></tr><tr><td>End-to-end tests</td><td>Click through the real app in a browser</td><td>A few</td><td>Minutes</td></tr></tbody></table></div>

And contract tests, which check that a service’s API still matches what its consumers expect, very useful with [microservices](../../glossary.md#microservices){.term}. At the narrow top, just a few end-to-end tests, clicking through the real application in a browser. They give great confidence, but are slow and fragile. A common mistake is an upside-down pyramid: hundreds of slow end-to-end tests, and few unit tests. Pipelines then take hours, and teams stop trusting them.

### What a unit test looks like { #s15 data-t=729 }

What does a unit test look like? Here are two, for the chat service from [Chapter 15](../ch15/index.md). The first creates the service with an in-memory store, and checks that sending a message of only spaces raises an error. The second sends “hi” surrounded by spaces, and checks that the stored text is trimmed.

```{ .python }
def test_rejects_empty_message():
    svc = ChatService(InMemoryStore())
    with pytest.raises(ValueError):
        svc.send(chat="c1", sender="ada", text="   ")

def test_trims_spaces():
    store = InMemoryStore(); svc = ChatService(store)
    svc.send(chat="c1", sender="ada", text="  hi  ")
    assert store.history("c1")[0]["text"] == "hi"

# $ pytest -q   →   2 passed in 0.01s
```

Each test arranges a situation, acts, and checks the result. Both run in about one hundredth of a second. Thousands of these, running on every change, are the foundation of safe, frequent delivery.

### Flaky tests: the trust killers { #s16 data-t=767 }

A special enemy of pipelines is the flaky test: one that passes or fails randomly, for exactly the same code. Common causes are timing assumptions, tests that share state, real network calls, dependence on test order, and the current date or time. Flaky tests destroy trust.

<div class="slide"><p class="intro">A flaky test passes or fails randomly for the same code:</p><ol><li>Causes: timing, shared state, real network calls, test order, clocks</li><li>Effect: people re-run until green, then ignore real failures</li><li>Fix: quarantine immediately, then remove the randomness</li><li>Track flakiness rate as a team metric</li></ol></div>

People learn to press “re-run” until the build is green, and soon they ignore real failures too. The fix: quarantine a flaky test immediately, so it no longer blocks the pipeline, then find and remove the randomness. Good teams even track their flakiness rate as a metric. A pipeline is only useful if a red result is believed.

### Quick check

{{ask 17/1}}
