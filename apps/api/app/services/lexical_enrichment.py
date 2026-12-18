"""Streaming lexical enrichment ETL for `kaikki.org/ptwiktionary` (CC-BY-SA 4.0)
and OpenWordnet-PT (CC-BY 4.0) writing directly into PostgreSQL.

Follows `docs/mvp-architecture.md` §3.1:
- Streams `.jsonl` or `.jsonl.gz` without keeping raw dumps in Git or memory.
- Discards `form-of`, `alt-of`, `obsolete`, `archaic` senses and ignores IPA/etymology.
- Parses synonyms from `sense["synonyms"]` and root `entry["synonyms"]` as `{word, sense, tags}`.
- Extracts `pt_irregular_forms` only where PostgreSQL's `portuguese_unaccent` stem differs.
"""

from __future__ import annotations

import gzip
import json
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from sqlalchemy import select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Concept, ConceptLemma, PtIrregularForm

EXCLUDED_SENSE_TAGS = frozenset(
    {"form-of", "alt-of", "obsolete", "archaic", "dated", "historical", "misspelling"}
)
EXCLUDED_FORM_TAGS = frozenset(
    {"table-tags", "inflection-template", "canonical", "class", "romanization"}
)
BR_REGION_TAGS = frozenset({"Brazil", "Brazilian", "pt-BR", "Brasil"})
PT_ONLY_TAGS = frozenset({"Portugal", "European", "pt-PT"})

POS_TO_GRAMMATICAL_CAT: dict[str, str] = {
    "noun": "substantivo",
    "name": "substantivo",
    "verb": "verbo_simples",
    "adj": "adjetivo",
    "adv": "adverbio",
    "pron": "pronome",
    "num": "numeral",
    "intj": "interjeicao",
    "conj": "conjuncao",
    "phrase": "expressao",
}


@dataclass(frozen=True)
class ParsedSense:
    gloss_code: str
    lemma_pt: str
    grammatical_cat: str
    definition_pt: str
    synonyms: list[str]
    sense_rank: int
    is_brazil_preferred: bool


@dataclass(frozen=True)
class ParsedLexicalEntry:
    lemma_pt: str
    senses: list[ParsedSense]
    candidate_forms: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class IngestStats:
    lines_read: int
    entries_accepted: int
    concepts_upserted: int
    lemmas_inserted: int
    irregular_forms_inserted: int


def _normalize_gloss_slug(word: str, sense_idx: int) -> str:
    ascii_ish = (
        word.upper()
        .replace("Ç", "C")
        .replace("Ã", "A")
        .replace("Á", "A")
        .replace("À", "A")
        .replace("Â", "A")
        .replace("É", "E")
        .replace("Ê", "E")
        .replace("Í", "I")
        .replace("Ó", "O")
        .replace("Ô", "O")
        .replace("Õ", "O")
        .replace("Ú", "U")
    )
    slug = re.sub(r"[^A-Z0-9]+", "_", ascii_ish).strip("_") or "TERMO"
    return f"{slug}_S{sense_idx}"


def _extract_synonym_words(raw_synonyms: Any, lemma_lower: str) -> list[str]:
    if not isinstance(raw_synonyms, list):
        return []
    seen: set[str] = set()
    words: list[str] = []
    for item in raw_synonyms:
        word_val: str | None = None
        if isinstance(item, dict):
            raw_w = item.get("word")
            if isinstance(raw_w, str):
                word_val = raw_w.strip()
        elif isinstance(item, str):
            word_val = item.strip()

        if not word_val:
            continue
        low = word_val.lower()
        if low == lemma_lower or low in seen or len(word_val) > 120:
            continue
        seen.add(low)
        words.append(word_val)
    return words


