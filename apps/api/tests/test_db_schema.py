from pathlib import Path

import pytest
from alembic.config import Config

import app.db.models  # noqa: F401
from alembic import command
from app.db.base import Base


def test_metadata_contains_all_core_tables() -> None:
    expected_tables = {
        "handshapes",
        "concepts",
        "concept_lemmas",
        "pt_irregular_forms",
        "sign_variants",
        "sign_pose_embeddings",
    }
    assert expected_tables.issubset(set(Base.metadata.tables.keys()))


def test_sign_variants_has_individual_phonological_indexes() -> None:
    table = Base.metadata.tables["sign_variants"]
    index_names = {idx.name for idx in table.indexes}

    expected_indexes = {
        "uq_sign_variants_primary",
        "idx_variants_concept_id",
        "idx_variants_review_status",
        "idx_variants_dom_cm_start",
        "idx_variants_dom_cm_end",
        "idx_variants_nondom_cm_start",
        "idx_variants_nondom_cm_end",
        "idx_variants_location",
        "idx_variants_movement",
        "idx_variants_palm_orientation",
        "idx_variants_handedness",
        "idx_variants_regions",
        "idx_variants_nmf_tags",
    }
    assert expected_indexes.issubset(index_names)


def test_alembic_offline_sql_contains_pg_extensions_and_fts(
    capsys: pytest.CaptureFixture[str],
) -> None:
    api_root = Path(__file__).resolve().parents[1]
    cfg = Config(str(api_root / "alembic.ini"))
    cfg.set_main_option("script_location", str(api_root / "alembic"))

    command.upgrade(cfg, "head", sql=True)
    ddl = capsys.readouterr().out

    assert "CREATE EXTENSION IF NOT EXISTS vector" in ddl
    assert "CREATE EXTENSION IF NOT EXISTS pg_trgm" in ddl
    assert "CREATE EXTENSION IF NOT EXISTS unaccent" in ddl
    assert "CREATE OR REPLACE FUNCTION immutable_unaccent(text)" in ddl
    assert "CREATE TEXT SEARCH CONFIGURATION portuguese_unaccent" in ddl
    assert "idx_lemmas_trgm" in ddl
    assert "idx_lemmas_fts" in ddl
    assert "idx_concepts_def_fts" in ddl
    assert "idx_irregular_forms_lookup" in ddl
    assert "CREATE TABLE sign_pose_embeddings" in ddl
