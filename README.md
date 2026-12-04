# ScamRakshak AI – India's Voice-First Digital Fraud Guardian

ScamRakshak AI is a multilingual, voice-first AI cybersecurity assistant built for Indian citizens—especially senior citizens aged 50–65—to detect digital scams before losing money, take immediate action if fraud has occurred, analyze suspicious screenshots, and practice scam awareness safely.

- **Hosted Frontend (Vercel)**: https://scamrakshak-ai-frontend.vercel.app/
- **QA Verification Report**: [ScamRakshak_AI_QA_Test_Report.pdf](ScamRakshak_AI_QA_Test_Report.pdf)

---

## Which Parts Work (Verified Status)

| Feature | Status | Notes |
| --- | --- | --- |
| **Voice & Text Scam Detector** (`POST /api/analyze`, `POST /api/analyze-audio`) | **Working End-to-End** | Verified across English, Hindi (`hi-IN`), and Hinglish (`en-IN` / `hi-IN`) with live Gemini (`gemini-3.5-flash-lite`) structured JSON verdicts, explainable warning signs, and spoken `SpeechSynthesis` playback. Includes `MediaRecorder` + Gemini audio fallback when browser `SpeechRecognition` is unavailable, plus text fallback. |
| **Emergency 1930 Assistance** (`POST /api/emergency`) | **Working End-to-End** | Immediately displays **Call 1930**, `cybercrime.gov.in`, official bank guidance, and evidence steps without waiting for AI. Generates downloadable `.txt` incident reports and never requests OTP, PIN, CVV, or passwords. |
| **Screenshot Scam Analyzer** (`POST /api/analyze-screenshot`) | **Working End-to-End** | Supports JPG/JPEG/PNG up to 8 MB via Gemini multimodal vision; extracts text, flags insufficient evidence on blank/unclear screenshots, and speaks the assessment. |
| **Scam Awareness Simulator** (`POST /api/training/evaluate`) | **Working End-to-End** | Clearly labeled fictional training across 4 Indian scenarios (`fake_bank_kyc`, `fake_courier`, `digital_arrest`, `lottery_scam`) with voice/text turns and 4-point evaluation scoring. |
| **Safety History** (`GET` / `DELETE /api/history`) | **Working End-to-End** | Local SQLite persistence (`scamrakshak.db`) with automatic OTP/card redaction and one-click clear. *(On Render free tier, `/tmp/scamrakshak.db` resets on container restart.)* |
| **Mobile Responsiveness (`375×812`)** | **Verified** | Single-column responsive layout and 6-tab bottom dock verified with zero horizontal overflow. |

**Known Browser Limitations**:
- Browser Web Speech API (`SpeechRecognition` & `SpeechSynthesis`) works best in Google Chrome and Microsoft Edge; embedded IDE webviews may block OS microphone hardware (text input and audio recording fallback remain available).
- On Render's free tier, the backend sleeps after ~15 minutes of inactivity, so the first request after idle takes ~30–50 seconds to wake up.

---

## Core Features

1. **Home Dashboard**: Senior-friendly high-contrast interface with a large animated microphone button, Hindi / English / Hinglish language switcher, recent safety checks, and prominent **1930 National Cyber Crime Helpline** access.
2. **Live Voice Scam Detector**:
   - Browser Web Speech API (`SpeechRecognition`) captures Hindi (`hi-IN`) and Indian English / Hinglish (`en-IN`) speech with live transcript display and text fallback.
   - Multi-turn context-aware Gemini analysis (`google-genai` SDK) with strict Pydantic structured JSON output.
   - Spoken explanations via `SpeechSynthesis` with **Stop Speaking** and **Replay Response** controls.
   - Detects 10 Indian fraud patterns: fake bank calls, fake KYC updates, OTP/PIN/CVV requests, digital arrest threats, fake courier messages, UPI payment scams, lottery scams, investment fraud, phishing links, and authority impersonation.
   - Asks at most 2 follow-up questions when context is insufficient and never declares a message "100% safe".
3. **Emergency Fraud Assistance**:
   - Immediately displays urgent actions (**Call 1930**, **cybercrime.gov.in**, official bank contact, evidence preservation) without waiting for AI.
   - Conversational incident summary form (never requests OTP, PIN, CVV, or passwords) with one-click `.txt` report download.
4. **Screenshot Scam Analyzer**:
   - Upload JPG, PNG, or JPEG screenshots of SMS, WhatsApp chats, or payment notifications.
   - Uses Gemini Multimodal Vision to extract text, assess fraud signals, and flag insufficient evidence when images are unclear or incomplete.
5. **Scam Awareness Simulator**:
   - Clearly labeled **Fictional Training Simulation** across 4 Indian scenarios (Fake Bank KYC, Fake Courier Fee, Digital Arrest Threat, Lottery Winning Scam).
   - Supports voice or text responses and evaluates awareness score, OTP refusal, avoiding money transfer, and independent verification.
6. **Safety History**:
   - Local SQLite persistence (`scamrakshak.db`) storing redacted non-sensitive summaries with a one-click Clear History option.

---

## Architecture Overview

