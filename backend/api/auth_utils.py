"""Authentication helpers for BridgeWay API views."""

from django.conf import settings
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token


def issue_auth_token(user):
    """Create or return a DRF auth token for the user."""
    token, _ = Token.objects.get_or_create(user=user)
    return token.key


def resolve_user_from_request(request, email_param=None):
    """
    Return the authenticated user from the token, or (in DEBUG only) from an
    email query param for local development without breaking existing flows.
    """
    if request.user and request.user.is_authenticated:
        return request.user

    if settings.DEBUG and email_param:
        email = email_param.lower().strip()
        if email:
            return User.objects.filter(email__iexact=email).first()

    return None


def require_user_profile(user):
    """Ensure the user has a BridgeWay profile."""
    if user is None:
        return None, None

    profile = getattr(user, "profile", None)
    if not profile:
        from .models import UserProfile

        profile = UserProfile.objects.create(user=user, role="USER")
    return user, profile


def user_has_role(user, role):
    profile = getattr(user, "profile", None)
    return bool(profile and profile.role == role.upper())
