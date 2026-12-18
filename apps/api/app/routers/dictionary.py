from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models import Concept, ConceptLemma, Handshape, PtIrregularForm, SignVariant
from app.db.session import get_db
from app.schemas.dictionary import (
    MinimalPairRead,
    SearchResponse,
    SignVariantDetail,
    SignVariantSummary,
)
from app.services.minimal_pairs import find_exact_minimal_pairs

router = APIRouter(prefix="/api/v1", tags=["dictionary"])


def _build_variant_summary(
    variant: SignVariant,
    cm_code_by_id: dict[int, str],
) -> SignVariantSummary:
    concept = variant.concept
    sorted_lemmas = sorted(
        concept.lemmas,
        key=lambda row: (not row.is_primary, row.sense_rank, row.lemma_pt),
    )
    primary_lemma = next((row.lemma_pt for row in sorted_lemmas if row.is_primary), None)
    if primary_lemma is None and sorted_lemmas:
        primary_lemma = sorted_lemmas[0].lemma_pt

    return SignVariantSummary(
        id=variant.id,
        variant_code=variant.variant_code,
        gloss=concept.gloss,
        primary_lemma=primary_lemma,
        lemmas=[row.lemma_pt for row in sorted_lemmas],
        grammatical_cat=concept.grammatical_cat,
        semantic_domain=concept.semantic_domain,
        definition_pt=concept.definition_pt,
        iconicity_note=concept.iconicity_note,
        cultural_note=concept.cultural_note,
        regions=variant.regions,
        locality=variant.locality,
        sign_register=variant.register,
        is_primary=variant.is_primary,
        dominant_cm_code=cm_code_by_id.get(
            variant.dominant_cm_start, str(variant.dominant_cm_start)
        ),
        handedness=variant.handedness,
        location_primary=variant.location_primary,
        movement_type=variant.movement_type,
        palm_orientation=variant.palm_orientation,
        nmf_tags=variant.nmf_tags,
        hamnosys_str=variant.hamnosys_str,
        duration_ms=variant.duration_ms,
        source_origin=variant.source_origin,
        source_license=variant.source_license,
        review_status=variant.review_status,
    )


async def _load_cm_codes(db: AsyncSession) -> dict[int, str]:
    rows = (await db.execute(select(Handshape.id, Handshape.code))).all()
    return {row[0]: row[1] for row in rows}


