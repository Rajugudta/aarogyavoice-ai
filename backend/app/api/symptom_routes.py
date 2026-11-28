"""HTTP route for rule-based symptom extraction."""

from fastapi import APIRouter
from pydantic import BaseModel

from app.services.symptom_extractor import extract_severity, extract_symptoms

router = APIRouter(prefix="/symptoms", tags=["symptoms"])


class SymptomExtractionRequest(BaseModel):
    """Transcript submitted for symptom matching."""

    transcript: str


class SymptomExtractionResponse(BaseModel):
    """Symptoms matched from the submitted transcript."""

    symptoms: list[str]
    severity: str | None = None


@router.post("/extract", response_model=SymptomExtractionResponse)
def extract_transcript_symptoms(
    request: SymptomExtractionRequest,
) -> SymptomExtractionResponse:
    """Match configured symptom phrases against a transcript."""
    return SymptomExtractionResponse(
        symptoms=extract_symptoms(request.transcript),
        severity=extract_severity(request.transcript),
    )
