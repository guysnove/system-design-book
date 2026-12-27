---
title: "Sessions, tokens and “Log in with …”"
description: "Chapter 19, lesson 3 of System Design: From Zero to Advanced."
chapter: 19
lesson: 3
---

# Sessions, tokens and “Log in with …”

{{where}}

### After login: sessions vs tokens { #s18 data-t=960 }

After login, how does the server remember who you are on the next request? Option one, a server-side session. The server creates a long random session ID, sends it in a cookie, and stores the session details, in Redis for example. Each request brings the cookie, and the server looks it up. Revoking access is easy: delete the session.

<div class="slide sides"><div><b>Server-side session</b><small>Cookie holds a random ID; server stores the session</small><ul><li>session_id=9f8c… → Redis: {user: 1001, expires…}</li><li>Easy to revoke: delete the row</li><li>Every request looks up the store</li></ul></div><div><b>Self-contained token (JWT)</b><small>Token holds signed claims</small><ul><li>{sub: 1001, role: user, exp: 10:15} + signature</li><li>Any service verifies it without a lookup</li><li>Hard to revoke before it expires → keep it short</li></ul></div></div>

Option two, a self-contained token, usually a JWT, a JSON Web Token. The token itself contains claims: user 1001, role user, expires at 10:15, plus a cryptographic signature. Any service can verify the signature without looking anything up. But a good signature only proves who wrote the token. Before trusting it, the service must also check that it has not expired, that the expected issuer created it, that it was meant for this service, and that it uses the expected algorithm. That suits [microservices](../../glossary.md#microservices){.term}.

The downside: a stolen token works until it expires, so access tokens are kept short-lived, typically minutes, and refreshed with a separate refresh token that can be revoked.

### Cookie settings that matter { #s19 data-t=1026 }

If you use session cookies, four settings matter. `Secure` means the cookie is only sent over HTTPS, never over an unencrypted connection. `HttpOnly` means JavaScript cannot read it, so a cross-site scripting bug cannot steal the session. `SameSite` means the browser won’t send it on most requests started by other websites, which blocks request forgery.

<div class="slide"><table><thead><tr><th scope="col">Flag</th><th scope="col">Effect</th><th scope="col">Protects against</th></tr></thead><tbody><tr><td>Secure</td><td>Only sent over HTTPS</td><td>Network eavesdropping</td></tr><tr><td>HttpOnly</td><td>JavaScript cannot read it</td><td>Session theft via XSS</td></tr><tr><td>SameSite=Lax/Strict</td><td>Not sent on most cross-site requests</td><td>CSRF</td></tr><tr><td>Short Max-Age + rotation</td><td>Expires; new ID after login</td><td>Stolen or fixated sessions</td></tr></tbody></table></div>

And a short lifetime, with a brand new session ID issued at login, limits how long a stolen session works. Four small flags, big protection.

### “Log out of all devices” { #s20 data-t=1067 }

A useful test of any session design: can a user log out of all devices, for example after losing their phone? The auth service revokes all of the user’s refresh tokens, so no new access tokens can be obtained. It also records that tokens issued before 14:02 are invalid.

<figure markdown="span">![A lost phone. The user asks to log out everywhere. The auth service cancels all refresh tokens of user 1001, and notes that tokens from before 14:02 are not valid. The gateway checks this note. Within a minute the old phone gets: 401, not allowed.](../../assets/fig/19-20.webp){ width=1280 height=388 loading=lazy }</figure>

The gateway keeps a small, frequently refreshed cache of these valid-after times, so even an unexpired access token from the lost phone is rejected within about a minute. Short-lived tokens plus a small revocation check give both speed and control.

### How a signed token resists tampering (runnable) { #s21 data-t=1109 }

Let’s see why a signed token can be trusted, with a small runnable program. A token has three parts, joined by dots: a header saying which algorithm is used, a body with the claims, and a signature, computed from the header and body using a secret key that only the server knows.

```{ .python }
def sign(payload):
    head = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    body = b64(json.dumps(payload).encode())
    sig  = b64(hmac.new(SECRET, f"{head}.{body}".encode(), hashlib.sha256).digest())
    return f"{head}.{body}.{sig}"

t = sign({"sub": "ada", "role": "user", "exp": now + 900})
# Output:
# token: eyJhbGciOiAiSFMyNTYiLCAidHlwIjogIkpXVCJ9.eyJzdWIiOiAiYWRhIiw...
# OK: user=ada role=user
# (attacker edits payload to role=admin, keeps old signature)
# REJECTED: bad signature
```

We sign a token for Ada, role user, expiring in 15 minutes. Verification succeeds: user Ada, role user. Notice that the body is only encoded, not encrypted. Anyone can read it, so never put secrets in a token. Now an attacker edits the body, changing the role to admin, and keeps the old signature.

Verification fails with “bad signature”, because they cannot compute a valid signature without the secret. Integrity is protected. Real systems use well-tested libraries, often with public key signatures, and must reject tokens that claim the algorithm `none`. Never write your own token code for production.

### Where clients keep tokens { #s22 data-t=1178 }

Where should the client keep its tokens? On mobile, use the operating system’s secure storage, the iOS Keychain or the Android Keystore, which encrypts it. Never put tokens in plain files, and never print them in logs.

<div class="slide sides"><div><b>Mobile apps</b><ul><li>iOS Keychain / Android Keystore</li><li>Encrypted by the operating system</li><li>Never in plain files or logs</li></ul></div><div><b>Web browsers</b><ul><li>Prefer HttpOnly, Secure cookies (often via a backend-for-frontend)</li><li>localStorage is readable by any script → XSS risk</li><li>Keep access tokens short-lived</li></ul></div></div>

In web browsers, many experts recommend `HttpOnly`, `Secure` cookies, often managed by a small backend-for-frontend server, because local storage can be read by any script running on the page, so a single cross-site scripting bug would leak every token. Whatever you choose, keep access tokens short-lived.

### OAuth 2.0 and OpenID Connect: “Log in with...” { #s23 data-t=1219 }

Many apps let you log in with an account you already have. This uses two standards together. OAuth 2.0 is about delegated authorization: letting an app access something on your behalf. OpenID Connect adds authentication on top: proving who you are. Here is the recommended flow, called authorization code with PKCE.

<figure markdown="span">![Logging in with another service. The user clicks: log in with Example ID. The chat app sends the browser to the identity provider. There the user logs in and agrees to share the name and email. The browser comes back with a code that works once. The chat app exchanges the code for two tokens: who the user is, and what the app may do.](../../assets/fig/19-23.webp){ width=1280 height=496 loading=lazy }</figure>

You click “Log in”, and the app redirects your browser to the identity provider. You log in there, at the provider, not in the chat app, which never sees your password. You consent to share your name and email. The provider redirects back to the app with a short-lived, one-time code.

The app’s server exchanges the code for tokens, proving with the PKCE verifier that it is the same app that started the flow. It receives an ID token, saying who you are, and an access token, saying what it may access. The state value and PKCE protect against attackers injecting or stealing codes.

For your own users, an identity service such as Auth0, Okta, Keycloak, or a cloud provider’s equivalent implements all of this for you.

### Single sign-on for companies { #s24 data-t=1297 }

Inside companies, single sign-on applies the same idea to employees. Each employee logs in once to the company’s identity provider, with multi-factor authentication. Every internal tool, email, the chat admin console, and the cloud console, trusts that provider, using OpenID Connect or an older standard called SAML. When an employee leaves, one switch removes access everywhere.

<figure markdown="span">![Single sign-on. An employee logs in once at the company’s identity provider, with a second factor. That login opens email, the chat admin page and the cloud console. When the employee leaves, there is only one place to switch off.](../../assets/fig/19-24.webp){ width=1280 height=629 loading=lazy }</figure>

Without single sign-on, forgotten accounts in dozens of tools are a classic way in for attackers.

### Quick check

{{ask 19/3}}
