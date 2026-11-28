"""Deterministic transcript parsing for symptoms, severity, and duration."""

import json
import logging
import re
from pathlib import Path
from typing import TypedDict

logger = logging.getLogger(__name__)


class SymptomCatalogueError(RuntimeError):
    """Raised when the symptom catalogue is unavailable or invalid."""


def _resolve_symptoms_file(module_file: Path) -> Path:
    """Resolve the catalogue from either the backend or repository root."""
    module_path = module_file.resolve()
    backend_path = module_path.parents[2] / "static_data" / "symptoms.json"
    repository_path = module_path.parents[3] / "static_data" / "symptoms.json"
    return next(
        (path for path in (backend_path, repository_path) if path.is_file()),
        backend_path,
    )


SYMPTOMS_FILE = _resolve_symptoms_file(Path(__file__))

SEVERITY_KEYWORDS = {
    "mild": ("mild", "slight", "minor"),
    "moderate": ("moderate",),
    "severe": ("severe", "very severe", "intense", "high fever"),
    "critical": (
        "critical",
        "extreme",
        "unbearable",
        "worst",
        "excruciating",
        "heavy bleeding",
    ),
}
SEVERITY_RANK = {"mild": 1, "moderate": 2, "severe": 3, "critical": 4}
NEGATION_TERMS = (
    "no",
    "not",
    "denies",
    "denied",
    "without",
    "negative for",
    "free of",
)
NEGATION_SCOPE_RESET = ("but", "however", "although", "except", "yet")

KANNADA_MEDICAL_SYNONYMS = {
    "ಹೆಚ್ಚು ಜ್ವರ": "high fever",
    "ಉಸಿರಾಟದ ತೊಂದರೆ": "difficulty breathing",
    "ಉಸಿರಾಡಲು ಆಗುತ್ತಿಲ್ಲ": "cannot breathe",
    "ಮೂಳೆ ಮುರಿದಿದೆ": "fracture",
    "ಹಾವು ಕಚ್ಚಿದೆ": "snake bite",
    "ವಿಷ ಸೇವಿಸಿದ್ದೇನೆ": "poisoning",
    "ಸುಟ್ಟ ಗಾಯ": "burn",
    "ಹೊಟ್ಟೆ ನೋವು": "abdominal pain",
    "ತಲೆನೋವು": "headache",
    "ಮೈ ನೋವು": "body pain",
    "ಎದೆ ನೋವು": "chest pain",
    "ತಲೆ ಸುತ್ತು": "dizziness",
    "ರಕ್ತಸ್ರಾವ": "bleeding",
    "ಅತಿಸಾರ": "diarrhea",
    "ಕೆಮ್ಮು": "cough",
    "ಜ್ವರ": "fever",
    "ವಾಂತಿ": "vomiting",
}

