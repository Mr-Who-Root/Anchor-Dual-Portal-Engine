from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime

# Auth Schemas
class UserSignup(BaseModel):
    email: EmailStr
    password: str
    role: str = Field(..., description="'USER' or 'CAREGIVER'")
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class CaregiverConfig(BaseModel):
    caregiver_email: EmailStr
    caregiver_name: str

# User Crisis Triage Schemas
class AnchorTriageRequest(BaseModel):
    input_text: str = Field(..., description="Crisis statement or audio transcription from user")

class AnchorTriageResponse(BaseModel):
    user_grounding_script: str = Field(..., description="2-sentence grounding script spoken aloud to user")
    risk_level: str = Field(..., description="Risk severity: LOW, MODERATE, HIGH_CRISIS")
    caregiver_script: str = Field(..., description="Emergency action / guidance for caregiver alert feed")

# Alert Schema stored in DB/Memory
class CrisisAlert(BaseModel):
    id: str
    user_name: str
    user_email: str
    timestamp: str
    input_text: str
    risk_level: str
    recommended_caregiver_action: str

# Caregiver Co-Pilot Schemas
class CaregiverCoPilotRequest(BaseModel):
    situation_description: str = Field(..., description="Raw text or transcript from caregiver")

class CaregiverCoPilotResponse(BaseModel):
    de_escalation_script: str = Field(..., description="Exact words for caregiver to speak")
    psychological_boundaries: List[str] = Field(..., description="Rules on what NOT to do/say")
    recommended_tone: str = Field(..., description="Guidance on vocal tone and posture")
