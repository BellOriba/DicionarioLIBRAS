"""Initial PostgreSQL + pgvector schema for DicionarioLIBRAS

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-18 17:32:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # 1. PostgreSQL extensions
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.execute("CREATE EXTENSION IF NOT EXISTS unaccent")

    # 2. IMMUTABLE wrapper for unaccent() required by functional indexes
    op.execute(
        """
        CREATE OR REPLACE FUNCTION immutable_unaccent(text)
        RETURNS text
        LANGUAGE sql
        IMMUTABLE PARALLEL SAFE STRICT
        SET search_path = ''
        AS $$
            SELECT public.unaccent('public.unaccent', $1);
        $$
        """
    )

    # 3. Portuguese Full-Text Search configuration without diacritics
    op.execute(
        """
        DO $$
        BEGIN
            CREATE TEXT SEARCH CONFIGURATION portuguese_unaccent (COPY = portuguese);
        EXCEPTION
            WHEN duplicate_object THEN NULL;
        END
        $$
        """
    )
    op.execute(
        """
        ALTER TEXT SEARCH CONFIGURATION portuguese_unaccent
            ALTER MAPPING FOR hword, hword_part, word
            WITH unaccent, portuguese_stem
        """
    )

    # 4. Canonical handshapes inventory (79 CMs)
    op.create_table(
        "handshapes",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("family", sa.String(length=64), nullable=False),
        sa.Column("label_pt", sa.String(length=128), nullable=False),
        sa.Column("ref_brito_46", sa.String(length=32), nullable=True),
        sa.Column("ref_pimenta_61", sa.String(length=32), nullable=True),
        sa.Column("ref_felipe_64", sa.String(length=32), nullable=True),
        sa.Column("ref_faria_79", sa.String(length=32), nullable=True),
        sa.Column("ref_signbank_ufsc", sa.String(length=64), nullable=True),
        sa.Column("hamnosys_symbol", sa.Text(), nullable=False),
        sa.Column("pose_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("thumbnail_url", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_handshapes")),
        sa.UniqueConstraint("code", name=op.f("uq_handshapes_code")),
    )

    # 5. Semantic concepts (PT-BR <-> LIBRAS N:N disambiguation)
    op.create_table(
        "concepts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("gloss", sa.String(length=128), nullable=False),
        sa.Column("grammatical_cat", sa.String(length=64), nullable=False),
        sa.Column("semantic_domain", sa.String(length=64), nullable=True),
        sa.Column("definition_pt", sa.Text(), nullable=False),
        sa.Column(
            "usage_examples",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("iconicity_note", sa.Text(), nullable=True),
        sa.Column("cultural_note", sa.Text(), nullable=True),
        sa.Column(
            "lexical_source",
            sa.String(length=64),
            server_default=sa.text("'manual'"),
            nullable=False,
        ),
        sa.Column(
            "lexical_license",
            sa.String(length=64),
            server_default=sa.text("'CC-BY-SA-4.0'"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "grammatical_cat IN ("
            "'substantivo', 'verbo_simples', 'verbo_direcional', 'verbo_espacial', "
            "'adjetivo', 'adverbio', 'pronome', 'numeral', 'classificador', "
            "'sinal_composto', 'expressao', 'interjeicao', 'conjuncao'"
            ")",
            name=op.f("ck_concepts_grammatical_cat_valid"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_concepts")),
        sa.UniqueConstraint("gloss", name=op.f("uq_concepts_gloss")),
    )

    # 6. Concept lemmas (PT-BR words/synonyms -> concepts)
    op.create_table(
        "concept_lemmas",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("concept_id", sa.Integer(), nullable=False),
        sa.Column("lemma_pt", sa.String(length=128), nullable=False),
        sa.Column(
            "is_primary",
            sa.Boolean(),
            server_default=sa.text("FALSE"),
            nullable=False,
        ),
        sa.Column(
            "sense_rank",
            sa.SmallInteger(),
            server_default=sa.text("1"),
            nullable=False,
        ),
        sa.CheckConstraint("sense_rank >= 1", name=op.f("ck_concept_lemmas_sense_rank_positive")),
        sa.ForeignKeyConstraint(
            ["concept_id"],
            ["concepts.id"],
            name=op.f("fk_concept_lemmas_concept_id_concepts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_concept_lemmas")),
    )

    # 7. Hidden irregular Portuguese forms lookup table
    op.create_table(
        "pt_irregular_forms",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("lemma_pt", sa.String(length=128), nullable=False),
        sa.Column("inflected_form", sa.String(length=128), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_pt_irregular_forms")),
        sa.UniqueConstraint(
            "lemma_pt",
            "inflected_form",
            name="uq_pt_irregular_forms_pair",
        ),
    )

    # 8. Regional/register sign variants
    op.create_table(
        "sign_variants",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("concept_id", sa.Integer(), nullable=False),
        sa.Column("variant_code", sa.String(length=64), nullable=False),
        sa.Column("regions", postgresql.ARRAY(sa.String(length=8)), nullable=False),
        sa.Column("locality", sa.String(length=128), nullable=True),
        sa.Column(
            "register",
            sa.String(length=32),
            server_default=sa.text("'padrao'"),
            nullable=False,
        ),
        sa.Column(
            "is_primary",
            sa.Boolean(),
            server_default=sa.text("FALSE"),
            nullable=False,
        ),
        sa.Column("dominant_cm_start", sa.Integer(), nullable=False),
        sa.Column("dominant_cm_end", sa.Integer(), nullable=True),
        sa.Column("non_dom_cm_start", sa.Integer(), nullable=True),
        sa.Column("non_dom_cm_end", sa.Integer(), nullable=True),
        sa.Column("handedness", sa.String(length=16), nullable=False),
        sa.Column("location_primary", sa.String(length=64), nullable=False),
        sa.Column("movement_type", sa.String(length=64), nullable=False),
        sa.Column("palm_orientation", sa.String(length=32), nullable=False),
        sa.Column(
            "nmf_tags",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'::text[]"),
            nullable=False,
        ),
        sa.Column("phonology_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("hamnosys_str", sa.Text(), nullable=False),
        sa.Column("sigml_xml", sa.Text(), nullable=False),
        sa.Column("animation_url", sa.Text(), nullable=False),
        sa.Column("duration_ms", sa.Integer(), nullable=False),
        sa.Column("thumbnail_url", sa.Text(), nullable=True),
        sa.Column("mp4_preview_url", sa.Text(), nullable=True),
        sa.Column("keypoints_url", sa.Text(), nullable=True),
        sa.Column("source_origin", sa.String(length=64), nullable=False),
        sa.Column("source_license", sa.String(length=64), nullable=False),
        sa.Column(
            "review_status",
            sa.String(length=32),
            server_default=sa.text("'draft'"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "cardinality(regions) > 0",
            name=op.f("ck_sign_variants_regions_non_empty"),
        ),
        sa.CheckConstraint(
            "register IN ('padrao', 'informal', 'giria', 'formal', 'tecnico', 'historico')",
            name=op.f("ck_sign_variants_register_valid"),
        ),
        sa.CheckConstraint(
            "handedness IN ('one_hand', 'two_sym', 'two_asym')",
            name=op.f("ck_sign_variants_handedness_valid"),
        ),
        sa.CheckConstraint(
            "duration_ms > 0",
            name=op.f("ck_sign_variants_duration_ms_positive"),
        ),
        sa.CheckConstraint(
            "review_status IN ('draft', 'reviewed', 'verified_deaf')",
            name=op.f("ck_sign_variants_review_status_valid"),
        ),
        sa.ForeignKeyConstraint(
            ["concept_id"],
            ["concepts.id"],
            name=op.f("fk_sign_variants_concept_id_concepts"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["dominant_cm_start"],
            ["handshapes.id"],
            name=op.f("fk_sign_variants_dominant_cm_start_handshapes"),
        ),
        sa.ForeignKeyConstraint(
            ["dominant_cm_end"],
            ["handshapes.id"],
            name=op.f("fk_sign_variants_dominant_cm_end_handshapes"),
        ),
        sa.ForeignKeyConstraint(
            ["non_dom_cm_start"],
            ["handshapes.id"],
            name=op.f("fk_sign_variants_non_dom_cm_start_handshapes"),
        ),
        sa.ForeignKeyConstraint(
            ["non_dom_cm_end"],
            ["handshapes.id"],
            name=op.f("fk_sign_variants_non_dom_cm_end_handshapes"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sign_variants")),
        sa.UniqueConstraint("variant_code", name=op.f("uq_sign_variants_variant_code")),
    )

    # 9. Phase 2 pose embeddings table (HNSW index created in Phase 2 after load)
    op.create_table(
        "sign_pose_embeddings",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("sign_variant_id", sa.Integer(), nullable=False),
        sa.Column("model_version", sa.String(length=32), nullable=False),
        sa.Column(
            "mirrored",
            sa.Boolean(),
            server_default=sa.text("FALSE"),
            nullable=False,
        ),
        sa.Column("embedding", Vector(256), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["sign_variant_id"],
            ["sign_variants.id"],
            name=op.f("fk_sign_pose_embeddings_sign_variant_id_sign_variants"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sign_pose_embeddings")),
        sa.UniqueConstraint(
            "sign_variant_id",
            "model_version",
            "mirrored",
            name="uq_sign_pose_embeddings_version",
        ),
    )

    # 10. Normalized uniqueness & single-primary partial unique indexes
    op.execute(
        "CREATE UNIQUE INDEX uq_concept_lemmas_norm "
        "ON concept_lemmas (concept_id, lower(trim(lemma_pt)))"
    )
    op.execute(
        "CREATE UNIQUE INDEX uq_concept_lemmas_primary "
        "ON concept_lemmas (concept_id) WHERE is_primary = TRUE"
    )
    op.execute(
        "CREATE UNIQUE INDEX uq_sign_variants_primary "
        "ON sign_variants (concept_id) WHERE is_primary = TRUE"
    )

    # 11. Portuguese search indexes (unaccented trigram + FTS + irregular lookup)
    op.execute(
        "CREATE INDEX idx_lemmas_trgm "
        "ON concept_lemmas USING GIN (immutable_unaccent(lower(lemma_pt)) gin_trgm_ops)"
    )
    op.execute(
        "CREATE INDEX idx_lemmas_fts "
        "ON concept_lemmas USING GIN (to_tsvector('portuguese_unaccent', lemma_pt))"
    )
    op.execute(
        "CREATE INDEX idx_concepts_def_fts "
        "ON concepts USING GIN (to_tsvector('portuguese_unaccent', definition_pt))"
    )
    op.execute(
        "CREATE INDEX idx_irregular_forms_lookup "
        "ON pt_irregular_forms (immutable_unaccent(lower(inflected_form)))"
    )

    # 12. Individual FK & phonological reverse-search indexes (for BitmapAnd)
    op.create_index("idx_variants_concept_id", "sign_variants", ["concept_id"])
    op.create_index("idx_variants_review_status", "sign_variants", ["review_status"])
    op.create_index("idx_variants_dom_cm_start", "sign_variants", ["dominant_cm_start"])
    op.create_index("idx_variants_dom_cm_end", "sign_variants", ["dominant_cm_end"])
    op.create_index("idx_variants_nondom_cm_start", "sign_variants", ["non_dom_cm_start"])
    op.create_index("idx_variants_nondom_cm_end", "sign_variants", ["non_dom_cm_end"])
    op.create_index("idx_variants_location", "sign_variants", ["location_primary"])
    op.create_index("idx_variants_movement", "sign_variants", ["movement_type"])
    op.create_index("idx_variants_palm_orientation", "sign_variants", ["palm_orientation"])
    op.create_index("idx_variants_handedness", "sign_variants", ["handedness"])
    op.create_index(
        "idx_variants_regions",
        "sign_variants",
        ["regions"],
        postgresql_using="gin",
    )
    op.create_index(
        "idx_variants_nmf_tags",
        "sign_variants",
        ["nmf_tags"],
        postgresql_using="gin",
    )


def downgrade() -> None:
    op.drop_index("idx_variants_nmf_tags", table_name="sign_variants")
    op.drop_index("idx_variants_regions", table_name="sign_variants")
    op.drop_index("idx_variants_handedness", table_name="sign_variants")
    op.drop_index("idx_variants_palm_orientation", table_name="sign_variants")
    op.drop_index("idx_variants_movement", table_name="sign_variants")
    op.drop_index("idx_variants_location", table_name="sign_variants")
    op.drop_index("idx_variants_nondom_cm_end", table_name="sign_variants")
    op.drop_index("idx_variants_nondom_cm_start", table_name="sign_variants")
    op.drop_index("idx_variants_dom_cm_end", table_name="sign_variants")
    op.drop_index("idx_variants_dom_cm_start", table_name="sign_variants")
    op.drop_index("idx_variants_review_status", table_name="sign_variants")
    op.drop_index("idx_variants_concept_id", table_name="sign_variants")

    op.execute("DROP INDEX IF EXISTS idx_irregular_forms_lookup")
    op.execute("DROP INDEX IF EXISTS idx_concepts_def_fts")
    op.execute("DROP INDEX IF EXISTS idx_lemmas_fts")
    op.execute("DROP INDEX IF EXISTS idx_lemmas_trgm")
    op.execute("DROP INDEX IF EXISTS uq_sign_variants_primary")
    op.execute("DROP INDEX IF EXISTS uq_concept_lemmas_primary")
    op.execute("DROP INDEX IF EXISTS uq_concept_lemmas_norm")

    op.drop_table("sign_pose_embeddings")
    op.drop_table("sign_variants")
    op.drop_table("pt_irregular_forms")
    op.drop_table("concept_lemmas")
    op.drop_table("concepts")
    op.drop_table("handshapes")

    op.execute("DROP TEXT SEARCH CONFIGURATION IF EXISTS portuguese_unaccent")
    op.execute("DROP FUNCTION IF EXISTS immutable_unaccent(text)")
