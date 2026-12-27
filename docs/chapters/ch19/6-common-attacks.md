---
title: "Common attacks"
description: "Chapter 19, lesson 6 of System Design: From Zero to Advanced."
chapter: 19
lesson: 6
---

# Common attacks

{{where}}

### Injection: and the fix: parameterized queries { #s35 data-t=1853 }

Now the most common attacks, and their defenses. Injection happens when user input is mixed into code. Here, the program builds a SQL query by pasting the email into a string. An attacker sends a carefully crafted email value, `' OR 1=1`.

```{ .python }
# ✗ Building SQL from user input
q = f"SELECT * FROM users WHERE email = '{email}'"
# attacker sends email:   x' OR '1'='1
# query becomes: SELECT * FROM users WHERE email = 'x' OR '1'='1'   → every user!

# ✓ Parameterized query: data can never become code
db.execute("SELECT * FROM users WHERE email = %s", (email,))

# Same idea everywhere: shell commands, LDAP, NoSQL queries, templates
```

The query now asks for users where the email is `x`, or 1 = 1, which is always true, returning every user. We met this briefly in [Chapter 6](../ch06/index.md). The fix is a parameterized query: the SQL and the data are sent separately, so data can never become code, whatever it contains.

The same principle applies to shell commands, NoSQL queries, and templates. Never build code by gluing strings together with user input.

### Input validation: allow-lists beat block-lists { #s36 data-t=1906 }

When validating input, block lists try to reject known bad things, like script tags or drop table. Attackers find encodings you didn’t think of, and block lists often reject real users, like someone named O’Brien, whose apostrophe looks suspicious.

<div class="slide sides"><div><b>Block-list</b><small>‘Reject inputs containing &lt;script&gt; or DROP TABLE’</small><ul><li>Attackers find encodings you didn’t list</li><li>Endless cat-and-mouse</li><li>Blocks legitimate users (‘O’Brien’)</li></ul></div><div><b>Allow-list</b><small>‘Accept only what’s valid’</small><ul><li>username: 3-30 letters, digits, underscore</li><li>amount: integer 1-100,000 cents</li><li>Then still use parameterized queries and escaping</li></ul></div></div>

Allow lists accept only what is valid: a username of 3 to 30 letters, digits, or underscores; an amount that is a whole number of cents between one and 100,000. Validation is a useful layer, but not a replacement for parameterized queries and output escaping. Defense in depth again.

### Cross-site scripting (XSS) { #s37 data-t=1950 }

Cross-site scripting, or XSS, is injection into web pages. An attacker sends a chat message that contains a script tag. If the web app inserts the message into the page as HTML, every person who views the chat runs the attacker’s script in their browser, which could steal their session or send messages in their name. Defenses come in layers.

<div class="slide sides"><div><b>The attack</b><small>Attacker’s text runs as code in other users’ browsers</small><ul><li>Message: &lt;script&gt;steal(document.cookie) &lt;/script&gt;</li><li>App inserts it into the page as HTML</li><li>Every viewer’s browser runs it</li></ul></div><div><b>The defenses</b><small>Layers</small><ul><li>Escape output: show &lt; as text, not markup (frameworks do it by default)</li><li>Content Security Policy header: only our scripts may run</li><li>HttpOnly cookies: scripts can’t read the session</li></ul></div></div>

First, escape output: display the less-than sign as text, never as markup. Modern frameworks like React do this by default; dangerous functions that skip it should be rare and reviewed. Second, a Content Security Policy header tells the browser to run only scripts from our own domain.

Third, HTTP only cookies cannot be read by scripts at all, so even a successful attack can’t steal the session.

### Security headers worth setting { #s38 data-t=2008 }

A few HTTP response headers add cheap protection. Strict transport security tells browsers to always use HTTPS for your domain, for a year. A content security policy allowing scripts only from your own site blocks most injected scripts. No sniff stops browsers from guessing a file’s type, so an uploaded file declared as an image can’t be run as a script.

