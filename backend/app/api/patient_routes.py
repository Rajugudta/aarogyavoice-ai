"""HTTP routes for patient CRUD operations."""

from collections.abc import Generator
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.database.database import SessionLocal
from app.schemas.patient import PatientCreate, PatientRead
from app.services import patient_service

router = APIRouter(prefix="/patients", tags=["patients"])


def get_db() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for the duration of a request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[PatientRead])
def list_patients(db: DatabaseSession) -> list[PatientRead]:
    """List all patients."""
    return patient_service.get_patients(db)


@router.get("/{patient_id}", response_model=PatientRead)
def read_patient(patient_id: UUID, db: DatabaseSession) -> PatientRead:
    """Retrieve a patient by UUID."""
    return patient_service.get_patient(db, patient_id)


@router.post(
    "",
    response_model=PatientRead,
    status_code=status.HTTP_201_CREATED,
)
def create_patient(
    patient_data: PatientCreate,
    db: DatabaseSession,
) -> PatientRead:
    """Create a patient."""
    return patient_service.create_patient(db, patient_data)


@router.put("/{patient_id}", response_model=PatientRead)
def update_patient(
    patient_id: UUID,
    patient_data: PatientCreate,
    db: DatabaseSession,
) -> PatientRead:
    """Replace a patient's editable fields."""
    return patient_service.update_patient(db, patient_id, patient_data)


@router.delete(
    "/{patient_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_patient(patient_id: UUID, db: DatabaseSession) -> Response:
    """Delete a patient."""
    patient_service.delete_patient(db, patient_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
