from app.services.lexical_enrichment import parse_ptwiktionary_entry


def test_parse_filters_obsolete_and_prioritizes_brazil() -> None:
    raw = {
        "lang_code": "pt",
        "word": "ônibus",
        "pos": "noun",
        "hyphenation": ["ô", "ni", "bus"],  # must be ignored
        "sounds": [{"ipa": "/ˈo.ni.bus/"}],  # must be ignored
        "etymology_text": "Do latim omnibus",  # must be ignored
        "synonyms": [{"word": "coletivo", "tags": ["Brazil"]}],
        "senses": [
            {"glosses": ["Flexão antiga"], "tags": ["archaic"]},
            {"glosses": ["Forma alternativa"], "tags": ["form-of"]},
            {"glosses": ["Autocarro em Portugal."], "tags": ["Portugal"]},
            {
                "glosses": ["Veículo de transporte coletivo urbano."],
                "tags": ["Brazil"],
                "synonyms": [{"word": "busão", "sense": "informal"}],
            },
        ],
    }

    parsed = parse_ptwiktionary_entry(raw)
    assert parsed is not None
    assert parsed.lemma_pt == "ônibus"
    assert len(parsed.senses) == 2

    # Brazil sense must come first (sense_rank == 1)
    assert parsed.senses[0].is_brazil_preferred is True
    assert parsed.senses[0].sense_rank == 1
    assert "coletivo" in parsed.senses[0].synonyms
    assert "busão" in parsed.senses[0].synonyms
    assert parsed.senses[1].definition_pt == "Autocarro em Portugal."


def test_parse_skips_non_portuguese_entries() -> None:
    raw = {
        "lang_code": "en",
        "word": "house",
        "pos": "noun",
        "senses": [{"glosses": ["A dwelling."]}],
    }
    assert parse_ptwiktionary_entry(raw) is None
