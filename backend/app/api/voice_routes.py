"""HTTP routes for saving and retrieving voice transcripts."""

from collections.abc import Generator
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, StringConstraints
from sqlalchemy.orm import Session

from app.database.database import SessionLocal
from app.schemas.symptom_record import SymptomRecordRead
from app.services import voice_service

router = APIRouter(prefix="/voice/transcript", tags=["voice"])
TranscriptText = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1),
]


class TranscriptCreate(BaseModel):
    """Request body for saving a patient's transcript."""

    patient_id: UUID
    transcript: TranscriptText


class TranscriptSaved(BaseModel):
    """Response returned after a transcript is saved."""

    status: str
    record_id: UUID
    extracted_symptoms: list[str]


def get_db() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for the duration of a request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DatabaseSession = Annotated[Session, Depends(get_db)]


@router.post(
    "",
    response_model=TranscriptSaved,
    status_code=status.HTTP_201_CREATED,
)
def create_transcript(
    transcript_data: TranscriptCreate,
    db: DatabaseSession,
) -> TranscriptSaved:
    """Save a transcript for a patient."""
    record = voice_service.save_transcript(
        db,
        transcript_data.patient_id,
        transcript_data.transcript,
    )
    return TranscriptSaved(
        status="saved",
        record_id=record.id,
        extracted_symptoms=record.extracted_symptoms,
    )


@router.get(
    "/{patient_id}",
    response_model=SymptomRecordRead,
)
def read_latest_transcript(
    patient_id: UUID,
    db: DatabaseSession,
) -> SymptomRecordRead:
    """Return the patient's latest transcript record."""
    return voice_service.get_latest_transcript(db, patient_id)
