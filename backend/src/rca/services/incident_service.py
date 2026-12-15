"""Incident storage.

TODO(phase 1): replace the in-memory store with Postgres (SQLAlchemy + Alembic).
The interface is kept small so the swap does not touch the API layer.
"""

from datetime import UTC, datetime
from uuid import uuid4

from rca.schemas.incident import Incident, IncidentCreate


class IncidentService:
    def __init__(self) -> None:
        self._items: dict[str, Incident] = {}

    def create(self, payload: IncidentCreate) -> Incident:
        incident = Incident(id=str(uuid4()), created_at=datetime.now(UTC), **payload.model_dump())
        self._items[incident.id] = incident
        return incident

    def get(self, incident_id: str) -> Incident | None:
        return self._items.get(incident_id)


_service = IncidentService()


def get_incident_service() -> IncidentService:
    return _service
