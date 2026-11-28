"""HTTP endpoints for downloadable patient and queue exports."""

from collections.abc import Generator
from io import BytesIO
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database.database import SessionLocal
from app.services import export_service

router = APIRouter(prefix="/export", tags=["exports"])


def get_db() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for the duration of a request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DatabaseSession = Annotated[Session, Depends(get_db)]


@router.get("/patient/{patient_id}/pdf")
def export_patient_pdf(
    patient_id: UUID,
    db: DatabaseSession,
) -> StreamingResponse:
    """Return a downloadable PDF for a patient."""
    pdf_content = export_service.generate_patient_pdf(db, patient_id)
    return StreamingResponse(
        BytesIO(pdf_content),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="patient-{patient_id}.pdf"'
        },
    )


@router.get("/queue/{department}/csv")
def export_department_queue_csv(
    department: str,
    db: DatabaseSession,
) -> StreamingResponse:
    """Return a downloadable CSV of the requested department's queue."""
    csv_content = export_service.generate_queue_csv(db, department)
    return StreamingResponse(
        BytesIO(csv_content),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="queue-export.csv"'
        },
    )
