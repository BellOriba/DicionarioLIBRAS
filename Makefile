.PHONY: infra-up infra-down dev-web dev-api lint-web lint-api test-api check

infra-up:
	docker compose up -d

infra-down:
	docker compose down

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
	uv run --directory apps/api pytest

check: lint-web lint-api test-api
