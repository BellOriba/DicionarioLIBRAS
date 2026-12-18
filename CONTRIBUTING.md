# Contributing to DicionarioLIBRAS

Thank you for your interest in contributing to DicionarioLIBRAS!

## Engineering Standards

- **Language:** All source code, identifiers, comments, PRs, and commit messages must be written in **English**. Domain data (LIBRAS glosses, Portuguese lemmas/definitions) uses PT-BR.
- **Git Workflow:**
  - Default branch is `master`.
  - Follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `perf:`.
- **Tooling:**
  - **TypeScript / JS:** Managed with `bun` workspaces; linted and formatted with **Biome** (`bun run check`).
  - **Python:** Managed with `uv`; linted and formatted with **Ruff**, type-checked with **Mypy**, tested with **Pytest** (`make lint-api && make test-api`).
- **License Isolation:**
  - Never commit GPL-3.0 assets or proprietary dictionary data (e.g., Priberam, Michaelis) into this MIT-licensed core repository.
  - All open lexical data additions must preserve proper `CC-BY-SA 4.0` / `CC-BY 4.0` attribution.