```
scamrakshak-ai/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── main.py                 # FastAPI app, CORS, /api/health
│   ├── config.py               # Environment configuration loader
│   ├── requirements.txt
│   ├── .env.example
│   ├── models/schemas.py       # Pydantic request/response schemas
│   ├── database/db.py          # SQLite persistence
│   ├── safety/safety_rules.py  # Credential redaction, victim detection, output guardrails
│   ├── services/
│   │   ├── gemini_service.py   # google-genai SDK wrapper with timeout, retries, JSON validation
│   │   ├── scam_detector.py    # Multi-turn scam analysis + prompt engineering
│   │   ├── ocr_service.py      # Screenshot validation + multimodal vision analysis
│   │   └── voice_service.py    # Extensible SpeechProviderInterface (Web Speech default)
│   ├── routes/
│   │   ├── analyze.py          # POST /api/analyze
│   │   ├── emergency.py        # POST /api/emergency
│   │   ├── screenshot.py       # POST /api/analyze-screenshot
│   │   ├── training.py         # POST /api/training/evaluate
│   │   └── history.py          # GET & DELETE /api/history
│   └── tests/test_api.py       # Automated pytest suite
└── frontend/
    ├── package.json
    ├── vite.config.js          # Proxies /api -> http://127.0.0.1:8000
    ├── tailwind.config.js
    └── src/
        ├── App.jsx
        ├── constants/translations.js
        ├── services/
        │   ├── api.js
        │   └── voiceService.js # Modular voice layer (swappable for streaming STT/TTS)
        ├── components/         # Logo, Navbar, MicButton, RiskBadge, ResultCard, EmergencyBanner
        └── pages/              # HomeDashboard, VoiceDetector, EmergencyAssistance, ScreenshotAnalyzer, ScamSimulator, SafetyHistory
```

---

## Setup Instructions

### Prerequisites
- Python 3.11+
- Node.js 18+ and npm
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Configure Environment Variables
```bash
cd backend
cp .env.example .env
# Edit backend/.env and set:
# GEMINI_API_KEY=your_actual_gemini_api_key
```

### 2. Run the Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Verify health endpoint: `http://localhost:8000/api/health`

### 3. Run the Frontend
```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge for full Web Speech API voice recognition and synthesis support.

---

## API Documentation

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service, database, and Gemini configuration status |
| `POST` | `/api/analyze` | Analyze voice/text transcript with conversation context |
| `POST` | `/api/analyze-audio` | Transcribe & analyze recorded voice audio via Gemini multimodal |
| `POST` | `/api/emergency` | Generate urgent 1930 actions + downloadable incident report |
| `POST` | `/api/analyze-screenshot` | Multipart JPG/PNG upload for OCR + scam analysis |
| `POST` | `/api/training/evaluate` | Start/continue/evaluate fictional scam simulation |
| `GET` | `/api/history` | List local SQLite safety check history |
| `DELETE` | `/api/history` | Clear local safety check history |

### Required `/api/analyze` JSON Output Schema
```json
{
  "verdict": "SCAM | SUSPICIOUS | NOT_SURE | NO_OBVIOUS_WARNING_SIGNS",
  "risk_level": "HIGH | MEDIUM | LOW | UNKNOWN",
  "confidence": 0,
  "summary": "Simple explanation",
  "risk_signals": [],
  "reasoning": "Brief explanation",
  "recommended_actions": [],
  "spoken_response": "",
  "follow_up_question": null
}
```

---

## Deployment (Render + Vercel)

1. **Backend on Render** (using [render.yaml](render.yaml)):
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - Environment Variables:
     - `GEMINI_API_KEY`: your Gemini API key
     - `GEMINI_MODEL`: `gemini-3.5-flash-lite`
     - `PYTHON_VERSION`: `3.12.8`
     - `CORS_ORIGINS`: your Vercel frontend URL (e.g., `https://scamrakshak-ai-frontend.vercel.app`)
     - `DATABASE_PATH`: `/tmp/scamrakshak.db`
2. **Frontend on Vercel** (using [frontend/vercel.json](frontend/vercel.json)):
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variable:
     - `VITE_API_BASE_URL`: your Render backend URL (e.g., `https://scamrakshak-ai-backend.onrender.com`)

---

## Running Tests

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Covered Scenarios
- Bank account block + OTP request -> `SCAM`
- Delayed courier + unknown payment link -> `SUSPICIOUS` or `SCAM`
- Police "digital arrest" money transfer threat (including Hindi) -> `SCAM`
- Ambiguous "My bank balance has been credited." -> `NO_OBVIOUS_WARNING_SIGNS` / `NOT_SURE` with explicit non-guarantee disclaimer
- Already transferred money to fraudulent UPI -> Immediate `1930` emergency guidance (`already_victim: true`)
- Missing `GEMINI_API_KEY` -> Graceful HTTP 503 setup error (never fakes AI output)
- Transient AI JSON/network error -> Safe fallback (`NOT_SURE` / `UNKNOWN`, `is_fallback: true`)
- Empty input rejection, screenshot mime validation, emergency report generation, and history persistence.
