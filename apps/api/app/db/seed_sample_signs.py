"""Idempotent seeder for initial curated LIBRAS dictionary entries (demonstrating
polysemy, synonyms, irregular PT-BR forms, minimal pairs, and DTD-valid SiGML).
"""

from __future__ import annotations

import asyncio
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Concept, ConceptLemma, Handshape, PtIrregularForm, SignVariant
from app.db.seed_handshapes import seed_handshapes
from app.db.session import AsyncSessionLocal, engine
from app.schemas.phonology import (
    HandArticulation,
    HandOrientation,
    HandshapeSpec,
    LocationSpec,
    MovementAtom,
    MovementGroup,
    NonManualFeatures,
    PalmDirection,
    PhonologyDocumentV11,
    PhonologySegment,
)
from app.services.phonology_converter import phonology_to_sigml

IRREGULAR_FORMS_SEED: list[tuple[str, str]] = [
    ("ir", "fui"),
    ("ir", "foi"),
    ("ir", "vamos"),
    ("ir", "vou"),
    ("fazer", "fiz"),
    ("fazer", "fez"),
    ("fazer", "faço"),
    ("trazer", "trouxe"),
    ("ser", "sou"),
    ("ser", "era"),
]


def _make_doc(
    *,
    gloss: str,
    handedness: str,
    symmetry: str,
    cm_code: str,
    ham_base: str,
    ext_dir: str,
    palm_dir: PalmDirection,
    body_anchor: str,
    contact: str,
    move_type: str,
    move_dir: str,
    head_movement: str = "none",
    mouthing_pt: str | None = None,
) -> PhonologyDocumentV11:
    return PhonologyDocumentV11(
        schema_version="1.1",
        gloss=gloss,
        handedness=handedness,  # type: ignore[arg-type]
        symmetry=symmetry,  # type: ignore[arg-type]
        segments=[
            PhonologySegment(
                dominant_hand=HandArticulation(
                    handshape_start=HandshapeSpec(
                        cm_code=cm_code,
                        hamnosys_base=ham_base,
                        modifiers=[],
                    ),
                    orientation_start=HandOrientation(
                        extended_finger_dir=ext_dir,
                        palm_dir=palm_dir,
                    ),
                ),
                location=LocationSpec(
                    body_anchor=body_anchor,
                    contact=contact,  # type: ignore[arg-type]
                ),
                movement=MovementGroup(
                    composition="sequential",
                    actions=[
                        MovementAtom(
                            type=move_type,  # type: ignore[arg-type]
                            direction=move_dir,
                        )
                    ],
                ),
                non_manual=NonManualFeatures(
                    head_movement=head_movement,  # type: ignore[arg-type]
                    mouthing_pt=mouthing_pt,
                ),
            )
        ],
    )


