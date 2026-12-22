# Build-time changelog imports

Component changelogs are imported from their owning repositories at build time. They are the only imported content: all other pages, including component Reference pages, are written in this repository (see [Documentation ownership](information-architecture.md#documentation-ownership)). External files are fetched before the static build; browsers never fetch the page Markdown.

## Workflow overview

```mermaid
flowchart TD
    A["Register each external Markdown file<br/>in docs-sources.yml"]
    A --> B["Create a frontmatter-only docs page<br/>externalDoc: source-id"]

    subgraph Build["Documentation build"]
        C["pnpm run build"]
        C --> D["pnpm run generate"]
        D --> E["generate:external-docs"]
        E --> F["Fetch registered Markdown files<br/>through the GitHub Contents API"]
        F --> G["Store immutable build snapshot<br/>lib/external-docs-content.json"]
        G --> H["Generate search index, raw pages,<br/>metadata, and sitemap"]
        H --> I["Generate public fingerprint<br/>public/docs-fingerprint.json"]
        I --> J["next build"]

        B --> J
        G --> K["external-docs-loader reads the snapshot<br/>and injects the cached Markdown"]
        J --> K
        K --> L["Markdoc compiles the page"]
        L --> M["Export static documentation site"]
        M --> N["Deploy site and fingerprint<br/>browser never fetches GitHub"]
    end

    subgraph Refresh["External documentation refresh"]
        O["GitHub Action runs<br/>hourly or by manual dispatch"]
        O --> P["Fetch current registered Markdown<br/>from GitHub"]
        P --> Q["Generate current combined fingerprint"]
        Q --> R["Download deployed fingerprint<br/>from /docs-fingerprint.json"]
        R --> S{"Do the fingerprints differ?"}

        S -->|No| T["Do nothing<br/>deployed documentation is current"]
        S -->|Yes| U["Call Vercel deploy hook"]
        U --> V["Vercel starts a new build"]
    end

    V --> C
```

## Register a source

Add the file to `docs-sources.yml`:

```yaml
sources:
  - id: relay-changelog
    title: Hypercerts Relay changelog
    repo: hypercerts-org/hypercerts-relay
    ref: main
    path: CHANGELOG.md
    trackRelease: true
```

- `id` is the stable lowercase identifier used by pages.
- `title` identifies the source in generated fingerprint metadata.
- `repo` is the GitHub `owner/repository` pair.
- `ref` is the branch, tag, or commit to fetch.
- `path` is one `.md`, `.mdoc`, or `.mdx` file in that repository.
- `trackRelease: true` optionally captures the repository's latest published stable GitHub Release alongside its changelog. A missing release is supported; failed requests, drafts, prereleases, and invalid semantic tags fail the build instead of producing a misleading version badge.
- `releaseTagPrefix` optionally removes a fixed prefix from the release tag before semantic-version validation. Use it when a repository scopes tags by package, and only with `trackRelease: true`. For example, `@hypercerts-org/hypercerts-api@` turns `@hypercerts-org/hypercerts-api@0.1.0` into the version `0.1.0`.
- `legacyReleaseTagPrefix` keeps publication dates on older changelog entries after a tag format change. For example, CGS now uses `releaseTagPrefix: 'group-service@'` for its version badge and `legacyReleaseTagPrefix: 'v'` for dates on releases through `v0.7.0`.

GitHub API request and browser URLs are derived internally. Do not add URLs, directory paths, or separate entrypoints to the registry.

## Create the page

Set `externalDoc` in a frontmatter-only page:

```md
---
title: Hypercerts Relay Releases
description: Project-owned release history imported from the Hypercerts Relay repository.
externalDoc: relay-changelog
repositoryLink: true
---
```

Do not add a local Markdown body. The registered file is the source of the page body, which prevents stale fallback content from diverging from rendering, search, or `/raw` exports. On component release pages, `repositoryLink: true` inserts a link derived from the registered source repository after the imported heading (or before the content when it has no heading). It appears in the rendered page, search, and raw Markdown without editing the upstream changelog.

Choose `ref` according to the source's publishing policy. A moving branch such as `main` follows upstream changes through the refresh workflow. A tag or commit creates a stable snapshot and must be updated deliberately.

## Build behavior

### Local development and GitHub rate limits

`pnpm run dev` reuses the last successful external-content snapshot when its sources still match `docs-sources.yml`. This makes repeated dev-server starts work offline and avoids spending GitHub API requests just to edit local pages. It still regenerates local release summaries, navigation data, search, and raw Markdown. The console reports the original fetch time; cached versions are not presented as newly fetched.

On a first start, or after changing the source registry, it fetches fresh content. Run `pnpm run generate` whenever you want to refresh external docs and component versions explicitly. Production `pnpm run build` and the scheduled refresh always fetch fresh upstream data and still fail on unsuccessful requests.

Authentication is resolved from `DOCS_SOURCE_TOKEN`, then `GITHUB_TOKEN`, then `GH_TOKEN`. Outside CI, the scripts also reuse an existing GitHub CLI login through `gh auth token --hostname github.com`. Run `gh auth login` if needed. Tokens stay in memory and request headers; they are not logged or written into generated content. Without authentication, GitHub's low shared-IP request limit can stop a fresh fetch.

### Static build

`pnpm run generate:external-docs` fetches every registered file once through the GitHub contents API and writes `lib/external-docs-content.json`. The static build then uses that immutable snapshot for:

- Markdoc page rendering;
- search indexing;
- local `/raw` page exports;
- last-updated metadata;
- deployed external-docs fingerprints.

External Markdown is parsed with the same Markdoc configuration as local pages. Relative links point to the source repository, relative images use public GitHub content URLs, and fenced `mermaid` diagrams render through the Mermaid component. Extensionless relative paths are treated as directories; link to extensionless files such as `LICENSE`, `Dockerfile`, or `Makefile` with an absolute GitHub URL.

## Protocol releases and component versions

`lib/protocol-releases.json` holds the reviewed, human-readable protocol major/minor history, newest first. The Lexicon package's major/minor version defines the protocol line; each entry records the matching Lexicon release version and publication date. Review the generated Lexicon changelog in its release PR before publication and write the protocol note in Docs as part of the same release process. Explain the purpose, changes, and compatibility without duplicating every technical entry. A Lexicon patch updates the component changelog and badge, but does not need another protocol entry. `cardSummary` is the short explanation on the Releases overview. An optional `blogUrl` adds a release-article link when an article is actually published.

`lib/release-components.json` names the nine participating components and their local changelog routes. A `sourceId` connects a component to a release-tracked source in `docs-sources.yml`. Components without a published release display **Under development**. Entryway's source feeds only its version badge, because its release page is written by hand. Entryway is separate from the preceding ePDS product, and HappyView's version is not substituted for the Hypercerts API version.

The `references` registry tracks public npm tags and the independently deployed OpenAPI documents and SDK content digest. Builds and scheduled comparisons use the same collector. The SDK badge and `sdk-install` marker follow `beta` until `latest` reaches v3. `sdk-versions`, `api-versions` and `cgs-versions` report hosted and published versions independently; never infer a running host version. A release asset link appears only after GitHub reports the uploaded `openapi.json`. The initial SDK deployment has no manifest, so only its known beta title is accepted on a 404. Other lookup failures stop the build or refresh.

During generation, `lib/release-catalog.json` holds the compact version/status data used by the sidebar. The same catalog is saved inside the external content snapshot. Local pages use these standalone build-time markers:

- `protocol-title`: Hypercerts Protocol heading with the current version.
- `release-summary`: brief current protocol line and links to its reviewed notes and Lexicon changelog on the Releases overview.
- `release-cards`: component version/status cards.
- `protocol-history`: the full reviewed major/minor history.

Write a marker as a self-closing Markdoc-style line, such as `{% release-summary /%}`. The shared page resolver expands it before Markdoc rendering, search indexing, or raw Markdown export, so those surfaces contain the same actual release information. No release lookup happens in the browser.

To connect a future component: register its verified changelog with `trackRelease: true`, assign that `sourceId` in the component registry, and replace the local status page with a frontmatter-only `externalDoc` wrapper. Use `releaseTagPrefix` only when the repository's release tags include a fixed package prefix. Do not point the new SDK at similarly named legacy repositories.

A missing source, failed content request, empty file, local fallback body, or invalid Markdoc in an external page fails the build with an actionable error. The existing deployment remains online instead of publishing stale or inconsistent content. Source commit timestamps are informational and may be omitted when GitHub cannot provide them.

## Refresh workflow

`.github/workflows/docs-refresh.yml` runs hourly and can also be dispatched manually. It fetches the registered files and tracked release metadata, compares their combined fingerprint with the deployed site, and calls the configured Vercel deploy hook when they differ. A newly published component version triggers refresh even if the changelog content has not changed. Manual runs default to dry-run mode.

`.github/workflows/docs-ci.yml` runs the tests, builds the static documentation, and checks internal links on relevant pull requests targeting `main`; it does not call a deploy hook.

Configuration:

- `VERCEL_DEPLOY_HOOK_URL` is required before deployment is enabled.
- `DOCS_FINGERPRINT_URL` optionally selects the deployed fingerprint to compare.
- `DOCS_SOURCE_TOKEN` optionally grants source-repository access and additional GitHub API capacity. It is required for private repositories.
- `DOCS_ALLOWED_SOURCE_ORGS` optionally overrides the comma-separated trusted-owner allowlist. It defaults to `hypercerts-org,gainforest`.
