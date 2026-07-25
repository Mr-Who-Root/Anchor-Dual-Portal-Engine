from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
import os, uuid
from datetime import datetime
from typing import List, Dict, Optional

import sys
from pathlib import Path
sys.path.append(str(Path(__file__).parent))

from schemas import (
    UserSignup, UserLogin, CaregiverConfig,
    AnchorTriageRequest, AnchorTriageResponse,
    CrisisAlert, CaregiverCoPilotRequest, CaregiverCoPilotResponse
)

app = FastAPI(title="Anchor Dual-Portal Engine", version="2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from dotenv import load_dotenv
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

load_dotenv()

# Initialize Gemini Client if API key present
gemini_key = os.environ.get("GEMINI_API_KEY")
client = genai.Client(api_key=gemini_key) if gemini_key and gemini_key != "your_api_key_here" else None

def send_email_alert(to_email: str, user_name: str, risk_level: str, user_statement: str, caregiver_action: str):
    smtp_server = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
    smtp_port = int(os.environ.get("SMTP_PORT", 465))
    smtp_from = os.environ.get("SMTP_FROM_ADDRESS", "")
    smtp_pass = os.environ.get("SMTP_PASSWORD", "")

    if not smtp_from or not smtp_pass or smtp_from == "letter2govind@gmail.com" and not smtp_pass:
        pass

    if not smtp_from or not smtp_pass:
        print("[SMTP Dispatch]: Skipped (missing SMTP credentials)")
        return

    try:
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"🚨 ALERT: Recovery Crisis Triggered by {user_name} [{risk_level}]"
        msg["From"] = smtp_from
        msg["To"] = to_email

        body_html = f"""
        <html>
        <body style="font-family: Arial, sans-serif; background-color: #0f172a; color: #f8fafc; padding: 20px;">
            <div style="max-width: 600px; margin: 0 auto; background-color: #1e293b; border-radius: 12px; padding: 24px; border: 1px solid #334155;">
                <h2 style="color: #f43f5e; margin-top: 0;">🚨 Anchor Crisis Alert Notification</h2>
                <p style="color: #e2e8f0;">Hello,</p>
                <p style="color: #cbd5e1;"><strong>{user_name}</strong> has just triggered a crisis alert via the <strong>Anchor Recovery Engine</strong>.</p>
                
                <div style="background-color: #0f172a; border-left: 4px solid #f43f5e; padding: 12px; margin: 16px 0; border-radius: 4px;">
                    <p style="margin: 0; color: #cbd5e1;"><strong>Urgency Level:</strong> <span style="color: #f43f5e; font-weight: bold;">{risk_level}</span></p>
                    <p style="margin: 8px 0 0 0; color: #e2e8f0;"><em>"{user_statement}"</em></p>
                </div>

                <div style="background-color: #0d948820; border: 1px solid #0d948880; padding: 14px; border-radius: 8px; margin: 16px 0;">
                    <h4 style="color: #2dd4bf; margin: 0 0 6px 0;">Suggested Caregiver Action:</h4>
                    <p style="margin: 0; color: #f1f5f9;">{caregiver_action}</p>
                </div>

                <p style="font-size: 12px; color: #94a3b8; margin-top: 24px;">This is an automated alert from Anchor Dual-Portal Engine.</p>
            </div>
        </body>
        </html>
        """
        msg.attach(MIMEText(body_html, "html"))

        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_server, smtp_port) as server:
                server.login(smtp_from, smtp_pass)
                server.sendmail(smtp_from, to_email, msg.as_string())
        else:
            with smtplib.SMTP(smtp_server, smtp_port) as server:
                server.starttls()
                server.login(smtp_from, smtp_pass)
                server.sendmail(smtp_from, to_email, msg.as_string())
                
        print(f"[SMTP Dispatch Success]: Email sent to {to_email}")
    except Exception as e:
        print(f"[SMTP Dispatch Error]: {e}")


# In-Memory Databases pre-seeded for immediate demo testing
USERS_DB: Dict[str, dict] = {
    "user@anchor.org": {
        "email": "user@anchor.org",
        "password": "password123",
        "role": "USER",
        "name": "Alex Rivera",
        "caregiver_email": "caregiver@anchor.org",
        "caregiver_name": "Sarah Rivera"
    },
    "caregiver@anchor.org": {
        "email": "caregiver@anchor.org",
        "password": "password123",
        "role": "CAREGIVER",
        "name": "Sarah Rivera",
        "caregiver_email": None,
        "caregiver_name": None
    }
}

