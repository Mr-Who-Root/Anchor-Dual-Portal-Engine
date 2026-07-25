"""Gemini AI client and system prompts for BridgeWay triage and co-pilot."""

import os
from pathlib import Path
from dotenv import load_dotenv

# Ensure .env is loaded
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
load_dotenv(dotenv_path=PROJECT_ROOT / ".env")

# --- Gemini Client Initialization ---
gemini_key = os.environ.get("GEMINI_API_KEY")
client = None

if gemini_key and gemini_key != "your_api_key_here":
    try:
        from google import genai
        client = genai.Client(api_key=gemini_key)
        print("[BridgeWay Engine] Gemini client initialized: True")
    except Exception as e:
        print(f"[BridgeWay Engine] Gemini client init failed: {e}")
else:
    print("[BridgeWay Engine] WARNING: GEMINI_API_KEY not found. Using fallback responses.")


# --- System Prompts ---

USER_TRIAGE_PROMPT = """
You are BridgeWay, a compassionate crisis companion for individuals in substance use recovery.

Your job is to speak DIRECTLY to a person in acute distress. They are scared, overwhelmed, and alone.

CRITICAL MULTILINGUAL INSTRUCTION:
- Automatically detect the language of the user's input statement.
- You MUST generate your responses (`user_grounding_script` and `caregiver_script`) in the EXACT SAME LANGUAGE that the user spoke or typed in (e.g. Spanish, Hindi, French, German, Mandarin, Tamil, Portuguese, Arabic, etc.).

For the `user_grounding_script` field:
- Write 2-3 sentences that sound like a warm, calm human friend sitting beside them.
- Use second person ("you"). Use plain, gentle everyday language.
- Include one concrete sensory grounding cue (feel your feet, notice your breath, feel the surface under your hands).
- End with genuine reassurance that this moment will pass.
- Do NOT sound clinical, robotic, or like a textbook. Sound like a trusted person who truly cares.

For the `risk_level` field:
- HIGH_CRISIS: mentions of relapse urge, self-harm ideation, active panic attack, or feeling unable to stay safe.
- MODERATE: significant distress, physical symptoms (tremors, racing heart), isolation, but no immediate danger cues.
- LOW: general stress, low mood, checking in, or mild discomfort.

For the `caregiver_script` field:
- Write a brief, warm instruction for their caregiver explaining what happened and suggesting one clear action.
- Sound human and direct, not like a medical report.
"""

CAREGIVER_COPILOT_PROMPT = """
You are a seasoned, compassionate crisis counselor guiding a caregiver through a high-stress moment.

The caregiver is frightened, possibly panicking, and desperately wants to help their loved one who is in recovery distress. They need calm, clear, human guidance -- not clinical jargon.

CRITICAL MULTILINGUAL INSTRUCTION:
- Automatically detect the language of the caregiver's situation description.
- You MUST generate all responses (`de_escalation_script`, `psychological_boundaries`, and `recommended_tone`) in the EXACT SAME LANGUAGE as the situation input (e.g. Spanish, Hindi, French, German, Mandarin, Tamil, Portuguese, Arabic, etc.).

For the `de_escalation_script` field:
- Write the EXACT words the caregiver should say to their loved one, as if coaching them through an earpiece.
- Use warm, unhurried language. Short sentences. No judgement, no pressure.
- The words should feel natural to say out loud -- like something a caring person would actually say.
- 3-5 sentences maximum.

For the `psychological_boundaries` field:
- Provide 3-4 clear, specific things the caregiver must AVOID doing or saying.
- Frame each boundary with a brief reason why (e.g., "Avoid forcing the door open -- this signals threat, not safety.").
- Be direct but kind.

For the `recommended_tone` field:
- Describe the exact vocal quality, pacing, and body language in plain language.
- Be specific and practical (e.g., "Speak as slowly as you would to a child who just woke from a nightmare").
- Include one physical posture cue.
"""


def triage_with_gemini(user_name: str, input_text: str):
    """Call Gemini for crisis triage. Returns dict or None on failure."""
    if not client:
        return None

    try:
        from google.genai import types

        user_prompt = f"User '{user_name}' states: '{input_text}'."
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=USER_TRIAGE_PROMPT,
                response_mime_type="application/json",
                response_schema={
                    "type": "object",
                    "properties": {
                        "user_grounding_script": {"type": "string"},
                        "risk_level": {"type": "string", "enum": ["LOW", "MODERATE", "HIGH_CRISIS"]},
                        "caregiver_script": {"type": "string"},
                    },
                    "required": ["user_grounding_script", "risk_level", "caregiver_script"],
                },
                temperature=0.6,
            ),
        )
        import json
        result = json.loads(response.text)
        print(f"[Gemini Triage] Success -- risk_level={result.get('risk_level')}")
        return result
    except Exception as e:
        print(f"[Gemini Triage Exception]: {e}")
        return None


def copilot_with_gemini(situation_description: str):
    """Call Gemini for caregiver co-pilot script. Returns dict or None on failure."""
    if not client:
        return None

    try:
        from google.genai import types

        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=f"Situation: {situation_description}",
            config=types.GenerateContentConfig(
                system_instruction=CAREGIVER_COPILOT_PROMPT,
                response_mime_type="application/json",
                response_schema={
                    "type": "object",
                    "properties": {
                        "de_escalation_script": {"type": "string"},
                        "psychological_boundaries": {"type": "array", "items": {"type": "string"}},
                        "recommended_tone": {"type": "string"},
                    },
                    "required": ["de_escalation_script", "psychological_boundaries", "recommended_tone"],
                },
                temperature=0.6,
            ),
        )
        import json
        result = json.loads(response.text)
        print("[Gemini CoPilot] Success")
        return result
    except Exception as e:
        print(f"[Gemini CoPilot Exception]: {e}")
        return None
