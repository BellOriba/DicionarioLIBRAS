from datetime import datetime
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

GRAMMATICAL_CATEGORIES: tuple[str, ...] = (
    "substantivo",
    "verbo_simples",
    "verbo_direcional",
    "verbo_espacial",
    "adjetivo",
    "adverbio",
    "pronome",
    "numeral",
    "classificador",
    "sinal_composto",
    "expressao",
    "interjeicao",
    "conjuncao",
)

SIGN_REGISTERS: tuple[str, ...] = (
    "padrao",
    "informal",
    "giria",
    "formal",
    "tecnico",
    "historico",
)

HANDEDNESS_TYPES: tuple[str, ...] = ("one_hand", "two_sym", "two_asym")

REVIEW_STATUSES: tuple[str, ...] = ("draft", "reviewed", "verified_deaf")


class Handshape(TimestampMixin, Base):
    """Canonical inventory of 79 LIBRAS handshapes (Configurações de Mão)."""

    __tablename__ = "handshapes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    family: Mapped[str] = mapped_column(String(64), nullable=False)
    label_pt: Mapped[str] = mapped_column(String(128), nullable=False)
    ref_brito_46: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ref_pimenta_61: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ref_felipe_64: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ref_faria_79: Mapped[str | None] = mapped_column(String(32), nullable=True)
    ref_signbank_ufsc: Mapped[str | None] = mapped_column(String(64), nullable=True)
    hamnosys_symbol: Mapped[str] = mapped_column(Text, nullable=False)
    pose_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(Text, nullable=True)


class Concept(TimestampMixin, Base):
    """Semantic concept / sense mediating N:N PT-BR <-> LIBRAS mapping."""

    __tablename__ = "concepts"
    __table_args__ = (
        CheckConstraint(
            "grammatical_cat IN ("
            + ", ".join(f"'{cat}'" for cat in GRAMMATICAL_CATEGORIES)
            + ")",
            name="grammatical_cat_valid",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    gloss: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    grammatical_cat: Mapped[str] = mapped_column(String(64), nullable=False)
    semantic_domain: Mapped[str | None] = mapped_column(String(64), nullable=True)
    definition_pt: Mapped[str] = mapped_column(Text, nullable=False)
    usage_examples: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB,
        nullable=False,
        server_default=text("'[]'::jsonb"),
    )
    iconicity_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    cultural_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    lexical_source: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        server_default=text("'manual'"),
    )
    lexical_license: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        server_default=text("'CC-BY-SA-4.0'"),
    )

    lemmas: Mapped[list["ConceptLemma"]] = relationship(
        back_populates="concept",
        cascade="all, delete-orphan",
    )
    variants: Mapped[list["SignVariant"]] = relationship(
        back_populates="concept",
        cascade="all, delete-orphan",
    )


