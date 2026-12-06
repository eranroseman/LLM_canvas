# Agent instructions

## Before changing the repository

- Read [`GLOSSARY.md`](GLOSSARY.md) before naming domain concepts.
- Read the ADRs in [`docs/adr/`](docs/adr/) that cover the area being changed.
- Read the relevant guidance in [`docs/agents/`](docs/agents/) before using GitHub Issues or changing domain documentation.

## Completion

Run the narrowest relevant tests, inspect the final diff, and report any check that could not run.

## Repository conventions

### Git

Before claiming something is absent from origin, fetch first. When a change is ready to land, merge it back to `main` locally and push `main` to `origin` in the same motion.

### Issue tracker

GitHub Issues in `eranroseman/LLM_canvas`, accessed via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repository: [`GLOSSARY.md`](GLOSSARY.md) and [`docs/adr/`](docs/adr/) are the authoritative domain documents. Follow [`docs/agents/domain.md`](docs/agents/domain.md) when changing terminology or decisions.
