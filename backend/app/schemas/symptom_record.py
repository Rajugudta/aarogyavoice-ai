"""Pydantic schemas for symptom record data."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SymptomRecordCreate(BaseModel):
    """Fields required to create a symptom record."""

    patient_id: UUID
    transcript: str
    extracted_symptoms: list[str] = Field(default_factory=list)
    duration: float


class SymptomRecordRead(SymptomRecordCreate):
    """Symptom record fields returned from persisted records."""

    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
