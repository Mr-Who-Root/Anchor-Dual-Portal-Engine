import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from api.models import UserProfile, CrisisAlert


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def recovery_user(db):
    user = User.objects.create_user(
        username="user@example.com",
        email="user@example.com",
        password="securepass123",
        first_name="Alex",
    )
    profile = UserProfile.objects.create(
        user=user,
        role="USER",
        caregiver_email="caregiver@example.com",
        caregiver_name="Jordan",
    )
    return user, profile


@pytest.fixture
def caregiver_user(db):
    user = User.objects.create_user(
        username="caregiver@example.com",
        email="caregiver@example.com",
        password="securepass123",
        first_name="Jordan",
    )
    UserProfile.objects.create(user=user, role="CAREGIVER")
    return user


def auth_header(client, email, password):
    response = client.post(
        "/api/v1/auth/login",
        {"email": email, "password": password},
        format="json",
    )
    assert response.status_code == 200
    token = response.data["token"]
    return {"HTTP_AUTHORIZATION": f"Token {token}"}


@pytest.mark.django_db
def test_health_check_is_public(api_client):
    response = api_client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.data["status"] == "ok"


@pytest.mark.django_db
def test_signup_returns_token(api_client):
    response = api_client.post(
        "/api/v1/auth/signup",
        {
            "name": "New User",
            "email": "newuser@example.com",
            "password": "securepass123",
            "role": "USER",
        },
        format="json",
    )
    assert response.status_code == 201
    assert "token" in response.data
    assert response.data["user"]["email"] == "newuser@example.com"


@pytest.mark.django_db
def test_signup_rejects_short_password(api_client):
    response = api_client.post(
        "/api/v1/auth/signup",
        {
            "name": "Short Pass",
            "email": "short@example.com",
            "password": "1234",
            "role": "USER",
        },
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_user_alerts_requires_authentication(api_client):
    response = api_client.get("/api/v1/user/alerts")
    assert response.status_code == 401


@pytest.mark.django_db
def test_caregiver_alerts_requires_authentication(api_client):
    response = api_client.get("/api/v1/caregiver/alerts")
    assert response.status_code == 401


@pytest.mark.django_db
def test_caregiver_alerts_only_returns_linked_users(api_client, recovery_user, caregiver_user):
    user, _ = recovery_user
    CrisisAlert.objects.create(
        user=user,
        input_text="I feel overwhelmed",
        risk_level="HIGH_CRISIS",
        user_grounding_script="Breathe slowly.",
        caregiver_script="Check in now.",
    )
    other_user = User.objects.create_user(
        username="other@example.com",
        email="other@example.com",
        password="securepass123",
    )
    UserProfile.objects.create(
        user=other_user,
        role="USER",
        caregiver_email="someoneelse@example.com",
    )
    CrisisAlert.objects.create(
        user=other_user,
        input_text="Different caregiver",
        risk_level="LOW",
    )

    headers = auth_header(api_client, "caregiver@example.com", "securepass123")
    response = api_client.get("/api/v1/caregiver/alerts", **headers)

    assert response.status_code == 200
    assert len(response.data) == 1
    assert response.data[0]["user_email"] == "user@example.com"


@pytest.mark.django_db
def test_user_triage_fallback_without_gemini(api_client, recovery_user, monkeypatch):
    user, _ = recovery_user
    monkeypatch.setattr("api.views.triage_with_gemini", lambda *_args, **_kwargs: None)

    headers = auth_header(api_client, user.email, "securepass123")
    response = api_client.post(
        "/api/v1/user/triage",
        {"input_text": "I am having a panic emergency"},
        format="json",
        **headers,
    )

    assert response.status_code == 200
    assert response.data["risk_level"] == "HIGH_CRISIS"
    assert CrisisAlert.objects.filter(user=user).count() == 1


@pytest.mark.django_db
def test_configure_caregiver_updates_profile(api_client, recovery_user):
    user, profile = recovery_user
    headers = auth_header(api_client, user.email, "securepass123")

    response = api_client.post(
        "/api/v1/user/configure-caregiver",
        {
            "caregiver_name": "Updated Name",
            "caregiver_email": "updated@example.com",
        },
        format="json",
        **headers,
    )

    assert response.status_code == 200
    profile.refresh_from_db()
    assert profile.caregiver_name == "Updated Name"
    assert profile.caregiver_email == "updated@example.com"