def parse_ptwiktionary_entry(raw: dict[str, Any]) -> ParsedLexicalEntry | None:
    """Parse one `kaikki.org/ptwiktionary` JSONL object into curated senses + candidate forms."""
    lang_code = str(raw.get("lang_code") or "").lower()
    if lang_code and lang_code != "pt":
        return None

    word = str(raw.get("word") or "").strip()
    if not word or len(word) > 120:
        return None

    pos = str(raw.get("pos") or "").lower()
    grammatical_cat = POS_TO_GRAMMATICAL_CAT.get(pos)
    if grammatical_cat is None:
        return None

    raw_senses = raw.get("senses")
    if not isinstance(raw_senses, list) or not raw_senses:
        return None

    lemma_lower = word.lower()
    root_synonyms = _extract_synonym_words(raw.get("synonyms"), lemma_lower)

    collected: list[tuple[bool, bool, str, list[str]]] = []
    for sense in raw_senses:
        if not isinstance(sense, dict):
            continue
        tags = {str(t) for t in (sense.get("tags") or []) if isinstance(t, str)}
        if tags & EXCLUDED_SENSE_TAGS:
            continue

        glosses = sense.get("glosses")
        if not isinstance(glosses, list) or not glosses:
            continue
        definition = str(glosses[0]).strip()
        if not definition:
            continue

        sense_syns = _extract_synonym_words(sense.get("synonyms"), lemma_lower)
        merged_syns = list(dict.fromkeys([*sense_syns, *root_synonyms]))

        is_br = bool(tags & BR_REGION_TAGS)
        is_pt_only = bool(tags & PT_ONLY_TAGS) and not is_br
        collected.append((is_br, is_pt_only, definition, merged_syns))

    if not collected:
        return None

    # Prioritize Brazil senses first, neutral second, Portugal-only last
    collected.sort(key=lambda item: (not item[0], item[1]))

    senses: list[ParsedSense] = []
    for idx, (is_br, _is_pt_only, definition, merged_syns) in enumerate(collected, start=1):
        senses.append(
            ParsedSense(
                gloss_code=_normalize_gloss_slug(word, idx),
                lemma_pt=word,
                grammatical_cat=grammatical_cat,
                definition_pt=definition,
                synonyms=merged_syns,
                sense_rank=idx,
                is_brazil_preferred=is_br,
            )
        )

    # Extract candidate inflected forms (stem divergence checked in PostgreSQL)
    candidate_forms: list[str] = []
    seen_forms: set[str] = {lemma_lower}
    raw_forms = raw.get("forms")
    if isinstance(raw_forms, list):
        for form_obj in raw_forms:
            if not isinstance(form_obj, dict):
                continue
            f_tags = {str(t) for t in (form_obj.get("tags") or []) if isinstance(t, str)}
            if f_tags & EXCLUDED_FORM_TAGS:
                continue
            form_str = str(form_obj.get("form") or "").strip()
            if not form_str or " " in form_str or len(form_str) > 120:
                continue
            low_f = form_str.lower()
            if low_f not in seen_forms:
                seen_forms.add(low_f)
                candidate_forms.append(form_str)

    return ParsedLexicalEntry(
        lemma_pt=word,
        senses=senses,
        candidate_forms=candidate_forms,
    )


def iter_jsonl_records(file_path: Path) -> Iterator[dict[str, Any]]:
    """Stream JSON objects line-by-line from `.jsonl` or `.jsonl.gz`."""
    opener = gzip.open if file_path.suffix == ".gz" else open
    with opener(file_path, "rt", encoding="utf-8") as handle:
        for line in handle:
            stripped = line.strip()
            if not stripped:
                continue
            obj = json.loads(stripped)
            if isinstance(obj, dict):
                yield obj


async def filter_irregular_forms_pg(
    session: AsyncSession,
    lemma_pt: str,
    candidate_forms: list[str],
) -> list[str]:
    """Use PostgreSQL's `portuguese_unaccent` stemmer to keep only true irregular forms
    where `stem(form) != stem(lemma)` (e.g., 'fui' -> 'ir', 'fiz' -> 'fazer').
    """
    if not candidate_forms:
        return []

    stmt = text(
        """
        WITH lemma_stem AS (
            SELECT to_tsvector('portuguese_unaccent', :lemma) AS vec
        )
        SELECT f.form
        FROM unnest(CAST(:forms AS text[])) AS f(form), lemma_stem
        WHERE to_tsvector('portuguese_unaccent', f.form) <> lemma_stem.vec
          AND length(to_tsvector('portuguese_unaccent', f.form)) > 0
        """
    )
    rows = (
        await session.execute(stmt, {"lemma": lemma_pt, "forms": candidate_forms})
    ).scalars().all()
    return [str(r) for r in rows]


