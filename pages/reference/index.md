---
title: Reference
description: Look up Hypercerts record schemas, service endpoints, and TypeScript packages.
---

# Reference

Choose a guide for setup and authentication, or go straight to the parameters, return types and examples for a specific operation.

## Choose an interface

- **Read records** {% br /%} [Hypercerts API](/reference/services/hypercerts-api)

  Search across accounts with [`listActivities`](https://endpoints.api.hypercerts.dev/#tag/orghypercertsclaim/GET/xrpc/org.hypercerts.claim.listActivities). No sign-in required.
  {% br /%} [Endpoint explorer](https://endpoints.api.hypercerts.dev/) · [API types](/reference/typescript/api)

- **Publish records** {% br /%} [Hypercerts SDK](/reference/sdk)

  Publish work and link its contributors with [`createActivity`](https://sdk.hypercerts.dev/functions/_hypercerts-org_sdk_activity.createActivity.html).
  {% br /%} [Function reference](https://sdk.hypercerts.dev/) · [Group writes](/reference/sdk#write-for-an-organization)

- **Manage a group** {% br /%} [Certified Group Service](/reference/services/certified-group-service)

  Manage roles. Use [`applyWrites`](https://endpoints.cgs.hypercerts.dev/#tag/appcertifiedgrouprepo/POST/xrpc/app.certified.group.repo.applyWrites) to change several records together.
  {% br /%} [CGS explorer](https://endpoints.cgs.hypercerts.dev/) · [CGS types](/reference/typescript/cgs)

Building a client? Follow [Client Integration](/client-integration) from sign-in to reading back a record.

## Browse the reference

{% card-grid %}
{% card-link title="Lexicon inventory" href="/reference/lexicon-inventory" %}
Find a record by name and check its required fields, examples and permissions.
{% /card-link %}
{% card-link title="Services and hosts" href="/reference/services" %}
Find production, staging and test URLs, service DIDs and status pages.
{% /card-link %}
{% card-link title="TypeScript packages" href="/reference/typescript" %}
Choose between the SDK, typed service calls and schema validation.
{% /card-link %}
{% card-link title="Releases" href="/releases" %}
Check versions and see what changed in a service, package or schema.
{% /card-link %}
{% /card-grid %}

[Introduction to Lexicons](/lexicons/introduction-to-lexicons) · [Glossary](/reference/glossary) · [FAQ](/reference/faq)