class ConceptLemma(Base):
    """N:N mapping between Portuguese words/synonyms and semantic concepts."""

    __tablename__ = "concept_lemmas"
    __table_args__ = (
        CheckConstraint("sense_rank >= 1", name="sense_rank_positive"),
        Index(
            "uq_concept_lemmas_norm",
            "concept_id",
            text("lower(trim(lemma_pt))"),
            unique=True,
        ),
        Index(
            "uq_concept_lemmas_primary",
            "concept_id",
            unique=True,
            postgresql_where=text("is_primary = TRUE"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    concept_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("concepts.id", ondelete="CASCADE"),
        nullable=False,
    )
    lemma_pt: Mapped[str] = mapped_column(String(128), nullable=False)
    is_primary: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("FALSE"),
    )
    sense_rank: Mapped[int] = mapped_column(
        SmallInteger,
        nullable=False,
        server_default=text("1"),
    )

    concept: Mapped[Concept] = relationship(back_populates="lemmas")


class PtIrregularForm(Base):
    """Hidden lookup table resolving irregular Portuguese inflections to lemmas."""

    __tablename__ = "pt_irregular_forms"
    __table_args__ = (
        UniqueConstraint("lemma_pt", "inflected_form", name="uq_pt_irregular_forms_pair"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lemma_pt: Mapped[str] = mapped_column(String(128), nullable=False)
    inflected_form: Mapped[str] = mapped_column(String(128), nullable=False)


class SignVariant(TimestampMixin, Base):
    """Regional/register sign variant with indexed phonological parameters."""

    __tablename__ = "sign_variants"
    __table_args__ = (
        CheckConstraint("cardinality(regions) > 0", name="regions_non_empty"),
        CheckConstraint(
            "register IN (" + ", ".join(f"'{reg}'" for reg in SIGN_REGISTERS) + ")",
            name="register_valid",
        ),
        CheckConstraint(
            "handedness IN (" + ", ".join(f"'{h}'" for h in HANDEDNESS_TYPES) + ")",
            name="handedness_valid",
        ),
        CheckConstraint("duration_ms > 0", name="duration_ms_positive"),
        CheckConstraint(
            "review_status IN (" + ", ".join(f"'{st}'" for st in REVIEW_STATUSES) + ")",
            name="review_status_valid",
        ),
        Index(
            "uq_sign_variants_primary",
            "concept_id",
            unique=True,
            postgresql_where=text("is_primary = TRUE"),
        ),
        Index("idx_variants_concept_id", "concept_id"),
        Index("idx_variants_review_status", "review_status"),
        Index("idx_variants_dom_cm_start", "dominant_cm_start"),
        Index("idx_variants_dom_cm_end", "dominant_cm_end"),
        Index("idx_variants_nondom_cm_start", "non_dom_cm_start"),
        Index("idx_variants_nondom_cm_end", "non_dom_cm_end"),
        Index("idx_variants_location", "location_primary"),
        Index("idx_variants_movement", "movement_type"),
        Index("idx_variants_palm_orientation", "palm_orientation"),
        Index("idx_variants_handedness", "handedness"),
        Index("idx_variants_regions", "regions", postgresql_using="gin"),
        Index("idx_variants_nmf_tags", "nmf_tags", postgresql_using="gin"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    concept_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("concepts.id", ondelete="CASCADE"),
        nullable=False,
    )
    variant_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    regions: Mapped[list[str]] = mapped_column(ARRAY(String(8)), nullable=False)
    locality: Mapped[str | None] = mapped_column(String(128), nullable=True)
    register: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        server_default=text("'padrao'"),
    )
    is_primary: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("FALSE"),
    )

    dominant_cm_start: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("handshapes.id"),
        nullable=False,
    )
    dominant_cm_end: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("handshapes.id"),
        nullable=True,
    )
    non_dom_cm_start: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("handshapes.id"),
        nullable=True,
    )
    non_dom_cm_end: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("handshapes.id"),
        nullable=True,
    )
    handedness: Mapped[str] = mapped_column(String(16), nullable=False)
    location_primary: Mapped[str] = mapped_column(String(64), nullable=False)
    movement_type: Mapped[str] = mapped_column(String(64), nullable=False)
    palm_orientation: Mapped[str] = mapped_column(String(32), nullable=False)
    nmf_tags: Mapped[list[str]] = mapped_column(
        ARRAY(Text),
        nullable=False,
        server_default=text("'{}'::text[]"),
    )

    phonology_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    hamnosys_str: Mapped[str] = mapped_column(Text, nullable=False)
    sigml_xml: Mapped[str] = mapped_column(Text, nullable=False)

    animation_url: Mapped[str] = mapped_column(Text, nullable=False)
    duration_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    mp4_preview_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    keypoints_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_origin: Mapped[str] = mapped_column(String(64), nullable=False)
    source_license: Mapped[str] = mapped_column(String(64), nullable=False)
    review_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        server_default=text("'draft'"),
    )

    concept: Mapped[Concept] = relationship(back_populates="variants")
    pose_embeddings: Mapped[list["SignPoseEmbedding"]] = relationship(
        back_populates="sign_variant",
        cascade="all, delete-orphan",
    )


class SignPoseEmbedding(Base):
    """Phase 2 reverse-search pose embeddings (versioned + mirrored)."""

    __tablename__ = "sign_pose_embeddings"
    __table_args__ = (
        UniqueConstraint(
            "sign_variant_id",
            "model_version",
            "mirrored",
            name="uq_sign_pose_embeddings_version",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sign_variant_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("sign_variants.id", ondelete="CASCADE"),
        nullable=False,
    )
    model_version: Mapped[str] = mapped_column(String(32), nullable=False)
    mirrored: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        server_default=text("FALSE"),
    )
    embedding: Mapped[list[float]] = mapped_column(Vector(256), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    sign_variant: Mapped[SignVariant] = relationship(back_populates="pose_embeddings")
