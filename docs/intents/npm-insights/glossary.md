# Glossary — npm insights

The one language for this product. Each term means exactly this on the site, in the CLI's
`--json` field names and in the code. A capitalized term in [`intent.md`](./intent.md) or
[`spec.md`](./spec.md) is defined here. Sources were checked 2026-12-06.

The terms fall into six contexts. Each context has one data source and one module in
`packages/npm-insights/src/`.

| Context         | Answers                         | Source                                        | Module               |
| :-------------- | :------------------------------ | :-------------------------------------------- | :------------------- |
| Registry        | what exists and who controls it | `registry.npmjs.org` package metadata, search | `registry.ts`        |
| Usage           | how often it is fetched         | `api.npmjs.org/downloads`                     | `downloads.ts`       |
| Adoption        | who builds on it                | `packages.ecosyste.ms` (Snapshot)             | `adoption.ts`        |
| Footprint       | what it costs to install        | `bundlephobia.com/api/size`                   | `footprint.ts`       |
| Agent-readiness | can an AI agent read its docs   | `context7.com/api/v1` (Snapshot)              | `agent-readiness.ts` |
| Contribution    | what a person does on GitHub    | `api.github.com` REST and GraphQL             | `contribution.ts`    |

## Registry

| Term                | Definition                                                                                                 | Source field                           | Do not confuse with                                                       |
| :------------------ | :--------------------------------------------------------------------------------------------------------- | :------------------------------------- | :------------------------------------------------------------------------ |
| **Package**         | A name on the npm registry.                                                                                | `name`                                 | a GitHub repo: one repo can publish many Packages                         |
| **Scope**           | The `@org/` prefix of a Package name.                                                                      | `name`                                 | an Organization: a Scope can belong to a user                             |
| **Organization**    | An npm org account that owns a Scope.                                                                      | `/-/org/<org>/package` (unofficial)    | a GitHub organization                                                     |
| **Version**         | One published release of a Package, with its publish time.                                                 | `versions`, `time[<version>]`          | a Dist-tag                                                                |
| **Dist-tag**        | A movable label pointing at a Version, such as `latest` or `next`.                                         | `dist-tags`                            | a Version                                                                 |
| **Author**          | The free-text `author` field of the latest Version. A string, not an account.                              | `author`                               | a Maintainer. The site shows it as text and never links it to an account. |
| **Maintainer**      | An npm account that can publish the Package now. npm calls the list "not authoritative but informational". | `maintainers`                          | a Publisher                                                               |
| **Publisher**       | The npm account that published one Version.                                                                | `versions[v]._npmUser`                 | a Maintainer: after a Package changes hands the two differ                |
| **Contributor**     | A person listed in the `contributors` field. Self-declared, never verified.                                | `contributors`                         | a GitHub contributor                                                      |
| **Portfolio**       | Every Package whose Maintainers include one npm account now.                                               | search `maintainer:<user>`, 250 a page | everything the person ever published (see Publisher)                      |
| **Release cadence** | Versions published per 90 days, from `time`.                                                               | `time`                                 | Downloads growth                                                          |

## Usage

| Term          | Definition                                                                                                         | Do not confuse with                                                        |
| :------------ | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------- |
| **Downloads** | Registry tarball fetches of a Package per UTC day. Data starts 2015-01-10 and lands once a day after UTC midnight. | users. CI runs, mirrors and bots are counted. The site never says "users". |
| **Window**    | A date range in whole UTC days, inclusive. The core splits a Window longer than 18 months into several calls.      | a period keyword such as `last-week`, which the core resolves to dates     |
| **Trend**     | Downloads over a Window, shown weekly by default (7-day sums). Daily is available.                                 | Growth                                                                     |
| **Growth**    | The change between the last full period and the one before, as a number and a percent, through `delta`.            | Trend                                                                      |
| **Share**     | One Package's fraction of a set: the compared set on `/compare`, or the Portfolio on `/author`.                    | market share of an ecosystem, which nobody measures                        |

## Adoption

| Term                | Definition                                                                          | Do not confuse with                                      |
| :------------------ | :---------------------------------------------------------------------------------- | :------------------------------------------------------- |
| **Dependents**      | Packages on npm that list this Package as a dependency, as counted by ecosyste.ms.  | Downloads                                                |
| **Dependent repos** | GitHub repositories that depend on this Package, as counted by ecosyste.ms.         | stars                                                    |
| **Adoption**        | Dependents and Dependent repos, shown as two numbers. Never derived from Downloads. | popularity. Adoption is building on it, not fetching it. |

## Footprint

| Term                 | Definition                                                           | Do not confuse with                   |
| :------------------- | :------------------------------------------------------------------- | :------------------------------------ |
| **Bundle size**      | Minified and gzip bytes of one Version as bundled, per Bundlephobia. | install size on disk, which is larger |
| **Dependency count** | Direct dependencies of one Version, per Bundlephobia.                | the transitive tree                   |

## Agent-readiness

| Term                 | Definition                                                                                                            |
| :------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **AI-docs coverage** | Whether Context7 has indexed the Package's docs, and if so the tokens, snippet count and last update date it reports. |

## Contribution

| Term                | Definition                                                                                                         | Do not confuse with                              |
| :------------------ | :----------------------------------------------------------------------------------------------------------------- | :----------------------------------------------- |
| **GitHub profile**  | A GitHub login.                                                                                                    | a Maintainer, which is an npm account            |
| **Contribution**    | A commit, pull request, issue or review counted on the GitHub profile's contribution calendar, per day.            | stars, followers                                 |
| **Recent activity** | The public events GitHub returns without a token: about the last 90 days.                                          | Contribution: shorter and without private counts |
| **Person**          | A Maintainer linked to a GitHub profile. Linked only on evidence (see `spec.md` R13); never matched by name alone. | an Author string                                 |

## Cross-cutting

| Term          | Definition                                                                                                        |
| :------------ | :---------------------------------------------------------------------------------------------------------------- |
| **Snapshot**  | A dated JSON file the daily workflow commits, for data a browser cannot fetch itself. Always shown with its date. |
| **Watchlist** | The Packages and People the Snapshot covers, kept in `apps/npm/watchlist.json`.                                   |
| **Source**    | The API a number came from, plus the time it was fetched. Every number on the site shows its Source.              |
