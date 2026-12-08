# Engagement — Storybook (a11y workbench)

The funnel this app serves, per
[ENGAGEMENT_PHILOSOPHY.md](../../docs/philosophies/ENGAGEMENT_PHILOSOPHY.md). Checked by
`npm run check:engagement` (rule B).

Activation event: `story_interacted`, a visitor changes a control or runs an interaction on a
story beyond the default render. Declared, not yet emitted (hypothesis; ENG-8). Storybook is a
contributor tool; its funnel is adoption of the components, measured on the registry.

Primary CTA: "Install from the registry" on the Welcome page (`src/install-cta.tsx`,
`data-cta="primary"`), linking to the registry where every component is a one-line install.

Signature motion: none beyond the components' own; every story renders under reduced motion.
