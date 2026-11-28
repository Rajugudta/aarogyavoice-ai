"""Deterministic triage decision support from transcript features and rules."""

import json
import logging
import re
from pathlib import Path
from typing import TypedDict

from fastapi import HTTPException, status

from app.services.symptom_extractor import (
    SEVERITY_RANK,
    TranscriptAnalysis,
    analyze_transcript as parse_transcript,
    is_symptom_negated,
)

logger = logging.getLogger(__name__)
RULES_FILE = (
    Path(__file__).resolve().parents[3]
    / "static_data"
    / "emergency_rules.json"
)

PRIORITY_BY_ESI = {
    1: "CRITICAL",
    2: "HIGH",
    3: "URGENT",
    4: "STANDARD",
    5: "LOW",
}
SAFETY_NOTICE = (
    "This system provides triage support only and does not replace "
    "clinical judgment or an in-person medical assessment."
)


class EmergencyRule(TypedDict):
    """Validated shape of a configured emergency rule."""

    conditions: list[str]
    min_severity: str
    priority: str
    esi_level: int
    department: str
    reason: str


class TriageResult(TypedDict):
    """Legacy triage fields plus transcript analysis and doctor summary."""

    priority: str
    esi_level: int
    department: str
    reason: str
    chief_complaint: str
    severity: str
    duration: dict[str, int | str | None]
    extracted_symptoms: list[str]
    emergency_red_flags: list[str]
    clinical_reasoning: str
    suggested_next_action: str
    confidence: str
    confidence_basis: str
    symptom_count: int
    doctor_summary: dict[str, object]
    safety_notice: str


class Decision(TypedDict):
    """Internal, deterministic acuity decision."""

    esi_level: int
    department: str
    reason: str
    specificity: int


def _normalize(value: str) -> str:
    """Normalize case, punctuation, and repeated whitespace for comparisons."""
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", value.casefold())).strip()


def _load_rules() -> list[EmergencyRule]:
    """Load and validate legacy static rules before using supplemental matches."""
    try:
        with RULES_FILE.open(encoding="utf-8") as rules_file:
            rules = json.load(rules_file)
    except (OSError, json.JSONDecodeError) as error:
        logger.exception("Unable to load emergency rules from %s", RULES_FILE)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Emergency rules are unavailable.",
        ) from error

    if not isinstance(rules, list):
        logger.error("Emergency rules must be a JSON array")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Emergency rules are invalid.",
        )

    validated_rules: list[EmergencyRule] = []
    for rule in rules:
        if (
            not isinstance(rule, dict)
            or not isinstance(rule.get("conditions"), list)
            or not rule["conditions"]
            or any(
                not isinstance(condition, str) or not condition.strip()
                for condition in rule["conditions"]
            )
            or not isinstance(rule.get("min_severity"), str)
            or rule["min_severity"] not in SEVERITY_RANK
            or rule.get("priority") not in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
            or not isinstance(rule.get("esi_level"), int)
            or isinstance(rule.get("esi_level"), bool)
            or rule["esi_level"] not in range(1, 6)
            or any(
                not isinstance(rule.get(field), str) or not rule[field].strip()
                for field in ("department", "reason")
            )
        ):
            logger.error("Emergency rules contain an invalid rule entry")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Emergency rules are invalid.",
            )
        validated_rules.append(
            {
                "conditions": rule["conditions"],
                "min_severity": rule["min_severity"],
                "priority": rule["priority"],
                "esi_level": rule["esi_level"],
                "department": rule["department"],
                "reason": rule["reason"],
            }
        )
    return validated_rules


def _contains(phrase: str, text: str) -> bool:
    """Check a phrase using normalized word boundaries."""
    normalized_phrase = _normalize(phrase)
    normalized_text = _normalize(text)
    return bool(
        normalized_phrase
        and re.search(
            rf"(?<!\w){re.escape(normalized_phrase)}(?!\w)",
            normalized_text,
        )
    )


def _has(symptoms: set[str], *names: str) -> bool:
    """Return whether any canonical symptom is present."""
    return any(name in symptoms for name in names)


