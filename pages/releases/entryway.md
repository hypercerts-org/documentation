---
title: Entryway Releases
description: What changed in each Entryway version for people signing in and for app developers.
---

# Entryway Releases

The [Entryway](/reference/services/entryway) signs users in to their Certified accounts. It is under development and available on [staging](/reference/services#staging). Production sign-in still runs on ePDS, which has its own [changelog](https://github.com/hypercerts-org/ePDS/blob/main/CHANGELOG.md).

These notes cover the changes you are most likely to notice. For every change, including upgrade steps for operators, see the [full changelog](https://github.com/hypercerts-org/hypercerts-entryway/blob/main/CHANGELOG.md).

## 0.5.1: Expanded default reserved handles

2026-12-25

- **Reserved service and mail handles.** Twenty-six common service and mail labels (including `api`, `app`, `login`, `mail`, `oauth`, `status`, `support`, `www` and `xrpc`) are now reserved by default on hosted domains. Existing accounts and handles on your own domain, such as `admin.example.org`, are unaffected.

**For app developers:** `com.atproto.server.createAccount` and `com.atproto.identity.updateHandle` return `409 HandleNotAvailable` for reserved names on hosted domains. For operator guidance on customizing `reservedHandles`, see the [0.5.1 changelog](https://github.com/hypercerts-org/hypercerts-entryway/blob/main/CHANGELOG.md#051).

## 0.5.0: Standard API errors, safer account moves and invite updates

2026-12-25

**Signing in**

- **Server-bound invite codes.** An invite code can now place a new account on a specific server. If an earlier sign-up failed with a code that was later disabled or bound elsewhere, you can replace it instead of being locked out.
- **Verification code lockouts.** Sign-in and confirmation checks now lock for the rest of the hour after 15 failed code attempts (`429` with `Retry-After`).

**Managing your account**

- **Deactivating one account keeps browser sign-in.** Deactivating an account through an app or API session no longer signs you out of other Certified accounts in your browser. Use **Sign out all browsers** in account settings to end browser sign-in everywhere.
- **Up-front checks for account moves.** Starting an account move now checks up front that your blobs are available and within the server's blob limit (`409 MigrationBlobsUnavailable`).
- **Handle rate limits and errors.** Hosted handle changes are limited to 10 per account per 5 minutes. Rejected custom-domain handles now return a standard error instead of raw server output.

**For app developers**

- **Standard XRPC error names.** Entryway now forwards standard PDS errors (`AppPasswordAlreadyExists`, `AppPasswordLimit`, `AuthFactorTokenUnsupported`, `RegistrationProvenanceInvalid` and `IncorrectKemKey`) instead of `RequestFailed`. `com.atproto.server.createAccount` on an unhosted domain returns `UnsupportedDomain` instead of `InvalidHandle`.
- **Expired confirmation codes.** Protocol confirmation challenges (including email and PLC signing codes) now return `ExpiredToken` when a code has expired instead of `InvalidToken`.
- **Standard request-body errors.** Invalid JSON bodies return `400 InvalidRequest` without quoting the body, bodies over 64 kB return `413 PayloadTooLarge`, and unsupported encodings return `415 UnsupportedMediaType`.
- **Standard OAuth and DPoP errors.** Failed DPoP-bound OAuth calls (including revoked tokens) return `invalid_dpop_proof`, `invalid_token` or `use_dpop_nonce` with `WWW-Authenticate`. Unreadable `Authorization` headers return `400 invalid_request`.
- **Token checks during outages.** Database outages during DPoP checks return `500` or `503 AuthorityBusy` (with `Retry-After`) without `WWW-Authenticate`. Tokens for accounts with no active PDS return `403 AccountUnavailable`.
- **OAuth CORS and outage responses.** `/oauth/*` and `/.well-known/oauth-authorization-server` now send CORS headers on preflight and `503` responses, exposing `DPoP-Nonce`, `WWW-Authenticate` and `Retry-After`. During outages, those routes return `temporarily_unavailable` JSON.
- **Account deletion and invite queries.** `com.atproto.server.deleteAccount` now verifies the deletion token before checking the account or password. `com.atproto.server.getAccountInviteCodes` returns only standard AT Protocol fields.

For operator changes, including the coordinated cutover, account and invite consoles, operator groups, delegated admin keys, content takedowns, and backup scripts, see the [0.5.0 changelog](https://github.com/hypercerts-org/hypercerts-entryway/blob/main/CHANGELOG.md#050).

## 0.4.0: Refreshed sign-in, custom domain handles and safety updates

2026-12-23

**Signing in**

- **Refreshed screens and branding.** The sign-in, code, handle, consent and email screens now match the ePDS layout and show the service as **Certified**.
- **Remembered accounts.** When you sign in on a browser with remembered accounts, those accounts appear first so you can pick one without a new code while the session is fresh.
- **Clearer codes and consent.** The code page masks your email address and uses one box per digit. The consent page lists permissions in plain words, always shows the app's full address, and shows a custom name and logo only for trusted apps.
- **Paused migrations.** If an incoming account migration is paused, you can now sign in with an email code to finish it instead of seeing "Account not found".
- **Terms and privacy links.** Once configured, sign-in pages show links to Certified's Terms of Use and Privacy Policy.

**Managing your account**

- **Use your own domain as a handle.** You can set a domain you own as your handle from account settings or the API after verifying it with a DNS TXT record or `.well-known/atproto-did` file. Handle changes also accept uppercase letters and deactivated accounts.
- **Confirm scheduled deletion by email.** Scheduling account deletion now happens in account settings under **Account status and deletion** with an emailed code (7, 30 or 90 days). Reactivating cancels the deletion, and deactivating again no longer clears the date.
- **Update an unconfirmed email.** Accounts with an unconfirmed email address can now update it on `/recover/email` using their handle or DID, main password and an emailed code.
- **Account takedowns.** Taken-down accounts cannot sign in with email or OAuth, change settings or resolve their handle. Password sign-in returns `AccountTakedown`, or a two-hour limited session when `allowTakendown: true` is passed.
- **Interrupted moves.** Incoming migrations overtaken by a change on the source server now free the DID, handle and email so you can prepare the move again.

**For app developers**

- **Sign-in rate limits.** `POST /oauth/par` now returns `429 rate_limit_exceeded` with `Retry-After` past 5-minute limits: 3000 for confidential clients, 50 for public clients per IP and 3000 per IP across all clients.
- **Request size limit.** Authorization requests whose permission sets and space declarations exceed 64 KiB fail with `invalid_scope`.
- **Client branding.** Trusted clients' `branding.css` now applies under the Content Security Policy. Only trusted clients show their custom name and logo on sign-in, consent and email screens.
- **`deleteAfter` removed.** `com.atproto.server.deactivateAccount` with `deleteAfter` now returns `400 InvalidRequest` for all callers; omit it to deactivate without deleting.
- **Email API changes.** `com.atproto.server.updateEmail` rejects `emailAuthFactor` with `400 InvalidRequest`, and accounts with unconfirmed emails must use `/recover/email`.
- **Directory outages.** Password sign-in and session refresh now return after 3 seconds without the optional `didDoc` if the PLC directory is unavailable.
- **Exact token lifetimes.** Short-lived tokens signed for PDS requests now expire after exactly 30 or 60 seconds.

For operator changes, including the coordinated cutover, takedown administration and PLC key rotation for imported servers, see the [0.4.0 changelog](https://github.com/hypercerts-org/hypercerts-entryway/blob/main/CHANGELOG.md#040).

## 0.3.0: Simpler sign-up

2026-12-22

- **No server to choose.** The sign-up form no longer asks where to store your account. The Entryway picks a server for you.
- **No server moves from account settings.** You can no longer start a move to another server there. If you already started one, you can still finish it.
- **Interrupted sign-ups.** Some sign-ups that were cut off partway stayed unfinished. The Entryway can now complete them.

**For app developers:** no changes needed. Apps that create accounts through the API can still choose a server.

## 0.2.0: Accounts, sign-in and settings

2026-12-21

This is the first version in the changelog.

**Signing in**

- **Several accounts, one email.** If your email address belongs to more than one account, you choose which to use after entering your code.
- **Remembered browsers.** A browser you signed in with is remembered for seven days. After that, you confirm with a new email code.
- **Clearer email codes.** Requesting a new code cancels the earlier ones. If a sign-in expires while you wait, the page offers to start over.
- **Typo suggestions.** The sign-in page suggests a correction when an email address looks mistyped.
- **Your choice of handle.** Type your own handle or generate a random one, unless the app you are joining sets this for you.

**Managing your account**

- **Confirm with a code.** Sensitive changes, such as setting a password, ask for an emailed code instead of making you sign in again.
- **Email changes.** Changing your email address no longer signs you out of your browsers.
- **Removing an app.** When you remove an app's access, approvals it hasn't used yet stop working too. Access it already has can last until its current token expires.
- **New design.** The sign-in, approval and account pages have a new look.

**For app developers**

- **Email-first sign-in.** Pass an email address as `login_hint` in the browser redirect to go straight to the code step.
- **Handle setting.** Set `epds_handle_mode` in your client metadata to control how new users get a handle.
- **Sign in with Atmosphere.** Set `epds_handle_login_url` in your client metadata, as an `https:` URL, to add this option to the sign-in page. It lets people whose account is on another server enter their handle and sign in through your app.
- **Trusted apps.** Apps on the trusted list can use their own branding and email templates, and can skip the approval screen for new accounts.
- **Changed permission errors.** Some account endpoints, such as those for changing email, deleting an account or managing app passwords, now return the same `403` errors as a standard PDS. OAuth apps no longer get `InsufficientScope` from them; a missing permission returns `ScopeMissingError`.
- **Moved endpoints.** Five sign-up, migration and admin endpoints have new paths, and the old ones no longer work. The [changelog](https://github.com/hypercerts-org/hypercerts-entryway/blob/main/CHANGELOG.md#020) lists each one.

See [Sign in with Certified](/client-integration/sign-in-with-certified) for setup and for the [differences between staging and production](/client-integration/sign-in-with-certified#staging-and-production-differences).