ALERTS_DB: List[dict] = [
    {
        "id": "alert-sample-1",
        "user_name": "Alex Rivera",
        "user_email": "user@anchor.org",
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "input_text": "I feel an overwhelming urge to relapse right now, I am extremely panicked.",
        "risk_level": "HIGH_CRISIS",
        "recommended_caregiver_action": "Reach out immediately via call. Keep voice calm and reassuring. Do not ask pressuring questions."
    },
    {
        "id": "alert-sample-2",
        "user_name": "Alex Rivera",
        "user_email": "user@anchor.org",
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "input_text": "I'm having heavy physical tremors and feel very isolated.",
        "risk_level": "MODERATE",
        "recommended_caregiver_action": "Send a supportive text message letting Alex know you are nearby and available whenever they need a grounding talk."
    }
]

USER_TRIAGE_PROMPT = """
You are Anchor, a zero-typing crisis de-escalation engine for individuals recovering from substance use disorders.
Generate a comforting 2-sentence user grounding script and an emergency action for their caregiver.
Determine risk_level as LOW, MODERATE, or HIGH_CRISIS.
"""

CAREGIVER_COPILOT_PROMPT = """
You are an expert recovery counselor supporting a caregiver dealing with a loved one in acute substance recovery/distress.
The caregiver is anxious and high-stress.
Provide:
1. Exact, compassionate, de-escalating script to speak to their loved one.
2. Clear psychological boundaries (what NOT to say/do).
3. Recommended vocal tone.
"""

# ------------------- AUTH ENDPOINTS -------------------

@app.post("/api/v1/auth/signup")
async def signup(payload: UserSignup):
    email_clean = payload.email.lower().strip()
    if email_clean in USERS_DB:
        raise HTTPException(status_code=400, detail="User already exists")
    
    user_data = {
        "email": email_clean,
        "password": payload.password,
        "role": payload.role.upper(),
        "name": payload.name,
        "caregiver_email": None,
        "caregiver_name": None
    }
    USERS_DB[email_clean] = user_data
    return {"message": "User created successfully", "user": user_data}

@app.post("/api/v1/auth/login")
async def login(payload: UserLogin):
    email_clean = payload.email.lower().strip()
    user = USERS_DB.get(email_clean)
    if not user or user["password"] != payload.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"message": "Login successful", "user": user}

@app.post("/api/v1/user/configure-caregiver")
async def configure_caregiver(user_email: str, config: CaregiverConfig):
    email_clean = user_email.lower().strip()
    if email_clean not in USERS_DB:
        # Create user entry if configuring on the fly
        USERS_DB[email_clean] = {
            "email": email_clean,
            "password": "demo",
            "role": "USER",
            "name": email_clean.split("@")[0].capitalize(),
            "caregiver_email": config.caregiver_email.lower().strip(),
            "caregiver_name": config.caregiver_name
        }
    else:
        USERS_DB[email_clean]["caregiver_email"] = config.caregiver_email.lower().strip()
        USERS_DB[email_clean]["caregiver_name"] = config.caregiver_name
        
    return {"message": "Caregiver configured successfully", "user": USERS_DB[email_clean]}

# ------------------- USER CRISIS ENDPOINT -------------------

@app.post("/api/v1/user/triage", response_model=AnchorTriageResponse)
async def process_user_crisis(payload: AnchorTriageRequest, user_email: Optional[str] = "user@anchor.org"):
    user_email_clean = (user_email or "user@anchor.org").lower().strip()
    user = USERS_DB.get(user_email_clean, {"name": "Alex Rivera", "caregiver_email": "caregiver@anchor.org"})
    
    user_prompt = f"User '{user.get('name', 'User')}' states: '{payload.input_text}'."
    
    result = None
    if client:
        try:
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=user_prompt,
                config=types.GenerateContentConfig(
                    system_instruction=USER_TRIAGE_PROMPT,
                    response_mime_type="application/json",
                    response_schema=AnchorTriageResponse,
                    temperature=0.2,
                ),
            )
            result = AnchorTriageResponse.model_validate_json(response.text)
        except Exception as e:
            print(f"[Gemini API Call Exception]: {e}")
            result = None

    # Fallback generator if API key missing or call fails
    if not result:
        text_lower = payload.input_text.lower()
        if "relapse" in text_lower or "overwhelming" in text_lower or "panic" in text_lower or "emergency" in text_lower:
            risk = "HIGH_CRISIS"
            grounding = "Breathe in deeply through your nose for four seconds and hold. You are safe in this moment, and this surge of distress will pass as you anchor yourself."
            action = f"Immediate crisis trigger by {user.get('name', 'User')}. Contact them directly, offer a reassuring presence without pressure or judgment."
        elif "tremors" in text_lower or "anxious" in text_lower or "isolated" in text_lower:
            risk = "MODERATE"
            grounding = "Feel your feet grounded firm on the solid floor beneath you. Take a slow exhale and remind yourself that you have survived every difficult moment so far."
            action = f"Check in with {user.get('name', 'User')}. Send a calm message offering to sit together or talk over the phone."
        else:
            risk = "LOW"
            grounding = "Focus gently on your breath as it moves in and out. You are taking positive steps to care for your well-being right now."
            action = f"{user.get('name', 'User')} shared a low-intensity update. Send a quick supportive text when convenient."
        
        result = AnchorTriageResponse(
            user_grounding_script=grounding,
            risk_level=risk,
            caregiver_script=action
        )
    
    # Store alert in Caregiver's feed
    alert_record = {
        "id": str(uuid.uuid4()),
        "user_name": user.get("name", "Alex Rivera"),
        "user_email": user_email_clean,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "input_text": payload.input_text,
        "risk_level": result.risk_level,
        "recommended_caregiver_action": result.caregiver_script
    }
    ALERTS_DB.insert(0, alert_record) # Insert at top
    
    caregiver_recipient = user.get("caregiver_email") or "caregiver@anchor.org"
    send_email_alert(
        to_email=caregiver_recipient,
        user_name=user.get("name", "Alex Rivera"),
        risk_level=result.risk_level,
        user_statement=payload.input_text,
        caregiver_action=result.caregiver_script
    )
    
    print(f"[Alert Generated & Sent to Caregiver]: {alert_record['id']} for {caregiver_recipient}")
    
    return result

