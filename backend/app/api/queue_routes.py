"""HTTP routes for department queue management."""

from collections.abc import Generator
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.database import SessionLocal
from app.services import queue_service
from app.websocket.connection_manager import manager

router = APIRouter(prefix="/queue", tags=["queue"])


class QueueEntryCreate(BaseModel):
    """Input fields for adding a patient to a department queue."""

    patient_id: UUID
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    department: str = Field(min_length=1, max_length=100)


class QueueEntryCreated(BaseModel):
    """Response fields for a newly-created queue entry."""

    token: str
    queue_position: int
    status: Literal["WAITING"]


class QueueEntryRead(BaseModel):
    """Queue entry representation returned when listing a department."""

    patient_id: UUID
    department: str
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    token: str
    queue_position: int
    status: Literal["WAITING", "IN_PROGRESS", "COMPLETED"]
    created_at: datetime


def get_db() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for the duration of a request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DatabaseSession = Annotated[Session, Depends(get_db)]


@router.post(
    "",
    response_model=QueueEntryCreated,
    status_code=status.HTTP_201_CREATED,
)
def create_queue_entry(
    request: QueueEntryCreate,
    db: DatabaseSession,
    background_tasks: BackgroundTasks,
) -> QueueEntryCreated:
    """Add a patient to a department queue."""
    entry = queue_service.create_queue_entry(
        db=db,
        patient_id=request.patient_id,
        priority=request.priority,
        department=request.department,
    )
    background_tasks.add_task(
        manager.broadcast_queue_update,
        entry.department,
        {
            "token": entry.token_number,
            "priority": entry.priority,
            "status": entry.status,
        },
    )
    return QueueEntryCreated(
        token=entry.token_number,
        queue_position=entry.queue_position,
        status="WAITING",
    )


@router.get(
    "/{department}",
    response_model=list[QueueEntryRead],
)
def read_department_queue(
    department: str,
    db: DatabaseSession,
) -> list[queue_service.QueueEntryResult]:
    """List a department's queue in priority order."""
    return queue_service.get_department_queue(db, department)
