.PHONY: infra-up infra-down db-migrate db-downgrade db-seed-handshapes db-seed-signs dev-web dev-api lint-web lint-api test-api test-api-integration test-api-all check

infra-up:
	docker compose up -d

infra-down:
	docker compose down

db-migrate:
	uv run --directory apps/api alembic upgrade head

db-downgrade:
	uv run --directory apps/api alembic downgrade -1

db-seed-handshapes:
	uv run --directory apps/api python -m app.db.seed_handshapes

db-seed-signs:
	uv run --directory apps/api python -m app.db.seed_sample_signs

enrich-ptwiktionary:
	uv run --directory apps/api python ../../pipelines/lexical-enrichment/ingest_ptwiktionary.py $(FILE) $(if $(LIMIT),--limit $(LIMIT),)

dev-web:
	bun run dev:web

dev-api:
	uv run --directory apps/api uvicorn app.main:app --reload --port 8000

lint-web:
	bun run check

lint-api:
	uv run --directory apps/api ruff check .
	uv run --directory apps/api mypy app

test-api:
	uv run --directory apps/api pytest -m "not integration"

test-api-integration:
	uv run --directory apps/api alembic upgrade head
	uv run --directory apps/api pytest -m integration

test-api-all:
	uv run --directory apps/api alembic upgrade head
	uv run --directory apps/api pytest

check: lint-web lint-api test-api
