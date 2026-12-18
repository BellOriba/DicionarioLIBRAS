from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from typing import Any

import httpx
import pytest

from app.db.models import Handshape
from app.db.session import get_db
from app.main import app


class _FakeScalarResult:
    def __init__(self, rows: list[Handshape]) -> None:
        self._rows = rows

    def all(self) -> list[Handshape]:
        return self._rows


class _FakeExecuteResult:
    def __init__(self, rows: list[Handshape] | None = None, scalar_val: Any = None) -> None:
        self._rows = rows or []
        self._scalar_val = scalar_val

    def scalars(self) -> _FakeScalarResult:
        return _FakeScalarResult(self._rows)

    def scalar_one(self) -> Any:
        return self._scalar_val

    def scalar_one_or_none(self) -> Any:
        return self._scalar_val


class _FakeSession:
    def __init__(self, responses: list[_FakeExecuteResult]) -> None:
        self._responses = responses
        self._idx = 0

    async def execute(self, _stmt: Any) -> _FakeExecuteResult:
        response = self._responses[self._idx]
        self._idx += 1
        return response


def _sample_handshape() -> Handshape:
    now = datetime(2026, 12, 18, 20, 0, 0, tzinfo=UTC)
    return Handshape(
        id=1,
        code="CM_01_A",
        family="punho_fechado",
        label_pt="Configuração A (punho fechado)",
        ref_brito_46="01",
        ref_pimenta_61="01",
        ref_felipe_64="01",
        ref_faria_79="01",
        ref_signbank_ufsc="CM_A",
        hamnosys_symbol="hamfist,hamthumboutmod",
        pose_json={"rightThumbMetacarpal": [0.0, 0.0, 0.0, 1.0]},
        thumbnail_url=None,
        created_at=now,
        updated_at=now,
    )


@pytest.mark.asyncio
async def test_list_handshapes_returns_items_and_total() -> None:
    sample = _sample_handshape()
    fake_db = _FakeSession(
        [
            _FakeExecuteResult(rows=[sample]),
            _FakeExecuteResult(scalar_val=1),
        ]
    )

    async def _override_get_db() -> AsyncGenerator[_FakeSession, None]:
        yield fake_db

    app.dependency_overrides[get_db] = _override_get_db
    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/api/v1/handshapes")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 1
    assert payload["items"][0]["code"] == "CM_01_A"
    assert payload["items"][0]["ref_faria_79"] == "01"


@pytest.mark.asyncio
async def test_get_handshape_by_code_not_found() -> None:
    fake_db = _FakeSession([_FakeExecuteResult(scalar_val=None)])

    async def _override_get_db() -> AsyncGenerator[_FakeSession, None]:
        yield fake_db

    app.dependency_overrides[get_db] = _override_get_db
    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/api/v1/handshapes/CM_NONEXISTENT")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 404
    assert "CM_NONEXISTENT" in response.json()["detail"]
