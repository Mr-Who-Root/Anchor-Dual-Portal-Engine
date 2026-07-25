from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):
    """Extends Django User with BridgeWay-specific fields."""

    ROLE_CHOICES = [
        ("USER", "Recovery User"),
        ("CAREGIVER", "Caregiver"),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default="USER")
    caregiver_email = models.EmailField(blank=True, null=True)
    caregiver_name = models.CharField(max_length=150, blank=True, null=True)

    def __str__(self):
        return f"{self.user.email} ({self.role})"


class CrisisAlert(models.Model):
    """Stores each crisis triage event for the caregiver feed."""

    RISK_CHOICES = [
        ("LOW", "Low"),
        ("MODERATE", "Moderate"),
        ("HIGH_CRISIS", "High Crisis"),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="alerts")
    input_text = models.TextField()
    risk_level = models.CharField(max_length=15, choices=RISK_CHOICES)
    user_grounding_script = models.TextField(blank=True, default="")
    caregiver_script = models.TextField(blank=True, default="")
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        return f"[{self.risk_level}] {self.user.email} @ {self.timestamp:%Y-%m-%d %H:%M}"
