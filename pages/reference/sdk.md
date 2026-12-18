---
title: Hypercerts SDK
description: Install the TypeScript SDK beta and create an activity in a personal or group repository on AT Protocol.
---

# Hypercerts SDK

Use [`@hypercerts-org/sdk`](https://www.npmjs.com/package/@hypercerts-org/sdk?activeTab=versions) to publish activities, projects, and other records on AT Protocol. The SDK builds and links related records for you. For example, `createActivity` can publish an activity and its contributions in one call.

Browse the [TypeScript SDK reference](https://hypercerts-sdk-reference.vercel.app/) for function signatures, input types, errors, and examples.

{% callout type="info" title="Install the AT Protocol beta" %}
Use the `beta` tag. The `latest` tag still points to the previous SDK. See [SDK releases](/releases/sdk) for the differences.
{% /callout %}

```bash
pnpm add @hypercerts-org/sdk@beta @atproto/lex @hypercerts-org/lexicon
```

## Create an activity

Your application handles sign-in. Pass the user's authenticated OAuth `session` to the client and import operations from their modules, such as `@hypercerts-org/sdk/activity`.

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

This writes to the signed-in user's repository. Save `uri` to find the activity again and `cid` to identify this version. To find the activity across accounts after indexing, use [API types](/reference/typescript/api).

## Write for an organization

To publish the activity **instead** in an organization's repository, use the same `client` and `input` with the [Certified Group Service](/reference/services/certified-group-service) (CGS). Set `orgDid` to the organization's decentralized identifier. The signed-in user needs the appropriate role and OAuth permissions.

```typescript
const groupContext = createSDKContext({
  client,
  cgs: { url: "https://groups.certified.app" },
});
await createActivity(groupContext, input, { repo: orgDid });
```

See the [organization write guide](https://github.com/hypercerts-org/sdk/blob/main/docs/org-writes.md) for scopes and error handling. To manage membership directly, use [CGS types](/reference/typescript/cgs).

## Modules

See [createActivity](https://hypercerts-sdk-reference.vercel.app/functions/_hypercerts-org_sdk_activity.createActivity.html) for the full list of inputs and the records it writes. The [module guides](https://github.com/hypercerts-org/sdk/tree/main/.agents/skills/hypercerts-org-sdk/references) cover common tasks and mistakes by domain.
