---
title: "What machine learning is"
description: "Chapter 24, lesson 1 of System Design: From Zero to Advanced."
chapter: 24
lesson: 1
---

# What machine learning is

{{where}}

### Rules vs learned models { #s4 data-t=184 }

What is a model? Imagine detecting spam with hand-written rules: if the text contains free and click, it’s spam. Easy to understand, but spammers simply change their wording, and hundreds of rules become unmanageable.

<div class="slide sides"><div><b>Hand-written rules</b><small>if ‘free’ in text and ‘click’ in text: spam</small><ul><li>Easy to understand</li><li>Breaks when wording changes</li><li>Hundreds of rules become unmanageable</li></ul></div><div><b>A learned model</b><small>Learns patterns from labelled examples</small><ul><li>Finds patterns humans wouldn’t write</li><li>Outputs a probability: spam = 0.87</li><li>Needs data, evaluation, monitoring</li></ul></div></div>

A learned model is given many labelled examples, messages marked spam or not spam, and a training algorithm adjusts the model’s internal numbers, its parameters, until it predicts the labels well. It finds patterns humans wouldn’t think to write, and usually outputs a probability, like spam = 0.87.

The price: it needs data, careful evaluation, and monitoring, because it’s only as good as the examples it learned from.

### An analogy: training an apprentice { #s5 data-t=233 }

An analogy: training a kitchen apprentice. You don’t hand them 10,000 rules. You show them many dishes: this one is good, this one is burnt. They learn the patterns. You judge them on dishes they’ve never seen, not on the ones they practiced, or you’d only measure their memory.

<div class="slide sides"><div><b>Examples, not rules</b><ul><li>Show 10,000 dishes: ‘this is good, this is burnt’</li><li>The apprentice learns the patterns</li></ul></div><div><b>Tested on new dishes</b><ul><li>Judge on dishes they’ve never seen</li><li>Not on the ones they practiced</li></ul></div><div><b>Retrained as tastes change</b><ul><li>New ingredients, new customers</li><li>Yesterday’s skills slowly go stale</li></ul></div></div>

And as ingredients and customers change, their skills slowly go stale, so they keep learning. Training, testing on unseen data, and retraining: the three ideas behind every machine learning system.

### Common kinds of ML tasks { #s6 data-t=269 }

Machine learning tasks come in a few common shapes. Classification outputs a category with a probability: spam or not, fraud or not. Regression outputs a number: a delivery time in minutes, or tomorrow’s demand. Ranking outputs an ordered list, like the search and recommendations of [Chapter 22](../ch22/index.md). Anomaly detection says this looks unusual, useful for security and monitoring.

<div class="slide"><table><thead><tr><th scope="col">Task</th><th scope="col">Output</th><th scope="col">Example in our systems</th></tr></thead><tbody><tr><td>Classification</td><td>A category + probability</td><td>Spam / not spam; fraud / not fraud</td></tr><tr><td>Regression</td><td>A number</td><td>Delivery time in minutes; demand next hour</td></tr><tr><td>Ranking</td><td>An ordered list</td><td>Search results, recommendations (Ch 22)</td></tr><tr><td>Anomaly detection</td><td>‘This looks unusual’</td><td>Sudden traffic or login patterns</td></tr><tr><td>Generation</td><td>New text, images, code</td><td>LLM answers, summaries</td></tr></tbody></table></div>

And generation creates new text, images, or code, the domain of large language models. Naming the task shape tells you which data, metrics, and serving pattern you need.

### When not to use machine learning { #s7 data-t=311 }

Equally important: when not to use machine learning. If a simple rule works well enough, like blocking links from known bad domains, use the rule: it’s cheaper, explainable, and doesn’t drift. If you have no data, or no reliable labels, a model has nothing to learn from.

<div class="slide"><ol><li>A simple rule works well enough (‘block links from known-bad domains’)</li><li>You have no data, or no reliable labels</li><li>Mistakes must be impossible, and explainable by law</li><li>You can’t monitor or maintain it after launch</li></ol></div>

If mistakes must be impossible, or every decision must be explained exactly, by law, a probabilistic model may be the wrong tool. And if nobody will monitor and maintain the model after launch, it will slowly decay, as our opening story showed. Many good systems start with rules, and add learning where rules fail.

### The ML lifecycle { #s8 data-t=356 }

Here is the machine learning lifecycle. Collect and label data. Turn raw data into features, the inputs a model uses. Train candidate models, running many experiments. Evaluate them offline, on data they never saw during training. Deploy the approved model and serve predictions. Then monitor it in production: its inputs, its outputs, and its real quality.

<figure markdown="span">![Picture: The ML lifecycle. It shows: Train; Evaluate; experiments; offline metrics; approve; Features; Data; collect, label; retrain; Monitor; Deploy & serve; drift, quality; online; A loop, not a line: monitoring triggers new data and retraining](../../assets/fig/24-08.webp){ width=1280 height=657 loading=lazy }</figure>

