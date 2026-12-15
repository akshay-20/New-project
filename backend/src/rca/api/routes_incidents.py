from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from rca.schemas.incident import Incident, IncidentCreate
from rca.services.incident_service import IncidentService, get_incident_service

router = APIRouter(prefix="/incidents", tags=["incidents"])

ServiceDep = Annotated[IncidentService, Depends(get_incident_service)]


@router.post("", response_model=Incident, status_code=status.HTTP_201_CREATED)
def create_incident(payload: IncidentCreate, service: ServiceDep) -> Incident:
    # TODO(phase 1): enqueue an investigation for this incident.
    return service.create(payload)


@router.get("/{incident_id}", response_model=Incident)
def get_incident(incident_id: str, service: ServiceDep) -> Incident:
    incident = service.get(incident_id)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident
