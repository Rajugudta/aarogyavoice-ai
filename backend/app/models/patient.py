"""SQLAlchemy model for patients."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING
from uuid import UUID, uuid4

from sqlalchemy import DateTime, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.database import Base

if TYPE_CHECKING:
    from app.models.symptom_record import SymptomRecord
    from app.models.triage_assessment import TriageAssessment


class Patient(Base):
    """A patient with associated symptom records and triage assessments."""

    __tablename__ = "patients"

    id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    age: Mapped[int] = mapped_column(nullable=False)
    gender: Mapped[str] = mapped_column(String(50), nullable=False)
    phone_number: Mapped[str] = mapped_column(String(30), nullable=False)
    language: Mapped[str] = mapped_column(String(50), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(UTC),
    )

    symptom_records: Mapped[list[SymptomRecord]] = relationship(
        "SymptomRecord",
        back_populates="patient",
    )
    triage_assessments: Mapped[list[TriageAssessment]] = relationship(
        "TriageAssessment",
        back_populates="patient",
    )
