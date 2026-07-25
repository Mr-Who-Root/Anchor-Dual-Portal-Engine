import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from api.models import UserProfile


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