<div class="slide"><table><thead><tr><th scope="col">Header</th><th scope="col">Example</th><th scope="col">Effect</th></tr></thead><tbody><tr><td>Strict-Transport-Security</td><td>max-age=31536000; includeSubDomains</td><td>Always HTTPS</td></tr><tr><td>Content-Security-Policy</td><td>script-src ‘self’</td><td>Blocks injected scripts</td></tr><tr><td>X-Content-Type-Options</td><td>nosniff</td><td>No guessing file types</td></tr><tr><td>frame-ancestors (CSP)</td><td>‘none’</td><td>Stops clickjacking in iframes</td></tr></tbody></table></div>

And frame ancestors none prevents other sites from embedding your pages invisibly, to trick users into clicking, an attack called clickjacking. Set them once, at the gateway or edge, for every response.

### Cross-site request forgery (CSRF) { #s39 data-t=2054 }

Cross-site request forgery, or CSRF, abuses the fact that browsers attach cookies automatically. You are logged into the chat app. You visit a malicious website. It contains a hidden form that posts to the chat app’s delete account endpoint. Your browser sends it, and helpfully attaches your chat app cookie. The server sees a valid session, and deletes your account.

<div class="slide"><p class="intro">A malicious site makes YOUR browser send a request to a site where you’re logged in:</p><ol><li>evil.example contains a hidden form → POST chat.example.com/account/delete</li><li>Your browser attaches your chat.example.com cookie automatically</li><li>Defenses: SameSite=Lax/Strict cookies · CSRF tokens in forms · check the Origin header</li><li>APIs using Authorization headers (not cookies) are naturally protected</li></ol></div>

Defenses: mark cookies Same Site lax or strict, so browsers don’t send them on requests started by other sites. Add a secret CSRF token to forms, which the other site cannot know. Check the origin header. And APIs that use tokens in an authorization header, rather than cookies, are naturally protected, because browsers never add those headers automatically.

### Server-side request forgery (SSRF) { #s40 data-t=2111 }

Server-side request forgery, or SSRF, is especially dangerous in the cloud. Our messaging app generates link previews: when you paste a URL, a server fetches it. An attacker pastes a URL pointing not to a website, but to an internal address.

