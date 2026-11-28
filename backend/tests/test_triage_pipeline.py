"""Regression tests for deterministic transcript triage."""

import pytest

from app.api.triage_routes import TriageRequest, TriageResponse, analyze_triage
from app.services.rule_engine import analyze_transcript
from app.services.symptom_extractor import (
    analyze_transcript as parse_transcript,
    extract_symptoms,
    normalize_kannada_medical_terms,
)


@pytest.mark.parametrize(
    ("transcript", "priority", "esi_level", "department"),
    [
        ("I have a mild headache.", "LOW", 5, "General Medicine"),
        (
            "I have a severe headache with blurred vision.",
            "URGENT",
            3,
            "Neurology",
        ),
        (
            "I have chest pain and difficulty breathing.",
            "CRITICAL",
            1,
            "Emergency Department",
        ),
        ("I was bitten by a snake.", "CRITICAL", 1, "Emergency Department"),
        (
            "I have dengue with bleeding.",
            "HIGH",
            2,
            "Emergency Department",
        ),
        ("I have a high fever.", "URGENT", 3, "General Medicine"),
        ("I may have a fracture.", "URGENT", 3, "Orthopedics"),
        (
            "I am pregnant and have bleeding.",
            "CRITICAL",
            1,
            "Emergency Department",
        ),
        ("I am having an asthma attack.", "URGENT", 3, "Pulmonology"),
        (
            "My face is drooping and my speech is slurred.",
            "CRITICAL",
            1,
            "Emergency Department",
        ),
    ],
)
def test_common_triage_scenarios(
    transcript: str,
    priority: str,
    esi_level: int,
    department: str,
) -> None:
    """Route common acuity scenarios to the expected deterministic tier."""
    result = analyze_transcript(transcript)

    assert result["priority"] == priority
    assert result["esi_level"] == esi_level
    assert result["department"] == department
    assert result["safety_notice"]
    assert result["doctor_summary"]["priority"] == priority


def test_negated_symptom_is_not_extracted_or_classified_as_red_flag() -> None:
    """Explicit symptom denials must not appear as present findings."""
    result = parse_transcript("I have no chest pain and no breathing difficulty.")
    assert "chest pain" not in result["symptoms"]
    assert "breathing difficulty" not in result["symptoms"]
    assert result["emergency_red_flags"] == []


def test_contrastive_symptom_after_negation_is_present() -> None:
    """A contrast clause resets negation scope."""
    result = parse_transcript("No chest pain, but I have difficulty breathing.")
    assert "chest pain" not in result["symptoms"]
    assert "breathing difficulty" in result["symptoms"]


def test_sentence_boundary_resets_negation_scope() -> None:
    """Negation must not carry over to an independent later sentence."""
    result = parse_transcript("No chest pain. I have breathing difficulty.")
    assert "chest pain" not in result["symptoms"]
    assert "breathing difficulty" in result["symptoms"]


def test_duration_is_structured() -> None:
    """Transcript duration phrases produce a normalized structured value."""
    result = parse_transcript("I have had a cough for 3 days.")
    assert result["duration"] == {
        "text": "3 days",
        "value": 3,
        "unit": "days",
    }


def test_full_transcript_route_preserves_legacy_response_fields() -> None:
    """The existing endpoint contract remains present for transcript requests."""
    response = analyze_triage(
        TriageRequest(transcript="I have a mild headache.")
    )
    assert response["priority"] == "LOW"
    assert response["esi_level"] == 5
    assert response["department"] == "General Medicine"
    assert "reason" in response
    assert "doctor_summary" in response


def test_explicit_transcript_severity_overrides_supplied_default() -> None:
    """Severity mentioned in the transcript is not replaced by a default."""
    result = analyze_transcript(
        "I have a mild headache.",
        severity="moderate",
    )
    assert result["severity"] == "mild"
    assert result["esi_level"] == 5


def test_multiple_severity_terms_use_highest_severity() -> None:
    """The highest non-negated severity marker is selected."""
    result = parse_transcript("Mild headache, now severe and unbearable.")
    assert result["severity"] == "critical"