SAMPLE_ENTRIES: list[dict[str, Any]] = [
    {
        "gloss": "OBRIGADO",
        "grammatical_cat": "expressao",
        "semantic_domain": "cumprimentos",
        "definition_pt": "Expressão de gratidão ou agradecimento a alguém.",
        "usage_examples": [
            {"pt": "Muito obrigado pela ajuda.", "gloss": "OBRIGADO AJUDAR"}
        ],
        "iconicity_note": (
            "Mão parte da testa em arco suave para frente, acompanhada de leve aceno."
        ),
        "cultural_note": "Pode ser feito com uma ou duas mãos para maior ênfase de gratidão.",
        "lemmas": [("obrigado", True, 1), ("agradecer", False, 2), ("gratidão", False, 3)],
        "variant_code": "OBRIGADO_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_11_B_PLANA",
        "handedness": "one_hand",
        "location_primary": "testa",
        "movement_type": "retilineo",
        "palm_orientation": "para_corpo",
        "nmf_tags": ["aceno_cabeca"],
        "doc": _make_doc(
            gloss="OBRIGADO",
            handedness="one_hand",
            symmetry="none",
            cm_code="CM_11_B_PLANA",
            ham_base="hamflathand",
            ext_dir="hamextfingeru",
            palm_dir="hampalmd",
            body_anchor="hamforehead",
            contact="touch",
            move_type="straight",
            move_dir="hammoveo",
            head_movement="nod",
            mouthing_pt="obrigado",
        ),
        "review_status": "verified_deaf",
    },
    {
        "gloss": "SABADO",
        "grammatical_cat": "substantivo",
        "semantic_domain": "tempo",
        "definition_pt": "Sétimo dia da semana, entre sexta-feira e domingo.",
        "usage_examples": [{"pt": "No sábado vamos estudar.", "gloss": "SABADO NOS ESTUDAR"}],
        "iconicity_note": (
            "Par mínimo clássico com APRENDER e LARANJA (mesma CM e movimento, PA na boca)."
        ),
        "cultural_note": None,
        "lemmas": [("sábado", True, 1)],
        "variant_code": "SABADO_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_64_C",
        "handedness": "one_hand",
        "location_primary": "boca",
        "movement_type": "interno",
        "palm_orientation": "para_corpo",
        "nmf_tags": [],
        "doc": _make_doc(
            gloss="SABADO",
            handedness="one_hand",
            symmetry="none",
            cm_code="CM_64_C",
            ham_base="hamceeall",
            ext_dir="hamextfingeru",
            palm_dir="hampalml",
            body_anchor="hammouth",
            contact="close",
            move_type="fingerplay",
            move_dir="hamfingerplay",
            mouthing_pt="sábado",
        ),
        "review_status": "verified_deaf",
    },
    {
        "gloss": "APRENDER",
        "grammatical_cat": "verbo_simples",
        "semantic_domain": "educacao",
        "definition_pt": "Adquirir conhecimento ou habilidade por estudo ou prática.",
        "usage_examples": [{"pt": "Quero aprender LIBRAS.", "gloss": "EU QUERER APRENDER LIBRAS"}],
        "iconicity_note": "Par mínimo com SÁBADO: mesma CM (C abrindo/fechando), mas PA na testa.",
        "cultural_note": None,
        "lemmas": [("aprender", True, 1)],
        "variant_code": "APRENDER_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_64_C",
        "handedness": "one_hand",
        "location_primary": "testa",
        "movement_type": "interno",
        "palm_orientation": "para_corpo",
        "nmf_tags": [],
        "doc": _make_doc(
            gloss="APRENDER",
            handedness="one_hand",
            symmetry="none",
            cm_code="CM_64_C",
            ham_base="hamceeall",
            ext_dir="hamextfingeru",
            palm_dir="hampalml",
            body_anchor="hamforehead",
            contact="close",
            move_type="fingerplay",
            move_dir="hamfingerplay",
            mouthing_pt="aprender",
        ),
        "review_status": "verified_deaf",
    },
    {
        "gloss": "BANCO_ASSENTO",
        "grammatical_cat": "substantivo",
        "semantic_domain": "lugares",
        "definition_pt": "Assento comprido para uma ou mais pessoas em praças, parques ou salas.",
        "usage_examples": [{"pt": "Sentei no banco da praça.", "gloss": "EU SENTAR BANCO_ASSENTO"}],
        "iconicity_note": "Mãos descrevem o plano horizontal do assento.",
        "cultural_note": "Acepção distinta de BANCO_FINANCEIRO (polissemia em português).",
        "lemmas": [("banco", True, 1), ("assento", False, 2)],
        "variant_code": "BANCO_ASSENTO_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_11_B_PLANA",
        "handedness": "two_sym",
        "location_primary": "espaco_neutro",
        "movement_type": "retilineo",
        "palm_orientation": "para_baixo",
        "nmf_tags": [],
        "doc": _make_doc(
            gloss="BANCO_ASSENTO",
            handedness="two_sym",
            symmetry="mirror",
            cm_code="CM_11_B_PLANA",
            ham_base="hamflathand",
            ext_dir="hamextfingero",
            palm_dir="hampalmd",
            body_anchor="hamneutralspace",
            contact="none",
            move_type="straight",
            move_dir="hammover",
            mouthing_pt="banco",
        ),
        "review_status": "reviewed",
    },
    {
        "gloss": "BANCO_FINANCEIRO",
        "grammatical_cat": "substantivo",
        "semantic_domain": "financas",
        "definition_pt": (
            "Instituição financeira que guarda dinheiro, realiza pagamentos e empréstimos."
        ),
        "usage_examples": [
            {
                "pt": "Preciso ir ao banco pagar a conta.",
                "gloss": "EU PRECISAR IR BANCO_FINANCEIRO",
            }
        ],
        "iconicity_note": "Sinal específico para instituição bancária, distinto de assento.",
        "cultural_note": "Evite confundir na tradução PT→LIBRAS com BANCO_ASSENTO.",
        "lemmas": [("banco", True, 2), ("agência bancária", False, 3)],
        "variant_code": "BANCO_FINANCEIRO_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_26_L",
        "handedness": "one_hand",
        "location_primary": "espaco_neutro",
        "movement_type": "retilineo",
        "palm_orientation": "para_frente",
        "nmf_tags": [],
        "doc": _make_doc(
            gloss="BANCO_FINANCEIRO",
            handedness="one_hand",
            symmetry="none",
            cm_code="CM_26_L",
            ham_base="hamfinger2",
            ext_dir="hamextfingeru",
            palm_dir="hampalml",
            body_anchor="hamneutralspace",
            contact="none",
            move_type="straight",
            move_dir="hammoved",
            mouthing_pt="banco",
        ),
        "review_status": "reviewed",
    },
    {
        "gloss": "AJUDAR",
        "grammatical_cat": "verbo_direcional",
        "semantic_domain": "acoes",
        "definition_pt": "Prestar auxílio, apoio ou colaboração a outra pessoa.",
        "usage_examples": [{"pt": "Eu te ajudo com LIBRAS.", "gloss": "1S-AJUDAR-2S LIBRAS"}],
        "iconicity_note": (
            "Verbo direcional: o movimento vai do sujeito ao objeto (ex.: eu→você, você→eu)."
        ),
        "cultural_note": None,
        "lemmas": [("ajudar", True, 1), ("auxiliar", False, 2), ("apoiar", False, 3)],
        "variant_code": "AJUDAR_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_01_A",
        "handedness": "two_asym",
        "location_primary": "espaco_neutro",
        "movement_type": "retilineo",
        "palm_orientation": "para_cima",
        "nmf_tags": [],
        "doc": _make_doc(
            gloss="AJUDAR",
            handedness="two_asym",
            symmetry="none",
            cm_code="CM_01_A",
            ham_base="hamfist",
            ext_dir="hamextfingero",
            palm_dir="hampalmu",
            body_anchor="hamneutralspace",
            contact="touch",
            move_type="straight",
            move_dir="hammoveo",
            mouthing_pt="ajudar",
        ),
        "review_status": "verified_deaf",
    },
    {
        "gloss": "IR",
        "grammatical_cat": "verbo_espacial",
        "semantic_domain": "acoes",
        "definition_pt": "Deslocar-se de um lugar para outro destino.",
        "usage_examples": [{"pt": "Ontem fui à escola.", "gloss": "ONTEM EU IR ESCOLA"}],
        "iconicity_note": (
            "Indicador aponta e se desloca na direção do destino no espaço de sinalização."
        ),
        "cultural_note": None,
        "lemmas": [("ir", True, 1)],
        "variant_code": "IR_BR_STD",
        "regions": ["BR"],
        "cm_code": "CM_23_1_IND",
        "handedness": "one_hand",
        "location_primary": "espaco_neutro",
        "movement_type": "retilineo",
        "palm_orientation": "para_baixo",
        "nmf_tags": [],
        "doc": _make_doc(
            gloss="IR",
            handedness="one_hand",
            symmetry="none",
            cm_code="CM_23_1_IND",
            ham_base="hamfinger2",
            ext_dir="hamextfingero",
            palm_dir="hampalmd",
            body_anchor="hamneutralspace",
            contact="none",
            move_type="straight",
            move_dir="hammoveo",
            mouthing_pt="ir",
        ),
        "review_status": "verified_deaf",
    },
]


