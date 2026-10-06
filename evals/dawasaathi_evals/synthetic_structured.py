"""Seeded synthetic structured cases built from catalogue compositions (pure).

Positives rewrite a product's own composition without changing it (component order,
mg to g, pharmacopoeia suffix noise, eq.-to for reviewed basis rules). Negatives change
exactly one attribute (strength, release, dosage form, salt form, drop or add a
component). Each case carries the composition it denotes, so a false match is judged
by an independent canonical comparison, not by the matcher.
"""

from __future__ import annotations

import copy
import json
import random
from collections.abc import Sequence
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Final

from dawasaathi_evals.config import SEED, VOCAB_DIR
from dawasaathi_evals.errors import CaseShapeError

Composition = dict[str, object]
Component = dict[str, object]

RELEASE_TEXT: Final = {
    "IR": None,
    "SR": "Sustained Release",
    "ER": "Extended Release",
    "PR": "Prolonged Release",
    "CR": "Controlled Release",
    "MR": "Modified Release",
    "DR_GR": "Gastro-resistant",
}
UNIT_TEXT: Final = {
    "mass": "mg",
    "iu": "IU",
    "units": "units",
    "percent_ww": "% w/w",
    "percent_wv": "% w/v",
    "percent_vv": "% v/v",
}
MAX_DECIMALS: Final = 12
MG_PER_G: Final = 1000
ALT_FORM: Final = {"tablet": "capsule"}
ADDED_STRENGTH: Final = {"dim": "mass", "amount": "10"}
POSITIVE_KINDS: Final = ("reorder", "unit_rescale", "suffix_noise", "eq_to_rewrite")
NEGATIVE_KINDS: Final = (
    "strength_x2",
    "release",
    "dosage_form",
    "salt_form",
    "drop_component",
    "add_component",
)


@dataclass(frozen=True)
class Case:
    """One synthetic case."""

    case_id: str
    kind: str
    positive: bool
    source_code: int
    strip: dict[str, object]
    expected: Composition


def decimal_text(value: Fraction) -> str | None:
    """Exact decimal text of a terminating fraction, or None."""
    for places in range(MAX_DECIMALS + 1):
        scaled = value * 10**places
        if scaled.denominator == 1:
            digits = str(scaled.numerator).rjust(places + 1, "0")
            return digits if places == 0 else f"{digits[:-places]}.{digits[-places:]}"
    return None


def fraction(text: str) -> Fraction:
    """Parse the catalogue's 'num/den' rational text."""
    return Fraction(text)


def dosage_phrases(vocab_dir: Path = VOCAB_DIR) -> dict[tuple[str, bool], str]:
    """First vocabulary phrase for each (form, film coated) pair."""
    entries = json.loads((vocab_dir / "dosage-forms.json").read_text(encoding="utf-8"))["entries"]
    table: dict[tuple[str, bool], str] = {}
    for e in entries:
        table.setdefault((e["form"], bool(e.get("filmCoated", False))), e["phrase"])
    return table


def basis_rules(vocab_dir: Path = VOCAB_DIR) -> set[tuple[str, str]]:
    """(molecule, salt form) pairs where a strip eq.-to equals the catalogue strength."""
    entries = json.loads((vocab_dir / "basis-equivalence.json").read_text(encoding="utf-8"))[
        "entries"
    ]
    return {(e["molecule"], e["saltForm"]) for e in entries}


def canonical(c: Composition) -> str:
    """Independent canonical text: plain JSON with components sorted by code units."""
    comps = sorted(
        json.dumps(
            [
                x["molecule"],
                x["saltForm"],
                _strength_key(x, "total"),
                _strength_key(x, "perMl"),
                x["release"],
                x["basis"],
            ]
        )
        for x in _components(c)
    )
    return json.dumps([c["dosageForm"], c["filmCoated"], comps])


def _strength_key(x: Component, slot: str) -> str | None:
    """Text key for one strength slot."""
    s = _strength(x)[slot]
    return None if s is None else f"{s['dim']}:{fraction(str(s['amount']))}"


def _components(c: Composition) -> list[Component]:
    """Typed view of the components list."""
    comps = c["components"]
    if not isinstance(comps, list):
        msg = "components must be a list"
        raise CaseShapeError(msg)
    return comps


def _strength(x: Component) -> dict[str, dict[str, object] | None]:
    """Typed view of a component's strength set."""
    value = x["strength"]
    if not isinstance(value, dict):
        msg = "strength must be an object"
        raise CaseShapeError(msg)
    return value


def _extracted(x: Component, unit_scale: str = "mg", suffix: str = "") -> dict[str, object] | None:
    """Strip component for a composition component, or None when not expressible."""
    strength = _strength(x)
    total, per_ml = strength["total"], strength["perMl"]
    s = total if total is not None else per_ml
    if s is None or (total is not None and per_ml is not None) or x["basis"] == "base_eq":
        return None
    amount = fraction(str(s["amount"]))
    unit = UNIT_TEXT[str(s["dim"])]
    if s["dim"] == "mass" and unit_scale == "g":
        amount, unit = amount / MG_PER_G, "g"
    value = decimal_text(amount)
    if value is None:
        return None
    eq_to = (
        {"molecule": f"Elemental {x['molecule']}", "strength_value": value, "strength_unit": unit}
        if x["basis"] == "elemental"
        else None
    )
    return {
        "name_as_printed": str(x["molecule"]),
        "molecule": f"{x['molecule']}{suffix}",
        "salt_form": x["saltForm"],
        "strength_value": value,
        "strength_unit": unit,
        "per_volume_value": None if per_ml is None else "1",
        "per_volume_unit": None if per_ml is None else "ml",
        "eq_to": eq_to,
        "release_as_printed": RELEASE_TEXT[str(x["release"])],
    }


