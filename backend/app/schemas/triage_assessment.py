"""Pydantic schemas for triage assessment data."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class TriageAssessmentCreate(BaseModel):
    """Fields required to create a triage assessment."""

    patient_id: UUID
    priority: str
    department: str
    explanation: str


class TriageAssessmentRead(TriageAssessmentCreate):
    """Triage assessment fields returned from persisted records."""

    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