async def seed_sample_signs(session: AsyncSession) -> int:
    await seed_handshapes(session)

    cm_rows = (await session.execute(select(Handshape.code, Handshape.id))).all()
    cm_id_by_code = {row[0]: row[1] for row in cm_rows}

    # Upsert irregular Portuguese forms
    irr_rows = [
        {"lemma_pt": lemma, "inflected_form": form} for lemma, form in IRREGULAR_FORMS_SEED
    ]
    irr_stmt = (
        pg_insert(PtIrregularForm)
        .values(irr_rows)
        .on_conflict_do_nothing(constraint="uq_pt_irregular_forms_pair")
    )
    await session.execute(irr_stmt)

    for entry in SAMPLE_ENTRIES:
        concept_stmt = (
            pg_insert(Concept)
            .values(
                gloss=entry["gloss"],
                grammatical_cat=entry["grammatical_cat"],
                semantic_domain=entry["semantic_domain"],
                definition_pt=entry["definition_pt"],
                usage_examples=entry["usage_examples"],
                iconicity_note=entry["iconicity_note"],
                cultural_note=entry["cultural_note"],
                lexical_source="manual",
                lexical_license="CC-BY-SA-4.0",
            )
            .on_conflict_do_update(
                index_elements=[Concept.gloss],
                set_={
                    "definition_pt": entry["definition_pt"],
                    "iconicity_note": entry["iconicity_note"],
                    "cultural_note": entry["cultural_note"],
                },
            )
            .returning(Concept.id)
        )
        concept_id = int((await session.execute(concept_stmt)).scalar_one())

        existing_lemmas = set(
            (
                await session.execute(
                    select(ConceptLemma.lemma_pt).where(ConceptLemma.concept_id == concept_id)
                )
            )
            .scalars()
            .all()
        )
        for lemma_pt, is_primary, sense_rank in entry["lemmas"]:
            if lemma_pt not in existing_lemmas:
                session.add(
                    ConceptLemma(
                        concept_id=concept_id,
                        lemma_pt=lemma_pt,
                        is_primary=is_primary,
                        sense_rank=sense_rank,
                    )
                )

        conv = phonology_to_sigml(entry["doc"])
        if not conv.dtd_valid:
            raise ValueError(f"SiGML DTD error for {entry['gloss']}: {conv.dtd_errors}")

        cm_id = cm_id_by_code[entry["cm_code"]]
        variant_stmt = (
            pg_insert(SignVariant)
            .values(
                concept_id=concept_id,
                variant_code=entry["variant_code"],
                regions=entry["regions"],
                register="padrao",
                is_primary=True,
                dominant_cm_start=cm_id,
                handedness=entry["handedness"],
                location_primary=entry["location_primary"],
                movement_type=entry["movement_type"],
                palm_orientation=entry["palm_orientation"],
                nmf_tags=entry["nmf_tags"],
                phonology_json=entry["doc"].model_dump(),
                hamnosys_str=conv.hamnosys_str,
                sigml_xml=conv.sigml_xml,
                animation_url=f"https://cdn.dicionariolibras.org/anims/{entry['variant_code']}.glb",
                duration_ms=1600,
                source_origin="procedural",
                source_license="MIT",
                review_status=entry["review_status"],
            )
            .on_conflict_do_update(
                index_elements=[SignVariant.variant_code],
                set_={
                    "dominant_cm_start": cm_id,
                    "phonology_json": entry["doc"].model_dump(),
                    "hamnosys_str": conv.hamnosys_str,
                    "sigml_xml": conv.sigml_xml,
                    "review_status": entry["review_status"],
                },
            )
        )
        await session.execute(variant_stmt)

    await session.commit()
    return len(SAMPLE_ENTRIES)


async def _main() -> None:
    try:
        async with AsyncSessionLocal() as session:
            count = await seed_sample_signs(session)
            print(f"Seeded {count} curated sample signs + irregular forms into PostgreSQL.")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(_main())
