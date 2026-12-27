---
title: "Worked example: securing the messaging app"
description: "Chapter 19, lesson 8 of System Design: From Zero to Advanced."
chapter: 19
lesson: 8
---

# Worked example: securing the messaging app

{{where}}

### The task: securing the messaging app: threat model summary { #s49 data-t=2587 }

The worked example secures the messaging app. We start with a threat model, walking STRIDE across the design. Accounts face spoofing through stolen passwords and credential stuffing: critical. Messages face information disclosure, through access control bugs like the one in our opening story, and insider access: critical. Media uploads face malicious files, and server-side request forgery through link previews: high.

<div class="slide"><table><thead><tr><th scope="col">Asset</th><th scope="col">Main threats (STRIDE)</th><th scope="col">Priority</th></tr></thead><tbody><tr><td>Accounts</td><td>Spoofing via stolen passwords, credential stuffing</td><td>Critical</td></tr><tr><td>Messages</td><td>Information disclosure (IDOR), insider access</td><td>Critical</td></tr><tr><td>Media uploads</td><td>Malicious files, SSRF via link previews</td><td>High</td></tr><tr><td>Service availability</td><td>DDoS on login and send endpoints</td><td>High</td></tr><tr><td>Admin tools</td><td>Elevation of privilege</td><td>Critical</td></tr></tbody></table></div>

Availability faces denial of service on login and send: high. And admin tools face elevation of privilege: critical. Now we design defenses for each, in layers.

### Step 1: The secured architecture { #s50 data-t=2630 }

Step one: the secured architecture. All traffic enters through the edge, which provides denial of service protection, a web application firewall, rate limits, and TLS 1.3. Logins go to a dedicated auth service, supporting passkeys and multi-factor authentication, issuing short-lived tokens. All other API calls pass through the gateway, which verifies those tokens. The gateway calls services over mutual TLS.

<figure markdown="span">![The security design of the chat app. Apps connect to the edge, with attack protection, TLS 1.3 and rate limits. Logins go to the auth service. API calls go to the gateway, which checks the tokens, and then over mutual TLS to the chat service, which checks membership. It uses an encrypted messages database. The auth and chat services send to an audit log with alerts.](../../assets/fig/19-50.webp){ width=1280 height=465 loading=lazy }</figure>

The chat service checks membership on every request. The messages database is encrypted with keys in the KMS. And security events flow to audit logs with alerts. Every arrow and box now has a deliberate defense.

### Step 2: Login, step by step { #s51 data-t=2682 }

Step two: login. The phone posts the email and password. The edge checks the IP address rate limit. The auth service checks the account’s recent attempts in Redis: two of five allowed in 15 minutes. It verifies the password with scrypt, which succeeds, and since the account has multi-factor enabled, asks for a second factor.

<figure markdown="span">![A secure login. The phone sends the email and password. The edge checks the number of requests. The auth service checks in Redis how many attempts this account had: 2 of 5 in 15 minutes. It checks the password, and asks for a code from the authenticator app. The phone gets an access token for 15 minutes and a refresh token for 30 days. The login is written to the audit log.](../../assets/fig/19-51.webp){ width=1280 height=496 loading=lazy }</figure>

The user enters the authenticator code, which is checked. The auth service issues a fifteen-minute access token, and a 30-day refresh token, stored so it can be revoked if the phone is lost. And it writes an audit event: login succeeded, with device and country. Users who choose passkeys skip the password entirely.

### Step 2b: Sizing the login rate limits { #s52 data-t=2732 }

How do we choose the numbers for login rate limits? Start from legitimate traffic. 2 million daily users, but most stay logged in, so perhaps 3% log in each day: 60,000 logins, under one per second on average, about five at peak. Per account: five failures in 15 minutes, then a fifteen-minute delay and an email alert to the owner.

<div class="slide sums"><p class="soft">Legitimate: 2 M daily users, ~3% log in per day → 60,000 logins/day ≈ 0.7/s (peak ~5/s)</p><p>Per account: 5 failures / 15 min → then 15-min delay + email alert</p><p>Per IP: 20 attempts / min (shared NAT for offices and mobile carriers allowed)</p><p>Global alarm: failed logins &gt; 50/s for 5 min → credential-stuffing alert</p><p class="key">Hashing cost at peak: 5 logins/s × 37 ms ≈ 0.2 CPU cores — cheap</p></div>

Per IP address: 20 attempts per minute, generous enough for offices and mobile carriers that share addresses. And a global alarm: more than 50 failed logins per second for five minutes suggests credential stuffing. And the slow password hash costs us almost nothing: five logins per second at 37 milliseconds each is a fifth of one processor core. Slow for attackers, cheap for us.

### Step 3: Every API request, checked twice { #s53 data-t=2789 }

Step three: every API request is checked twice. The gateway handles authentication. It verifies the token’s signature, its issuer, that it was issued for this API, its expiry, and accepts only the expected signature algorithm, never `none`. The chat service handles authorization, through one shared policy function, which answers “Can this user read this chat?” It checks membership, using a cache that is invalidated when someone leaves a group.

```{ .python }
# Gateway: authentication
claims = verify_jwt(request.headers["Authorization"],
                    issuer="auth.chat.example", audience="chat-api",
                    max_age="15m", allowed_algs=["ES256"])   # never 'none'

# Chat service: authorization, in one shared policy function
def can_read(user_id, chat_id):
    return membership.contains(chat_id, user_id)       # cached, invalidated on leave

# Test in CI for EVERY endpoint:
#   user A requests user B's chat → expect 404
```

And the CI pipeline from [Chapter 17](../ch17/index.md) runs a test for every endpoint: user A requests user B’s chat, and the response must be 404. The bug from our opening story cannot come back silently.

