from typing import Literal

from pydantic import BaseModel, Field

PalmDirection = Literal[
    "hampalmu",
    "hampalmur",
    "hampalmr",
    "hampalmdr",
    "hampalmd",
    "hampalmdl",
    "hampalml",
    "hampalmul",
]


class HandshapeSpec(BaseModel):
    cm_code: str = Field(min_length=1)
    hamnosys_base: str = Field(min_length=1)
    modifiers: list[str] = Field(default_factory=list)


class HandOrientation(BaseModel):
    extended_finger_dir: str = Field(min_length=1)
    palm_dir: PalmDirection


class HandArticulation(BaseModel):
    handshape_start: HandshapeSpec
    handshape_end: HandshapeSpec | None = None
    orientation_start: HandOrientation
    orientation_end: HandOrientation | None = None
    role: Literal["active", "passive"] = "active"


class LocationSpec(BaseModel):
    body_anchor: str = Field(min_length=1)
    contact: Literal["none", "close", "touch", "brush", "grasp"] = "none"
    side: Literal["center", "ipsilateral", "contralateral"] = "center"


class MovementAtom(BaseModel):
    type: Literal[
        "straight",
        "curved",
        "circular",
        "zigzag",
        "fingerplay",
        "wrist_twist",
        "hold",
    ]
    direction: str = Field(min_length=1)
    size: Literal["small", "medium", "large"] = "medium"
    repeat: int = Field(default=1, ge=1, le=10)
    speed: Literal["slow", "normal", "fast"] = "normal"


class MovementGroup(BaseModel):
    composition: Literal["sequential", "simultaneous"] = "sequential"
    actions: list[MovementAtom] = Field(min_length=1)


class NonManualFeatures(BaseModel):
    eyebrows: Literal["neutral", "raised", "furrowed"] = "neutral"
    eyes: Literal["neutral", "wide", "squint", "closed"] = "neutral"
    eye_gaze: Literal["front", "hands", "left", "right", "up", "down"] = "front"
    cheeks: Literal["neutral", "puffed", "sucked"] = "neutral"
    shoulders: Literal["neutral", "raised", "shrug"] = "neutral"
    body_lean: Literal["neutral", "forward", "backward", "left", "right"] = "neutral"
    head_movement: Literal["none", "nod_slight", "nod", "shake", "tilt_left", "tilt_right"] = (
        "none"
    )
    mouth_gesture: str | None = None
    mouthing_pt: str | None = None
    mouthing_sampa: str | None = None


class PhonologySegment(BaseModel):
    dominant_hand: HandArticulation
    non_dominant_hand: HandArticulation | None = None
    hands_relation: Literal[
        "none", "apart", "touch", "cross", "above", "below", "behind", "inside"
    ] = "none"
    location: LocationSpec
    movement: MovementGroup
    non_manual: NonManualFeatures = Field(default_factory=NonManualFeatures)


class PhonologyDocumentV11(BaseModel):
    schema_version: Literal["1.1"] = "1.1"
    gloss: str = Field(min_length=1)
    handedness: Literal["one_hand", "two_sym", "two_asym"]
    symmetry: Literal["none", "mirror", "alternating", "parallel"] = "none"
    segments: list[PhonologySegment] = Field(min_length=1)


class SigmlConversionResponse(BaseModel):
    gloss: str
    hamnosys_str: str
    sigml_xml: str
    dtd_valid: bool
    dtd_errors: list[str]
