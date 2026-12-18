"""Deterministic bidirectional converter:
Phonological JSON v1.1 <-> HamNoSys / SiGML (XML validated against sigml.dtd).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from lxml import etree  # type: ignore[import-untyped]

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
from app.services.pt_sampa import pt_br_to_sampa, strip_sampa_dots

DTD_PATH = Path(__file__).resolve().parents[1] / "data" / "sigml.dtd"

SYMMETRY_TO_TAG: dict[str, str] = {
    "mirror": "hamsymmlr",
    "parallel": "hamsymmpar",
    "alternating": "hamalternatingmotion",
}
TAG_TO_SYMMETRY: dict[str, str] = {v: k for k, v in SYMMETRY_TO_TAG.items()}

CONTACT_TO_TAG: dict[str, str] = {
    "close": "hamclose",
    "touch": "hamtouch",
    "brush": "hambrush",
    "grasp": "hamgrasp",
}
TAG_TO_CONTACT: dict[str, str] = {v: k for k, v in CONTACT_TO_TAG.items()}

EYEBROWS_TO_TAG: dict[str, str] = {"raised": "RB", "furrowed": "FU"}
EYES_TO_TAG: dict[str, str] = {"wide": "WB", "squint": "SB", "closed": "CB"}
GAZE_TO_TAG: dict[str, str] = {
    "hands": "HD",
    "left": "LE",
    "right": "RI",
    "up": "UP",
    "down": "DN",
}
SHOULDERS_TO_TAG: dict[str, str] = {"raised": "UB", "shrug": "SB"}
BODY_TO_TAG: dict[str, str] = {
    "forward": "TF",
    "backward": "TB",
    "left": "TL",
    "right": "TR",
}
HEAD_TO_TAG: dict[str, str] = {
    "nod_slight": "NF",
    "nod": "NO",
    "shake": "SH",
    "tilt_left": "TL",
    "tilt_right": "TR",
}

TAG_TO_EYEBROWS = {v: k for k, v in EYEBROWS_TO_TAG.items()}
TAG_TO_EYES = {v: k for k, v in EYES_TO_TAG.items()}
TAG_TO_GAZE = {v: k for k, v in GAZE_TO_TAG.items()}
TAG_TO_SHOULDERS = {v: k for k, v in SHOULDERS_TO_TAG.items()}
TAG_TO_BODY = {v: k for k, v in BODY_TO_TAG.items()}
TAG_TO_HEAD = {v: k for k, v in HEAD_TO_TAG.items()}

HANDSHAPE_BASES = {
    "hamfist",
    "hamflathand",
    "hamfinger2",
    "hamfinger23",
    "hamfinger23spread",
    "hamfinger2345",
    "hampinch12",
    "hampinchall",
    "hampinch12open",
    "hamcee12",
    "hamceeall",
    "hamceeopen",
}

HANDSHAPE_MODIFIERS = {
    "hamthumboutmod",
    "hamthumbacrossmod",
    "hamthumbopenmod",
    "hamfingerstraightmod",
    "hamfingerbendmod",
    "hamfingerhookmod",
    "hamfingercurvedmod",
    "hamfingercrossmod",
    "hamdoublebent",
    "hamdoublehooked",
    "hamindexfinger",
    "hammiddlefinger",
    "hamringfinger",
    "hampinky",
}

LOCATION_ANCHORS = {
    "hamhead",
    "hamheadtop",
    "hamforehead",
    "hameyebrows",
    "hameyes",
    "hamnose",
    "hamcheek",
    "hamear",
    "hammouth",
    "hamchin",
    "hamunderchin",
    "hamneck",
    "hamshoulders",
    "hamshouldertop",
    "hamchest",
    "hamstomach",
    "hamneutralspace",
}


@dataclass(frozen=True)
class ConversionResult:
    gloss: str
    hamnosys_str: str
    sigml_xml: str
    dtd_valid: bool
    dtd_errors: list[str]


@lru_cache(maxsize=1)
def _load_dtd() -> etree.DTD:
    return etree.DTD(str(DTD_PATH))


def validate_sigml_dtd(sigml_xml: str) -> tuple[bool, list[str]]:
    """Validate a SiGML XML document against the local JASigning `sigml.dtd`."""
    try:
        root = etree.fromstring(sigml_xml.encode("utf-8"))
    except etree.XMLSyntaxError as exc:
        return False, [str(exc)]

    dtd = _load_dtd()
    is_valid = bool(dtd.validate(root))
    errors = [str(err) for err in dtd.error_log] if not is_valid else []
    return is_valid, errors


def _emit_hand(hand: HandArticulation) -> list[str]:
    tags: list[str] = [hand.handshape_start.hamnosys_base, *hand.handshape_start.modifiers]
    tags.append(hand.orientation_start.extended_finger_dir)
    tags.append(hand.orientation_start.palm_dir)
    return tags


def _emit_movement_atom(atom: MovementAtom) -> list[str]:
    tags: list[str] = [atom.direction]
    if atom.size == "small":
        tags.append("hamsmallmod")
    elif atom.size == "large":
        tags.append("hamlargemod")
    if atom.speed == "fast":
        tags.append("hamfast")
    elif atom.speed == "slow":
        tags.append("hamslow")
    if atom.repeat == 2:
        tags.append("hamrepeatfromstart")
    elif atom.repeat > 2:
        tags.append("hamrepeatfromstartseveral")
    return tags


def _emit_non_manual(nmf: NonManualFeatures, parent: etree._Element) -> None:
    if nmf.shoulders in SHOULDERS_TO_TAG:
        etree.SubElement(parent, "hnm_shoulder", tag=SHOULDERS_TO_TAG[nmf.shoulders])
    if nmf.body_lean in BODY_TO_TAG:
        etree.SubElement(parent, "hnm_body", tag=BODY_TO_TAG[nmf.body_lean])
    if nmf.head_movement in HEAD_TO_TAG:
        etree.SubElement(parent, "hnm_head", tag=HEAD_TO_TAG[nmf.head_movement])
    if nmf.eye_gaze in GAZE_TO_TAG:
        etree.SubElement(parent, "hnm_eyegaze", tag=GAZE_TO_TAG[nmf.eye_gaze])
    if nmf.eyebrows in EYEBROWS_TO_TAG:
        etree.SubElement(parent, "hnm_eyebrows", tag=EYEBROWS_TO_TAG[nmf.eyebrows])
    if nmf.eyes in EYES_TO_TAG:
        etree.SubElement(parent, "hnm_eyelids", tag=EYES_TO_TAG[nmf.eyes])
    if nmf.mouth_gesture:
        etree.SubElement(parent, "hnm_mouthgesture", tag=nmf.mouth_gesture)

    sampa_raw = nmf.mouthing_sampa
    if not sampa_raw and nmf.mouthing_pt:
        sampa_raw = pt_br_to_sampa(nmf.mouthing_pt, strip_dots=True)
    if sampa_raw:
        compact = strip_sampa_dots(sampa_raw)
        if compact:
            etree.SubElement(parent, "hnm_mouthpicture", picture=compact)


def phonology_to_sigml(doc: PhonologyDocumentV11) -> ConversionResult:
    """Deterministically convert Phonology JSON v1.1 -> HamNoSys + DTD-validated SiGML."""
    sigml_el = etree.Element("sigml")
    sign_el = etree.SubElement(sigml_el, "hns_sign", gloss=doc.gloss)

    # Non-manual block (aggregated from first segment with active NMFs)
    nmf_el = etree.Element("hamnosys_nonmanual")
    for seg in doc.segments:
        _emit_non_manual(seg.non_manual, nmf_el)
    if len(nmf_el) > 0:
        sign_el.append(nmf_el)

    # Manual block
    manual_tags: list[str] = []
    if doc.symmetry in SYMMETRY_TO_TAG:
        manual_tags.append(SYMMETRY_TO_TAG[doc.symmetry])

    for idx, seg in enumerate(doc.segments):
        if idx > 0:
            manual_tags.append("hamplus")

        if seg.non_dominant_hand is not None:
            manual_tags.append("hamparbegin")
            manual_tags.extend(_emit_hand(seg.dominant_hand))
            manual_tags.append("hamplus")
            manual_tags.extend(_emit_hand(seg.non_dominant_hand))
            manual_tags.append("hamparend")
        else:
            manual_tags.extend(_emit_hand(seg.dominant_hand))

        manual_tags.append(seg.location.body_anchor)
        if seg.location.contact in CONTACT_TO_TAG:
            manual_tags.append(CONTACT_TO_TAG[seg.location.contact])

        if seg.movement.composition == "simultaneous" and len(seg.movement.actions) > 1:
            manual_tags.append("hamparbegin")
            for act_idx, atom in enumerate(seg.movement.actions):
                if act_idx > 0:
                    manual_tags.append("hamplus")
                manual_tags.extend(_emit_movement_atom(atom))
            manual_tags.append("hamparend")
        else:
            for atom in seg.movement.actions:
                manual_tags.extend(_emit_movement_atom(atom))

    manual_el = etree.SubElement(sign_el, "hamnosys_manual")
    for tag in manual_tags:
        etree.SubElement(manual_el, tag)

    xml_bytes: bytes = etree.tostring(sigml_el, pretty_print=True, encoding="utf-8")
    sigml_xml = xml_bytes.decode("utf-8").strip()
    hamnosys_str = ",".join(manual_tags)
    dtd_valid, dtd_errors = validate_sigml_dtd(sigml_xml)

    return ConversionResult(
        gloss=doc.gloss,
        hamnosys_str=hamnosys_str,
        sigml_xml=sigml_xml,
        dtd_valid=dtd_valid,
        dtd_errors=dtd_errors,
    )


def sigml_to_phonology(sigml_xml: str) -> PhonologyDocumentV11:
    """Deterministic reverse parser: SiGML XML -> Phonological JSON v1.1."""
    root = etree.fromstring(sigml_xml.encode("utf-8"))
    sign_el = root.find("hns_sign")
    if sign_el is None:
        raise ValueError("SiGML document does not contain <hns_sign>")

    gloss = str(sign_el.get("gloss") or "UNKNOWN")

    # Parse non-manual features
    nmf_data: dict[str, object] = {}
    nmf_el = sign_el.find("hamnosys_nonmanual")
    if nmf_el is not None:
        for child in nmf_el:
            tag_val = child.get("tag")
            if child.tag == "hnm_shoulder" and tag_val in TAG_TO_SHOULDERS:
                nmf_data["shoulders"] = TAG_TO_SHOULDERS[tag_val]
            elif child.tag == "hnm_body" and tag_val in TAG_TO_BODY:
                nmf_data["body_lean"] = TAG_TO_BODY[tag_val]
            elif child.tag == "hnm_head" and tag_val in TAG_TO_HEAD:
                nmf_data["head_movement"] = TAG_TO_HEAD[tag_val]
            elif child.tag == "hnm_eyegaze" and tag_val in TAG_TO_GAZE:
                nmf_data["eye_gaze"] = TAG_TO_GAZE[tag_val]
            elif child.tag == "hnm_eyebrows" and tag_val in TAG_TO_EYEBROWS:
                nmf_data["eyebrows"] = TAG_TO_EYEBROWS[tag_val]
            elif child.tag == "hnm_eyelids" and tag_val in TAG_TO_EYES:
                nmf_data["eyes"] = TAG_TO_EYES[tag_val]
            elif child.tag == "hnm_mouthgesture" and tag_val:
                nmf_data["mouth_gesture"] = tag_val
            elif child.tag == "hnm_mouthpicture":
                pic = child.get("picture")
                if pic:
                    nmf_data["mouthing_sampa"] = strip_sampa_dots(pic)

    manual_el = sign_el.find("hamnosys_manual")
    if manual_el is None:
        raise ValueError("SiGML <hns_sign> does not contain <hamnosys_manual>")

    tags = [str(child.tag) for child in manual_el]

    symmetry = "none"
    if tags and tags[0] in TAG_TO_SYMMETRY:
        symmetry = TAG_TO_SYMMETRY[tags.pop(0)]

    handshape_base = "hamflathand"
    modifiers: list[str] = []
    ext_finger = "hamextfingeru"
    palm_dir: PalmDirection = "hampalmd"
    body_anchor = "hamneutralspace"
    contact = "none"
    movements: list[MovementAtom] = []

    i = 0
    while i < len(tags):
        tag = tags[i]
        if tag in HANDSHAPE_BASES:
            handshape_base = tag
        elif tag in HANDSHAPE_MODIFIERS:
            modifiers.append(tag)
        elif tag.startswith("hamextfinger"):
            ext_finger = tag
        elif tag.startswith("hampalm"):
            palm_dir = tag  # type: ignore[assignment]
        elif tag in LOCATION_ANCHORS:
            body_anchor = tag
        elif tag in TAG_TO_CONTACT:
            contact = TAG_TO_CONTACT[tag]
        elif tag.startswith(("hammove", "hamarc", "hamcircle", "hamzigzag", "hamfingerplay")):
            size: str = "medium"
            speed: str = "normal"
            repeat = 1
            while i + 1 < len(tags) and tags[i + 1] in {
                "hamsmallmod",
                "hamlargemod",
                "hamfast",
                "hamslow",
                "hamrepeatfromstart",
                "hamrepeatfromstartseveral",
            }:
                i += 1
                mod = tags[i]
                if mod == "hamsmallmod":
                    size = "small"
                elif mod == "hamlargemod":
                    size = "large"
                elif mod == "hamfast":
                    speed = "fast"
                elif mod == "hamslow":
                    speed = "slow"
                elif mod == "hamrepeatfromstart":
                    repeat = 2
                elif mod == "hamrepeatfromstartseveral":
                    repeat = 3

            m_type = "straight"
            if tag.startswith("hamarc"):
                m_type = "curved"
            elif tag.startswith("hamcircle"):
                m_type = "circular"
            elif tag == "hamzigzag":
                m_type = "zigzag"
            elif tag == "hamfingerplay":
                m_type = "fingerplay"

            movements.append(
                MovementAtom(
                    type=m_type,  # type: ignore[arg-type]
                    direction=tag,
                    size=size,  # type: ignore[arg-type]
                    repeat=repeat,
                    speed=speed,  # type: ignore[arg-type]
                )
            )
        i += 1

    if not movements:
        movements.append(MovementAtom(type="hold", direction="hammoveo"))

    handedness = "two_sym" if symmetry != "none" else "one_hand"

    segment = PhonologySegment(
        dominant_hand=HandArticulation(
            handshape_start=HandshapeSpec(
                cm_code=handshape_base.upper(),
                hamnosys_base=handshape_base,
                modifiers=modifiers,
            ),
            orientation_start=HandOrientation(
                extended_finger_dir=ext_finger,
                palm_dir=palm_dir,
            ),
        ),
        location=LocationSpec(
            body_anchor=body_anchor,
            contact=contact,  # type: ignore[arg-type]
        ),
        movement=MovementGroup(composition="sequential", actions=movements),
        non_manual=NonManualFeatures.model_validate(nmf_data),
    )

    return PhonologyDocumentV11(
        schema_version="1.1",
        gloss=gloss,
        handedness=handedness,  # type: ignore[arg-type]
        symmetry=symmetry,  # type: ignore[arg-type]
        segments=[segment],
    )
