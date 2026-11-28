"""Pydantic schemas for patient data."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class PatientCreate(BaseModel):
    """Fields required to create a patient."""

    full_name: str
    age: int
    gender: str
    phone_number: str
    language: str


class PatientRead(PatientCreate):
    """Patient fields returned from persisted records."""

    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