Monitoring triggers collecting new data and retraining. It’s a loop, not a line. The discipline of running this loop reliably is called MLOps, machine learning operations: DevOps from [Chapter 17](../ch17/index.md), applied to models and data.

### Training a spam classifier (runnable) { #s9 data-t=402 }

Let’s train a real, small spam classifier, with scikit-learn, on 3,000 synthetic chat messages, including 2% deliberately wrong labels, as real data always has. Text becomes features with TF-IDF, the same idea as search in [Chapter 22](../ch22/index.md), using single words and pairs of words. A logistic regression model learns from 2,100 messages, and we test on 900 it has never seen.

```{ .python }
vec = TfidfVectorizer(ngram_range=(1, 2))           # text → features
model = LogisticRegression(max_iter=1000)
model.fit(vec.fit_transform(X_train), y_train)       # 2,100 labelled messages
p = model.predict_proba(vec.transform(X_test))[:, 1]  # 900 unseen messages

# Output:
# threshold 0.5: precision 0.986  recall 0.923  (flagged 145 of 900, wrongly 2)
# threshold 0.9: precision 1.000  recall 0.265  (flagged 41 of 900, wrongly 0)
# 'claim your free crypto prize now'   -> spam probability 0.87
# 'free pizza at noon in the kitchen?' -> spam probability 0.18
```

The real output. With a threshold of 0.5, precision is 98.6%: of the messages flagged as spam, nearly all really were. Recall is 92.3%: we caught most spam. Raise the threshold to 0.9, and precision becomes perfect, but recall falls to 26%: we miss most spam.

And two new messages: claim your free crypto prize now gets 0.87; free pizza at noon in the kitchen gets 0.18, despite containing free. Notice: the model gives probabilities, and choosing the threshold is a product decision, not a technical one. That’s our next topic.

### Overfitting, and why we hold data back { #s10 data-t=485 }

A model can fail by memorizing instead of learning, called overfitting: 99.9% correct on its training data, but only 70% on new messages, because it learned noise and coincidences, like a student memorizing past exam answers. So we hold data back.

<div class="slide sides"><div><b>Overfitting</b><small>Memorizing instead of learning</small><ul><li>99.9% on training data, 70% on new data</li><li>Learned noise and coincidences</li><li>Like memorizing exam answers</li></ul></div><div><b>Proper evaluation</b><small>Train / validation / test</small><ul><li>Train on ~70%; tune on validation; report on untouched test</li><li>For time-based data: train on the past, test on the future</li><li>Never let test data leak into training</li></ul></div></div>

Train on about 70%, tune settings on a validation set, and report results only on an untouched test set, as our demo did with 900 unseen messages. For data that changes over time, like spam, train on the past and test on the future, which is what production will look like. And never let test data leak into training.

### Precision, recall, and the cost of mistakes { #s11 data-t=532 }

Every classifier makes two kinds of mistakes. A false negative lets spam through: annoying. A false positive hides a real message: perhaps someone’s mother’s birthday wishes. For most messaging apps, false positives are much worse. Precision asks: of the messages we flagged, how many really were spam? Recall asks: of all the spam, how much did we catch? Raising the threshold increases precision and lowers recall.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">Predicted spam</th><th scope="col">Predicted normal</th></tr></thead><tbody><tr><td>Really spam</td><td>True positive ✓</td><td>False negative: spam gets through</td></tr><tr><td>Really normal</td><td>False positive: a real message hidden!</td><td>True negative ✓</td></tr><tr><td>Precision</td><td>Of flagged, how many were spam?</td><td>High → few innocent messages hidden</td></tr><tr><td>Recall</td><td>Of all spam, how much did we catch?</td><td>High → little spam gets through</td></tr></tbody></table></div>

So the design question is: what does each mistake cost? A common answer: auto-hide only above 0.9, send the middle range to a softer action, like a warning label, and let users report what slips through. Accuracy alone hides all of this, especially when only 15% of messages are spam.

### Where labels come from { #s12 data-t=587 }

Labels are often the hardest part. They come from user actions, like report spam and appeals, plentiful but biased, because only some users report. From human reviewers, accurate but costly, and reviewers sometimes disagree, so measure their agreement. From outcomes, like chargebacks proving a payment was fraud, reliable but arriving weeks later.

<div class="slide"><table><thead><tr><th scope="col">Source</th><th scope="col">Example</th><th scope="col">Watch out for</th></tr></thead><tbody><tr><td>User actions</td><td>‘Report spam’, ‘not spam’ appeals</td><td>Biased: only some users report</td></tr><tr><td>Human reviewers</td><td>Trust &amp; safety team labels samples</td><td>Cost; reviewer disagreement</td></tr><tr><td>Outcomes</td><td>Chargebacks prove fraud (weeks later)</td><td>Delay</td></tr><tr><td>Rules / weak labels</td><td>Known spam domains</td><td>Teaches the rules’ blind spots</td></tr></tbody></table></div>

And from rules, called weak labels, which are cheap, but teach the model the rules’ own blind spots. Good systems mix sources, and treat labeling as a product in its own right.

### Quick check

{{ask 24/1}}
