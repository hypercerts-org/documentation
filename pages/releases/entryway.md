---
title: Entryway Releases
description: What changed in each Entryway version for people signing in and for app developers.
---

# Entryway Releases

The [Entryway](/reference/services/entryway) signs users in to their Certified accounts. It is under development and available on [staging](/reference/services#staging). Production sign-in still runs on ePDS, which has its own [changelog](https://github.com/hypercerts-org/ePDS/blob/main/CHANGELOG.md).

These notes cover the changes you are most likely to notice. For every change, including upgrade steps for operators, see the [full changelog](https://github.com/hypercerts-org/hypercerts-entryway/blob/main/CHANGELOG.md).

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