SYMPTOM_ALIASES: dict[str, tuple[str, ...]] = {
    "cardiac arrest": ("cardiac arrest", "heart stopped"),
    "heart attack": ("heart attack", "myocardial infarction"),
    "chest pain": (
        "chest pain",
        "heart pain",
        "pressure in chest",
        "chest pressure",
        "chest tightness",
    ),
    "breathing difficulty": (
        "difficulty breathing",
        "breathing difficulty",
        "breathlessness",
        "shortness of breath",
        "cannot breathe",
        "can't breathe",
        "unable to breathe",
    ),
    "stroke symptoms": (
        "stroke",
        "cannot speak",
        "can't speak",
        "slurred speech",
        "speech is slurred",
        "one-sided weakness",
        "face drooping",
        "face is drooping",
        "facial droop",
    ),
    "weakness": ("weakness",),
    "seizure": (
        "active seizure",
        "seizure",
        "convulsion",
        "convulsions",
    ),
    "unconsciousness": (
        "unconscious",
        "unconsciousness",
        "unresponsive",
        "fainted and unresponsive",
    ),
    "headache": ("headache", "head pain", "migraine", "worst headache"),
    "blurred vision": ("blurred vision", "blurry vision"),
    "double vision": ("double vision",),
    "fever": ("low fever", "fever"),
    "high fever": ("high fever", "very high fever"),
    "vomiting": ("persistent vomiting", "vomiting", "throwing up"),
    "nausea": ("nausea", "feeling nauseous"),
    "dizziness": ("dizziness",),
    "diarrhea": ("diarrhea",),
    "abdominal pain": (
        "abdominal pain",
        "stomach pain",
        "belly pain",
        "severe abdominal pain",
    ),
    "bleeding": (
        "heavy bleeding",
        "severe bleeding",
        "uncontrolled bleeding",
        "bleeding",
    ),
    "dengue": ("dengue",),
    "dengue with bleeding": (
        "dengue with bleeding",
        "dengue and bleeding",
        "dengue bleeding",
    ),
    "asthma": ("asthma attack", "severe asthma", "mild asthma", "asthma"),
    "pneumonia": ("pneumonia", "lung infection"),
    "covid": ("covid-19", "covid", "coronavirus"),
    "dehydration": ("severe dehydration", "dehydration"),
    "burn": (
        "chemical burn",
        "electrical burn",
        "severe burn",
        "moderate burn",
        "minor burn",
        "burns",
        "burn",
    ),
    "snake bite": (
        "snake bite",
        "snakebite",
        "bitten by a snake",
    ),
    "poisoning": ("poisoning", "overdose", "swallowed poison"),
    "fracture": ("suspected fracture", "fracture", "broken bone"),
    "trauma": (
        "severe trauma",
        "major injury",
        "serious accident",
        "trauma",
        "head injury",
    ),
    "pregnancy": ("pregnancy", "pregnant"),
    "pregnancy bleeding": (
        "pregnancy bleeding",
        "pregnant and bleeding",
        "bleeding during pregnancy",
    ),
    "pregnancy emergency": (
        "pregnancy emergency",
        "ectopic pregnancy",
        "severe pregnancy pain",
    ),
    "diabetes emergency": (
        "diabetes emergency",
        "diabetic emergency",
        "diabetic ketoacidosis",
        "very low blood sugar",
        "very high blood sugar",
    ),
    "confusion": ("confusion", "confused", "disoriented"),
    "allergic reaction": (
        "severe allergic reaction",
        "allergic reaction",
        "anaphylaxis",
    ),
    "common cold": ("common cold", "cold"),
    "sore throat": ("sore throat",),
    "cough": ("cough", "mild cough"),
    "rash": ("minor rash", "rash"),
    "body pain": (
        "mild body pain",
        "body pain",
        "muscle aches",
    ),
    "infection": ("mild infection", "infection"),
}

RED_FLAG_SYMPTOMS = {
    "cardiac arrest",
    "heart attack",
    "stroke symptoms",
    "seizure",
    "unconsciousness",
    "bleeding",
    "dengue with bleeding",
    "snake bite",
    "poisoning",
    "chest pain",
    "breathing difficulty",
    "pregnancy bleeding",
    "diabetes emergency",
    "high fever",
    "confusion",
    "dehydration",
    "pneumonia",
    "pregnancy emergency",
}

CONTRAST_PATTERN = re.compile(
    r"\b(?:but|however|although|except|yet)\b",
    flags=re.IGNORECASE,
)


class DurationInfo(TypedDict):
    """Structured duration extracted from a transcript."""

    text: str
    value: int | None
    unit: str | None


class TranscriptAnalysis(TypedDict):
    """Deterministic clinical features extracted from transcript text."""

    symptoms: list[str]
    severity: str | None
    severity_detected: bool
    duration: DurationInfo
    emergency_red_flags: list[str]
    symptom_count: int


