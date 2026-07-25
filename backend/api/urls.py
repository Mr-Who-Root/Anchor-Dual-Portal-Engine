from django.urls import path
from . import views

urlpatterns = [
    path("auth/signup", views.signup),
    path("auth/login", views.login),
    path("auth/logout", views.logout),
    path("user/configure-caregiver", views.configure_caregiver),
    path("user/triage", views.user_triage),
    path("user/alerts", views.user_alerts),
    path("caregiver/alerts", views.caregiver_alerts),
    path("caregiver/copilot", views.caregiver_copilot),
    path("health", views.health_check),
]
