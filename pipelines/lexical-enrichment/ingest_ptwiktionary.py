"""CLI entrypoint to stream a `kaikki.org/ptwiktionary` dump directly into PostgreSQL.

Usage:
  uv run --directory apps/api python ../../pipelines/lexical-enrichment/ingest_ptwiktionary.py \\
    /tmp/ptwiktionary-raw.jsonl.gz --limit 500
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

API_DIR = Path(__file__).resolve().parents[2] / "apps" / "api"
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from app.db.session import AsyncSessionLocal, engine  # noqa: E402
from app.services.lexical_enrichment import ingest_ptwiktionary_stream  # noqa: E402


async def _run(file_path: Path, limit: int | None, dry_run: bool) -> None:
    try:
        async with AsyncSessionLocal() as session:
            stats = await ingest_ptwiktionary_stream(
                session,
                file_path,
                limit=limit,
                dry_run=dry_run,
            )
            if not dry_run:
                await session.commit()
            print(
                f"Done (dry_run={dry_run}): lines={stats.lines_read}, "
                f"accepted={stats.entries_accepted}, concepts={stats.concepts_upserted}, "
                f"lemmas={stats.lemmas_inserted}, irregular_forms={stats.irregular_forms_inserted}"
            )
    finally:
        await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Stream kaikki.org/ptwiktionary JSONL/JSONL.GZ directly into PostgreSQL."
    )
    parser.add_argument("file", type=Path, help="Path to ptwiktionary .jsonl or .jsonl.gz file")
    parser.add_argument("--limit", type=int, default=None, help="Max accepted entries to ingest")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Parse and count entries without writing to PostgreSQL",
    )
    args = parser.parse_args()
    asyncio.run(_run(args.file, args.limit, args.dry_run))


if __name__ == "__main__":
    main()
