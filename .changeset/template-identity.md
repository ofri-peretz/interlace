---
'@interlace/ui': minor
---

Page templates carry the thread in their own frame: `LandingTemplate`, `BlogHomeTemplate` and `StatsTemplate` draw a strand behind the page, and `DashboardTemplate` marks the current side navigation item (`aria-current="page"`) with a rail.

Every template that renders `<main>` now gives it `id="main"` and `tabIndex={-1}`, so the default `SkipLink` moves focus into the page. If you already set `id="main"` on your own element around one of these templates, remove it.

Components: landing-template, dashboard-template, blog-home-template, stats-template, author-template, tag-template, docs-page-template, settings-template, scorecard-template, status-template, auth-template, error-template

`Hero` no longer scrolls the page sideways on a phone when `media` holds a long line of code: the column shrinks and the code scrolls inside it.