@pytest.mark.parametrize(
    ("phrase", "expected"),
    [
        ("mild", "mild"),
        ("slight", "mild"),
        ("minor", "mild"),
        ("moderate", "moderate"),
        ("severe", "severe"),
        ("very severe", "severe"),
        ("intense", "severe"),
        ("high fever", "severe"),
        ("critical", "critical"),
        ("extreme", "critical"),
        ("unbearable", "critical"),
        ("worst", "critical"),
        ("excruciating", "critical"),
        ("heavy bleeding", "critical"),
    ],
)
def test_severity_keywords(phrase: str, expected: str) -> None:
    """Recognize the required severity vocabulary."""
    assert parse_transcript(f"I feel {phrase} pain.")["severity"] == expected


def test_negated_severity_is_not_reported_as_explicit() -> None:
    """A denied severity marker does not become an explicit severity."""
    result = parse_transcript("My headache is not severe.")
    assert result["severity"] is None


def test_negated_transcript_symptom_cannot_be_reintroduced_by_request_list() -> None:
    """A supplied symptom list cannot override an explicit transcript denial."""
    result = analyze_transcript(
        "I have no chest pain.",
        symptoms=["chest pain"],
    )
    assert "chest pain" not in result["extracted_symptoms"]
    assert result["esi_level"] != 1


def test_response_model_keeps_legacy_fields_and_adds_summary() -> None:
    """The expanded response validates and retains all original fields."""
    response = TriageResponse.model_validate(
        analyze_triage(
            TriageRequest(symptoms=["chest pain"]),
        )
    )
    assert response.priority
    assert response.esi_level in range(1, 6)
    assert response.department
    assert response.reason
    assert response.doctor_summary
    assert "does not replace clinical judgment" in response.safety_notice


@pytest.mark.parametrize(
    ("kannada", "english"),
    [
        ("ಕೆಮ್ಮು", "cough"),
        ("ಜ್ವರ", "fever"),
        ("ಹೆಚ್ಚು ಜ್ವರ", "high fever"),
        ("ತಲೆನೋವು", "headache"),
        ("ಮೈ ನೋವು", "body pain"),
        ("ಉಸಿರಾಟದ ತೊಂದರೆ", "difficulty breathing"),
        ("ಉಸಿರಾಡಲು ಆಗುತ್ತಿಲ್ಲ", "cannot breathe"),
        ("ಎದೆ ನೋವು", "chest pain"),
        ("ಹೊಟ್ಟೆ ನೋವು", "abdominal pain"),
        ("ವಾಂತಿ", "vomiting"),
        ("ತಲೆ ಸುತ್ತು", "dizziness"),
        ("ರಕ್ತಸ್ರಾವ", "bleeding"),
        ("ಅತಿಸಾರ", "diarrhea"),
        ("ಸುಟ್ಟ ಗಾಯ", "burn"),
        ("ಮೂಳೆ ಮುರಿದಿದೆ", "fracture"),
        ("ಹಾವು ಕಚ್ಚಿದೆ", "snake bite"),
        ("ವಿಷ ಸೇವಿಸಿದ್ದೇನೆ", "poisoning"),
    ],
)
def test_kannada_medical_synonyms_normalize(
    kannada: str,
    english: str,
) -> None:
    """Normalize each configured Kannada term before English extraction."""
    assert normalize_kannada_medical_terms(kannada) == english
    canonical_name = {
        "difficulty breathing": "breathing difficulty",
        "cannot breathe": "breathing difficulty",
    }.get(english, english)
    assert canonical_name in extract_symptoms(kannada)


def test_kannada_multi_symptom_transcript_extracts_english_names() -> None:
    """Mixed Kannada transcript extracts the matching English symptoms."""
    transcript = "ನನಗೆ ಕೆಮ್ಮು ಜ್ವರ ಇದೆ"
    assert normalize_kannada_medical_terms(transcript) == (
        "ನನಗೆ cough fever ಇದೆ"
    )
    assert extract_symptoms(transcript) == ["cough", "fever"]


def test_kannada_high_fever_stays_specific() -> None:
    """Longest Kannada phrase replacement keeps high-fever specificity."""
    assert extract_symptoms("ನನಗೆ ಹೆಚ್ಚು ಜ್ವರ ಇದೆ") == ["high fever"]
    result = analyze_transcript("ನನಗೆ ಹೆಚ್ಚು ಜ್ವರ ಇದೆ")
    assert result["severity"] == "severe"
    assert result["esi_level"] == 3


def test_english_symptom_extraction_remains_unchanged() -> None:
    """Existing English symptom detection continues to work."""
    assert extract_symptoms("I have cough and fever.") == ["cough", "fever"]
