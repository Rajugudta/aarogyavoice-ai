"""SQLAlchemy model for symptom records."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import DateTime, Float, ForeignKey, JSON, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.database import Base

if TYPE_CHECKING:
    from app.models.patient import Patient


class SymptomRecord(Base):
    """A transcript and extracted symptoms associated with a patient."""

    __tablename__ = "symptom_records"

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )
    patient_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("patients.id"),
        nullable=False,
        index=True,
    )
    transcript: Mapped[str] = mapped_column(Text, nullable=False)
    extracted_symptoms: Mapped[list[str]] = mapped_column(
        JSON,
        nullable=False,
        default=list,
    )
    duration: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(UTC),
    )

    patient: Mapped[Patient] = relationship(
        "Patient",
        back_populates="symptom_records",
    )
