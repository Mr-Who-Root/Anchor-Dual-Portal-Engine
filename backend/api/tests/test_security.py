import pytest
from django.contrib.auth.models import User

from api.tests.conftest import auth_header


@pytest.mark.django_db
def test_logout_invalidates_token(api_client, recovery_user):
    user, _ = recovery_user
    headers = auth_header(api_client, user.email, "securepass123")

    response = api_client.post("/api/v1/auth/logout", **headers)
    assert response.status_code == 200

    denied = api_client.get("/api/v1/user/alerts", **headers)
    assert denied.status_code == 401


@pytest.mark.django_db
def test_recovery_user_cannot_access_caregiver_alerts(api_client, recovery_user):
    user, _ = recovery_user
    headers = auth_header(api_client, user.email, "securepass123")
    response = api_client.get("/api/v1/caregiver/alerts", **headers)
    assert response.status_code == 403


@pytest.mark.django_db
def test_caregiver_cannot_access_user_triage(api_client, caregiver_user, monkeypatch):
    monkeypatch.setattr("api.views.triage_with_gemini", lambda *_a, **_k: {
        "user_grounding_script": "Breathe.",
        "risk_level": "LOW",
        "caregiver_script": "Check in.",
    })
    headers = auth_header(api_client, caregiver_user.email, "securepass123")
    response = api_client.post(
        "/api/v1/user/triage",
        {"input_text": "test"},
        format="json",
        **headers,
    )
    assert response.status_code == 403


@pytest.mark.django_db
def test_copilot_fallback_without_gemini(api_client, caregiver_user, monkeypatch):
    monkeypatch.setattr("api.views.copilot_with_gemini", lambda *_a, **_k: None)
    headers = auth_header(api_client, caregiver_user.email, "securepass123")
    response = api_client.post(
        "/api/v1/caregiver/copilot",
        {"situation_description": "They locked the room door"},
        format="json",
        **headers,
    )
    assert response.status_code == 200
    assert "de_escalation_script" in response.data
    assert len(response.data["psychological_boundaries"]) >= 1
