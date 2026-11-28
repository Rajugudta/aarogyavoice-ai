"""Database operations for department queues."""

from datetime import UTC, datetime
from typing import Literal, TypedDict
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.models.queue_entry import QueueEntry
from app.websocket.connection_manager import manager

Priority = Literal["HIGH", "MEDIUM", "LOW"]
QueueStatus = Literal["WAITING", "IN_PROGRESS", "COMPLETED"]
PRIORITY_ORDER = {"HIGH": 1, "MEDIUM": 2, "LOW": 3}


class QueueEntryResult(TypedDict):
    """Queue entry fields returned by the API."""

    patient_id: UUID
    department: str
    priority: str
    token: str
    queue_position: int
    status: str
    created_at: datetime


def _department_initial(department: str) -> str:
    """Return the first alphabetic character for a department token prefix."""
    initial = next((character for character in department if character.isalpha()), "")
    if not initial:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Department must contain at least one letter.",
        )
    return initial.upper()


def _next_token_number(db: Session, department: str, initial: str) -> str:
    """Return the next token based on the number of entries for the department."""
    count = db.scalar(
        select(func.count())
        .select_from(QueueEntry)
        .where(QueueEntry.department == department)
    )
    return f"{initial}-{(count or 0) + 1:03d}"


def create_queue_entry(
    db: Session,
    patient_id: UUID,
    priority: Priority,
    department: str,
) -> QueueEntry:
    """Create a waiting entry and update positions in its department."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found.",
        )

    normalized_department = department.strip()
    initial = _department_initial(normalized_department)
    existing_waiting = list(
        db.scalars(
            select(QueueEntry)
            .where(
                QueueEntry.department == normalized_department,
                QueueEntry.status == "WAITING",
            )
            .order_by(
                case(
                    (QueueEntry.priority == "HIGH", 1),
                    (QueueEntry.priority == "MEDIUM", 2),
                    else_=3,
                ),
                QueueEntry.created_at,
                QueueEntry.id,
            )
        ).all()
    )

    entry = QueueEntry(
        patient_id=patient_id,
        department=normalized_department,
        priority=priority,
        token_number=_next_token_number(db, normalized_department, initial),
        queue_position=0,
        status="WAITING",
        created_at=datetime.now(UTC),
    )
    new_priority_rank = PRIORITY_ORDER[priority]
    insert_position = 1
    for existing_entry in existing_waiting:
        existing_priority_rank = PRIORITY_ORDER.get(existing_entry.priority, 3)
        if existing_priority_rank <= new_priority_rank:
            insert_position += 1
        else:
            existing_entry.queue_position += 1
    entry.queue_position = insert_position

    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def get_department_queue(db: Session, department: str) -> list[QueueEntryResult]:
    """Return department queue entries ordered by priority and creation time."""
    normalized_department = department.strip()
    entries = db.scalars(
        select(QueueEntry)
        .where(QueueEntry.department == normalized_department)
        .order_by(
            case(
                (QueueEntry.priority == "HIGH", 1),
                (QueueEntry.priority == "MEDIUM", 2),
                else_=3,
            ),
            QueueEntry.created_at,
            QueueEntry.id,
        )
    ).all()
    return [
        {
            "patient_id": entry.patient_id,
            "department": entry.department,
            "priority": entry.priority,
            "token": entry.token_number,
            "queue_position": entry.queue_position,
            "status": entry.status,
            "created_at": entry.created_at,
        }
        for entry in entries
    ]


async def update_queue_status(
    db: Session,
    entry_id: UUID,
    new_status: QueueStatus,
) -> QueueEntry:
    """Update an entry's status and broadcast actual status changes."""
    entry = db.get(QueueEntry, entry_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Queue entry not found.",
        )

    if entry.status != new_status:
        entry.status = new_status
        db.commit()
        db.refresh(entry)
        await manager.broadcast_queue_update(
            entry.department,
            {
                "token": entry.token_number,
                "priority": entry.priority,
                "status": entry.status,
            },
        )
    return entry


async def remove_queue_entry(db: Session, entry_id: UUID) -> None:
    """Remove an entry and broadcast its removal after the commit."""
    entry = db.get(QueueEntry, entry_id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Queue entry not found.",
        )

    department = entry.department
    event_data = {
        "token": entry.token_number,
        "priority": entry.priority,
        "status": "REMOVED",
    }
    db.delete(entry)
    db.commit()
    await manager.broadcast_queue_update(department, event_data)
