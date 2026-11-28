"""Regression tests for voice transcript persistence."""

from collections.abc import Generator
from uuid import UUID

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.voice_routes import get_db, router
from app.database.database import Base
from app.models.patient import Patient
from app.models.symptom_record import SymptomRecord
from app.services import voice_service
from app.services import symptom_extractor


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Provide an isolated SQLite session with the application schema."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def _create_patient(db: Session) -> Patient:
    patient = Patient(
        full_name="Test Patient",
        age=30,
        gender="other",
        phone_number="0000000000",
        language="English",
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


def test_save_transcript_persists_uuid_and_json_symptoms(
    db_session: Session,
) -> None:
    """Exercise the route, service, extractor, persistence, and response schema."""
    patient = _create_patient(db_session)
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/voice/transcript",
            json={
                "patient_id": str(patient.id),
                "transcript": "I am having chest pain",
            },
        )

    assert response.status_code == 201
    payload = response.json()
    assert payload["status"] == "saved"
    response_record_id = UUID(payload["record_id"])
    assert payload["extracted_symptoms"] == ["chest pain"]
    record = db_session.scalar(select(SymptomRecord))
    assert record is not None
    assert isinstance(record.id, UUID)
    assert record.id == response_record_id
    assert record.patient_id == patient.id
    assert record.transcript == "I am having chest pain"
    assert record.extracted_symptoms == ["chest pain"]
    assert db_session.scalar(select(func.count()).select_from(SymptomRecord)) == 1


def test_save_transcript_logs_failure_and_returns_json_http_error(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Roll back failed saves and expose a generic HTTP-safe error."""
    patient = _create_patient(db_session)

    def fail_extraction(_: str) -> list[str]:
        raise RuntimeError("catalogue failure")

    monkeypatch.setattr(voice_service, "extract_symptoms", fail_extraction)
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/voice/transcript",
            json={
                "patient_id": str(patient.id),
                "transcript": "I am having chest pain",
            },
        )

    assert response.status_code == 500
    assert response.json() == {"detail": "Unable to save transcript"}
    assert "Failed to save transcript for patient" in caplog.text
    assert db_session.scalar(select(func.count()).select_from(SymptomRecord)) == 0


def test_missing_patient_returns_json_404(db_session: Session) -> None:
    """Return a not-found response when the UUID has no patient row."""
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/voice/transcript",
            json={
                "patient_id": "665c9087-e533-4b37-a2c5-c7406ad3f4e4",
                "transcript": "I am having chest pain",
            },
        )

    assert response.status_code == 404
    assert response.json() == {"detail": "Patient not found"}


def test_missing_symptom_catalogue_returns_json_503(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    tmp_path,
) -> None:
    """Report a missing catalogue as a logged service-unavailable response."""
    patient = _create_patient(db_session)
    monkeypatch.setattr(
        symptom_extractor,
        "SYMPTOMS_FILE",
        tmp_path / "missing-symptoms.json",
    )
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/voice/transcript",
            json={
                "patient_id": str(patient.id),
                "transcript": "I am having chest pain",
            },
        )

    assert response.status_code == 503
    assert response.json() == {"detail": "Symptom catalogue is unavailable"}
    assert "Symptom catalogue is missing" in caplog.text
    assert db_session.scalar(select(func.count()).select_from(SymptomRecord)) == 0


def test_invalid_transcript_returns_json_422(db_session: Session) -> None:
    """Reject blank transcript input during request validation."""
    patient = _create_patient(db_session)
    app = FastAPI()
    app.include_router(router, prefix="/api/v1")

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/voice/transcript",
            json={"patient_id": str(patient.id), "transcript": "  "},
        )

    assert response.status_code == 422
    assert response.headers["content-type"].startswith("application/json")
    assert db_session.scalar(select(func.count()).select_from(SymptomRecord)) == 0


@pytest.mark.parametrize(
    ("module_parts", "catalogue_parts"),
    [
        (("app", "app", "services"), ("app", "static_data")),
        (("repo", "backend", "app", "services"), ("repo", "static_data")),
    ],
)
def test_symptom_catalogue_path_resolves_for_docker_and_local(
    tmp_path,
    module_parts: tuple[str, ...],
    catalogue_parts: tuple[str, ...],
) -> None:
    """Resolve mounted Docker and repository-root local catalogue locations."""
    module_directory = tmp_path.joinpath(*module_parts)
    module_directory.mkdir(parents=True)
    module_file = module_directory / "symptom_extractor.py"
    module_file.touch()
    catalogue = tmp_path.joinpath(*catalogue_parts, "symptoms.json")
    catalogue.parent.mkdir(parents=True, exist_ok=True)
    catalogue.write_text("[]", encoding="utf-8")

    assert symptom_extractor._resolve_symptoms_file(module_file) == catalogue
