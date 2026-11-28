"""Generate patient PDF and department queue CSV exports."""

import csv
import io
from datetime import datetime
from html import escape
from uuid import UUID

from fastapi import HTTPException, status
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.models.queue_entry import QueueEntry
from app.models.symptom_record import SymptomRecord
from app.models.triage_assessment import TriageAssessment


def _format_date(value: datetime) -> str:
    """Return a stable printable date and time."""
    return value.strftime("%Y-%m-%d %H:%M:%S %Z").strip()


def generate_patient_pdf(db: Session, patient_id: UUID) -> bytes:
    """Create a PDF containing patient and latest related record details."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found.",
        )

    symptom_record = db.scalar(
        select(SymptomRecord)
        .where(SymptomRecord.patient_id == patient_id)
        .order_by(SymptomRecord.created_at.desc(), SymptomRecord.id.desc())
        .limit(1)
    )
    assessment = db.scalar(
        select(TriageAssessment)
        .where(TriageAssessment.patient_id == patient_id)
        .order_by(TriageAssessment.created_at.desc(), TriageAssessment.id.desc())
        .limit(1)
    )
    queue_entry = db.scalar(
        select(QueueEntry)
        .where(QueueEntry.patient_id == patient_id)
        .order_by(QueueEntry.created_at.desc(), QueueEntry.id.desc())
        .limit(1)
    )

    symptoms = (
        ", ".join(symptom_record.extracted_symptoms)
        if symptom_record and symptom_record.extracted_symptoms
        else "Not available"
    )
    values = [
        ("Patient Name", patient.full_name),
        ("Age", str(patient.age)),
        ("Gender", patient.gender),
        ("Phone Number", patient.phone_number),
        (
            "Transcript",
            symptom_record.transcript if symptom_record else "Not available",
        ),
        ("Extracted Symptoms", symptoms),
        ("Priority", assessment.priority if assessment else "Not available"),
        ("Department", assessment.department if assessment else "Not available"),
        (
            "Queue Token",
            queue_entry.token_number if queue_entry else "Not available",
        ),
        ("Created Date", _format_date(patient.created_at)),
    ]

    buffer = io.BytesIO()
    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
        title=f"Patient Export - {patient.full_name}",
    )
    styles = getSampleStyleSheet()
    body_style = styles["BodyText"]
    story = [
        Paragraph("Patient Report", styles["Title"]),
        Spacer(1, 8 * mm),
    ]
    for label, value in values:
        story.append(Paragraph(f"<b>{escape(label)}</b>", styles["Heading4"]))
        story.append(Paragraph(escape(value).replace("\n", "<br/>"), body_style))
        story.append(Spacer(1, 3 * mm))

    document.build(story)
    return buffer.getvalue()


def _safe_csv_value(value: str) -> str:
    """Prevent spreadsheet applications from evaluating exported formulas."""
    if value.startswith(("=", "+", "-", "@", "\t", "\r")):
        return f"'{value}"
    return value


def generate_queue_csv(db: Session, department: str) -> bytes:
    """Create a CSV export of a department's queue."""
    normalized_department = department.strip()
    entries = db.execute(
        select(QueueEntry, Patient.full_name)
        .join(Patient, QueueEntry.patient_id == Patient.id)
        .where(QueueEntry.department == normalized_department)
        .order_by(QueueEntry.queue_position, QueueEntry.created_at)
    ).all()
    if not entries:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Queue not found for this department.",
        )

    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "Token Number",
            "Patient Name",
            "Priority",
            "Department",
            "Queue Position",
            "Status",
        ]
    )
    for entry, patient_name in entries:
        writer.writerow(
            [
                _safe_csv_value(entry.token_number),
                _safe_csv_value(patient_name),
                _safe_csv_value(entry.priority),
                _safe_csv_value(entry.department),
                entry.queue_position,
                _safe_csv_value(entry.status),
            ]
        )
    return output.getvalue().encode("utf-8")
