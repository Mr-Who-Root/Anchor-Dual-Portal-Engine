from rest_framework import serializers
from django.contrib.auth.models import User
from .models import UserProfile, CrisisAlert


class SignupSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    name = serializers.CharField(max_length=150)
    role = serializers.ChoiceField(choices=["USER", "CAREGIVER"])

    def validate_email(self, value):
        if User.objects.filter(email=value.lower().strip()).exists():
            raise serializers.ValidationError("User already exists")
        return value.lower().strip()

    def create(self, validated_data):
        email = validated_data["email"]
        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data["password"],
            first_name=validated_data["name"],
        )
        UserProfile.objects.create(
            user=user,
            role=validated_data["role"].upper(),
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField()


class CaregiverConfigSerializer(serializers.Serializer):
    caregiver_email = serializers.EmailField()
    caregiver_name = serializers.CharField(max_length=150)


class TriageRequestSerializer(serializers.Serializer):
    input_text = serializers.CharField(max_length=5000)


class TriageResponseSerializer(serializers.Serializer):
    user_grounding_script = serializers.CharField()
    risk_level = serializers.CharField()
    caregiver_script = serializers.CharField()


class CoPilotRequestSerializer(serializers.Serializer):
    situation_description = serializers.CharField()
    alert_id = serializers.IntegerField(required=False, allow_null=True)


class CoPilotResponseSerializer(serializers.Serializer):
    de_escalation_script = serializers.CharField()
    psychological_boundaries = serializers.ListField(child=serializers.CharField())
    recommended_tone = serializers.CharField()


class UserAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = CrisisAlert
        fields = ["id", "timestamp", "input_text", "risk_level", "user_grounding_script"]


class AlertSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.first_name", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)
    recommended_caregiver_action = serializers.CharField(source="caregiver_script", read_only=True)

    class Meta:
        model = CrisisAlert
        fields = [
            "id", "user_name", "user_email", "timestamp",
            "input_text", "risk_level", "recommended_caregiver_action",
        ]


class UserResponseSerializer(serializers.Serializer):
    """Serializes user data for API responses to match the frontend contract."""
    email = serializers.EmailField()
    name = serializers.CharField()
    role = serializers.CharField()
    caregiver_email = serializers.CharField(allow_null=True)
    caregiver_name = serializers.CharField(allow_null=True)