# ------------------- CAREGIVER PORTAL ENDPOINTS -------------------

@app.get("/api/v1/caregiver/alerts")
async def get_caregiver_alerts(caregiver_email: Optional[str] = None):
    if not caregiver_email:
        return ALERTS_DB
    
    caregiver_clean = caregiver_email.lower().strip()
    linked_user_emails = [
        u["email"] for u in USERS_DB.values() 
        if u.get("caregiver_email") == caregiver_clean
    ]
    
    filtered = [a for a in ALERTS_DB if a["user_email"] in linked_user_emails]
    # Return matched alerts or all alerts if demo mode
    return filtered if filtered else ALERTS_DB

@app.post("/api/v1/caregiver/copilot", response_model=CaregiverCoPilotResponse)
async def caregiver_copilot(payload: CaregiverCoPilotRequest):
    result = None
    if client:
        try:
            response = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=f"Situation: {payload.situation_description}",
                config=types.GenerateContentConfig(
                    system_instruction=CAREGIVER_COPILOT_PROMPT,
                    response_mime_type="application/json",
                    response_schema=CaregiverCoPilotResponse,
                    temperature=0.3,
                ),
            )
            result = CaregiverCoPilotResponse.model_validate_json(response.text)
        except Exception as e:
            print(f"[Gemini API Call Exception]: {e}")
            result = None

    if not result:
        # Fallback expert de-escalation response
        sit = payload.situation_description.lower()
        if "lock" in sit or "room" in sit or "door" in sit:
            script = "I care about you deeply and I am right outside. I won't force you or demand answers right now, but I am standing by whenever you feel ready to talk or just sit together."
            boundaries = [
                "Do NOT attempt to force open the door unless there is an immediate medical threat.",
                "Do NOT raise your voice, bang on the door, or issue ultimatums.",
                "Do NOT demand an explanation for why they locked the door."
            ]
            tone = "Speak in a slow, low-pitched, unhurried voice. Sound calm, calm-anchored, and steady."
        elif "yell" in sit or "arguing" in sit or "angry" in sit:
            script = "I hear that you're overwhelmed right now, and I want to respect your space. Let's take ten quiet minutes. I am here for you when we're both ready."
            boundaries = [
                "Do NOT argue back or correct their statements right now.",
                "Do NOT stand directly over them or block exit routes.",
                "Do NOT bring up past mistakes or relapse history."
            ]
            tone = "Neutral, soft, and completely non-defensive. Maintain relaxed posture and open hands."
        else:
            script = "I see how hard things feel right now. You don't have to carry this alone, and we can take this step by step. I am right here with you."
            boundaries = [
                "Do NOT offer instant unsolicited solutions or lecture them.",
                "Do NOT minimize their pain by saying 'it's fine' or 'calm down'.",
                "Do NOT leave abruptly without telling them where you are."
            ]
            tone = "Warm, steady, supportive, with a gentle, slow rhythm."

        result = CaregiverCoPilotResponse(
            de_escalation_script=script,
            psychological_boundaries=boundaries,
            recommended_tone=tone
        )
        
    return result

@app.get("/api/v1/health")
async def health_check():
    return {"status": "ok", "app": "Anchor Dual-Portal Engine", "version": "2.0"}

# Serve frontend build static files if dist directory exists (for single Render service deployment)
from fastapi.staticfiles import StaticFiles
dist_path = Path(__file__).parent.parent / "dist"
if dist_path.exists():
    app.mount("/", StaticFiles(directory=str(dist_path), html=True), name="frontend")

