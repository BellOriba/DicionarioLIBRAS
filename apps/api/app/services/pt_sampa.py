"""Deterministic rule-based PT-BR -> SAMPA G2P converter for SiGML mouthing.

JASigning `<hnm_mouthpicture picture="..."/>` expects compact SAMPA strings
without syllable dots (e.g. `ob4igadu` rather than `o.b4i.ga.du`).
"""

from __future__ import annotations

import re

VOWELS = set("aeiouáéíóúâêôãõ")


def strip_sampa_dots(sampa: str) -> str:
    """Remove syllable dots for JASigning viseme table compatibility."""
    return sampa.replace(".", "").strip()


def pt_br_to_sampa(text: str, *, strip_dots: bool = True) -> str:
    """Convert a Brazilian Portuguese word/short phrase to SAMPA phonemes."""
    cleaned = re.sub(r"[^a-zA-ZáéíóúâêôãõçÁÉÍÓÚÂÊÔÃÕÇ\s]", "", text).strip().lower()
    if not cleaned:
        return ""

    words = cleaned.split()
    converted = [_word_to_sampa(word) for word in words]
    joined = " ".join(w for w in converted if w)
    return strip_sampa_dots(joined) if strip_dots else joined


def _word_to_sampa(word: str) -> str:
    out: list[str] = []
    i = 0
    n = len(word)

    while i < n:
        ch = word[i]
        nxt = word[i + 1] if i + 1 < n else ""
        prev = word[i - 1] if i > 0 else ""

        # Digraphs first
        pair = ch + nxt
        if pair == "ch":
            out.append("S")
            i += 2
            continue
        if pair == "lh":
            out.append("L")
            i += 2
            continue
        if pair == "nh":
            out.append("J")
            i += 2
            continue
        if pair == "rr":
            out.append("R")
            i += 2
            continue
        if pair == "ss":
            out.append("s")
            i += 2
            continue
        if pair == "qu" and nxt and i + 2 < n and word[i + 2] in "eiéêí":
            out.append("k")
            i += 2
            continue
        if pair == "gu" and nxt and i + 2 < n and word[i + 2] in "eiéêí":
            out.append("g")
            i += 2
            continue
        if pair == "ão":
            out.append("6~w~")
            i += 2
            continue
        if pair == "õe":
            out.append("o~j~")
            i += 2
            continue

        # Single characters
        if ch == "ç":
            out.append("s")
        elif ch == "c":
            out.append("s" if nxt in "eiéêí" else "k")
        elif ch == "g":
            out.append("Z" if nxt in "eiéêí" else "g")
        elif ch == "j":
            out.append("Z")
        elif ch == "x":
            out.append("S")
        elif ch == "h":
            pass  # Silent initial h in PT-BR
        elif ch == "r":
            if i == 0 or prev in "ln":
                out.append("R")
            else:
                out.append("4")
        elif ch == "s":
            if prev in VOWELS and nxt in VOWELS:
                out.append("z")
            else:
                out.append("s")
        elif ch == "q":
            out.append("k")
        elif ch in ("a", "á"):
            out.append("a")
        elif ch in ("â", "ã"):
            out.append("6~" if ch == "ã" else "6")
        elif ch == "é":
            out.append("E")
        elif ch in ("e", "ê"):
            if i == n - 1 and ch == "e":
                out.append("i")
            else:
                out.append("e")
        elif ch in ("i", "í"):
            out.append("i")
        elif ch == "ó":
            out.append("O")
        elif ch in ("o", "ô", "õ"):
            if ch == "õ":
                out.append("o~")
            elif i == n - 1 and ch == "o":
                out.append("u")
            else:
                out.append("o")
        elif ch in ("u", "ú"):
            out.append("u")
        else:
            out.append(ch)

        i += 1

    return "".join(out)