def _normalize(value: str) -> str:
    """Normalize case, punctuation, and repeated whitespace for comparisons."""
    value = re.sub(r"[.!?;]+", " | ", value.casefold())
    value = re.sub(r"[^\w\s|]", " ", value)
    return re.sub(r"\s+", " ", value).strip()


def normalize_kannada_medical_terms(transcript: str) -> str:
    """Replace known Kannada medical phrases with their English equivalents."""
    normalized = transcript
    synonyms = sorted(
        KANNADA_MEDICAL_SYNONYMS.items(),
        key=lambda item: len(item[0]),
        reverse=True,
    )
    for kannada_phrase, english_term in synonyms:
        pattern = rf"(?<!\w){re.escape(kannada_phrase)}(?!\w)"
        normalized = re.sub(pattern, english_term, normalized)
    return normalized


def _load_symptoms() -> list[str]:
    """Load and validate the configured symptom catalogue."""
    try:
        with SYMPTOMS_FILE.open(encoding="utf-8") as symptoms_file:
            symptoms = json.load(symptoms_file)
    except FileNotFoundError as error:
        logger.exception("Symptom catalogue is missing: %s", SYMPTOMS_FILE)
        raise SymptomCatalogueError("Symptom catalogue file is missing") from error
    except json.JSONDecodeError as error:
        logger.exception("Symptom catalogue contains invalid JSON")
        raise SymptomCatalogueError("Symptom catalogue contains invalid JSON") from error
    except OSError as error:
        logger.exception("Unable to read symptom catalogue")
        raise SymptomCatalogueError("Unable to read symptom catalogue") from error

    if not isinstance(symptoms, list) or any(
        not isinstance(symptom, str) or not symptom.strip()
        for symptom in symptoms
    ):
        logger.error("Symptom catalogue must be a JSON array of non-empty strings")
        raise SymptomCatalogueError(
            "Symptom catalogue must be a JSON array of non-empty strings"
        )
    return symptoms


def _is_negated(text: str, start: int) -> bool:
    """Check local phrase context for explicit symptom negation."""
    prefix = text[max(0, start - 100) : start]
    prefix = prefix.rsplit("|", maxsplit=1)[-1]
    resets = list(CONTRAST_PATTERN.finditer(prefix))
    if resets:
        prefix = prefix[resets[-1].end() :]
    words = prefix.split()[-6:]
    context = " ".join(words)
    return any(
        re.search(rf"(?:^|\s){re.escape(term)}(?:\s|$)", context)
        for term in NEGATION_TERMS
    )


def _find_matches(
    transcript: str,
    entries: list[tuple[str, str]],
) -> list[tuple[int, str]]:
    """Find non-negated canonical phrases and retain transcript order."""
    normalized = _normalize(transcript)
    matches: list[tuple[int, str, int]] = []
    for canonical, phrase in entries:
        normalized_phrase = _normalize(phrase)
        if not normalized_phrase:
            continue
        pattern = rf"(?<!\w){re.escape(normalized_phrase)}(?!\w)"
        for match in re.finditer(pattern, normalized):
            if not _is_negated(normalized, match.start()):
                matches.append((match.start(), canonical, len(normalized_phrase)))

    selected: list[tuple[int, str]] = []
    seen: set[str] = set()
    occupied: list[tuple[int, int]] = []
    for start, canonical, phrase_length in sorted(
        matches,
        key=lambda item: (item[0], -item[2]),
    ):
        end = start + phrase_length
        if any(
            start < occupied_end and end > occupied_start
            for occupied_start, occupied_end in occupied
        ):
            continue
        occupied.append((start, end))
        if canonical not in seen:
            selected.append((start, canonical))
            seen.add(canonical)
    return selected


def extract_symptoms(transcript: str) -> list[str]:
    """Return unique, non-negated canonical symptoms found in the transcript."""
    catalogue = _load_symptoms()
    entries = [
        (canonical, phrase)
        for canonical, aliases in SYMPTOM_ALIASES.items()
        for phrase in aliases
    ]
    entries.extend((symptom, symptom) for symptom in catalogue)
    normalized_transcript = normalize_kannada_medical_terms(transcript)
    return [
        symptom
        for _, symptom in _find_matches(normalized_transcript, entries)
    ]


