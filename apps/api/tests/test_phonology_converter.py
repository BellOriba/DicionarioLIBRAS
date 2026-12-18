from dataclasses import dataclass

import httpx
import pytest

from app.main import app
from app.schemas.phonology import (
    HandArticulation,
    HandOrientation,
    HandshapeSpec,
    LocationSpec,
    MovementAtom,
    MovementGroup,
    NonManualFeatures,
    PhonologyDocumentV11,
    PhonologySegment,
)
from app.services.minimal_pairs import find_exact_minimal_pairs
from app.services.phonology_converter import (
    phonology_to_sigml,
    sigml_to_phonology,
    validate_sigml_dtd,
)
from app.services.pt_sampa import pt_br_to_sampa


def _obrigado_doc() -> PhonologyDocumentV11:
    return PhonologyDocumentV11(
        schema_version="1.1",
        gloss="OBRIGADO",
        handedness="one_hand",
        symmetry="none",
        segments=[
            PhonologySegment(
                dominant_hand=HandArticulation(
                    handshape_start=HandshapeSpec(
                        cm_code="CM_11_B_PLANA",
                        hamnosys_base="hamflathand",
                        modifiers=[],
                    ),
                    orientation_start=HandOrientation(
                        extended_finger_dir="hamextfingeru",
                        palm_dir="hampalmd",
                    ),
                ),
                location=LocationSpec(
                    body_anchor="hamforehead",
                    contact="touch",
                    side="center",
                ),
                movement=MovementGroup(
                    composition="sequential",
                    actions=[
                        MovementAtom(
                            type="straight",
                            direction="hammoveo",
                            size="medium",
                            repeat=1,
                            speed="normal",
                        )
                    ],
                ),
                non_manual=NonManualFeatures(
                    head_movement="nod",
                    mouthing_pt="obrigado",
                    mouthing_sampa="o.b4i.ga.du",
                ),
            )
        ],
    )


def test_obrigado_converts_to_dtd_valid_sigml_without_sampa_dots() -> None:
    res = phonology_to_sigml(_obrigado_doc())

    assert res.dtd_valid is True
    assert res.dtd_errors == []
    assert "<hamflathand/>" in res.sigml_xml
    assert "<hamextfingeru/>" in res.sigml_xml
    assert "<hampalmd/>" in res.sigml_xml
    assert "<hamforehead/>" in res.sigml_xml
    assert "<hamtouch/>" in res.sigml_xml
    assert "<hammoveo/>" in res.sigml_xml
    assert '<hnm_head tag="NO"/>' in res.sigml_xml
    # JASigning viseme table strips syllable dots
    assert '<hnm_mouthpicture picture="ob4igadu"/>' in res.sigml_xml


def test_sigml_round_trip_is_deterministic() -> None:
    first = phonology_to_sigml(_obrigado_doc())
    parsed = sigml_to_phonology(first.sigml_xml)
    second = phonology_to_sigml(parsed)

    assert second.dtd_valid is True
    assert second.sigml_xml == first.sigml_xml
    assert second.hamnosys_str == first.hamnosys_str


def test_dtd_rejects_invalid_sigml_tags() -> None:
    invalid_xml = (
        '<sigml><hns_sign gloss="BROKEN">'
        "<hamnosys_manual><hamflat/><hammoveo/></hamnosys_manual>"
        "</hns_sign></sigml>"
    )
    is_valid, errors = validate_sigml_dtd(invalid_xml)
    assert is_valid is False
    assert len(errors) > 0


def test_pt_br_to_sampa_g2p() -> None:
    assert pt_br_to_sampa("obrigado") == "ob4igadu"
    assert pt_br_to_sampa("coração") == "ko4as6~w~"
    assert pt_br_to_sampa("chuva") == "Suva"
    assert pt_br_to_sampa("olho") == "oLu"
    assert pt_br_to_sampa("casa") == "kaza"


def test_exact_minimal_pairs_matches_single_parameter_difference() -> None:
    @dataclass
    class _StubVariant:
        variant_code: str
        dominant_cm_start: int
        location_primary: str
        movement_type: str
        palm_orientation: str
        handedness: str
        nmf_tags: list[str]

    sabado = _StubVariant("SABADO_BR", 1, "boca", "interno", "para_corpo", "one_hand", [])
    aprender = _StubVariant("APRENDER_BR", 1, "testa", "interno", "para_corpo", "one_hand", [])
    unrelated = _StubVariant(
        "CASA_BR", 11, "espaco_neutro", "retilineo", "para_baixo", "two_sym", []
    )

    matches = find_exact_minimal_pairs(sabado, [sabado, aprender, unrelated])
    assert len(matches) == 1
    assert matches[0].variant_code == "APRENDER_BR"
    assert matches[0].differing_parameter == "location_primary"
    assert matches[0].source_value == "boca"
    assert matches[0].target_value == "testa"


@pytest.mark.asyncio
async def test_sigml_api_convert_and_parse_endpoints() -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        convert_resp = await client.post(
            "/api/v1/sigml/convert",
            json=_obrigado_doc().model_dump(),
        )
        assert convert_resp.status_code == 200
        body = convert_resp.json()
        assert body["dtd_valid"] is True
        assert "<hamflathand/>" in body["sigml_xml"]

        parse_resp = await client.post(
            "/api/v1/sigml/parse",
            json={"sigml_xml": body["sigml_xml"]},
        )
        assert parse_resp.status_code == 200
        assert parse_resp.json()["gloss"] == "OBRIGADO"

        bad_xml = (
            "<sigml><hns_sign gloss='X'>"
            "<hamnosys_manual><hamflat/></hamnosys_manual>"
            "</hns_sign></sigml>"
        )
        bad_resp = await client.post("/api/v1/sigml/parse", json={"sigml_xml": bad_xml})
        assert bad_resp.status_code == 422
