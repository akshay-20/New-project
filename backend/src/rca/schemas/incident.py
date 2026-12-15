from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, Field


class IncidentSource(StrEnum):
    AZURE_DEVOPS = "azure_devops"
    CUBEAPM = "cubeapm"
    MANUAL = "manual"


class IncidentStatus(StrEnum):
    RECEIVED = "received"
    INVESTIGATING = "investigating"
    COMPLETE = "complete"
    FAILED = "failed"


class IncidentCreate(BaseModel):
    source: IncidentSource = IncidentSource.MANUAL
    external_id: str | None = Field(default=None, description="e.g. Azure DevOps work item id")
    service: str = Field(min_length=1)
    environment: str = "prod"
    symptoms: str = Field(min_length=1)
    severity: str = "unknown"
    window_start: datetime | None = None
    window_end: datetime | None = None


class Incident(IncidentCreate):
    id: str
    status: IncidentStatus = IncidentStatus.RECEIVED
    created_at: datetime
