from fastapi.testclient import TestClient

from rca.main import app

client = TestClient(app)


def test_health() -> None:
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_create_and_get_incident() -> None:
    r = client.post("/incidents", json={"service": "payments", "symptoms": "5xx spike"})
    assert r.status_code == 201
    body = r.json()
    assert body["status"] == "received"
    assert body["environment"] == "prod"
    r2 = client.get(f"/incidents/{body['id']}")
    assert r2.status_code == 200
    assert r2.json()["service"] == "payments"


def test_incident_validation() -> None:
    r = client.post("/incidents", json={"service": "", "symptoms": "x"})
    assert r.status_code == 422


def test_incident_not_found() -> None:
    assert client.get("/incidents/does-not-exist").status_code == 404