def _decision_for(
    analysis: TranscriptAnalysis,
    transcript: str,
) -> Decision:
    """Apply ordered red-flag, acuity, and standard symptom rules."""
    symptoms = set(analysis["symptoms"])
    severity = analysis["severity"] or "moderate"
    severe_or_worse = SEVERITY_RANK[severity] >= SEVERITY_RANK["severe"]
    critical_severity = severity == "critical"

    if (
        _has(
            symptoms,
            "cardiac arrest",
            "heart attack",
            "unconsciousness",
            "seizure",
            "snake bite",
            "poisoning",
        )
        or _has(symptoms, "stroke symptoms")
        or _has(symptoms, "chest pain") and _has(symptoms, "breathing difficulty")
        or _has(symptoms, "pregnancy bleeding")
        or _has(symptoms, "pregnancy") and _has(symptoms, "bleeding")
        or _has(symptoms, "bleeding") and severe_or_worse
        or _has(symptoms, "burn") and severe_or_worse
    ):
        return {
            "esi_level": 1,
            "department": "Emergency Department",
            "reason": (
                "One or more recognized emergency red flags are present and "
                "require immediate in-person assessment."
            ),
            "specificity": 3,
        }

    if (
        _has(symptoms, "dengue")
        and _has(symptoms, "bleeding")
        or _has(symptoms, "dengue with bleeding")
        or _has(symptoms, "breathing difficulty")
        or _has(symptoms, "chest pain")
        or _has(symptoms, "fracture") and severe_or_worse
        or _has(symptoms, "dehydration") and severe_or_worse
        or _has(symptoms, "asthma")
        and severe_or_worse
        and not _contains("mild asthma", transcript)
        or _has(symptoms, "fever", "high fever")
        and _has(symptoms, "confusion")
        or _has(symptoms, "trauma") and severe_or_worse
        or _has(symptoms, "abdominal pain") and severe_or_worse
        or _has(symptoms, "allergic reaction") and severe_or_worse
    ):
        return {
            "esi_level": 2,
            "department": "Emergency Department",
            "reason": (
                "A high-risk symptom combination or severe presentation "
                "requires urgent emergency assessment."
            ),
            "specificity": 3,
        }

    if (
        _has(symptoms, "headache")
        and _has(symptoms, "blurred vision", "double vision")
        and severe_or_worse
        and not critical_severity
    ):
        return {
            "esi_level": 3,
            "department": "Neurology",
            "reason": (
                "Severe headache with a visual change warrants urgent "
                "clinical assessment."
            ),
            "specificity": 3,
        }

    if _has(symptoms, "headache") and _contains("migraine", transcript):
        return {
            "esi_level": 4,
            "department": "Neurology",
            "reason": (
                "Headache symptoms described as migraine should receive "
                "standard clinical assessment."
            ),
            "specificity": 1,
        }

    if (
        _has(symptoms, "fracture")
        or _has(symptoms, "pneumonia")
        or _has(symptoms, "high fever") and not critical_severity
        or _has(symptoms, "dengue")
        and _has(symptoms, "bleeding")
        or _has(symptoms, "vomiting")
        and _contains("persistent vomiting", transcript)
        or _has(symptoms, "burn")
        and severity == "moderate"
        or _has(symptoms, "asthma")
        and _contains("asthma attack", transcript)
    ):
        department = (
            "Orthopedics"
            if _has(symptoms, "fracture")
            else "Burn Unit"
            if _has(symptoms, "burn")
            else "Pulmonology"
            if _has(symptoms, "asthma")
            else "Infectious Disease"
            if _has(symptoms, "dengue", "pneumonia")
            else "General Medicine"
        )
        return {
            "esi_level": 3,
            "department": department,
            "reason": (
                "A recognized urgent condition should receive timely "
                "clinical evaluation."
            ),
            "specificity": 2,
        }

    if critical_severity:
        return {
            "esi_level": 1,
            "department": "Emergency Department",
            "reason": "Critical reported severity requires immediate assessment.",
            "specificity": 1,
        }
    if severe_or_worse:
        return {
            "esi_level": 2,
            "department": "Emergency Department",
            "reason": "Severe reported symptoms require urgent assessment.",
            "specificity": 1,
        }

    standard_conditions = {
        "fever",
        "high fever",
        "abdominal pain",
        "dengue",
        "asthma",
        "covid",
        "infection",
        "nausea",
        "vomiting",
    }
    if symptoms & standard_conditions:
        department = (
            "Pulmonology"
            if _has(symptoms, "asthma", "pneumonia", "breathing difficulty")
            else "Infectious Disease"
            if _has(symptoms, "dengue", "covid", "infection", "fever")
            else "General Medicine"
        )
        return {
            "esi_level": 4,
            "department": department,
            "reason": (
                "The reported symptoms have no matched emergency red flags; "
                "arrange standard clinical assessment and monitor for worsening."
            ),
            "specificity": 1,
        }

    if symptoms:
        return {
            "esi_level": 5,
            "department": "General Medicine",
            "reason": (
                "No emergency rule matched the reported symptoms; seek "
                "assessment if symptoms persist or worsen."
            ),
            "specificity": 1,
        }

    return {
        "esi_level": 4,
        "department": "General Medicine",
        "reason": (
            "No recognized symptoms were extracted; provide more detail or "
            "seek clinical advice if concerned."
        ),
        "specificity": 0,
    }


def _supplement_with_configured_rule(
    analysis: TranscriptAnalysis,
    decision: Decision,
) -> Decision:
    """Retain matching behavior from existing configured rules when useful."""
    symptoms = [_normalize(symptom) for symptom in analysis["symptoms"]]
    severity = analysis["severity"] or "moderate"
    for rule in _load_rules():
        if SEVERITY_RANK[severity] < SEVERITY_RANK[rule["min_severity"]]:
            continue
        if any(
            _contains(condition, symptom)
            for condition in rule["conditions"]
            for symptom in symptoms
        ):
            if rule["esi_level"] < decision["esi_level"]:
                return {
                    "esi_level": rule["esi_level"],
                    "department": rule["department"],
                    "reason": (
                        "A configured emergency symptom rule matched; "
                        "clinical assessment is recommended."
                    ),
                    "specificity": 2,
                }
    return decision


