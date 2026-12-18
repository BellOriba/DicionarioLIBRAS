# DicionarioLIBRAS

An open-source, 3D-first **Brazilian Sign Language (LIBRAS)** dictionary and study platform built for learners, educators, and linguists.

## Core Pillars

- **3D Clay Avatar Engine (`Three.js` / `React Three Fiber`):** Pure glTF 2.0 (`.glb`) humanoid rig following VRM 1.0 bone conventions + 52 ARKit facial blendshapes, single WebGL context (`<View>`), 1st-person over-the-shoulder camera, deterministic `Line2` motion trails, and left-handed mirroring.
- **Academic Phonological Notation:** Deterministic bidirectional conversion between our PostgreSQL-indexed **Phonological JSON v1.1** and **HamNoSys / SiGML (XML)** validated against `sigml.dtd`.
- **79 Handshape Atlas & Hybrid Fingerspelling Trainer:** Interactive 3D atlas of standard LIBRAS handshapes (cross-mapped across Brito 46, Pimenta 61, Felipe 64, Faria-Nascimento 79, and SignBank UFSC) + 21 static poses and 6 dynamic micro-animations (`H, J, K, X, Z, Ç`).
- **Semantic Disambiguation (PT-BR ↔ LIBRAS):** N:N sense-based dictionary enriched from open lexical sources (`ptwiktionary` via Kaikki.org and OpenWordnet-PT).
- **Anki Integration:** Deterministic `.apkg` generation (`genanki` + pre-rendered H.264 MP4 clips compatible with AnkiDesktop, AnkiDroid, and AnkiMobile) and guided `AnkiConnect` sync.

## Repository Structure

```text
.
├── apps/
│   ├── web/                    # Next.js (App Router) + TypeScript + R3F (Bun)
│   └── api/                    # FastAPI + SQLAlchemy 2.0 + Alembic (uv)
├── packages/
│   ├── avatar-engine/          # Pure Three.js/R3F avatar runtime, 2-Bone IK & Line2 trail
│   └── phonology-schema/       # Shared Phonological JSON v1.1 Zod schema & TS types
├── pipelines/
│   ├── handshape-poses/        # Versioned JSON poses for the 79 handshapes
│   ├── lexical-enrichment/     # ptwiktionary (Kaikki.org) + OpenWordnet-PT ingestion
│   └── media-renderer/         # Offline H.264 MP4 & WebP thumbnail renderer
├── assets/avatar/              # Base clay .glb rig
├── docs/                       # Architecture, strategy & audit documentation
└── docker-compose.yml          # PostgreSQL (pgvector) + Redis + MinIO
```

## Documentation

- [Strategic Report & Roadmap (PT-BR)](./docs/strategy-report.md)
- [MVP Technical Architecture (PT-BR)](./docs/mvp-architecture.md)
- [Consolidated Architecture Audit (PT-BR)](./docs/architecture-audit.md)

## Quick Start

### Prerequisites
- [Bun](https://bun.sh/) (`>= 1.1`)
- [uv](https://docs.astral.sh/uv/) (`>= 0.5`)
- [Docker](https://www.docker.com/) & Docker Compose

### Setup
```bash
cp .env.example .env
docker compose up -d
bun install
uv sync --directory apps/api
```

### Development
```bash
# Run infrastructure (PostgreSQL + pgvector, Redis, MinIO)
make infra-up

# Run API (FastAPI on :8000)
make dev-api

# Run Web (Next.js on :3000)
make dev-web
```

## Licensing & Attribution

- **Core platform code (`apps/`, `packages/`):** Licensed under the [MIT License](./LICENSE).
- **External data layers (strictly isolated):**
  - Lexical definitions from Portuguese Wiktionary via Kaikki.org: `CC-BY-SA 4.0`.
  - Semantic synsets from OpenWordnet-PT: `CC-BY 4.0`.
  - Optional VLibras bootstrap importer lives in a **separate repository** under `GPL-3.0` to keep the core license clean.
