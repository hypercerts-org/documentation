# How the documentation is organized

A guide for people who maintain this site: what goes where, how pages are structured, and the rules we write by. It describes the documentation as it is today.

## Sections

The site has four sections, each with its own sidebar. The root page is a short landing page that introduces them and has no sidebar.

| Section | Purpose | Reader |
|---|---|---|
| **Guide** | Explains what Hypercerts is and how its records work, as one start-to-finish reading path | Anyone new to Hypercerts |
| **Client Integration** | Shows how to build an application: signing in, writing records, reading them | Developers building on Hypercerts |
| **Reference** | Exact details to look up: Lexicons, the API and SDK, and the services in the stack | Developers while they build |
| **Releases** | Reviewed protocol release notes and the published history of each component | Anyone tracking what changed |

The Guide, the Lexicons, the API and SDK, and the release history together describe the protocol. There is no separate formal specification.

Navigation is defined in `lib/navigation.js`. Reference groups pages under Lexicons, Services, TypeScript, and Other (Glossary and FAQ). The SDK is under TypeScript and keeps its original `/reference/sdk` URL.

## Guide

The Guide follows the story told on hypercerts.org one level deeper: existing knowledge about projects should be reusable, different people contribute to the same picture, trust builds over time, and that picture informs funding decisions.

- The navigation is flat and ordered. Each page ends by leading to the next, and the last page hands over to Client Integration.
- Concept pages explain what something is and why a reader would use it before any schema detail. Field lists and validation rules belong in Reference.
- Use short, concrete examples. The community energy project (a solar installation) runs through the Guide and the Lexicon examples.
- Explain a limitation next to the decision it affects, not as a list of things the protocol cannot do.

## Reference

### Lexicons

Every record type has a page with the same sections:

1. **Overview**: what the record is and why it exists, with a link to the Guide.
2. **How it's used**: who publishes it and how it connects to other records.
3. **Schema**: generated, see below.
4. **Example**: a realistic record that validates against the released schema.
5. **Rules and best practices**: usage conventions the schema cannot express.
6. **Related**: connected Lexicons and Guide pages.

The schema section contains only a marker, `{% lexicon-schema nsid="..." /%}`. At build time `lib/lexicon-schema.js` expands it into tables from the pinned `@hypercerts-org/lexicon` package, so the tables always match a released version. Bumping the package version updates every table, along with the version shown above it.

Avoid typing version numbers or counts into prose. They go stale silently. Let the generated line on each Lexicon page and the badges on Releases carry the version, and link to Releases where a reader needs it. When a release adds a record type, add it to the Lexicon inventory and give it a page.

### Services

The overview page has the architecture diagram, a table of components, and **the only list of running endpoints**. Service pages link to it and do not repeat hostnames in tables.

Use the component page in Reference as the starting point for an integration. Apply the same pattern to the API, CGS and SDK, and to Views and Labeler as their interfaces settle:

1. Say when to use it and where it fits. Link near the top to the generated reference, package, source and releases where available.
2. Show the shortest working path, including prerequisites, authentication and permissions. Keep the environment list in Running services.
3. Explain behaviour the types cannot express: consistency, ownership, failure and retry rules, and how to end a session, revoke access or remove test data where relevant.
4. Link to the exact operation or module for signatures, schemas and examples. Keep multi-component walkthroughs in Client Integration.

Review the repository README, package guides, integration notes and consumer examples when the component changes. Bring advice most integrators need into the site, checking it against the released code. Leave the originals in place for contributors and agents. Link out for specialist topics such as operating a deployment, migrating legacy clients or integrating a hardware signer. Do not copy a method catalog into the site.

The pages are written for a project integrating with Hypercerts. Deploying or operating a service is out of scope; each page links to the service's repository for that.

### TypeScript packages

The packages overview helps readers choose by task. Give each package a short page with installation, imports, and a typed example. Link to the corresponding service or Lexicon page for behaviour and to the independently hosted reference for the full method catalog when available. Keep the SDK beta install tag explicit while `latest` points to the deprecated SDK.

