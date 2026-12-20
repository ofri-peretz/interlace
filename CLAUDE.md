@AGENTS.md

Domain terms, and the words to avoid, are in [GLOSSARY.md](./GLOSSARY.md); every Interlace repo's own
glossary links to it.

# Commands

- `npm run ci:local` (`lefthook run pre-push --all-files`) is the only check that matches CI
  exactly.

# Gotchas

- Lint runs our own plugins as oxlint jsPlugins (turbo `--affected`): a failure can mean the rule
  changed, not the code. Check which linter spoke.

Working in `packages/ui`: [packages/ui/AGENTS.md](packages/ui/AGENTS.md).