def to_strip(
    c: Composition, phrases: dict[tuple[str, bool], str], unit_scale: str = "mg", suffix: str = ""
) -> dict[str, object] | None:
    """Strip extraction denoting a composition, or None when not expressible."""
    phrase = phrases.get((str(c["dosageForm"]), bool(c["filmCoated"])))
    comps = [_extracted(x, unit_scale, suffix) for x in _components(c)]
    if phrase is None or any(x is None for x in comps):
        return None
    dosage = f"{phrase} IP" if suffix else phrase
    return {
        "is_medicine_pack": True,
        "composition_printed": True,
        "brand_name": None,
        "components": comps,
        "dosage_form_as_printed": dosage,
        "release_as_printed": None,
        "pack_count": None,
        "pack_volume_ml": None,
        "printed_mrp_inr": None,
        "mrp_applies_to": "unknown",
        "unreadable_fields": [],
    }


def _mutate(
    c: Composition, kind: str, rng: random.Random, pool: Sequence[str]
) -> Composition | None:
    """One single-attribute mutation of the first component (or of the form)."""
    out = copy.deepcopy(c)
    comps = _components(out)
    first = comps[0]
    if kind == "strength_x2":
        for slot in ("total", "perMl"):
            s = _strength(first)[slot]
            if s is not None:
                s["amount"] = str(fraction(str(s["amount"])) * 2)
    elif kind == "release":
        first["release"] = "SR" if first["release"] == "IR" else "IR"
    elif kind == "dosage_form":
        alt = ALT_FORM.get(str(out["dosageForm"]), "tablet")
        if alt == out["dosageForm"]:
            return None
        out["dosageForm"], out["filmCoated"] = alt, False
    elif kind == "salt_form":
        first["saltForm"] = "hydrochloride" if first["saltForm"] is None else None
    elif kind == "drop_component":
        if len(comps) < 2:  # noqa: PLR2004 (a combination needs two components)
            return None
        comps.pop(rng.randrange(len(comps)))
    elif kind == "add_component":
        present = {str(x["molecule"]) for x in comps}
        choices = [m for m in pool if m not in present]
        if not choices:
            return None
        comps.append(
            {
                "molecule": rng.choice(choices),
                "saltForm": None,
                "strength": {"total": dict(ADDED_STRENGTH), "perMl": None},
                "release": "IR",
                "basis": "as_labelled",
            }
        )
    return out


def _positive(
    c: Composition,
    kind: str,
    rng: random.Random,
    phrases: dict[tuple[str, bool], str],
    rules: set[tuple[str, str]],
) -> dict[str, object] | None:
    """Strip for an equivalence-preserving rewrite of a composition."""
    if kind == "reorder":
        shuffled = copy.deepcopy(c)
        rng.shuffle(_components(shuffled))
        return to_strip(shuffled, phrases)
    if kind == "unit_rescale":
        return to_strip(c, phrases, unit_scale="g")
    if kind == "suffix_noise":
        return to_strip(c, phrases, suffix=" IP")
    strip = to_strip(c, phrases)
    if strip is None:
        return None
    changed = False
    extracted = strip["components"]
    if not isinstance(extracted, list):
        return None
    for x, ex in zip(_components(c), extracted, strict=True):
        if (str(x["molecule"]), str(x["saltForm"])) in rules and isinstance(ex, dict):
            ex["eq_to"] = {
                "molecule": str(x["molecule"]),
                "strength_value": ex["strength_value"],
                "strength_unit": ex["strength_unit"],
            }
            changed = True
    return strip if changed else None


def build_cases(
    products: Sequence[dict[str, object]], seed: int = SEED, vocab_dir: Path = VOCAB_DIR
) -> list[Case]:
    """Every applicable positive and negative case for every product (seeded)."""
    rng = random.Random(seed)  # noqa: S311 (reproducible sampling, not cryptography)
    phrases, rules = dosage_phrases(vocab_dir), basis_rules(vocab_dir)
    pool = sorted({str(x["molecule"]) for p in products for x in _components(p["composition"])})  # type: ignore[arg-type]
    cases: list[Case] = []
    for p in products:
        code = int(str(p["drugCode"]))
        comp: Composition = p["composition"]  # type: ignore[assignment]
        if to_strip(comp, phrases) is None:
            continue
        for kind in POSITIVE_KINDS:
            strip = _positive(comp, kind, rng, phrases, rules)
            if strip is not None:
                cases.append(Case(f"pos:{kind}:{code}", kind, True, code, strip, comp))
        for kind in NEGATIVE_KINDS:
            mutated = _mutate(comp, kind, rng, pool)
            strip = None if mutated is None else to_strip(mutated, phrases)
            if mutated is not None and strip is not None and canonical(mutated) != canonical(comp):
                cases.append(Case(f"neg:{kind}:{code}", kind, False, code, strip, mutated))
    return cases
