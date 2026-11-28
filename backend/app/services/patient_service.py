"""Database operations for patient records."""

from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.schemas.patient import PatientCreate


def get_patients(db: Session) -> list[Patient]:
    """Return all patient records."""
    statement = select(Patient).order_by(Patient.created_at.desc())
    return list(db.scalars(statement).all())


def get_patient(db: Session, patient_id: UUID) -> Patient:
    """Return one patient or raise a 404 when it does not exist."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )
    return patient


def create_patient(db: Session, patient_data: PatientCreate) -> Patient:
    """Persist and return a patient record."""
    patient = Patient(**patient_data.model_dump())
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


def update_patient(
    db: Session,
    patient_id: UUID,
    patient_data: PatientCreate,
) -> Patient:
    """Replace a patient's editable fields and return the updated record."""
    patient = get_patient(db, patient_id)
    for field, value in patient_data.model_dump().items():
        setattr(patient, field, value)
    db.commit()
    db.refresh(patient)
    return patient


def delete_patient(db: Session, patient_id: UUID) -> None:
    """Delete a patient record or raise a 404 when it does not exist."""
    patient = get_patient(db, patient_id)
    db.delete(patient)
    db.commit()
