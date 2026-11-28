"""Database operations for voice transcript records."""

import logging
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.models.symptom_record import SymptomRecord
from app.services.symptom_extractor import (
    SymptomCatalogueError,
    extract_symptoms,
)

logger = logging.getLogger(__name__)


def save_transcript(
    db: Session,
    patient_id: UUID,
    transcript: str,
) -> SymptomRecord:
    """Save a transcript for an existing patient."""
    try:
        if db.get(Patient, patient_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Patient not found",
            )

        extracted_symptoms = extract_symptoms(transcript)
        record = SymptomRecord(
            patient_id=patient_id,
            transcript=transcript,
            extracted_symptoms=extracted_symptoms,
            duration=0.0,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        return record
    except HTTPException:
        db.rollback()
        raise
    except SymptomCatalogueError as error:
        db.rollback()
        logger.exception(
            "Cannot save transcript for patient %s: symptom catalogue unavailable",
            patient_id,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Symptom catalogue is unavailable",
        ) from error
    except Exception as error:
        db.rollback()
        logger.exception(
            "Failed to save transcript for patient %s",
            patient_id,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save transcript",
        ) from error


def get_latest_transcript(db: Session, patient_id: UUID) -> SymptomRecord:
    """Return a patient's latest transcript, or raise a 404 if unavailable."""
    if db.get(Patient, patient_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )

    statement = (
        select(SymptomRecord)
        .where(SymptomRecord.patient_id == patient_id)
        .order_by(SymptomRecord.created_at.desc(), SymptomRecord.id.desc())
        .limit(1)
    )
    record = db.scalar(statement)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transcript not found",
        )
    return record
