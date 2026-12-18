---
title: Hypercerts SDK
description: Install the TypeScript SDK beta and create an activity in a personal or group repository on AT Protocol.
---

# Hypercerts SDK

Use [`@hypercerts-org/sdk`](https://www.npmjs.com/package/@hypercerts-org/sdk?activeTab=versions) to publish activities, projects, and other records on AT Protocol. The SDK builds and links related records for you. For example, `createActivity` can publish an activity and its contributions in one call.

[TypeScript SDK reference](https://sdk.hypercerts.dev/) · [npm versions](https://www.npmjs.com/package/@hypercerts-org/sdk?activeTab=versions) · [Source](https://github.com/hypercerts-org/sdk) · [SDK releases](/releases/sdk)

{% callout type="info" title="Install the AT Protocol beta" %}
Use the `beta` tag. The `latest` tag still points to the previous SDK. The beta uses ES modules and requires Node.js 24 or later.
{% /callout %}

```bash
pnpm add @hypercerts-org/sdk@beta @atproto/lex @hypercerts-org/lexicon
```

## Create an activity

Your application handles [sign-in](/client-integration/sign-in-with-certified), session storage and refresh. Request permission for the operation: `atproto` alone identifies the user but cannot publish. For this personal example, add `repo:org.hypercerts.claim.activity?action=create`. If you plan to remove the test record, request `repo:org.hypercerts.claim.activity?action=delete` too.

Create one context per signed-in client. Import operations from their modules, such as `@hypercerts-org/sdk/activity`. Use a test account: this example publishes a public record.

```typescript
import { Client } from "@atproto/lex";
import { createSDKContext } from "@hypercerts-org/sdk";
import { createActivity } from "@hypercerts-org/sdk/activity";

const client = new Client(session);
const context = createSDKContext({ client });
const input = {
  title: "Riverbank restoration",
  shortDescription: "Planted 250 native willows along the riverbank.",
};
const { uri, cid } = await createActivity(context, input);
```

This writes to the signed-in user's repository. Save `uri` to find the activity again and `cid` to identify this version. To find the activity across accounts after indexing, use the [Hypercerts API](/reference/services/hypercerts-api#when-a-record-is-missing).

## Write for an organization

To publish the activity **instead** in an organization's repository, use the same `client` and `input` with the [Certified Group Service](/reference/services/certified-group-service) (CGS). Set `orgDid` to the organization's decentralized identifier. The signed-in user needs the appropriate role and OAuth permissions.

```typescript
const groupContext = createSDKContext({
  client,
  cgs: { url: "https://groups.certified.app" },
});
await createActivity(groupContext, input, { repo: orgDid });
```

Configuring CGS does not change the default destination. With a session, omitting `repo` still writes to the user's account. Pass a group DID, not a handle.

Request an `rpc:` scope for each CGS method your app uses. For example, an atomic batch on production needs `rpc:app.certified.group.repo.applyWrites?aud=did:web:groups.certified.app%23certified_group_service`. Use the same pattern for `putRecord`, `deleteRecord` and `uploadBlob` as needed. CGS checks the member's role for every operation. Profile and organization records require an admin or owner.

### Write from a backend job

For a job without a signed-in user, [issue a scoped CGS key](/reference/services/certified-group-service#run-a-backend-job-with-an-api-key). Load `apiKey` from your server's secret store. A key-only context requires `repo` on every write.

```typescript
const job = createSDKContext({
  cgs: {
    url: "https://groups.certified.app",
    auth: { kind: "apiKey", key: apiKey },
  },
});
await createActivity(job, input, { repo: orgDid });
```

Grant `repo:org.hypercerts.claim.activity?action=create` for this example. If you add contributions or files, grant the corresponding collection actions and blob types too. Revoke the key when the job ends.

## Handle partial progress and conflicts

Related records commit together, up to 200 writes per batch. Files upload separately and can remain uploaded if the record write fails. A batch cannot check each record's CID individually. To guard against concurrent edits, pass the repository's latest commit as `swapCommit` in the final options argument. Any intervening write to that repository can invalidate it.

| Error | What to do |
|---|---|
| `ServiceAuthError` | The PDS did not issue a token. Check the named scope and ask the user to authorize it before trying again. |
| `WriteRejectedError` | For `InvalidSwap`, reload and reconcile the change. For `403`, check membership and permissions. |
| `WriteOutcomeUnknownError` | The response was lost or inconclusive. Check the target repository before retrying a create to avoid duplicates. |

See the [organization write guide](https://github.com/hypercerts-org/sdk/blob/main/docs/org-writes.md) for how the SDK checks uncertain outcomes.

## Identify the application that wrote a record

An optional `signer` adds a `createdVia` signature to each record the SDK creates or replaces. It identifies the application that wrote that version. It does not endorse the claim. Keep a stable signing key on your server and publish the public key in the application's DID document.

```typescript
import { signerFromKeypair } from "@hypercerts-org/sdk/signature";

// keypair is the server's signing key from @atproto/crypto.
const signer = signerFromKeypair(keypair, "did:web:app.example#signing-key");
const signedContext = createSDKContext({ client, signer });
```

Install `@atproto/crypto` directly to load a keypair. Replace the example verification method with your own and [verify a test signature](https://github.com/hypercerts-org/sdk/blob/main/docs/signing.md#verify-a-signature) against the published key before relying on it.

## Remove the test activity and sign out

For the personal example, pass just the saved URI and CID. Including the CID prevents deleting a newer edit:

```typescript
import { deleteActivity } from "@hypercerts-org/sdk/activity";

await deleteActivity(context, { activity: { uri, cid } });
```

This deletes only the activity. Supporting records and projects referencing it remain. For a group activity use the group context, the URI and CID from that write, and the same `{ repo: orgDid }` option. On sign-out, discard the context and [end the app session](/client-integration/sign-in-with-certified#keep-your-own-session). Create a new context when accounts change.

## Modules

See [createActivity](https://sdk.hypercerts.dev/functions/_hypercerts-org_sdk_activity.createActivity.html) for the full list of inputs and the records it writes. The [module guides](https://github.com/hypercerts-org/sdk/tree/main/.agents/skills/hypercerts-org-sdk/references) cover common tasks and mistakes by domain.
