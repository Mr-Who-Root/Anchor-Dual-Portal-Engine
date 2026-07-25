from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.authentication import TokenAuthentication
from django.contrib.auth import authenticate
from django.contrib.auth.models import User

from .models import UserProfile, CrisisAlert
from .serializers import (
    SignupSerializer, LoginSerializer, CaregiverConfigSerializer,
    TriageRequestSerializer,
    CoPilotRequestSerializer,
    AlertSerializer, UserAlertSerializer,
)
from .gemini_client import triage_with_gemini, copilot_with_gemini
from .email_service import send_email_alert
from .auth_utils import issue_auth_token, resolve_user_from_request, require_user_profile, user_has_role


def _forbidden(detail):
    return Response({"detail": detail}, status=status.HTTP_403_FORBIDDEN)


def _serialize_user(user, profile):
    return {
        "email": user.email,
        "name": user.first_name,
        "role": profile.role,
        "caregiver_email": profile.caregiver_email,
        "caregiver_name": profile.caregiver_name,
    }


# ------------------- AUTH -------------------

@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def signup(request):
    serializer = SignupSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    profile = user.profile
    token = issue_auth_token(user)

    return Response({
        "message": "User created successfully",
        "token": token,
        "user": _serialize_user(user, profile),
    }, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    email = serializer.validated_data["email"].lower().strip()
    password = serializer.validated_data["password"]

    user = authenticate(username=email, password=password)
    if user is None:
        return Response(
            {"detail": "Invalid email or password"},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    user, profile = require_user_profile(user)
    token = issue_auth_token(user)

    return Response({
        "message": "Login successful",
        "token": token,
        "user": _serialize_user(user, profile),
    })


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def logout(request):
    if hasattr(request.user, "auth_token"):
        request.user.auth_token.delete()
    return Response({"message": "Logged out successfully"})


# ------------------- CAREGIVER CONFIG -------------------

@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def configure_caregiver(request):
    user = resolve_user_from_request(
        request,
        request.query_params.get("user_email"),
    )
    if user is None:
        return Response({"detail": "Authentication required"}, status=status.HTTP_401_UNAUTHORIZED)

    user, profile = require_user_profile(user)
    if not user_has_role(user, "USER"):
        return _forbidden("USER role required")

    serializer = CaregiverConfigSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    profile.caregiver_email = serializer.validated_data["caregiver_email"].lower().strip()
    profile.caregiver_name = serializer.validated_data["caregiver_name"]
    profile.save()

    return Response({
        "message": "Caregiver configured successfully",
        "user": _serialize_user(user, profile),
    })


# ------------------- USER CRISIS TRIAGE -------------------

@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def user_triage(request):
    serializer = TriageRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    input_text = serializer.validated_data["input_text"]

    user = resolve_user_from_request(
        request,
        request.query_params.get("user_email"),
    )
    if user is None:
        return Response({"detail": "Authentication required"}, status=status.HTTP_401_UNAUTHORIZED)

    user, profile = require_user_profile(user)
    if not user_has_role(user, "USER"):
        return _forbidden("USER role required")

    user_name = user.first_name or user.email.split("@")[0].capitalize()
    caregiver_email = profile.caregiver_email if profile else None

    result = triage_with_gemini(user_name, input_text)

    if not result:
        text_lower = input_text.lower()
        if any(kw in text_lower for kw in ["relapse", "overwhelming", "panic", "emergency"]):
            risk = "HIGH_CRISIS"
            grounding = "Breathe in deeply through your nose for four seconds and hold. You are safe in this moment, and this surge of distress will pass as you anchor yourself."
            action = f"Immediate crisis trigger by {user_name}. Contact them directly, offer a reassuring presence without pressure or judgment."
        elif any(kw in text_lower for kw in ["tremors", "anxious", "isolated"]):
            risk = "MODERATE"
            grounding = "Feel your feet grounded firm on the solid floor beneath you. Take a slow exhale and remind yourself that you have survived every difficult moment so far."
            action = f"Check in with {user_name}. Send a calm message offering to sit together or talk over the phone."
        else:
            risk = "LOW"
            grounding = "Focus gently on your breath as it moves in and out. You are taking positive steps to care for your well-being right now."
            action = f"{user_name} shared an update. Send a supportive message when convenient."

        result = {
            "user_grounding_script": grounding,
            "risk_level": risk,
            "caregiver_script": action,
        }

    if user:
        CrisisAlert.objects.create(
            user=user,
            input_text=input_text,
            risk_level=result["risk_level"],
            user_grounding_script=result["user_grounding_script"],
            caregiver_script=result["caregiver_script"],
        )

    if caregiver_email:
        send_email_alert(
            to_email=caregiver_email,
            user_name=user_name,
            risk_level=result["risk_level"],
            user_statement=input_text,
            caregiver_action=result["caregiver_script"],
        )
        print(f"[Alert Sent to Caregiver]: {caregiver_email}")

    return Response(result)


# ------------------- CAREGIVER PORTAL -------------------

@api_view(["GET"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def user_alerts(request):
    user = resolve_user_from_request(
        request,
        request.query_params.get("user_email"),
    )
    if user is None:
        return Response({"detail": "Authentication required"}, status=status.HTTP_401_UNAUTHORIZED)

    if not user_has_role(user, "USER"):
        return _forbidden("USER role required")

    alerts = CrisisAlert.objects.filter(user=user)[:25]
    serializer = UserAlertSerializer(alerts, many=True)
    return Response(serializer.data)


@api_view(["GET"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def caregiver_alerts(request):
    user = resolve_user_from_request(
        request,
        request.query_params.get("caregiver_email"),
    )
    if user is None:
        return Response({"detail": "Authentication required"}, status=status.HTTP_401_UNAUTHORIZED)

    if not user_has_role(user, "CAREGIVER"):
        return _forbidden("CAREGIVER role required")

    caregiver_email = user.email.lower().strip()
    linked_profiles = UserProfile.objects.filter(caregiver_email__iexact=caregiver_email)
    linked_user_ids = linked_profiles.values_list("user_id", flat=True)
    alerts = CrisisAlert.objects.filter(user_id__in=linked_user_ids)

    serializer = AlertSerializer(alerts, many=True)
    return Response(serializer.data)


@api_view(["POST"])
@authentication_classes([TokenAuthentication])
@permission_classes([IsAuthenticated])
def caregiver_copilot(request):
    user = resolve_user_from_request(request, request.user.email if request.user.is_authenticated else None)
    if user is None:
        return Response({"detail": "Authentication required"}, status=status.HTTP_401_UNAUTHORIZED)
    if not user_has_role(user, "CAREGIVER"):
        return _forbidden("CAREGIVER role required")

    serializer = CoPilotRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    situation = serializer.validated_data["situation_description"]
    alert_id = serializer.validated_data.get("alert_id")

    result = copilot_with_gemini(situation)

    if not result:
        sit = situation.lower()
        if any(kw in sit for kw in ["lock", "room", "door"]):
            script = "I care about you deeply and I am right outside. I won't force you or demand answers right now, but I am standing by whenever you feel ready to talk or just sit together."
            boundaries = [
                "Do NOT attempt to force open the door unless there is an immediate medical threat.",
                "Do NOT raise your voice, bang on the door, or issue ultimatums.",
                "Do NOT demand an explanation for why they locked the door.",
            ]
            tone = "Speak in a slow, low-pitched, unhurried voice. Sound calm, anchored, and steady."
        elif any(kw in sit for kw in ["yell", "arguing", "angry"]):
            script = "I hear that you're overwhelmed right now, and I want to respect your space. Let's take ten quiet minutes. I am here for you when we're both ready."
            boundaries = [
                "Do NOT argue back or correct their statements right now.",
                "Do NOT stand directly over them or block exit routes.",
                "Do NOT bring up past mistakes or relapse history.",
            ]
            tone = "Neutral, soft, and completely non-defensive. Maintain relaxed posture and open hands."
        else:
            script = "I see how hard things feel right now. You don't have to carry this alone, and we can take this step by step. I am right here with you."
            boundaries = [
                "Do NOT offer instant unsolicited solutions or lecture them.",
                "Do NOT minimize their pain by saying 'it's fine' or 'calm down'.",
                "Do NOT leave abruptly without telling them where you are.",
            ]
            tone = "Warm, steady, supportive, with a gentle, slow rhythm."

        result = {
            "de_escalation_script": script,
            "psychological_boundaries": boundaries,
            "recommended_tone": tone,
        }

    if alert_id:
        try:
            alert_obj = CrisisAlert.objects.filter(id=alert_id).first()
            if alert_obj:
                linked = UserProfile.objects.filter(
                    caregiver_email__iexact=user.email,
                    user_id=alert_obj.user_id,
                ).exists()
                if not linked:
                    return _forbidden("Alert not linked to this caregiver")
            if alert_obj and result.get("de_escalation_script"):
                alert_obj.caregiver_script = result["de_escalation_script"]
                alert_obj.save()
        except Exception as e:
            print(f"Error persisting caregiver_script to alert #{alert_id}: {e}")

    return Response(result)


# ------------------- HEALTH -------------------

@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health_check(request):
    return Response({
        "status": "ok",
        "app": "BridgeWay Dual-Portal Engine",
        "version": "2.0",
    })