### Step 4: Media and link previews { #s54 data-t=2839 }

Step four: media and link previews. Uploads use pre-signed URLs limited to one key, a maximum size of 25 megabytes, and image or video types only. Uploaded files are scanned for malware, and images are re-encoded, which removes hidden payloads and location data at the same time.

<div class="slide"><ol><li>Uploads: pre-signed URLs (Ch 16) limited to one key, 25 MB, image/video types only</li><li>Scan uploads for malware; re-encode images (strips hidden payloads and location data)</li><li>Serve media from a separate domain (no cookies) with Content-Type set by us</li><li>Link previews: isolated fetcher, public IPs only, metadata service v2, 3 s timeout, 1 MB max</li></ol></div>

Media is served from a separate domain that has no cookies, with the content type set by us, so a malicious file cannot run as a web page on our main domain. And link previews run in an isolated fetcher, which may only reach public addresses, uses the token-protected metadata service, and has a three-second timeout and a one megabyte limit. The SSRF path is closed.

### Step 4b: Should our app use end-to-end encryption? { #s55 data-t=2893 }

Should our app use end-to-end encryption? If our servers are breached, server-readable messages are exposed, while with end-to-end encryption only metadata leaks, such as who talked to whom, and when. But server-side search and backups become much harder. Spam and abuse handling must rely on user reports and metadata, not content scanning.

<div class="slide"><table><thead><tr><th scope="col">Consideration</th><th scope="col">Server-readable (TLS)</th><th scope="col">End-to-end encrypted</th></tr></thead><tbody><tr><td>Breach of our servers</td><td>Messages exposed</td><td>Only metadata exposed</td></tr><tr><td>Server-side search, backups</td><td>Easy</td><td>On-device only / user-held keys</td></tr><tr><td>Spam and abuse handling</td><td>Scan content</td><td>User reports + metadata signals</td></tr><tr><td>Multi-device</td><td>Simple</td><td>Key sync per device (harder)</td></tr></tbody></table></div>

And multiple devices require syncing keys between them. For a private messaging product, the team chooses end-to-end encryption for one-to-one and group chats, accepting these costs. A business chat product, which customers expect to search and archive, might reasonably choose differently.

### Step 5: Protecting admin tools and insiders { #s56 data-t=2941 }

Step five: admin tools, and the insider threat. Staff log in with company single sign-on, plus hardware security keys. The support role can see an account’s status, but not message content: least privilege. Access to the production database is granted just in time, for one hour, with a ticket and an approval, instead of permanently.

<div class="slide"><table><thead><tr><th scope="col">Control</th><th scope="col">How</th></tr></thead><tbody><tr><td>Strong identity</td><td>Company SSO + hardware security keys for all staff</td></tr><tr><td>Least privilege</td><td>Support role sees account status, not message content</td></tr><tr><td>Just-in-time access</td><td>Production database access granted for 1 hour, with a ticket and approval</td></tr><tr><td>Four-eyes for danger</td><td>Bulk exports or deletions need a second approver</td></tr><tr><td>Everything audited</td><td>Admin actions → audit log → weekly review</td></tr></tbody></table></div>

Dangerous actions, like bulk exports or deletions, require a second person to approve. And every admin action is audited and reviewed weekly. These controls protect users from mistakes and from bad actors inside the company.

### Step 6: If we are breached anyway { #s57 data-t=2984 }

Step six: plan for a breach anyway, because defense in depth assumes some layer will fail. Contain: revoke tokens and keys, isolate affected services, and block the attacker. Assess: use audit logs to find what was accessed, by whom, and since when. Notify users and regulators as the law requires.

<div class="slide"><table><thead><tr><th scope="col">Phase</th><th scope="col">Action</th></tr></thead><tbody><tr><td>Contain</td><td>Revoke tokens and keys, isolate affected services, block attacker IPs</td></tr><tr><td>Assess</td><td>Audit logs: what was accessed, by whom, since when?</td></tr><tr><td>Notify</td><td>Users and regulators as the law requires (e.g. GDPR: within 72 hours)</td></tr><tr><td>Recover</td><td>Rotate all secrets, patch, restore from clean backups</td></tr><tr><td>Learn</td><td>Blameless postmortem; new defenses and tests</td></tr></tbody></table></div>

Under the GDPR, regulators must typically be told within 72 hours of becoming aware of a qualifying breach. Recover: rotate every secret, patch the hole, and restore from clean backups. And learn, with a blameless postmortem. A practiced plan turns chaos into a checklist.

### Step 7: The security checklist we built { #s58 data-t=3030 }

Step seven: the checklist we built. Identity: passkeys and multi-factor, slow hashing, short-lived tokens, and safe recovery. Authorization: a membership policy on every request, with access tests in the pipeline. Data: TLS everywhere, mutual TLS inside, and KMS encryption at rest. Edge: denial of service protection, a web application firewall, rate limits, and security headers.

<div class="slide"><table><thead><tr><th scope="col">Area</th><th scope="col">Done</th></tr></thead><tbody><tr><td>Identity</td><td>Passkeys/MFA, slow hashing, short tokens, safe recovery</td></tr><tr><td>Authorization</td><td>Membership policy on every request, IDOR tests in CI</td></tr><tr><td>Data</td><td>TLS 1.3 everywhere, mTLS inside, KMS encryption at rest</td></tr><tr><td>Edge</td><td>DDoS protection, WAF, rate limits, security headers</td></tr><tr><td>Operations</td><td>Audit logs + alerts, JIT admin access, breach runbook</td></tr></tbody></table></div>

Operations: audit logs with alerts, just-in-time admin access, and a breach runbook. No single item is magic. Together, they make attacks hard, noisy, and limited in damage.
