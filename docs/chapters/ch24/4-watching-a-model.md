---
title: "Watching a model"
description: "Chapter 24, lesson 4 of System Design: From Zero to Advanced."
chapter: 24
lesson: 4
---

# Watching a model

{{where}}

### Drift: when the world changes { #s25 data-t=1265 }

Models degrade because the world changes, called drift. Data drift means the inputs change: new slang, a new country launch, or a new app version sending different text. Detect it by comparing the distribution of each feature in production with the training data. Concept drift means the relationship itself changes: spammers adopt new tactics, so patterns that meant normal now mean spam.

<div class="slide sides"><div><b>Data drift</b><ul><li>Inputs change: new slang, a new language, new app version</li><li>Detect: compare feature distributions with training</li></ul></div><div><b>Concept drift</b><ul><li>The meaning changes: spammers adopt new tactics</li><li>Detect: quality on fresh labels (reports, reviews)</li></ul></div><div><b>Prediction drift</b><ul><li>Share flagged jumps from 4% to 11% overnight</li><li>Fast warning signal — investigate before acting</li></ul></div></div>

Detect it by measuring quality on fresh labels, from user reports and human reviews. Prediction drift, the share of messages flagged suddenly jumping from 4% to 11% overnight, is the fastest warning signal. It might be a spam wave, or a broken feature. Investigate before trusting it. Our opening story had all three, and no monitoring.

### Models change the data they learn from { #s26 data-t=1320 }

Models also change the data they learn from, the feedback loop from [Chapter 22](../ch22/index.md). If the model hides spam, users never see it, so it’s never reported, and future training data contains fewer examples of exactly the spam we block.

<div class="slide"><ol><li>Hidden spam is rarely reported → future training data has fewer spam examples of that kind</li><li>Fix: keep a small random ‘holdout’ that bypasses the model, to measure true rates</li><li>Spammers adapt to the model (adversarial drift)</li><li>Fix: frequent retraining + rules for fast response + human investigation</li></ol></div>

The fix: keep a small random holdout of traffic, perhaps 1%, that bypasses the model and is reviewed, to measure true spam rates. And spammers actively adapt to the model, called adversarial drift. The response combines frequent retraining, quick hand-written rules for emergencies, and human investigators who understand attackers’ tactics. In adversarial domains, machine learning is never “set and forget”.

### What to monitor for a production model { #s27 data-t=1369 }

So what should we monitor? The service layer, as in [Chapter 18](../ch18/index.md): latency, errors, throughput, and how often we fail open. The inputs: missing feature values, out-of-range values, and distribution shifts. A feature that’s suddenly always null is the most common silent killer. The outputs: the score distribution, and the share of messages flagged.

<div class="slide"><table><thead><tr><th scope="col">Layer</th><th scope="col">Signals</th><th scope="col">Alert example</th></tr></thead><tbody><tr><td>Service (Ch 18)</td><td>Latency, errors, throughput, timeouts / fail-opens</td><td>p99 &gt; 30 ms</td></tr><tr><td>Inputs</td><td>Feature nulls, ranges, distribution shift</td><td>account_age null &gt; 1%</td></tr><tr><td>Outputs</td><td>Score distribution, % flagged</td><td>% hidden doubles in 1 h</td></tr><tr><td>Quality</td><td>Precision/recall on reviewed samples, appeals, reports</td><td>Weekly precision &lt; 0.97</td></tr></tbody></table></div>

And true quality: precision and recall on a random sample reviewed by humans each week, plus appeals and spam reports. Quality metrics are slow, because labels take time; the others are early warnings.

### When to retrain { #s28 data-t=1410 }

When should we retrain? On a schedule, for example weekly, on the last 90 days of labels, so the model keeps up with gradual change. And when triggered, by a drift alarm, or precision falling below target. Retraining is a pipeline, like those of [Chapter 23](../ch23/index.md): data, features, training, evaluation against the current model, shadow, and canary.

<div class="slide sums"><p class="soft">Scheduled: weekly retrain on the last 90 days of labels</p><p class="soft">Triggered: drift alarm or precision below target</p><p>Pipeline: data → features → train → evaluate vs current → shadow → canary</p><p class="key">Automated end to end; human approval before the canary</p><p class="soft">Label budget: 2,000 human reviews/week (≈ 30 hours) keeps quality measurable</p></div>

It’s automated end to end, with a human approval before the canary, because a model that decides what people see deserves a human look. And budget for labels: perhaps 2,000 human reviews a week, about 30 hours of work, which keeps quality measurable. Without fresh labels, you can’t know whether your model still works.

### Humans in the loop: the review queue { #s29 data-t=1461 }

Humans and models work best together. Uncertain cases, scores between 0.6 and 0.9, plus user appeals, plus a 1% random sample, go into a review queue, prioritized by impact, for example accounts messaging many people. Reviewers decide each case, and every decision becomes a high-quality label in the label store, feeding the next training run. The random sample keeps quality measurement honest.

<figure markdown="span">![People help the model. When the spam model is not sure, with a score from 0.6 to 0.9, the message goes to a review queue, together with appeals and 1% random ones. Reviewers decide. Their decisions are stored as labels for the next training.](../../assets/fig/24-29.webp){ width=1280 height=592 loading=lazy }</figure>

This loop, called active learning when the model chooses what humans review, gets the most value from limited human time.

### Putting the spam system together { #s30 data-t=1504 }

Let’s put the spam system together. On the send path, the fast model decides inline in about 12 milliseconds, using features from the feature store. A deeper model runs asynchronously, and can act seconds later. Uncertain cases and appeals go to the review queue, producing labels. A weekly retraining pipeline builds new versions, which pass through shadow and canary.

<figure markdown="span">![The spam system. When a message is sent, a fast model with the feature store checks it in 12 ms. Seconds later a deeper model checks it again, and sends uncertain cases to a review queue. The labels from there are used to train a new version every week. Monitoring watches the quality.](../../assets/fig/24-30.webp){ width=1280 height=556 loading=lazy }</figure>

And monitoring watches drift and precision throughout. Every part of our opening story’s failure now has a defense: drift is detected, skew is prevented, and quality is measured.

### Quick check

{{ask 24/4}}
