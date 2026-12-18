"""Idempotent PostgreSQL seeder for the canonical 79 LIBRAS handshapes."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Handshape
from app.db.session import AsyncSessionLocal, engine

DEFAULT_DATASET_PATH = (
    Path(__file__).resolve().parents[4]
    / "pipelines"
    / "handshape-poses"
    / "handshapes_79.json"
)


def load_handshapes_dataset(dataset_path: Path = DEFAULT_DATASET_PATH) -> list[dict[str, Any]]:
    raw: list[dict[str, Any]] = json.loads(dataset_path.read_text(encoding="utf-8"))
    if len(raw) != 79:
        raise ValueError(f"Expected 79 canonical handshapes, found {len(raw)}")
    return raw


async def seed_handshapes(
    session: AsyncSession,
    dataset_path: Path = DEFAULT_DATASET_PATH,
) -> int:
    rows = load_handshapes_dataset(dataset_path)
    stmt = pg_insert(Handshape).values(rows)
    upsert_stmt = stmt.on_conflict_do_update(
        index_elements=[Handshape.code],
        set_={
            "family": stmt.excluded.family,
            "label_pt": stmt.excluded.label_pt,
            "ref_brito_46": stmt.excluded.ref_brito_46,
            "ref_pimenta_61": stmt.excluded.ref_pimenta_61,
            "ref_felipe_64": stmt.excluded.ref_felipe_64,
            "ref_faria_79": stmt.excluded.ref_faria_79,
            "ref_signbank_ufsc": stmt.excluded.ref_signbank_ufsc,
            "hamnosys_symbol": stmt.excluded.hamnosys_symbol,
            "pose_json": stmt.excluded.pose_json,
            "thumbnail_url": stmt.excluded.thumbnail_url,
        },
    )
    await session.execute(upsert_stmt)
    await session.commit()
    return len(rows)


async def _main() -> None:
    try:
        async with AsyncSessionLocal() as session:
            count = await seed_handshapes(session)
            print(f"Seeded {count} canonical handshapes into PostgreSQL.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_main())