def _suggested_action(esi_level: int) -> str:
    """Return a safety-oriented next step based on the deterministic ESI tier."""
    actions = {
        1: "Seek emergency care now or contact local emergency services.",
        2: "Seek urgent in-person assessment now at an emergency department.",
        3: "Arrange prompt, same-day clinical assessment.",
        4: (
            "Arrange a routine clinical assessment; seek help sooner if "
            "symptoms worsen."
        ),
        5: "Self-monitor and seek routine care if symptoms persist or worsen.",
    }
    return actions[esi_level]


def _confidence(
    analysis: TranscriptAnalysis,
    specificity: int,
) -> tuple[str, str]:
    """Calculate a documented confidence label from deterministic factors."""
    symptom_points = min(analysis["symptom_count"], 2)
    severity_points = 1 if analysis["severity_detected"] else 0
    score = symptom_points + severity_points + specificity
    if score >= 5:
        return (
            "High",
            "Multiple matched symptoms and/or a specific rule matched.",
        )
    if score >= 3:
        return (
            "Medium",
            "Some symptoms or explicit severity support the selected tier.",
        )
    return (
        "Low",
        "Few transcript features matched; human review is especially important.",
    )


def analyze_transcript(
    transcript: str,
    symptoms: list[str] | None = None,
    severity: str | None = None,
) -> TriageResult:
    """Analyze the complete transcript and return triage support information."""
    analysis = parse_transcript(transcript)
    if symptoms:
        supplied_analysis = parse_transcript(" ".join(symptoms))
        supplied = [
            symptom
            for symptom in supplied_analysis["symptoms"]
            if not is_symptom_negated(transcript, symptom)
        ]
        combined = list(
            dict.fromkeys(
                [*analysis["symptoms"], *supplied]
            )
        )
        analysis["symptoms"] = combined
        analysis["symptom_count"] = len(combined)
        analysis["emergency_red_flags"] = [
            symptom
            for symptom in combined
            if symptom in {
                "cardiac arrest",
                "stroke symptoms",
                "seizure",
                "unconsciousness",
                "bleeding",
                "snake bite",
                "poisoning",
                "chest pain",
                "breathing difficulty",
                "pregnancy bleeding",
                "diabetes emergency",
            }
        ]

    effective_severity = analysis["severity"] or (
        severity.strip().casefold() if severity else None
    )
    if effective_severity is not None:
        if effective_severity not in SEVERITY_RANK:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Severity must be mild, moderate, severe, or critical.",
            )
        analysis["severity"] = effective_severity
        analysis["severity_detected"] = True
    else:
        analysis["severity"] = "moderate"

    decision = _decision_for(analysis, transcript)
    if decision["specificity"] == 0:
        decision = _supplement_with_configured_rule(analysis, decision)

    priority = PRIORITY_BY_ESI[decision["esi_level"]]
    confidence, confidence_basis = _confidence(analysis, decision["specificity"])
    chief_complaint = (
        ", ".join(analysis["symptoms"][:3])
        if analysis["symptoms"]
        else "No recognized symptoms"
    )
    action = _suggested_action(decision["esi_level"])
    reasoning = (
        f"{decision['reason']} Severity: {analysis['severity']}. "
        f"Duration: {analysis['duration']['text']}."
    )
    doctor_summary: dict[str, object] = {
        "chief_complaint": chief_complaint,
        "severity": analysis["severity"],
        "duration": analysis["duration"],
        "extracted_symptoms": analysis["symptoms"],
        "emergency_red_flags": analysis["emergency_red_flags"],
        "clinical_reasoning": reasoning,
        "recommended_department": decision["department"],
        "esi_level": decision["esi_level"],
        "priority": priority,
        "suggested_next_action": action,
    }
    return {
        "priority": priority,
        "esi_level": decision["esi_level"],
        "department": decision["department"],
        "reason": decision["reason"],
        "chief_complaint": chief_complaint,
        "severity": analysis["severity"],
        "duration": analysis["duration"],
        "extracted_symptoms": analysis["symptoms"],
        "emergency_red_flags": analysis["emergency_red_flags"],
        "clinical_reasoning": reasoning,
        "suggested_next_action": action,
        "confidence": confidence,
        "confidence_basis": confidence_basis,
        "symptom_count": analysis["symptom_count"],
        "doctor_summary": doctor_summary,
        "safety_notice": SAFETY_NOTICE,
    }


def analyze_symptoms(
    symptoms: list[str],
    severity: str | None = None,
) -> TriageResult:
    """Maintain the existing symptoms-only service interface."""
    return analyze_transcript(
        transcript=" ".join(symptoms),
        symptoms=symptoms,
        severity=severity,
    )
