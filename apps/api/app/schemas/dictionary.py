from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ConceptLemmaRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    lemma_pt: str
    is_primary: bool
    sense_rank: int


class MinimalPairRead(BaseModel):
    variant_code: str
    gloss: str
    primary_lemma: str | None = None
    differing_parameter: str
    source_value: str
    target_value: str


class SignVariantSummary(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: int
    variant_code: str
    gloss: str
    primary_lemma: str | None = None
    lemmas: list[str]
    grammatical_cat: str
    semantic_domain: str | None = None
    definition_pt: str
    iconicity_note: str | None = None
    cultural_note: str | None = None
    regions: list[str]
    locality: str | None = None
    sign_register: str = Field(serialization_alias="register")
    is_primary: bool
    dominant_cm_code: str
    handedness: str
    location_primary: str
    movement_type: str
    palm_orientation: str
    nmf_tags: list[str]
    hamnosys_str: str
    duration_ms: int
    source_origin: str
    source_license: str
    review_status: str


class SignVariantDetail(SignVariantSummary):
    usage_examples: list[dict[str, Any]]
    phonology_json: dict[str, Any]
    sigml_xml: str
    animation_url: str
    thumbnail_url: str | None = None
    mp4_preview_url: str | None = None
    minimal_pairs: list[MinimalPairRead]


class SearchResponse(BaseModel):
    query: str | None = None
    resolved_irregular_lemmas: list[str]
    items: list[SignVariantSummary]
    total: int
