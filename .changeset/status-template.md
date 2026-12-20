---
"@interlace/ui": minor
---

`StatusTemplate`: a public status page. Pass a list of components (operational or not, since when) and an incident history; it renders a summary line, one row per component and the incidents newest first. Server component, no data fetching: the app owns where the status comes from. `StatusTemplate.Skeleton` reserves the layout while that data loads.

Components: status-template
