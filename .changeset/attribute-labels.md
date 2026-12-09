---
"@interlace/ui": minor
---

Words in attributes can be translated. `DocsPageTemplate` takes `sidebarLabel` and `tocLabel`, `DashboardTemplate` takes `sidebarLabel`, and `SettingsTemplate` takes `navLabel`: the names a screen reader hears for their landmarks. `TimelineMap.Chart` takes `laneLabel`, the name of each lane's group of dots. `ArticleCard` and `FeaturedArticleCard` take `metaLabels` for the meta chips' hover names and the reading time's `min`. `NewsletterForm` takes `emailLabel` and `emailPlaceholder`; the placeholder now defaults to `you@example.com` instead of the library's own domain. Every other default is the English it had. The spoken-label lock now reads literal `aria-label`, `title`, `placeholder` and `alt` values on elements whose props cannot override them.

Components: docs-page-template, dashboard-template, settings-template, timeline-map, article-card, newsletter-form
