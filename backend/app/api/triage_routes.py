"""HTTP route for rule-based triage analysis."""

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.services.rule_engine import (
    TriageResult,
    analyze_symptoms,
    analyze_transcript,
)

router = APIRouter(prefix="/triage", tags=["triage"])


class TriageRequest(BaseModel):
    """Symptoms to evaluate against configured emergency rules."""

    symptoms: list[str] = Field(default_factory=list)
    transcript: str | None = None
    severity: str | None = Field(
        default=None,
        description=(
            "Reported severity: mild, moderate, severe, or critical. "
            "Use the severity returned by symptom extraction when available."
        ),
    )


class TriageResponse(BaseModel):
    """Result produced by the emergency rule engine."""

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


@router.post("/analyze", response_model=TriageResponse)
def analyze_triage(request: TriageRequest) -> TriageResult:
    """Analyze the complete transcript or legacy extracted symptom list."""
    if request.transcript is not None:
        return analyze_transcript(
            request.transcript,
            request.symptoms,
            request.severity,
        )
    return analyze_symptoms(request.symptoms, request.severity)
