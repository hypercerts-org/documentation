---
title: Sign in with Certified
description: Add Certified sign-in to a web app with AT Protocol OAuth. Get the user's DID, request email access if needed, and start your own session.
---

# Sign in with Certified

Add a **Sign in with Certified** button to a web app that already has a backend. Certified handles sign-in. Your server gets a stable account ID, called a **DID** (decentralized identifier), and decides what the user can access. You can keep your existing database and session cookies without publishing any records.

This example uses [AT Protocol OAuth](https://atproto.com/specs/oauth), the authorization protocol Certified supports. Follow the arrows to see which messages travel through the browser and which go directly between servers.

{% sign-in-flow /%}

{% callout type="info" title="Staging and production use different sign-in services" %}
Staging sign-in runs on the [Entryway](/reference/services/entryway) at `https://auth.hypercerts.dev`. Production sign-in still runs on ePDS at `https://certified.one`. The code in this guide works on both. See [Staging and production differences](#staging-and-production-differences) before you go live.

The staging ePDS, `dev.certified.app`, will be retired soon. Use the Entryway for all development and sign-in.
{% /callout %}

## Choose what to request

An OAuth **scope** names a permission. Start with `atproto` for sign-in by DID. For example, a reading list app can save a user's bookmarks under their DID without ever asking for an email address.

An invitation-only app might also need to check which email address received an invitation. This guide uses that example and requests `atproto account:email`. Neither scope grants permission to publish records.

Request `account:email` only if you need it, and always handle a sign-in without an email. How the user can refuse it [differs between staging and production](#staging-and-production-differences).

## Publish your client metadata

Your **client ID** is the public HTTPS URL of a JSON document that describes your app. Certified fetches it when you start sign-in. There's no separate registration form or client secret to request.

Working on `localhost`? Certified can't fetch this document from your computer. See [Test from your own machine](#test-from-your-own-machine).

Replace `app.example.org` with your own host. Serve this document at `/client-metadata.json` with `Content-Type: application/json`:

```json
{
  "client_id": "https://app.example.org/client-metadata.json",
  "client_name": "Example App",
  "client_uri": "https://app.example.org",
  "application_type": "web",
  "redirect_uris": ["https://app.example.org/callback"],
  "scope": "atproto account:email",
  "grant_types": ["authorization_code", "refresh_token"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "private_key_jwt",
  "token_endpoint_auth_signing_alg": "ES256",
  "jwks_uri": "https://app.example.org/jwks.json",
  "dpop_bound_access_tokens": true,
  "epds_handle_mode": "random",
  "epds_social_providers": ["google"]
}
```

`redirect_uris` lists the callback addresses your app accepts. Each sign-in request sends **one** `redirect_uri` from that list. With one callback, the Node.js client below selects it automatically. Implement that route on your server so it can receive the browser when the user returns.

### What the user sees

Certified offers an email code. `epds_social_providers` also offers Google when the server has it enabled; on the staging Entryway, Google sign-in is coming soon. You can supply a `logo_uri` and `brand_color` to customize the sign-in page, though [where they apply depends on the environment](#staging-and-production-differences).

On first sign-in, Certified creates a personal [account](/architecture/account-and-identity) for the verified address if none exists. The `random` setting skips the handle picker and assigns a public username. Use `picker-with-random` to let users choose instead. Explain this before sending users to Certified: the DID and handle are public, and the account can exist even if the user later denies your app access.

## Set up the server

The examples use the [Node.js OAuth client](https://github.com/bluesky-social/atproto/tree/main/packages/oauth/oauth-client-node) and Express 5 routes. Install the client and its signing key helper:

```bash
npm install @atproto/oauth-client-node @atproto/jwk-jose
```

Generate an ES256 signing key pair **once per environment**. Give the key an explicit ID (`kid`) so Certified can match your app's signature to the right public key:

```js
import { JoseKey } from '@atproto/jwk-jose'

const key = await JoseKey.generate(['ES256'], 'app-key-1')
// Save JSON.stringify(key.privateJwk) as OAUTH_PRIVATE_JWK in your secret store.
```

Load the metadata JSON as `clientMetadata`. Supply two [server-side stores](https://github.com/bluesky-social/atproto/tree/main/packages/oauth/oauth-client-node#sessionstore) with `get`, `set` and `del` methods: `stateStore` for pending sign-ins and `sessionStore` for OAuth sessions. Expire pending requests after a few minutes. If you run multiple server instances, share the stores and supply a `requestLock` to prevent concurrent token refreshes.

```js
import { NodeOAuthClient } from '@atproto/oauth-client-node'
import { JoseKey } from '@atproto/jwk-jose'

const privateKey = JSON.parse(process.env.OAUTH_PRIVATE_JWK)
const client = new NodeOAuthClient({
  clientMetadata,
  keyset: [await JoseKey.fromImportable(privateKey, privateKey.kid)],
  stateStore,
  sessionStore,
})

app.get('/client-metadata.json', (req, res) => res.json(clientMetadata))
app.get('/jwks.json', (req, res) => res.json(client.jwks))
```

Serve the original metadata so it includes the Certified-specific fields. `client.jwks` contains only the public keys, in JSON Web Key Set (JWKS) format. Keep the private key and both stores off the public routes.

## Start sign-in

Link the button to `/login`. Pass the address of the service that signs users in. Start with the staging [Entryway](/reference/services/entryway), `https://auth.hypercerts.dev`. The OAuth client discovers the sign-in and token endpoints for you.

```js
import { randomBytes } from 'node:crypto'

const cookie = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' }

app.get('/login', async (req, res) => {
  const nonce = randomBytes(32).toString('base64url')
  const url = await client.authorize('https://auth.hypercerts.dev', {
    scope: clientMetadata.scope,
    state: nonce,
  })
  res.cookie('__Host-signin', nonce, { ...cookie, maxAge: 10 * 60 * 1000 })
  res.redirect(url.href)
})
```

Before redirecting the browser, the client sends the request directly to Certified. This is a **pushed authorization request** (PAR). Certified returns a short-lived `request_uri` that identifies the request. The browser takes that reference to Certified, where the user signs in and reviews access on the **approval screen**.

The random value in the cookie ties this attempt to the browser that started it. The library stores your `state` value and returns it from `callback` after checking its own OAuth state.

## Handle the callback

After approval, the browser visits `/callback` with a single-use `code`, a `state` value and the issuer (`iss`). Pass the complete query to the client. It validates the response, exchanges the code for tokens directly with Certified and checks that the DID belongs to the expected server.

This example assumes cookie parsing middleware. `findAuthorizedUser` and `createSession` stand for your own access check and session store.

```js
app.get('/callback', async (req, res) => {
  const nonce = req.cookies['__Host-signin']
  res.clearCookie('__Host-signin', cookie)
  if (!nonce) return res.status(400).send('Start sign-in again.')

  const params = new URL(req.originalUrl, clientMetadata.client_uri).searchParams
  let result
  try {
    result = await client.callback(params)
  } catch {
    // The error can contain the authorization code and state. Keep them out of logs.
    console.warn('OAuth callback failed')
    return res.status(400).send('Sign-in did not complete. Try again.')
  }
  if (result.state !== nonce) return res.sendStatus(400)

  const { session } = result
  const email = await verifiedEmail(session)
  const user = await findAuthorizedUser(session.did, email)
  if (!user) return res.sendStatus(403)

  const sessionId = await createSession(user.id)
  res.cookie('__Host-session', sessionId, cookie)
  res.redirect('/')
})
```

### Read a verified email if needed

The callback identifies the user by DID. It doesn't contain an email. Check the **granted** scopes before asking the PDS for the address with `com.atproto.server.getSession`:

```js
async function verifiedEmail(session) {
  const { scope } = await session.getTokenInfo()
  if (!scope.split(' ').includes('account:email')) return null

  const response = await session.fetchHandler('/xrpc/com.atproto.server.getSession')
  if (!response.ok) throw new Error('Could not read the account')
  const account = await response.json()
  if (account.did !== session.did) throw new Error('Account mismatch')
  return account.emailConfirmed === true && account.email ? account.email : null
}
```

Certified verifies an address at sign-up, but your app can read it only with the `account:email` permission. If you need a verified email to accept an invitation and the helper returns `null`, offer your own verification step or explain why you need the address. For DID-only sign-in, omit `account:email` from the metadata and skip the helper entirely.

## Keep your own session

Use the DID to recognize a returning user. Email addresses and handles can change. If the person already has a local account, ask them to prove access to it before linking a new DID. Signing in as a person doesn't establish membership in an organization.

Set a fresh, opaque session ID in the browser and enforce expiry and logout on your server. The **app session** controls access to your app. The **OAuth session** lets your server call the PDS. Your own session needs no additional scope. Keep OAuth tokens on the server and retain them only as long as you need that access.

## Test from your own machine

Certified can't reach `localhost`, so it can't fetch client metadata from your computer. While you develop, use a **loopback client** instead. Its client ID is `http://localhost`, which AT Protocol reserves for apps on your own computer, so there's nothing to publish:

```js
import { NodeOAuthClient, buildAtprotoLoopbackClientMetadata } from '@atproto/oauth-client-node'

const clientMetadata = buildAtprotoLoopbackClientMetadata({
  scope: 'atproto account:email',
  redirect_uris: ['http://127.0.0.1:3000/callback'],
})

const client = new NodeOAuthClient({ clientMetadata, stateStore, sessionStore })
```

This replaces the earlier client setup, including the private key and the two metadata routes. The rest of this guide works the same, except:

- **Address.** Open your app at `http://127.0.0.1:3000`, with your own port, and not at `localhost`. AT Protocol OAuth doesn't accept `localhost` in a callback address.
- **Callback.** This metadata has no `client_uri`, so parse the callback with `new URL(req.originalUrl, 'http://127.0.0.1:3000')`.
- **Cookies.** Safari doesn't keep `__Host-` cookies over plain HTTP, and the callback then answers "Start sign-in again." For local runs only, remove `secure: true` and the `__Host-` prefix.
- **Sign-in page.** Certified shows its default page, without your logo or settings, and the approval screen appears on every sign-in.

### Test your own metadata

To test your logo, handle setting, Google, or signing key, your app needs a public HTTPS address. On the staging Entryway, branding also requires your app to be [trusted](#test-as-a-trusted-app), your logo appears only in emails, and Google sign-in is coming soon. Use a preview deployment or an HTTPS tunnel to your computer, and put its address in place of `app.example.org`. Keep the same address between runs, because to Certified a new address is a new app. Serve your logo and favicons from that address too, or they won't load. Changes to your metadata can take up to 10 minutes to appear.

### Test as a trusted app

Some features only work for apps on a Certified server's trusted list:

- [Custom CSS and a favicon](https://github.com/hypercerts-org/ePDS/blob/main/docs/tutorial.md#optional-custom-css-and-favicon-for-epds-pages-trusted-clients), and `brand_color` on the Entryway.
- [Email templates](https://github.com/hypercerts-org/ePDS/blob/main/docs/tutorial.md#optional-branding).
- Your name and logo on the approval screen in production. The staging Entryway shows every app's name and no logo.
- Skipping the approval screen for new accounts, if your metadata also sets `"epds_skip_consent_on_signup": true`. An app that skips it gets every scope it requests, including email, without asking the user.

To try these on staging, email your client ID, the full metadata URL, to [team@hypercerts.org](mailto:team@hypercerts.org).

## Staging and production differences

Staging runs the Entryway and production runs ePDS. A test that passes on staging doesn't cover the production-only behavior in this table:

| | Staging (Entryway) | Production (ePDS) |
|---|---|---|
| Approval screen buttons | **Allow access** and **Cancel** | **Authorize** and **Deny access** |
| Email permission | For now, the user allows everything you request or cancels. A fix is planned | The user can decline email sharing and still sign in |
| Google sign-in | Coming soon | `"epds_social_providers": ["google"]`, when the server has it enabled |
| `brand_color` | Trusted apps only | Any app |
| `logo_uri` | Used only in a trusted app's email templates | Shown on the sign-in page |
| Email as `login_hint`, if your app collects it | In the browser redirect only | In the pushed request and the browser redirect |

## Test before going live

Use dedicated staging accounts. Try a new user and a returning user, and refuse access on the approval screen. Confirm that refusing never creates an app session and that a returning user gets the same DID.

For production, change the `authorize` address to the [production Certified PDS](/reference/services#production), `https://certified.one`, and use your production client ID, callback URL and signing key. Also check that sign-in works when the user declines email sharing. If you offer Google, test both sign-in methods with the same address. See the [ePDS integration tutorial](https://github.com/hypercerts-org/ePDS/blob/main/docs/tutorial.md) for email-first sign-in, branding and more client options.
