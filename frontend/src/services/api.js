/**
 * API client for ScamRakshak AI FastAPI backend.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status, errorCode = null, setupInstructions = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
    this.setupInstructions = setupInstructions;
  }
}

async function parseResponse(response) {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload?.detail;
    if (detail && typeof detail === "object") {
      throw new ApiError(
        detail.message || "Request failed.",
        response.status,
        detail.error_code || null,
        detail.setup_instructions || []
      );
    }
    throw new ApiError(
      typeof detail === "string" ? detail : `Server error (${response.status})`,
      response.status
    );
  }

  return payload;
}

export async function checkHealth() {
  const res = await fetch(`${BASE_URL}/api/health`);
  return parseResponse(res);
}

export async function analyzeScam({
  transcript,
  language,
  conversationHistory = [],
  followUpCount = 0,
  source = "voice",
}) {
  const res = await fetch(`${BASE_URL}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transcript,
      language,
      conversation_history: conversationHistory,
      follow_up_count: followUpCount,
      source,
    }),
  });
  return parseResponse(res);
}

export async function analyzeScamAudio({
  blob,
  language,
  followUpCount = 0,
}) {
  const formData = new FormData();
  const ext = blob.type?.includes("ogg") ? "ogg" : blob.type?.includes("mp4") ? "mp4" : "webm";
  formData.append("file", blob, `voice-recording.${ext}`);
  formData.append("language", language);
  formData.append("follow_up_count", String(followUpCount));

  const res = await fetch(`${BASE_URL}/api/analyze-audio`, {
    method: "POST",
    body: formData,
  });
  return parseResponse(res);
}

export async function submitEmergencyReport(payload) {
  const res = await fetch(`${BASE_URL}/api/emergency`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function sendVoiceIncidentTurn(payload) {
  const res = await fetch(`${BASE_URL}/api/emergency/voice-turn`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function sendVoiceIncidentAudioTurn({
  blob,
  language,
  currentState = null,
  conversationHistory = [],
  questionsAskedCount = 0,
  askedFields = [],
  lastAskedField = "",
  sessionReportId = "",
}) {
  const formData = new FormData();
  const ext = blob.type?.includes("ogg") ? "ogg" : blob.type?.includes("mp4") ? "mp4" : "webm";
  formData.append("file", blob, `incident-voice.${ext}`);
  formData.append("language", language);
  formData.append("current_state_json", currentState ? JSON.stringify(currentState) : "");
  formData.append("conversation_history_json", JSON.stringify(conversationHistory));
  formData.append("questions_asked_count", String(questionsAskedCount));
  formData.append("asked_fields_json", JSON.stringify(askedFields));
  formData.append("last_asked_field", lastAskedField || "");
  formData.append("session_report_id", sessionReportId || "");

  const res = await fetch(`${BASE_URL}/api/emergency/voice-audio-turn`, {
    method: "POST",
    body: formData,
  });
  return parseResponse(res);
}

export async function fetchFraudReportPdfBlob(report) {
  const res = await fetch(`${BASE_URL}/api/report/pdf`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ report }),
  });
  if (!res.ok) {
    throw new ApiError(`Could not generate PDF (${res.status})`, res.status);
  }
  return res.blob();
}

export async function analyzeScreenshotFile({ file, language }) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("language", language);

  const res = await fetch(`${BASE_URL}/api/analyze-screenshot`, {
    method: "POST",
    body: formData,
  });
  return parseResponse(res);
}

export async function trainingStep(payload) {
  const res = await fetch(`${BASE_URL}/api/training/evaluate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseResponse(res);
}

export async function fetchHistory(limit = 50) {
  const res = await fetch(`${BASE_URL}/api/history?limit=${limit}`);
  return parseResponse(res);
}

export async function clearHistory() {
  const res = await fetch(`${BASE_URL}/api/history`, {
    method: "DELETE",
  });
  return parseResponse(res);
}
