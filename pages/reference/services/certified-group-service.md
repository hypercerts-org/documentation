---
title: Certified Group Service
description: How the Certified Group Service lets several people manage one AT Protocol repository with roles, and how an application writes to a group.
---

# Certified Group Service

The Certified Group Service (CGS) lets several people manage one AT Protocol account together, each signed in as themselves and each with their own role. An organization, lab, or project can publish Hypercerts records from a shared account without sharing a password. Use it when your application has teams that publish under one name.

{% callout type="info" title="Call the group service" %}
Use the [SDK](/reference/sdk#write-for-an-organization) to publish activities and projects for a group. Use [CGS types](/reference/typescript/cgs) to manage membership, control access or send individual repository operations.

Open the [CGS endpoint explorer](https://endpoints.cgs.hypercerts.dev/) for permissions, request bodies and TypeScript examples. Choose a server and copy the example into your application. The explorer does not send requests.

[npm](https://www.npmjs.com/package/@hypercerts-org/certified-group-service) · [Source](https://github.com/hypercerts-org/certified-group-service) · [Service releases](/releases/cgs) · [Package releases](/releases/cgs-types)
{% /callout %}

## Where it fits

CGS sits between your application and the PDS (Personal Data Server, the server that stores an account's records) that hosts a group's account. Members sign in to their own accounts through their PDS today, and through the [Entryway](/reference/services/entryway) once it is released, and CGS writes to the group's account on a [Certified PDS](/reference/services/certified-pdss) or any other PDS. To everything downstream, a group looks like any other account. The [services overview](/reference/services) has the full diagram.

## How it works

A group is an ordinary account whose credentials CGS holds, encrypted, so that no member needs them. For each request, CGS:

1. Authenticates the caller and works out which group the request targets.
2. Checks the caller's role in that group.
3. Forwards an authorized write or file upload to the group's PDS.
4. Records the operation, or the denial, in the group's audit log.

Read public records from the group's PDS or the [Hypercerts API](/reference/services/hypercerts-api). Ask CGS for private group information such as membership and audit history.

### Roles and permissions

There are three roles. Each has every permission of the one before it.

| Role | Can do |
|---|---|
| member | Create ordinary records, edit or delete those they authored, upload blobs (files), list members, manage their own API keys |
| admin | Edit or delete any member's records, manage the group's profile and organization details, add or remove members, read the audit log |
| owner | Change members' roles, propose an ownership transfer, remove the group from CGS |

CGS tracks who authored ordinary records. **Only admins and owners** can create, update or delete records in `app.bsky.actor.profile`, `app.certified.actor.profile` and `app.certified.actor.organization`, regardless of who created them. This applies to single writes and batches.

An admin cannot remove another admin. The owner can propose a transfer to an existing member. That member must accept with a fresh service token, even if they already have an API key. Transferring the CGS role does not transfer the underlying account's email or password. [Hand a group over](#hand-a-group-over) has the steps.

### Authentication

Choose a [CGS instance](/reference/services#running-services) and keep its URL and service DID together. Three identities matter:

- **Who is calling?** The member [signs in](/client-integration/sign-in-with-certified) to their own PDS. That PDS signs a short-lived service token (JWT) for the member.
- **Who receives the call?** The token's audience (`aud`) is the CGS service DID. Its `lxm` is the exact method name. Ask for a new token for each call, including retries and subsequent pages. Tokens are single-use and last at most two minutes.
- **Which group?** Send the group's DID or handle in `repo`. Prefer the DID because it stays the same when the handle changes. Using the group DID as the audience is [deprecated](https://github.com/hypercerts-org/certified-group-service/blob/main/docs/aud-migration.md).

Sign-in alone grants no write access. For granular OAuth, request an `rpc:` scope per method. For example, to list members on production, request `rpc:app.certified.group.member.list?aud=did:web:groups.certified.app%23certified_group_service`. Use the unescaped `did:web:groups.certified.app#certified_group_service` when asking the PDS for the token. CGS also accepts a bare service DID.

For backend jobs, a member can create an API key for one group. Send it in the `X-API-Key` header. A key is limited by its scopes and by its creator's current role.

Where you send the group's DID or handle depends on how you authenticate:

- **Service token:** For group-scoped JSON procedures, put `repo` in the request body. For queries, blob uploads and the bodyless `group.destroy`, use the query string. Registration, import and listing your groups take no `repo`.
- **API key:** Always send `?repo=<handle-or-did>`, even for writes. CGS checks the key before reading the body. If the method also takes `repo` in the body, both values must identify the same group. With the TypeScript client, pass the query parameter in the call options: `{ params: { repo: groupDid }, headers: { "X-API-Key": apiKey } }`.

### How a group is created

- **New account:** Call `app.certified.group.register` with a short handle, the caller's DID as `ownerDid`, and an `email`. Save the returned `groupDid` and the CGS URL.
- **Existing account:** Call `app.certified.group.import` from a session for the **account being imported**. Its PDS must sign the token. Supply that account's revocable app password and confirm the intended `ownerDid` with the user. The owner may be a different person. Import leaves the DID document unchanged, so keep the service URL.

For a new account, choose the `email` with care. It's how someone signs in to the group's account directly, resets its password, or hands the account over, so it has to reach the group's owner. If you create groups to hand over later, use your own inbox. A PDS accepts each email on only one account, so give each group its own plus address, such as `groups+<handle>@example.org`. Without an `email`, CGS fills in a placeholder address that nobody receives, and only the PDS operator can replace it. `register` returns only `groupDid` and `handle`, not the account's password. To set one, reset it through the email.

For an existing group, start by [listing the signed-in user's groups](/reference/typescript/cgs). A registered group's DID document can also advertise its CGS URL in the `certified_group` service entry. It may take time for resolvers to see that entry after registration.

## Using it from your application

The recommended path is a direct call from your backend:

1. With the user's signed-in session, ask the user's PDS for a service auth token addressed to CGS, using the standard method `com.atproto.server.getServiceAuth`.
2. Send the write to CGS with that token and the group in `repo`.

[`@hypercerts-org/certified-group-service`](https://www.npmjs.com/package/@hypercerts-org/certified-group-service) provides typed definitions of every CGS method for the [`@atproto/lex`](https://www.npmjs.com/package/@atproto/lex) client, plus `com.atproto.server.getServiceAuth` for minting the token. Each method sits at its NSID path, with typed parameters, inputs, and outputs.

```bash
pnpm add @hypercerts-org/certified-group-service @atproto/lex
```

For this example, `groupDid` identifies a group the user belongs to. `activityRecord` is a complete [activity record](/lexicons/hypercerts-lexicons/activity-claim), including its `$type`. To build the record from a title and description instead, use the [SDK](/reference/sdk#write-for-an-organization).

```typescript
import { Client } from "@atproto/lex";
import { app, com } from "@hypercerts-org/certified-group-service";

const pds = new Client(session); // the user's signed-in OAuth session
const cgs = new Client("https://groups.certified.app");

const createRecord = app.certified.group.repo.createRecord;

// 1. Ask the user's PDS for a single-use token for this one method
const { token } = await pds.call(com.atproto.server.getServiceAuth, {
  aud: "did:web:groups.certified.app#certified_group_service",
  lxm: createRecord.main.nsid,
});

// 2. Call CGS directly, naming the group in `repo`
const { uri, cid } = await cgs.call(
  createRecord,
  { repo: groupDid, collection: "org.hypercerts.claim.activity", record: activityRecord },
  { headers: { authorization: `Bearer ${token}` } },
);
```

For a file, call `app.certified.group.repo.uploadBlob` first. Send raw bytes with their MIME type and content length, with `repo` in the URL. The default limit is 5 MB. Use the returned blob reference in a separate record write to the same group.

### Run a backend job with an API key

1. As a member, use a service token to call `app.certified.group.keys.create` with `repo`, a descriptive `name` and the smallest set of `scopes` the job needs. For the example below, use `["rpc:app.certified.group.member.list"]`.
2. Save `key` in a server-side secret store. CGS returns it only once. Keep the non-secret `keyRef` for rotation and revocation.
3. Use the key instead of a bearer token. For example, set `CGS_API_KEY` and `GROUP_DID` in the job's environment:

```bash
curl --get 'https://groups.certified.app/xrpc/app.certified.group.member.list' \
  --data-urlencode "repo=$GROUP_DID" \
  --header "X-API-Key: $CGS_API_KEY"
```

For record writes, grant the collection and action, for example `repo:org.hypercerts.claim.activity?action=create`. Uploading images also needs `blob:image/*`. If the job needs a whole permission set, `include:org.hypercerts.authWrite` or `include:app.certified.authWrite` expands when the key is issued. Later changes to the set require a new key. A change to the issuer's role takes effect on the next request.

To rotate a key, issue a replacement, switch the job and verify it works. Then call `app.certified.group.keys.delete` with `repo` and the old `keyRef`. Use a member token: keys cannot manage other keys. An owner can list and revoke any key in the group.

### Writing several records together

Use [`app.certified.group.repo.applyWrites`](https://endpoints.cgs.hypercerts.dev/#tag/appcertifiedgrouprepo/POST/xrpc/app.certified.group.repo.applyWrites) when related changes must succeed or fail together. For example, an admin can update a group's profile and organization details in one request. Send up to 200 operations in `writes` for the same repository. Use the full `$type` for each operation, for example `app.certified.group.repo.applyWrites#create` for a new record. Use `#update` or `#delete` in place of `#create` for an existing record.

CGS checks each write against the caller's role and, for API keys, the scope for that collection and action. If any write is unauthorized, CGS rejects the whole batch with `403` before sending it to the PDS. Otherwise the PDS commits all the changes together or none of them.

### Proxying and listing groups

To use service proxying instead, send the request to the user's PDS with the header `atproto-proxy: did:web:<cgs-host>#certified_group_service` and the group in `repo`. The PDS resolves the service, mints the token and forwards the request. Use `app.certified.group.repo.*` for proxied writes: a PDS handles `com.atproto.repo.*` locally. Direct calls accept either set of names.

To show a user their groups, call `app.certified.groups.membership.list`, which returns every group the signed-in user belongs to on that CGS instance, with their role in each. It spans groups, so it takes no `repo`. Admins read the audit log with `app.certified.group.audit.query`.

## Handle a failed call

- **400:** Check the input, including conflicting `repo` values. If a conditional write returns `InvalidSwap`, re-read the record before deciding whether to replace it.
- **401:** Check the instance, audience, method and group. Request a fresh token or check that the key is still active and `repo` is in the URL.
- **403:** Check both the current role and the granted scopes. For an edit, check who created the record. A member may need an admin to update records that predate import.
- **502 or a lost response:** A write might have reached the group's PDS. Read the affected records there before repeating a create. An immediate search of the index cannot settle the outcome.

## Hand a group over

For example, a funder creates a group for a grantee and later gives it to them. A handover has two separate parts:

- **The owner role in CGS** decides who can change members' roles, transfer the group, or remove it from CGS. It moves when the current owner proposes a new owner and that person accepts.
- **The account's email and password on the PDS** decide who can sign in as the group itself. They don't move with the role. For a full handover, move the email too. As long as it reaches your inbox, you can reset the password and sign in as the group.

**Before you start**, check that you can read mail sent to the group's email address. A group registered without an `email` has a placeholder address that nobody receives, and only the operator of the group's PDS can replace it. Until they do, you can hand over the role but not the account.

The steps name the screen on [certified.app](/reference/services/certified-app) and the CGS method to call from your application. certified.app calls a group an organization and works with production groups only. Every method takes the group in `repo`. You do steps 1, 2, 4, and 6. The new owner does steps 3 and 5.

1. **Add the new owner as a member**, if they aren't one yet. They need their own account first. On certified.app, choose Add member under Members. The method is `app.certified.group.member.add`, with their DID as `memberDid` and `member` as the `role`.
2. **Propose the transfer.** On certified.app, open the organization's Settings and pick the new owner under Transfer ownership. The method is `app.certified.group.ownershipTransfer.propose`, with their DID or handle as `newOwner`. Nothing moves yet. A proposal lapses after 7 days.
3. **The new owner accepts**, in the same place in Settings or through your application. The method is `app.certified.group.ownershipTransfer.accept`, called with a service token from their signed-in session. An API key can't accept. You become an admin, which is enough for steps 4 and 6.
4. **Move the account's email.** Wait until the new owner has accepted, because whoever has the email can reset the password, and canceling a transfer doesn't bring the email back. In the organization's Settings on certified.app:
   - Ask the new owner which address to use. If their own account is on the same PDS, it can't be the one they sign in with. A shared team address or a plus address works, such as `name+org@example.org`.
   - The group has a password of its own, separate from your sign-in. If you don't have it, set one under Password: enter the group's current email and use the code sent there.
   - Unlock Email with that password and enter the new address. If the current address is verified, you also need a code sent there.
5. **The new owner resets the password and verifies the email.** In the organization's Settings, under Password, they enter the group's new address, not their own, and use the code sent there. Then they unlock Email and choose Verify right away. Until the address is verified, anyone still signed in as the group can change it back without a code.
6. **Leave the group**, if you no longer need access. On certified.app, the new owner removes you under Members. From your application, call `app.certified.group.member.remove` with your own DID as `memberDid`. Your API keys for the group stop working, so first replace any that a job still uses.

From your own application, steps 4 and 5 go to the group's PDS instead of CGS. The methods are `requestPasswordReset`, `resetPassword`, `createSession`, `requestEmailUpdate`, `updateEmail`, `requestEmailConfirmation`, and `confirmEmail`, all under `com.atproto.server`. Changing the email needs a session created with the group's password. An OAuth session isn't enough.

### Cancel or undo a transfer

Until the new owner accepts, either of you can cancel in Settings or with `app.certified.group.ownershipTransfer.cancel`. `app.certified.group.ownershipTransfer.status` shows a pending transfer only to the two of you. Admins can also see the proposal in the audit log. A new proposal replaces the old one. Changing the proposed owner's role or removing them from the group drops it.

After acceptance, only the new owner can move ownership again, for example by proposing it back to you. If the owner can't be reached, the operator of the CGS instance can reassign it with `app.certified.group.admin.setOwner`, if admin methods are enabled there.

### Check what stays in place

A handover doesn't end all existing access. The new owner checks:

- **Other members.** Everyone else keeps their role and API keys. Remove anyone who shouldn't stay.
- **Backup emails.** On a Certified PDS, a backup email still signs in as the group after the main email changes. Sign in with the group's new address at `https://auth.certified.one/account` and remove any backup email you don't recognize.
- **Browsers and apps.** A new password doesn't sign out browsers or apps that already act as the group. See both at `https://certified.one/account`, signed in as the group.
- **App passwords.** They keep working too. Sign in to certified.app as the group to see them in Settings. Keep the one CGS uses, or it can't write to the group anymore: `group-service` for a group created with `register`, and `Certified Group Service (…)` for one imported on certified.app. For an imported group, the person who supplied it may still have a copy and can write to the group with it. To replace it, remove the group from CGS and import it again, which deletes the membership and the audit log.

The operator of the group's PDS holds the key that controls the account's DID. Being the owner in CGS therefore doesn't prove control of the underlying account.

## Disconnect an integration

Revoke the job's keys or remove the departing member. For an ordinary sign-out, end the [application session](/client-integration/sign-in-with-certified#keep-your-own-session).

Only use `app.certified.group.destroy` to remove the entire group from CGS. The owner should export the audit log first. Removal permanently deletes membership, authorship history and the audit log. Re-import does not restore them. The PDS account, public records and blobs survive. The account controller must revoke the app password at the PDS and remove any obsolete service entry from the DID document separately.

## Status and source

CGS is released and running in production, staging, and test. See the [CGS releases](/releases/cgs) for the current version and release history. An instance reports its version at `/health`.

The [repository API reference](https://github.com/hypercerts-org/certified-group-service/blob/main/docs/api-reference.md) also covers health checks and operator-only methods.

## Related

- [Services overview](/reference/services) and [Running services](/reference/services#running-services)
- [Certified PDSs](/reference/services/certified-pdss)
- [Entryway](/reference/services/entryway)
- [Account & Identity Setup](/architecture/account-and-identity)
- [CGS releases](/releases/cgs) and [CGS types releases](/releases/cgs-types)
