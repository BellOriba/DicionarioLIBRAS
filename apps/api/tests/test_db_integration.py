import gzip
import json
from pathlib import Path

import httpx
import pytest
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    Concept,
    ConceptLemma,
    Handshape,
    PtIrregularForm,
    SignPoseEmbedding,
    SignVariant,
)
from app.db.seed_handshapes import seed_handshapes
from app.db.seed_sample_signs import seed_sample_signs
from app.services.lexical_enrichment import ingest_ptwiktionary_stream

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_immutable_unaccent_and_portuguese_fts(db_session: AsyncSession) -> None:
    unaccented = (
        await db_session.execute(text("SELECT immutable_unaccent('Ação, Coração, Português')"))
    ).scalar_one()
    assert unaccented == "Acao, Coracao, Portugues"

    fts_match = (
        await db_session.execute(
            text(
                "SELECT to_tsvector('portuguese_unaccent', 'Coração e Ação') "
                "@@ plainto_tsquery('portuguese_unaccent', 'coracao acao')"
            )
        )
    ).scalar_one()
    assert fts_match is True


@pytest.mark.asyncio
async def test_pgvector_embedding_and_full_relational_chain(db_session: AsyncSession) -> None:
    handshape = Handshape(
        code="CM_INT_B_FLAT",
        family="dedos_estendidos",
        label_pt="Configuração B Plana",
        ref_faria_79="02",
        hamnosys_symbol="hamflathand",
        pose_json={"rightThumbMetacarpal": [0.0, 0.0, 0.0, 1.0]},
    )
    concept = Concept(
        gloss="OBRIGADO_INT_TEST",
        grammatical_cat="expressao",
        semantic_domain="cumprimentos",
        definition_pt="Expressão de agradecimento.",
    )
    db_session.add_all([handshape, concept])
    await db_session.flush()

    variant = SignVariant(
        concept_id=concept.id,
        variant_code="OBRIGADO_INT_BR_STD",
        regions=["BR"],
        register="padrao",
        is_primary=True,
        dominant_cm_start=handshape.id,
        handedness="one_hand",
        location_primary="testa",
        movement_type="retilineo",
        palm_orientation="para_corpo",
        nmf_tags=["aceno_cabeca"],
        phonology_json={"schema_version": "1.1", "gloss": "OBRIGADO_INT_TEST", "segments": []},
        hamnosys_str="hamflathand,hamforehead,hammoveo",
        sigml_xml="<sigml><hns_sign gloss='OBRIGADO_INT_TEST'/></sigml>",
        animation_url="https://cdn.example.test/obrigado.glb",
        duration_ms=1800,
        source_origin="procedural",
        source_license="MIT",
        review_status="verified_deaf",
    )
    db_session.add(variant)
    await db_session.flush()

    vec = [1.0] + [0.0] * 255
    emb = SignPoseEmbedding(
        sign_variant_id=variant.id,
        model_version="mediapipe_pose_enc_v1",
        mirrored=False,
        embedding=vec,
    )
    db_session.add(emb)
    await db_session.flush()

    dist = (
        await db_session.execute(
            select(SignPoseEmbedding.embedding.cosine_distance(vec)).where(
                SignPoseEmbedding.id == emb.id
            )
        )
    ).scalar_one()
    assert dist == pytest.approx(0.0, abs=1e-6)


@pytest.mark.asyncio
async def test_single_primary_lemma_partial_unique_index(db_session: AsyncSession) -> None:
    concept = Concept(
        gloss="AJUDAR_INT_TEST",
        grammatical_cat="verbo_direcional",
        definition_pt="Prestar auxílio a alguém.",
    )
    db_session.add(concept)
    await db_session.flush()

    db_session.add(ConceptLemma(concept_id=concept.id, lemma_pt="ajudar", is_primary=True))
    await db_session.flush()

    db_session.add(ConceptLemma(concept_id=concept.id, lemma_pt="auxiliar", is_primary=True))
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()