@router.get("/search", response_model=SearchResponse)
async def search_dictionary(
    db: Annotated[AsyncSession, Depends(get_db)],
    q: Annotated[str | None, Query(max_length=128)] = None,
    cm_code: Annotated[str | None, Query(max_length=32)] = None,
    location: Annotated[str | None, Query(max_length=64)] = None,
    movement: Annotated[str | None, Query(max_length=64)] = None,
    palm_orientation: Annotated[str | None, Query(max_length=32)] = None,
    handedness: Annotated[str | None, Query(max_length=16)] = None,
    region: Annotated[str | None, Query(max_length=8)] = None,
    nmf_tag: Annotated[str | None, Query(max_length=64)] = None,
    review_status: Annotated[str | None, Query(max_length=32)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 40,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> SearchResponse:
    stmt = (
        select(SignVariant)
        .join(SignVariant.concept)
        .options(selectinload(SignVariant.concept).selectinload(Concept.lemmas))
    )

    resolved_irregular: list[str] = []
    cleaned_q = q.strip() if q else ""

    if cleaned_q:
        # Resolve irregular Portuguese forms (e.g., "fui" -> "ir", "fiz" -> "fazer")
        irr_stmt = select(PtIrregularForm.lemma_pt).where(
            func.immutable_unaccent(func.lower(PtIrregularForm.inflected_form))
            == func.immutable_unaccent(func.lower(cleaned_q))
        )
        resolved_irregular = list((await db.execute(irr_stmt)).scalars().all())
        search_terms = [cleaned_q, *resolved_irregular]

        lemma_conditions = []
        for term in search_terms:
            norm_term = func.immutable_unaccent(func.lower(term))
            lemma_conditions.append(
                func.immutable_unaccent(func.lower(ConceptLemma.lemma_pt)).like(
                    func.concat("%", norm_term, "%")
                )
            )
            lemma_conditions.append(
                func.to_tsvector("portuguese_unaccent", ConceptLemma.lemma_pt).op("@@")(
                    func.plainto_tsquery("portuguese_unaccent", term)
                )
            )

        matching_concept_ids = (
            select(ConceptLemma.concept_id).where(or_(*lemma_conditions)).scalar_subquery()
        )

        stmt = stmt.where(
            or_(
                Concept.id.in_(matching_concept_ids),
                func.immutable_unaccent(func.lower(Concept.gloss)).like(
                    func.concat("%", func.immutable_unaccent(func.lower(cleaned_q)), "%")
                ),
                func.to_tsvector("portuguese_unaccent", Concept.definition_pt).op("@@")(
                    func.plainto_tsquery("portuguese_unaccent", cleaned_q)
                ),
            )
        )

    # Reverse phonological filters (backed by individual Postgres indexes for BitmapAnd)
    if cm_code:
        cm_id = (
            await db.execute(select(Handshape.id).where(Handshape.code == cm_code))
        ).scalar_one_or_none()
        if cm_id is None:
            return SearchResponse(
                query=cleaned_q or None,
                resolved_irregular_lemmas=resolved_irregular,
                items=[],
                total=0,
            )
        stmt = stmt.where(SignVariant.dominant_cm_start == cm_id)

    if location:
        stmt = stmt.where(SignVariant.location_primary == location)
    if movement:
        stmt = stmt.where(SignVariant.movement_type == movement)
    if palm_orientation:
        stmt = stmt.where(SignVariant.palm_orientation == palm_orientation)
    if handedness:
        stmt = stmt.where(SignVariant.handedness == handedness)
    if region:
        stmt = stmt.where(SignVariant.regions.contains([region.upper()]))
    if nmf_tag:
        stmt = stmt.where(SignVariant.nmf_tags.contains([nmf_tag]))
    if review_status:
        stmt = stmt.where(SignVariant.review_status == review_status)

    stmt = stmt.order_by(SignVariant.is_primary.desc(), Concept.gloss.asc())
    all_rows = list((await db.execute(stmt)).scalars().unique().all())
    total = len(all_rows)
    page_rows = all_rows[offset : offset + limit]

    cm_code_by_id = await _load_cm_codes(db)
    items = [_build_variant_summary(row, cm_code_by_id) for row in page_rows]

    return SearchResponse(
        query=cleaned_q or None,
        resolved_irregular_lemmas=resolved_irregular,
        items=items,
        total=total,
    )


async def _compute_minimal_pairs_for_variant(
    db: AsyncSession,
    source: SignVariant,
) -> list[MinimalPairRead]:
    stmt = select(SignVariant).options(
        selectinload(SignVariant.concept).selectinload(Concept.lemmas)
    )
    candidates = list((await db.execute(stmt)).scalars().all())
    matches = find_exact_minimal_pairs(source, candidates)  # type: ignore[arg-type]

    by_code = {c.variant_code: c for c in candidates}
    cm_code_by_id = await _load_cm_codes(db)

    out: list[MinimalPairRead] = []
    for match in matches:
        target = by_code[match.variant_code]
        primary_lemma = next(
            (lemma.lemma_pt for lemma in target.concept.lemmas if lemma.is_primary),
            target.concept.lemmas[0].lemma_pt if target.concept.lemmas else None,
        )
        src_val = match.source_value
        tgt_val = match.target_value
        if match.differing_parameter == "dominant_cm_start":
            src_val = cm_code_by_id.get(source.dominant_cm_start, src_val)
            tgt_val = cm_code_by_id.get(target.dominant_cm_start, tgt_val)

        out.append(
            MinimalPairRead(
                variant_code=target.variant_code,
                gloss=target.concept.gloss,
                primary_lemma=primary_lemma,
                differing_parameter=match.differing_parameter,
                source_value=src_val,
                target_value=tgt_val,
            )
        )
    return out


@router.get("/signs/{variant_code}", response_model=SignVariantDetail)
async def get_sign_variant_detail(
    variant_code: str,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> SignVariantDetail:
    stmt = (
        select(SignVariant)
        .where(SignVariant.variant_code == variant_code)
        .options(selectinload(SignVariant.concept).selectinload(Concept.lemmas))
    )
    variant = (await db.execute(stmt)).scalar_one_or_none()
    if variant is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sign variant '{variant_code}' not found",
        )

    cm_code_by_id = await _load_cm_codes(db)
    summary = _build_variant_summary(variant, cm_code_by_id)
    minimal_pairs = await _compute_minimal_pairs_for_variant(db, variant)

    return SignVariantDetail(
        **summary.model_dump(),
        usage_examples=variant.concept.usage_examples,
        phonology_json=variant.phonology_json,
        sigml_xml=variant.sigml_xml,
        animation_url=variant.animation_url,
        thumbnail_url=variant.thumbnail_url,
        mp4_preview_url=variant.mp4_preview_url,
        minimal_pairs=minimal_pairs,
    )


@router.get("/signs/{variant_code}/minimal-pairs", response_model=list[MinimalPairRead])
async def get_sign_minimal_pairs(
    variant_code: str,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[MinimalPairRead]:
    stmt = select(SignVariant).where(SignVariant.variant_code == variant_code)
    variant = (await db.execute(stmt)).scalar_one_or_none()
    if variant is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sign variant '{variant_code}' not found",
        )
    return await _compute_minimal_pairs_for_variant(db, variant)