The [SDK reference](https://sdk.hypercerts.dev/) is generated with TypeDoc in the SDK repository. Edit the SDK's exported types and TSDoc comments there. Keep `/reference/sdk` as the quickstart and link to the generated reference for details.

## Releases

The Lexicon major and minor version defines the protocol release line. `lib/protocol-releases.json` holds reviewed, human-readable notes for those releases: what changed, why it matters, and compatibility for existing integrations. The Releases overview introduces the latest release briefly, and the full protocol history is visible in navigation. Lexicon and other component changelogs remain the detailed technical record. Component version badges come from each component's published GitHub release, and component changelogs are imported at build time. A component without a published release shows **Under development**. See [Build-time changelog imports](remote-markdown.md).

## Writing rules

- **Describe the current state.** What something is, how it works, and how to use it. History, earlier approaches, and the reasons for changing them belong in changelogs and blog posts.
- **Introduce every term where it first appears on a page**, with a few words, even if another page explains it. Readers arrive on any page.
- **Do not document what is not released.** Mark components under development as such, and say what readers can use today.
- **No specification language.** The documentation gives practical guidance ("Use X when…"), not requirement keywords such as MUST or SHOULD. Unratified proposals are not presented as protocol rules.
- **Only actively maintained components are documented.** Material for retired components belongs in their own repositories.
- **Write plainly.** Short sentences, concrete examples, no promotional language.

## Design

The site follows the Hypercerts design system through `@hypercerts-org/ui-react`: its tokens supply colour, type, and radius (see the top of `styles/globals.css`), and its components are used where they fit (callouts, breadcrumbs, buttons, badges, and the landing hero). Dark mode is a documentation-site exception with its own values for the same tokens. Diagrams are React components that read the same tokens.

## Documentation ownership

All pages, including Reference pages for individual components, are written in this repository and changed through pull requests. Component changelogs are the only content imported from other repositories.

Keeping pages here lets authors use the site's components, link between sections, and preview the result before review.

Component repositories own:

- `CHANGELOG.md` and published GitHub Releases, which feed Releases and the version badges;
- contributor and operator material, such as local development, internal architecture, and self-hosting;
- canonical schemas, such as Lexicon JSON, from which this site generates its schema tables.

When a component release changes public behaviour, its maintainer reviews the affected pages here and opens a pull request, or notes that the release has no documentation impact.

## When something is released

What happens on its own, and what someone has to do. If a step is not listed under "automatic", assume nobody will do it unless you do.

### A new Lexicon package version

**Automatic**

- Dependabot opens a pull request that bumps `@hypercerts-org/lexicon`.
- On merge, every schema table and the version line above it update.
- The Lexicons changelog and its version badge update through the hourly refresh.
- Tests validate every JSON example on the Lexicon pages against the new schemas. A failing example fails the pull request.

**By hand, in the bump pull request**

- [ ] Read the release notes for the new version.
- [ ] **Changed fields:** on each affected Lexicon page, check "How it's used", the example, and "Rules and best practices". New optional fields appear in the table without help, but the prose will not mention them.
- [ ] **A new record type:** create its page from the standard structure, then add it to `LEXICON_ROUTES` in `lib/lexicon-schema.js`, to `lib/navigation.js`, to the table on the section index page (`pages/lexicons/<namespace>/index.md`), and to the Lexicon inventory.
- [ ] **A removed or renamed record type:** remove or rename its page, add redirects in `vercel.json`, and update the same four places.
- [ ] **A new concept, or a change in how records are used together:** update the relevant Guide page and the Glossary.
- [ ] **A new protocol major or minor release:** review the Lexicon release PR before publishing. Deliberately edit its generated changelog into a human-readable summary and useful, attributable change list; do not treat the bot output as a complete release explanation. Draft a separate protocol note in `lib/protocol-releases.json` that explains the outcome, purpose, and compatibility without copying every technical item. Review it with the release and publish it after the Lexicon version is confirmed, with the source version and actual date. Patch releases remain in the Lexicon changelog, not as separate protocol notes.

### A new release of a running service

Applies to the Certified Group Service, Relay and Jetstream, Feed Service, Labelers, and Hypercerts API.

**Automatic**

- The component's changelog and version badge update through the hourly refresh, once the release is published on GitHub.

**By hand**

- [ ] Read the service's page in `pages/reference/services/` against the release notes: how it works, the code example, and the status.
- [ ] If an endpoint, hostname, or service identity changed, update **Running services** on `pages/reference/services/index.md`. That is the only place endpoints are listed.
- [ ] If the change affects how applications integrate, update the relevant Client Integration page.

### A new Entryway version

The version badge updates through the hourly refresh once the release is published on GitHub; a tag alone does not change it. The release page does not update on its own. `pages/releases/entryway.md` is written by hand for people signing in and app developers, because the upstream changelog is mostly for operators.

- [ ] Add the version at the top with its date. Summarize only what users or app developers will notice, and leave operator changes to the linked changelog.
- [ ] Follow the by-hand steps for a running service above.

### A component's first stable release

The SDK badge and install instructions follow npm `beta` until `latest` reaches v3, then follow `latest`.

- [ ] Register its changelog in `docs-sources.yml` with `trackRelease: true`, set its `sourceId` in `lib/release-components.json`, and replace its page under `pages/releases/` with an `externalDoc` wrapper. [Build-time changelog imports](remote-markdown.md) has the steps. The Entryway is already connected; keep its hand-written page.
- [ ] Update the package or service page. For the SDK, check npm tags, remove the beta label and update installation instructions when `latest` moves.
- [ ] For a service, update its row in the components table and in **Running services** on the services overview.
- [ ] Search the pages for "under development" and for the component's name, and update what is no longer true: the Client Integration info box and integration path, the Hypercerts API service page, the Glossary, and the FAQ.
- [ ] Add the Client Integration guides the release makes possible.
- [ ] For the Entryway: update the sign-in descriptions on the Certified PDSs, certified.app, and Account & Identity pages, and remove the remaining ePDS references.
- [ ] For the SDK: add Agent Skills back to the navigation once the skills cover the new SDK.

### A new design system version

- Dependabot opens a pull request that bumps `@hypercerts-org/ui-react`.
- [ ] Before merging, look at the landing page, one Lexicon page, and one service page in light and dark mode. Dark mode uses this site's own values for the design system's tokens (in `styles/globals.css`), so a new token needs a dark value here.

### A page is moved or removed

- [ ] Add a permanent redirect in `vercel.json` for the page and for its `/raw/….md` export.
- [ ] Update `lib/navigation.js`.
- [ ] Run `pnpm run build && pnpm run check:links`. It reports every link that still points at the old address.

## Checks and automation

- `pnpm test` runs the tests for the build scripts and validates every JSON example on the Lexicon pages against the installed schemas.
- `pnpm run build` builds the static site and fails on invalid pages or failed changelog imports.
- `pnpm run check:links` checks every internal link and anchor in the built site. CI runs all three on pull requests.
- An hourly workflow redeploys the site when an imported changelog or a component release changes.
- Dependabot opens a pull request when a new `@hypercerts-org/lexicon` or `@hypercerts-org/ui-react` version is published.