@pytest.mark.asyncio
async def test_check_constraints_reject_empty_regions(db_session: AsyncSession) -> None:
    handshape = Handshape(
        code="CM_INT_CHECK",
        family="punho_fechado",
        label_pt="Configuração A",
        hamnosys_symbol="hamfist",
        pose_json={},
    )
    concept = Concept(
        gloss="CHECK_INT_TEST",
        grammatical_cat="substantivo",
        definition_pt="Teste de constraint.",
    )
    db_session.add_all([handshape, concept])
    await db_session.flush()

    invalid_variant = SignVariant(
        concept_id=concept.id,
        variant_code="CHECK_INT_INVALID",
        regions=[],
        dominant_cm_start=handshape.id,
        handedness="one_hand",
        location_primary="espaco_neutro",
        movement_type="retilineo",
        palm_orientation="para_frente",
        phonology_json={},
        hamnosys_str="hamfist",
        sigml_xml="<sigml/>",
        animation_url="https://cdn.example.test/test.glb",
        duration_ms=1000,
        source_origin="procedural",
        source_license="MIT",
    )
    db_session.add(invalid_variant)
    with pytest.raises(IntegrityError):
        await db_session.flush()
    await db_session.rollback()


@pytest.mark.asyncio
async def test_handshapes_api_end_to_end(
    db_session: AsyncSession,
    api_client: httpx.AsyncClient,
) -> None:
    db_session.add_all(
        [
            Handshape(
                code="CM_INT_01_A",
                family="test_family_a",
                label_pt="Configuração A",
                ref_faria_79="01",
                hamnosys_symbol="hamfist",
                pose_json={"rightThumbMetacarpal": [0.0, 0.0, 0.0, 1.0]},
            ),
            Handshape(
                code="CM_INT_02_B",
                family="test_family_b",
                label_pt="Configuração B",
                ref_faria_79="02",
                hamnosys_symbol="hamflathand",
                pose_json={"rightThumbMetacarpal": [0.0, 0.0, 0.0, 1.0]},
            ),
        ]
    )
    await db_session.flush()

    resp_all = await api_client.get("/api/v1/handshapes")
    assert resp_all.status_code == 200
    assert resp_all.json()["total"] >= 2

    resp_filtered = await api_client.get("/api/v1/handshapes", params={"family": "test_family_a"})
    assert resp_filtered.status_code == 200
    filtered = resp_filtered.json()
    assert filtered["total"] == 1
    assert filtered["items"][0]["code"] == "CM_INT_01_A"

    resp_detail = await api_client.get("/api/v1/handshapes/CM_INT_02_B")
    assert resp_detail.status_code == 200
    assert resp_detail.json()["label_pt"] == "Configuração B"

    resp_missing = await api_client.get("/api/v1/handshapes/CM_MISSING")
    assert resp_missing.status_code == 404


@pytest.mark.asyncio
async def test_seed_79_handshapes_is_idempotent(
    db_session: AsyncSession,
    api_client: httpx.AsyncClient,
) -> None:
    first_count = await seed_handshapes(db_session)
    second_count = await seed_handshapes(db_session)

    assert first_count == 79
    assert second_count == 79

    resp = await api_client.get("/api/v1/handshapes", params={"limit": 100})
    assert resp.status_code == 200
    payload = resp.json()
    assert payload["total"] >= 79
    codes = {item["code"] for item in payload["items"]}
    assert "CM_01_A" in codes
    assert "CM_79_PINCA_DUP" in codes