def is_symptom_negated(transcript: str, symptom: str) -> bool:
    """Return whether all occurrences of a supplied symptom are negated."""
    aliases = SYMPTOM_ALIASES.get(symptom.casefold(), (symptom,))
    normalized = _normalize(transcript)
    positions = [
        match
        for alias in aliases
        for match in re.finditer(
            rf"(?<!\w){re.escape(_normalize(alias))}(?!\w)",
            normalized,
        )
    ]
    return bool(positions) and all(
        _is_negated(normalized, match.start()) for match in positions
    )


def _extract_severity_matches(transcript: str) -> list[tuple[int, str]]:
    """Return explicit severity markers that are not negated."""
    transcript = normalize_kannada_medical_terms(transcript)
    normalized = _normalize(transcript)
    matches: list[tuple[int, str]] = []
    for severity, phrases in SEVERITY_KEYWORDS.items():
        for phrase in phrases:
            pattern = rf"(?<!\w){re.escape(_normalize(phrase))}(?!\w)"
            for match in re.finditer(pattern, normalized):
                if not _is_negated(normalized, match.start()):
                    matches.append((match.start(), severity))
    return matches


def extract_severity(transcript: str) -> str | None:
    """Return the highest explicitly stated severity in transcript text."""
    detected = [severity for _, severity in _extract_severity_matches(transcript)]
    return max(detected, key=SEVERITY_RANK.__getitem__) if detected else None


def extract_duration(transcript: str) -> DurationInfo:
    """Return the first recognized duration as a structured value."""
    transcript = normalize_kannada_medical_terms(transcript)
    normalized = _normalize(transcript)
    patterns: tuple[tuple[str, int | None, str | None], ...] = (
        (r"\bseveral weeks?\b", None, "weeks"),
        (r"\bone week\b", 1, "weeks"),
        (r"\bseveral months?\b", None, "months"),
        (r"\b(\d+)\s+weeks?\b", None, "weeks"),
        (r"\b(\d+)\s+days?\b", None, "days"),
        (r"\b(two|three)\s+days?\b", None, "days"),
        (r"\bone day\b", 1, "days"),
        (r"\byesterday\b", 1, "days"),
        (r"\btoday\b", 0, "days"),
        (r"\bjust started\b", 0, "hours"),
        (r"\bfew hours\b", 3, "hours"),
        (r"\b(\d+)\s+hours?\b", None, "hours"),
        (r"\bchronic\b", None, "chronic"),
        (r"\bmonths?\b", None, "months"),
    )
    matches: list[tuple[int, str, int | None, str | None]] = []
    for pattern, fixed_value, unit in patterns:
        match = re.search(pattern, normalized)
        if match:
            value = fixed_value
            if match.lastindex:
                token = match.group(1)
                value = (
                    int(token)
                    if token.isdigit()
                    else {"two": 2, "three": 3}.get(token)
                )
            matches.append((match.start(), match.group(0), value, unit))
    if not matches:
        return {"text": "not stated", "value": None, "unit": None}

    _, text, value, unit = min(matches, key=lambda match: match[0])
    return {"text": text, "value": value, "unit": unit}


def analyze_transcript(transcript: str) -> TranscriptAnalysis:
    """Parse symptoms, severity, duration, and recognized emergency red flags."""
    symptoms = extract_symptoms(transcript)
    severity = extract_severity(transcript)
    return {
        "symptoms": symptoms,
        "severity": severity,
        "severity_detected": severity is not None,
        "duration": extract_duration(transcript),
        "emergency_red_flags": [
            symptom for symptom in symptoms if symptom in RED_FLAG_SYMPTOMS
        ],
        "symptom_count": len(symptoms),
    }