async def ingest_ptwiktionary_stream(
    session: AsyncSession,
    file_path: Path,
    *,
    limit: int | None = None,
    dry_run: bool = False,
) -> IngestStats:
    """Stream a `ptwiktionary` JSONL/JSONL.GZ dump directly into PostgreSQL."""
    lines_read = 0
    entries_accepted = 0
    concepts_upserted = 0
    lemmas_inserted = 0
    irregular_forms_inserted = 0

    for raw in iter_jsonl_records(file_path):
        lines_read += 1
        parsed = parse_ptwiktionary_entry(raw)
        if parsed is None:
            continue

        entries_accepted += 1
        if not dry_run:
            for sense in parsed.senses:
                concept_stmt = (
                    pg_insert(Concept)
                    .values(
                        gloss=sense.gloss_code,
                        grammatical_cat=sense.grammatical_cat,
                        definition_pt=sense.definition_pt,
                        lexical_source="ptwiktionary_kaikki",
                        lexical_license="CC-BY-SA-4.0",
                    )
                    .on_conflict_do_update(
                        index_elements=[Concept.gloss],
                        set_={
                            "definition_pt": sense.definition_pt,
                            "grammatical_cat": sense.grammatical_cat,
                        },
                    )
                    .returning(Concept.id)
                )
                concept_id = int((await session.execute(concept_stmt)).scalar_one())
                concepts_upserted += 1

                existing_norm = {
                    s.strip().lower()
                    for s in (
                        await session.execute(
                            select(ConceptLemma.lemma_pt).where(
                                ConceptLemma.concept_id == concept_id
                            )
                        )
                    )
                    .scalars()
                    .all()
                }
                if sense.lemma_pt.strip().lower() not in existing_norm:
                    session.add(
                        ConceptLemma(
                            concept_id=concept_id,
                            lemma_pt=sense.lemma_pt,
                            is_primary=True,
                            sense_rank=sense.sense_rank,
                        )
                    )
                    existing_norm.add(sense.lemma_pt.strip().lower())
                    lemmas_inserted += 1

                for syn_idx, syn in enumerate(sense.synonyms, start=2):
                    if syn.strip().lower() not in existing_norm:
                        session.add(
                            ConceptLemma(
                                concept_id=concept_id,
                                lemma_pt=syn,
                                is_primary=False,
                                sense_rank=syn_idx,
                            )
                        )
                        existing_norm.add(syn.strip().lower())
                        lemmas_inserted += 1

            irregulars = await filter_irregular_forms_pg(
                session, parsed.lemma_pt, parsed.candidate_forms
            )
            if irregulars:
                irr_stmt = (
                    pg_insert(PtIrregularForm)
                    .values(
                        [
                            {"lemma_pt": parsed.lemma_pt, "inflected_form": form}
                            for form in irregulars
                        ]
                    )
                    .on_conflict_do_nothing(constraint="uq_pt_irregular_forms_pair")
                    .returning(PtIrregularForm.id)
                )
                inserted_ids = (await session.execute(irr_stmt)).scalars().all()
                irregular_forms_inserted += len(inserted_ids)
        else:
            concepts_upserted += len(parsed.senses)

        if limit is not None and entries_accepted >= limit:
            break

    if not dry_run:
        await session.flush()

    return IngestStats(
        lines_read=lines_read,
        entries_accepted=entries_accepted,
        concepts_upserted=concepts_upserted,
        lemmas_inserted=lemmas_inserted,
        irregular_forms_inserted=irregular_forms_inserted,
    )
