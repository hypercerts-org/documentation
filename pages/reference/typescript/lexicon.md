---
title: Lexicon types
description: Import Hypercerts and Certified record types and validate unknown data with @hypercerts-org/lexicon.
---

# Lexicon types

[`@hypercerts-org/lexicon`](https://www.npmjs.com/package/@hypercerts-org/lexicon) supplies a TypeScript type and a runtime schema for each Hypercerts and Certified record. Use the type when writing code and the schema when checking data from a form, file, or API.

```bash
pnpm add @hypercerts-org/lexicon @atproto/lex
```

## Validate an activity

Find the record's namespaced identifier (NSID) in the [Lexicon inventory](/reference/lexicon-inventory). Replace the dots with slashes to import a single schema. For example, `org.hypercerts.claim.activity` maps to the following import:

```typescript
import * as activity from "@hypercerts-org/lexicon/org/hypercerts/claim/activity";

function parseActivity(input: unknown): activity.Main {
  const result = activity.$safeParse(input);
  if (!result.success) throw new Error(String(result.error));
  return result.value;
}
```

Pass the record itself, including its `$type` field. If you have an [indexed activity view](/reference/typescript/api#indexed-view-or-record), pass its `record` field. Validation checks the record's structure. It cannot tell you whether the work described took place.

See the [activity schema](/lexicons/hypercerts-lexicons/activity-claim), [how to validate before writing](/lexicons/introduction-to-lexicons#validate-records-before-writing), and [Lexicon releases](/releases/lexicon).