@pytest.mark.asyncio
async def test_dictionary_search_polysemy_irregulars_reverse_and_minimal_pairs(
    db_session: AsyncSession,
    api_client: httpx.AsyncClient,
) -> None:
    await seed_sample_signs(db_session)

    # 1. Polysemy disambiguation: "banco" returns both senses
    resp_banco = await api_client.get("/api/v1/search", params={"q": "banco"})
    assert resp_banco.status_code == 200
    banco_glosses = {item["gloss"] for item in resp_banco.json()["items"]}
    assert {"BANCO_ASSENTO", "BANCO_FINANCEIRO"}.issubset(banco_glosses)

    # 2. Irregular Portuguese form resolution: "fui" -> "ir"
    resp_fui = await api_client.get("/api/v1/search", params={"q": "fui"})
    assert resp_fui.status_code == 200
    fui_body = resp_fui.json()
    assert "ir" in fui_body["resolved_irregular_lemmas"]
    assert any(item["gloss"] == "IR" for item in fui_body["items"])

    # 3. Unaccented synonym search: "sabado" matches "sábado"
    resp_sab = await api_client.get("/api/v1/search", params={"q": "sabado"})
    assert resp_sab.status_code == 200
    assert any(item["gloss"] == "SABADO" for item in resp_sab.json()["items"])

    # 4. Reverse phonological search: CM_11_B_PLANA + testa -> OBRIGADO
    resp_rev = await api_client.get(
        "/api/v1/search",
        params={"cm_code": "CM_11_B_PLANA", "location": "testa"},
    )
    assert resp_rev.status_code == 200
    assert any(item["variant_code"] == "OBRIGADO_BR_STD" for item in resp_rev.json()["items"])

    # 5. Exact Minimal Pairs: SABADO <-> APRENDER (location_primary: boca vs testa)
    resp_mp = await api_client.get("/api/v1/signs/SABADO_BR_STD/minimal-pairs")
    assert resp_mp.status_code == 200
    pairs = resp_mp.json()
    assert any(
        p["variant_code"] == "APRENDER_BR_STD" and p["differing_parameter"] == "location_primary"
        for p in pairs
    )

    # 6. Full sign detail includes DTD-valid SiGML and minimal pairs
    resp_detail = await api_client.get("/api/v1/signs/SABADO_BR_STD")
    assert resp_detail.status_code == 200
    detail = resp_detail.json()
    assert "<sigml>" in detail["sigml_xml"]
    assert len(detail["minimal_pairs"]) >= 1


@pytest.mark.asyncio
async def test_streaming_ptwiktionary_ingest_into_postgres(
    db_session: AsyncSession,
    tmp_path: Path,
) -> None:
    dump_path = tmp_path / "ptwiktionary_sample.jsonl.gz"
    sample_entry = {
        "lang_code": "pt",
        "word": "fazer",
        "pos": "verb",
        "synonyms": [{"word": "realizar"}],
        "forms": [
            {"form": "fazemos", "tags": ["present"]},
            {"form": "fiz", "tags": ["preterite"]},
            {"form": "fez", "tags": ["preterite"]},
            {"form": "conjugação", "tags": ["table-tags"]},
        ],
        "senses": [
            {"glosses": ["Forma obsoleta"], "tags": ["obsolete"]},
            {
                "glosses": ["Executar ou construir algo."],
                "tags": ["Brazil"],
                "synonyms": [{"word": "executar"}],
            },
        ],
    }
    with gzip.open(dump_path, "wt", encoding="utf-8") as fh:
        fh.write(json.dumps(sample_entry, ensure_ascii=False) + "\n")

    stats = await ingest_ptwiktionary_stream(db_session, dump_path)
    assert stats.lines_read == 1
    assert stats.entries_accepted == 1
    assert stats.concepts_upserted == 1

    concept = (
        await db_session.execute(select(Concept).where(Concept.gloss == "FAZER_S1"))
    ).scalar_one()
    assert concept.lexical_source == "ptwiktionary_kaikki"
    assert concept.lexical_license == "CC-BY-SA-4.0"

    irregs = set(
        (
            await db_session.execute(
                select(PtIrregularForm.inflected_form).where(PtIrregularForm.lemma_pt == "fazer")
            )
        )
        .scalars()
        .all()
    )
    assert "fiz" in irregs
    assert "fez" in irregs
    assert "fazemos" not in irregs