<figure markdown="span">![Picture: Server-side request forgery (SSRF). It shows: Cloud metadata 169.254.169.254; temporary credentials!; eview http://169.254.169.254/.; Attacker; Link-preview service; fetches any URL it’s given; Internal admin API](../../assets/fig/19-40.webp){ width=1280 height=558 loading=lazy }</figure>

The server, inside our network, happily fetches the cloud metadata service, which can return temporary credentials, or an internal admin API that was never meant to be reachable from outside. A breach at Capital One in 2019 involved this kind of attack.

Defenses: allow only public addresses and block internal ranges after resolving the name, require the newer metadata service version that needs a session token, run the fetcher in an isolated network with no access to internal services, and give it no permissions.

### Brute force and credential stuffing { #s41 data-t=2173 }

Attackers rarely guess passwords one at a time. In credential stuffing, they take millions of email and password pairs leaked from other websites, and try them on yours. If even half a percent of users reused their password, 10 million attempts open 50,000 accounts.

<div class="slide sums"><p class="soft">Credential stuffing: attacker has 10 million leaked email/password pairs from other sites</p><p>If 0.5% of users reused passwords → 50,000 accounts open</p><p>Defense 1: rate limit per IP and per account (e.g. 5 tries / 15 min, then slow down)</p><p>Defense 2: check passwords against known-breached lists at signup</p><p class="key">Defense 3: MFA or passkeys — a stolen password alone is useless</p></div>

Defenses: rate limit login attempts, per IP address and per account, for example five tries in 15 minutes, then slow down, ideally without letting attackers lock real users out. At signup and password change, check new passwords against lists of known-breached passwords. And above all, multi-factor authentication or passkeys, which make a stolen password useless on its own.

### Denial of service: defense in layers { #s42 data-t=2225 }

A distributed denial of service attack uses thousands of compromised machines, a botnet, to flood a service. The first layer of defense is the edge: providers like Cloudflare, Akamai, and the big clouds absorb huge network floods across hundreds of locations, far more bandwidth than any single company has.

<figure markdown="span">![Picture: Denial of service: defense in layers. It shows: less; much less; Botnet; WAF + rate limits; Edge / DDoS protection; App (autoscaled); 1 million req/s; absorbs network floods; blocks bad patterns; load shedding (Ch 13); Each layer removes some attack traffic before it reaches the next](../../assets/fig/19-42.webp){ width=1280 height=350 loading=lazy }</figure>

Next, a web application firewall and rate limits block known bad patterns and abusive clients. Then the application itself, autoscaled, with the load shedding from [Chapter 13](../ch13/index.md), protecting its most important work. Each layer removes some attack traffic before the next.

Also make expensive operations cheap to refuse: a login that does slow password hashing should be rate limited before the hashing happens.

### The OWASP Top 10 (2025) at a glance { #s43 data-t=2281 }

OWASP publishes a list of the ten most critical web application security risks. In the 2025 edition, number one is still broken access control, our opening story, and it now includes server-side request forgery. Then security misconfiguration, and software supply chain failures, such as a vulnerable library. Then cryptographic failures, injection, which includes cross-site scripting, insecure design, authentication failures, software and data integrity failures, logging and alerting failures, and a new one: mishandling of exceptional conditions, meaning code that behaves unsafely when something goes wrong.

This table follows the 2025 list.

<div class="slide"><table><thead><tr><th scope="col">#</th><th scope="col">Risk</th><th scope="col">This chapter’s defense</th></tr></thead><tbody><tr><td>1</td><td>Broken access control (now includes SSRF)</td><td>Ownership checks on every request, URL allow-lists</td></tr><tr><td>2</td><td>Security misconfiguration</td><td>Secure defaults, infrastructure-as-code policies</td></tr><tr><td>3</td><td>Software supply chain failures</td><td>Dependency scanning, signed artifacts</td></tr><tr><td>4</td><td>Cryptographic failures</td><td>TLS everywhere, KMS, strong password hashing</td></tr><tr><td>5</td><td>Injection (includes XSS)</td><td>Parameterized queries, output escaping, CSP</td></tr><tr><td>6</td><td>Insecure design</td><td>Threat modeling</td></tr><tr><td>7</td><td>Authentication failures</td><td>MFA, rate-limited logins</td></tr><tr><td>8</td><td>Software or data integrity failures</td><td>Signed artifacts, trusted pipelines</td></tr><tr><td>9</td><td>Security logging and alerting failures</td><td>Audit logs and alerts</td></tr><tr><td>10</td><td>Mishandling of exceptional conditions</td><td>Fail closed for security checks</td></tr></tbody></table></div>

Notice that almost every item maps to a defense we’ve covered. Security is less about clever tricks, and more about consistently applying known defenses everywhere.

### Vulnerable components: the Log4Shell lesson { #s44 data-t=2328 }

A famous lesson about vulnerable components. In December 2021, a critical flaw, nicknamed Log4Shell, was found in Log4j, a Java logging library used in an enormous number of systems. Simply logging a specially crafted text could make a server download and run attacker code. Every company had to answer one question: where do we use Log4j, including inside other libraries? Many couldn’t answer for days.

<div class="slide sums"><p class="soft">December 2021: a critical flaw in Log4j, a Java logging library used almost everywhere</p><p>Logging a crafted string could make the server run attacker code</p><p>Question for every company: ‘Where do we use Log4j?’ — many couldn’t answer for days</p><p class="key">Teams with an SBOM + dependency scanning (Ch 17) found and patched in hours</p></div>

Teams with software bills of materials and dependency scanning, from [Chapter 17](../ch17/index.md), found and patched affected services in hours. Knowing what you run is a security control.

### Quick check

{{ask 19/6}}
