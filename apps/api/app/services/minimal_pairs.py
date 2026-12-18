"""Exact discrete phonological distance & Minimal Pairs engine for LIBRAS.

Per `docs/mvp-architecture.md` §3, minimal pairs are defined by **exactly 1**
distinct phonological parameter (CM, PA/location, movement, palm orientation,
handedness, or NMF). Exact discrete comparison avoids ANN/HNSW false positives
and post-filtering drift.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


class PhonologicalFeatureCarrier(Protocol):
    variant_code: str
    dominant_cm_start: int
    location_primary: str
    movement_type: str
    palm_orientation: str
    handedness: str
    nmf_tags: list[str]


@dataclass(frozen=True)
class MinimalPairMatch:
    variant_code: str
    differing_parameter: str
    source_value: str
    target_value: str


def compute_differing_parameters(
    source: PhonologicalFeatureCarrier,
    candidate: PhonologicalFeatureCarrier,
) -> list[tuple[str, str, str]]:
    """Return all phonological parameters that differ between two sign variants."""
    diffs: list[tuple[str, str, str]] = []

    if source.dominant_cm_start != candidate.dominant_cm_start:
        diffs.append(
            ("dominant_cm_start", str(source.dominant_cm_start), str(candidate.dominant_cm_start))
        )
    if source.location_primary != candidate.location_primary:
        diffs.append(("location_primary", source.location_primary, candidate.location_primary))
    if source.movement_type != candidate.movement_type:
        diffs.append(("movement_type", source.movement_type, candidate.movement_type))
    if source.palm_orientation != candidate.palm_orientation:
        diffs.append(("palm_orientation", source.palm_orientation, candidate.palm_orientation))
    if source.handedness != candidate.handedness:
        diffs.append(("handedness", source.handedness, candidate.handedness))

    src_nmf = sorted(set(source.nmf_tags))
    cand_nmf = sorted(set(candidate.nmf_tags))
    if src_nmf != cand_nmf:
        diffs.append(("nmf_tags", ",".join(src_nmf) or "none", ",".join(cand_nmf) or "none"))

    return diffs


def find_exact_minimal_pairs(
    source: PhonologicalFeatureCarrier,
    candidates: list[PhonologicalFeatureCarrier],
) -> list[MinimalPairMatch]:
    """Return every candidate that differs from `source` in EXACTLY 1 parameter."""
    matches: list[MinimalPairMatch] = []
    for candidate in candidates:
        if candidate.variant_code == source.variant_code:
            continue
        diffs = compute_differing_parameters(source, candidate)
        if len(diffs) == 1:
            param, src_val, tgt_val = diffs[0]
            matches.append(
                MinimalPairMatch(
                    variant_code=candidate.variant_code,
                    differing_parameter=param,
                    source_value=src_val,
                    target_value=tgt_val,
                )
            )
    return matches
