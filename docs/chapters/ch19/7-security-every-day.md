---
title: "Security every day"
description: "Chapter 19, lesson 7 of System Design: From Zero to Advanced."
chapter: 19
lesson: 7
---

# Security every day

{{where}}

### Audit logs and detection { #s45 data-t=2377 }

You cannot defend what you cannot see. Security-relevant events go into audit logs, which are append-only, and stored separately, so an attacker who breaks into a service cannot quietly erase them. Record logins, both successful and failed, changes to multi-factor settings, password resets, permission changes, admin actions, and large data exports.

<div class="slide"><p class="intro">Record security-relevant events, append-only, kept separately:</p><ol><li>Logins (success and failure), MFA changes, password resets</li><li>Permission changes, admin actions, data exports</li><li>Alerts: impossible travel (London, then Sydney 10 min later), spikes in failed logins</li><li>Protects against repudiation (STRIDE) and helps investigations</li></ol></div>

Then alert on suspicious patterns: impossible travel, such as a login from London and then Sydney ten minutes later, or a sudden spike of failed logins. Audit logs defend against repudiation, the R in STRIDE, and they are essential when investigating an incident. Combine them with the observability from [Chapter 18](../ch18/index.md).

### Testing security { #s46 data-t=2429 }

How do you test security? Static analysis reads code for risky patterns, like SQL built from strings, on every pull request. Dependency scanning checks libraries for known vulnerabilities, on every build and daily. Dynamic testing attacks a running staging environment automatically, every night. Penetration tests bring skilled humans who try to break in, typically yearly, or after big changes.

<div class="slide"><table><thead><tr><th scope="col">Method</th><th scope="col">What it does</th><th scope="col">When</th></tr></thead><tbody><tr><td>Static analysis (SAST)</td><td>Reads code for risky patterns (string-built SQL)</td><td>Every pull request</td></tr><tr><td>Dependency scanning</td><td>Known vulnerabilities in libraries</td><td>Every build + daily</td></tr><tr><td>Dynamic testing (DAST)</td><td>Attacks a running staging app automatically</td><td>Nightly</td></tr><tr><td>Penetration test</td><td>Skilled humans try to break in</td><td>Yearly / big changes</td></tr><tr><td>Bug bounty</td><td>Rewards outside researchers for reports</td><td>Continuous</td></tr></tbody></table></div>

And bug bounty programs reward outside security researchers who report problems responsibly. Automated tools catch common mistakes cheaply; humans find the creative ones.

### Privacy by design { #s47 data-t=2475 }

Security protects data. Privacy asks whether we should have the data at all. Laws like Europe’s GDPR and California’s CCPA turned these ideas into obligations. Data minimization: don’t collect what you don’t need. Data you never stored cannot leak. Purpose limitation: use data only for the reason it was collected. Retention limits: delete or anonymize data automatically after a set time.

<div class="slide"><table><thead><tr><th scope="col">Principle</th><th scope="col">In practice</th></tr></thead><tbody><tr><td>Data minimization</td><td>Don’t collect what you don’t need (do we need birth dates?)</td></tr><tr><td>Purpose limitation</td><td>Use data only for the reason it was collected</td></tr><tr><td>Retention limits</td><td>Delete or anonymize automatically after a set time</td></tr><tr><td>User rights</td><td>Export my data · delete my account — design APIs for these</td></tr><tr><td>Residency</td><td>Keep data in required regions (Ch 16)</td></tr></tbody></table></div>

User rights: people can ask to export their data, or delete their account, so design APIs and data pipelines for that from the start, including backups and the events from [Chapter 15](../ch15/index.md). And data residency, from [Chapter 16](../ch16/index.md). This book is not legal advice, and these laws are detailed, so involve legal experts for real products.

### Making security everyone’s job { #s48 data-t=2533 }

Finally, how do organizations make security everyone’s job? Shift left: move security earlier, to design time. Threat-model when drawing the first diagram, as we did in this chapter. A design flaw found on a whiteboard costs a tiny fraction of the same flaw found in production.

<div class="slide sides"><div><b>Shift left</b><ul><li>Threat-model at design time, not after launch</li><li>Fixing a design flaw early costs a fraction of fixing it in production</li></ul></div><div><b>Paved road</b><ul><li>Shared auth library, policy layer, secure templates (Ch 17)</li><li>The secure way is the easy way</li></ul></div><div><b>Security champions</b><ul><li>One trained person per team</li><li>Reviews risky changes, spreads knowledge</li></ul></div></div>

Build a paved road, as in [Chapter 17](../ch17/index.md): a shared authentication library, a central policy layer, and secure templates, so the secure way is also the easy way. And train security champions: one person per team with extra security knowledge, who reviews risky changes and spreads good habits. A small security team cannot review everything. A whole engineering organization that thinks about security can.

{{simulation}}

### Quick check

{{ask 19/7}}
