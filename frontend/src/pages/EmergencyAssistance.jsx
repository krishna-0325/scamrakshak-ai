import React, { useEffect, useRef, useState } from "react";
import {
  PhoneCall,
  ExternalLink,
  Landmark,
  FileCheck2,
  ShieldAlert,
  Download,
  CheckCircle2,
  Volume2,
  VolumeX,
  RotateCcw,
  SkipForward,
  FileText,
  Send,
  AlertTriangle,
  Sparkles,
  Loader2,
} from "lucide-react";
import { MicButton } from "../components/MicButton";
import { SetupNotice } from "../components/SetupNotice";
import {
  fetchFraudReportPdfBlob,
  sendVoiceIncidentAudioTurn,
  sendVoiceIncidentTurn,
} from "../services/api";
import { voiceService } from "../services/voiceService";

const MACHINE_TO_MIC_STATE = {
  IDLE: "idle",
  LISTENING: "listening",
  TRANSCRIBING: "processing",
  ANALYZING: "processing",
  ASKING_FOLLOWUP: "idle",
  WAITING_FOR_USER: "idle",
  GENERATING_REPORT: "processing",
  REPORT_READY: "success",
  ERROR: "error",
};

export function EmergencyAssistance({ language, t, onHistoryUpdated }) {
  const [flowState, setFlowState] = useState("IDLE");
  const [voiceMode, setVoiceMode] = useState(null);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [typedFallback, setTypedFallback] = useState("");
  const [micNotice, setMicNotice] = useState("");
  const [apiError, setApiError] = useState(null);

  const [messages, setMessages] = useState([]);
  const [incidentState, setIncidentState] = useState(null);
  const [questionsAskedCount, setQuestionsAskedCount] = useState(0);
  const [askedFields, setAskedFields] = useState([]);
  const [lastAskedField, setLastAskedField] = useState(null);
  const [emergencyAlert, setEmergencyAlert] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);

  const [report, setReport] = useState(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState("");
  const [pdfReady, setPdfReady] = useState(false);
  const [pdfError, setPdfError] = useState("");

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [lastAiSpokenText, setLastAiSpokenText] = useState("");
  const [lastAiVoiceMeta, setLastAiVoiceMeta] = useState(null);
  const [autoListenAfterAi, setAutoListenAfterAi] = useState(true);

  const latestTranscriptRef = useRef("");
  latestTranscriptRef.current = liveTranscript;
  const usedVoiceRef = useRef(false);
  const autoListenTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
      voiceService.stopListening();
      voiceService.stopSpeaking();
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const preparePdfAutomatically = async (generatedReport) => {
    setPdfReady(false);
    setPdfError("");
    try {
      const blob = await fetchFraudReportPdfBlob(generatedReport);
      setPdfBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
      setPdfReady(true);
    } catch (err) {
      setPdfError(err.message || "Could not prepare PDF preview automatically.");
    }
  };

  const speakAiText = (text, voiceMeta, { allowAutoListen = false } = {}) => {
    if (!text) return;
    setLastAiSpokenText(text);
    setLastAiVoiceMeta(voiceMeta || null);
    voiceService.speak({
      text,
      language,
      bcp47Locale: voiceMeta?.bcp47_locale,
      rate: voiceMeta?.speech_rate || 0.92,
      onStart: () => setIsSpeaking(true),
      onEnd: () => {
        setIsSpeaking(false);
        if (allowAutoListen && usedVoiceRef.current && autoListenAfterAi) {
          autoListenTimerRef.current = setTimeout(() => {
            startVoiceListening();
          }, 450);
        }
      },
      onError: () => setIsSpeaking(false),
    });
  };

  const applyTurnResponse = async (data, userSpokenText) => {
    if (userSpokenText) {
      setMessages((prev) => [
        ...prev,
        { role: "user", content: userSpokenText },
        {
          role: "assistant",
          content: data.assistant_message,
          emergencyLine: data.emergency_spoken_instruction,
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.assistant_message,
          emergencyLine: data.emergency_spoken_instruction,
        },
      ]);
    }

    setIncidentState(data.incident_state);
    setQuestionsAskedCount(data.questions_asked_count);
    setAskedFields(data.asked_fields || []);
    setLastAskedField(data.follow_up_target_field || null);
    setEmergencyAlert(Boolean(data.emergency_alert));
    setProgressPercent(data.progress_percent ?? 0);
    setLiveTranscript("");

    if (data.state === "REPORT_READY" && data.report) {
      setFlowState("GENERATING_REPORT");
      setReport(data.report);
      onHistoryUpdated?.();
      await preparePdfAutomatically(data.report);
      setFlowState("REPORT_READY");
      speakAiText(data.spoken_response, data.voice_metadata, {
        allowAutoListen: false,
      });
    } else {
      setFlowState("ASKING_FOLLOWUP");
      speakAiText(data.spoken_response, data.voice_metadata, {
        allowAutoListen: true,
      });
    }
  };

  const submitTextTurn = async (
    textToSend,
    { skipCurrent = false, forceGenerate = false, source = "text" } = {}
  ) => {
    const cleaned = (textToSend || "").trim();
    if (!cleaned && !skipCurrent && !forceGenerate) {
      setFlowState("ERROR");
      setMicNotice("Please speak or type what happened before sending.");
      return;
    }

    setApiError(null);
    setMicNotice("");
    voiceService.stopSpeaking();
    setFlowState(forceGenerate ? "GENERATING_REPORT" : "ANALYZING");

    try {
      const historyPayload = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const data = await sendVoiceIncidentTurn({
        transcript: cleaned,
        language,
        current_state: incidentState,
        conversation_history: historyPayload,
        questions_asked_count: questionsAskedCount,
        asked_fields: askedFields,
        last_asked_field: lastAskedField,
        skip_current: skipCurrent,
        force_generate: forceGenerate,
        session_report_id: report?.report_id || null,
        source,
      });
      await applyTurnResponse(
        data,
        skipCurrent ? "(Skipped question)" : forceGenerate && !cleaned ? "(Generate report)" : cleaned
      );
    } catch (err) {
      setFlowState("ERROR");
      setApiError(err);
    }
  };

  const submitAudioTurn = async (blob) => {
    setApiError(null);
    setMicNotice("");
    voiceService.stopSpeaking();
    setFlowState("TRANSCRIBING");

    try {
      const historyPayload = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const data = await sendVoiceIncidentAudioTurn({
        blob,
        language,
        currentState: incidentState,
        conversationHistory: historyPayload,
        questionsAskedCount,
        askedFields,
        lastAskedField,
        sessionReportId: report?.report_id || "",
      });
      await applyTurnResponse(data, data.user_transcript || "(Voice input)");
    } catch (err) {
      setFlowState("ERROR");
      setApiError(err);
    }
  };

  const startVoiceListening = async () => {
    if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
    setApiError(null);
    setMicNotice("");
    voiceService.stopSpeaking();
    usedVoiceRef.current = true;
    setFlowState("LISTENING");

    await voiceService.startListening({
      language,
      onModeChange: (mode) => setVoiceMode(mode),
      onInterim: (combined) => setLiveTranscript(combined),
      onFinal: (finalText) => setLiveTranscript(finalText),
      onAudioCaptured: (blob) => submitAudioTurn(blob),
      onError: (errMsg) => {
        usedVoiceRef.current = false;
        setFlowState("WAITING_FOR_USER");
        setMicNotice(errMsg);
      },
      onEnd: () => {
        setFlowState((curr) => (curr === "LISTENING" ? "WAITING_FOR_USER" : curr));
      },
    });
  };

  const handleMicButtonClick = () => {
    if (flowState === "LISTENING") {
      const modeUsed = voiceMode;
      voiceService.stopListening();
      if (modeUsed === "media-recorder") {
        setFlowState("TRANSCRIBING");
      } else {
        const spoken = latestTranscriptRef.current.trim();
        if (spoken) {
          submitTextTurn(spoken, { source: "voice" });
        } else {
          setFlowState("WAITING_FOR_USER");
        }
      }
    } else {
      startVoiceListening();
    }
  };

  const handleDownloadPdf = async () => {
    if (!report) return;
    let urlToUse = pdfBlobUrl;
    if (!urlToUse) {
      try {
        const blob = await fetchFraudReportPdfBlob(report);
        urlToUse = URL.createObjectURL(blob);
        setPdfBlobUrl(urlToUse);
        setPdfReady(true);
      } catch (err) {
        setPdfError(err.message || "PDF download failed.");
        return;
      }
    }
    const link = document.createElement("a");
    link.href = urlToUse;
    link.download = `ScamRakshak-Fraud-Report-${report.report_id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleStartNewReport = () => {
    if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
    voiceService.stopListening();
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    setFlowState("IDLE");
    setVoiceMode(null);
    setLiveTranscript("");
    setTypedFallback("");
    setMicNotice("");
    setApiError(null);
    setMessages([]);
    setIncidentState(null);
    setQuestionsAskedCount(0);
    setAskedFields([]);
    setLastAskedField(null);
    setEmergencyAlert(false);
    setProgressPercent(0);
    setReport(null);
    if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    setPdfBlobUrl("");
    setPdfReady(false);
    setPdfError("");
    setLastAiSpokenText("");
  };

  const stateLabels = {
    IDLE: t.emergency.tapToSpeak,
    LISTENING:
      voiceMode === "media-recorder"
        ? "Recording... Tap red square when finished"
        : "Listening... Speak naturally",
    TRANSCRIBING: "Understanding your voice...",
    ANALYZING: "Extracting incident details...",
    ASKING_FOLLOWUP: "Tap mic or reply to continue",
    WAITING_FOR_USER: t.emergency.tapToSpeak,
    GENERATING_REPORT: "Preparing your official PDF report...",
    REPORT_READY: "Fraud Report Ready",
    ERROR: "Microphone issue — you can also type below",
  };

  const displayAmount =
    incidentState?.amount_lost != null
      ? `${incidentState.currency || "INR"} ${Number(incidentState.amount_lost).toLocaleString("en-IN")}`
      : "Not provided";

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Immediate Emergency Safety Strip — ALWAYS visible, NEVER blocked by AI */}
      <section className="rounded-[2rem] bg-gradient-to-br from-red-800 via-red-700 to-rose-800 text-white shadow-elevated p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4" />
              <span>{emergencyAlert ? "Immediate Action Required" : "24×7 Emergency Fraud Assistance"}</span>
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              {t.emergency.heading}
            </h1>
            <p className="text-base sm:text-lg text-red-50/95">
              {t.emergency.subheading}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="tel:1930"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white hover:bg-red-50 text-red-700 font-extrabold px-6 py-4 text-lg shadow-md transition-colors"
            >
              <PhoneCall className="w-5 h-5" />
              <span>Call 1930 Now</span>
            </a>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-navy-950/80 hover:bg-navy-950 text-white border border-white/20 font-bold px-5 py-4 text-base transition-colors"
            >
              <span>cybercrime.gov.in</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* 4 Urgent Actions Always Visible */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: PhoneCall, title: t.emergency.call1930Title, desc: t.emergency.call1930Desc },
            { icon: ExternalLink, title: t.emergency.portalTitle, desc: t.emergency.portalDesc },
            { icon: Landmark, title: t.emergency.bankTitle, desc: t.emergency.bankDesc },
            { icon: FileCheck2, title: t.emergency.evidenceTitle, desc: t.emergency.evidenceDesc },
          ].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-3.5 text-sm"
              >
                <p className="font-bold text-white flex items-center gap-2">
                  <Icon className="w-4 h-4 shrink-0 text-amber-200" />
                  <span>{item.title}</span>
                </p>
                <p className="mt-1 text-red-100 text-xs sm:text-sm leading-relaxed">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Safety Promise */}
      <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-amber-950 font-semibold text-sm sm:text-base">
        {t.emergency.neverAskWarning}
      </div>

      {/* Voice Conversation + Live Extracted Summary Grid */}
      {flowState !== "REPORT_READY" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left / Main: Voice Assistant Stage */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-electric-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
                State: {flowState.replace(/_/g, " ")}
              </span>

              <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoListenAfterAi}
                  onChange={(e) => setAutoListenAfterAi(e.target.checked)}
                  className="rounded border-slate-300 text-electric-600"
                />
                <span>Auto-listen after AI question</span>
              </label>
            </div>

            {micNotice && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-amber-950"
              >
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-sm sm:text-base">{micNotice}</p>
              </div>
            )}

            {/* Large Voice Button */}
            <div className="rounded-3xl bg-gradient-to-b from-surface-subtle/80 to-white border border-slate-200/80 py-6 px-4 flex flex-col items-center">
              <MicButton
                state={MACHINE_TO_MIC_STATE[flowState] || "idle"}
                onClick={handleMicButtonClick}
                label={stateLabels[flowState]}
                stateLabels={t.micStates}
                sublabel={
                  flowState === "LISTENING"
                    ? "Tap the red square when you finish speaking."
                    : undefined
                }
              />

              {/* Voice Playback Controls */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={() => {
                      voiceService.stopSpeaking();
                      setIsSpeaking(false);
                    }}
                    className="inline-flex items-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 text-sm shadow-sm"
                  >
                    <VolumeX className="w-4 h-4" />
                    <span>{t.emergency.stopSpeakingBtn}</span>
                  </button>
                )}
                {!isSpeaking && lastAiSpokenText && (
                  <button
                    type="button"
                    onClick={() => speakAiText(lastAiSpokenText, lastAiVoiceMeta)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-navy-900 font-bold px-4 py-2.5 text-sm"
                  >
                    <Volume2 className="w-4 h-4 text-electric-600" />
                    <span>{t.emergency.replayAiBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Transcript Display while speaking */}
            {liveTranscript && (
              <div className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-electric-700 mb-1">
                  Live Transcript
                </p>
                <p className="text-base sm:text-lg text-navy-950 font-medium">
                  {liveTranscript}
                </p>
              </div>
            )}

            {/* Conversational History Cards */}
            {messages.length > 0 && (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={`rounded-2xl p-4 text-base leading-relaxed ${
                      msg.role === "user"
                        ? "bg-blue-50 border border-blue-200 text-navy-950 ml-4"
                        : "bg-slate-50 border border-slate-200 text-slate-900 mr-4"
                    }`}
                  >
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                      {msg.role === "user" ? "You" : "ScamRakshak AI"}
                    </p>
                    {msg.emergencyLine && (
                      <p className="mb-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm font-bold text-red-800">
                        {msg.emergencyLine}
                      </p>
                    )}
                    <p>{msg.content}</p>
                  </div>
                ))}
              </div>
            )}

            <SetupNotice error={apiError} />

            {/* Skip / Finish / Optional Text Fallback */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              {flowState === "ASKING_FOLLOWUP" && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => submitTextTurn("", { skipCurrent: true })}
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 font-bold px-4 py-2.5 text-sm"
                  >
                    <SkipForward className="w-4 h-4" />
                    <span>{t.emergency.skipQuestionBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => submitTextTurn("", { forceGenerate: true })}
                    className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 text-sm shadow-sm"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{t.emergency.generateNowBtn}</span>
                  </button>
                </div>
              )}

              {/* Unobtrusive single-line fallback if microphone isn't used */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!typedFallback.trim()) return;
                  usedVoiceRef.current = false;
                  const txt = typedFallback.trim();
                  setTypedFallback("");
                  submitTextTurn(txt, { source: "text" });
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={typedFallback}
                  onChange={(e) => setTypedFallback(e.target.value)}
                  placeholder={t.emergency.typeFallbackPlaceholder}
                  className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-base"
                />
                <button
                  type="submit"
                  disabled={!typedFallback.trim() || flowState === "ANALYZING" || flowState === "GENERATING_REPORT"}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white font-bold px-5 py-3 text-base"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.emergency.sendTextBtn}</span>
                </button>
              </form>

              {/* Quick sample utterance for effortless testing */}
              {messages.length === 0 && (
                <div className="pt-1">
                  <p className="text-xs font-bold text-slate-500 flex items-center gap-1 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-electric-500" />
                    <span>Example you can speak:</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      usedVoiceRef.current = false;
                      submitTextTurn(
                        "Kal mujhe ek phone aaya tha. Usne bola ki woh bank se bol raha hai aur mera KYC expire ho gaya hai. Usne mujhe ek link bheja aur maine us par payment kar di. Mere account se 15,000 rupaye kat gaye.",
                        { source: "text" }
                      );
                    }}
                    className="text-left rounded-2xl bg-surface-subtle hover:bg-blue-50 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 transition-colors"
                  >
                    “Kal mujhe ek phone aaya tha... KYC expire ho gaya hai... 15,000 rupaye kat gaye.”
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Incident Summary & Progress Panel */}
          <aside className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-navy-900">
                  Live Incident Summary
                </h2>
                <span className="text-sm font-extrabold text-electric-700">
                  {progressPercent}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-electric-500 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">
                Updates automatically as you speak—no manual form filling needed.
              </p>
            </div>

            <dl className="divide-y divide-slate-100 text-sm sm:text-base">
              {[
                ["Fraud Category", incidentState?.fraud_type || "Listening..."],
                ["Amount Lost", displayAmount],
                ["Payment Method", incidentState?.payment_method || "Not provided yet"],
                ["Incident Date", incidentState?.incident_date || "Not provided yet"],
                ["Approximate Time", incidentState?.incident_time || "Not provided"],
                ["Channel", incidentState?.communication_channel || "Not provided"],
                ["Transaction Ref", incidentState?.transaction_reference || "Not provided"],
                ["Suspicious Link / Phone", incidentState?.suspicious_link || incidentState?.suspicious_phone || "Not provided"],
              ].map(([k, v]) => (
                <div key={k} className="py-2.5 flex justify-between gap-4">
                  <dt className="font-semibold text-slate-600">{k}</dt>
                  <dd className="font-bold text-navy-900 text-right break-all">{v}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      )}

      {/* Automatic Report-Ready Success Screen */}
      {flowState === "REPORT_READY" && report && (
        <section className="bg-white rounded-3xl border-2 border-emerald-300 shadow-elevated overflow-hidden animate-fade-up">
          <div className="bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white border-b border-emerald-200 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="p-3.5 rounded-2xl bg-emerald-600 text-white shadow-sm shrink-0">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                  Report Ready • {report.report_id}
                </span>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-navy-900">
                  {report.report_title}
                </h2>
                <p className="mt-1 text-sm sm:text-base text-slate-600">
                  Generated automatically from your conversation on {report.generated_at}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-4 text-base shadow-sm transition-colors"
              >
                {pdfReady || !pdfError ? <Download className="w-5 h-5" /> : <Loader2 className="w-5 h-5 animate-spin" />}
                <span>{t.emergency.downloadPdfBtn}</span>
              </button>

              {isSpeaking ? (
                <button
                  type="button"
                  onClick={() => {
                    voiceService.stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-4 text-base"
                >
                  <VolumeX className="w-5 h-5" />
                  <span>{t.emergency.stopSpeakingBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => speakAiText(report.spoken_summary, lastAiVoiceMeta)}
                  className="inline-flex items-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-5 py-4 text-base"
                >
                  <Volume2 className="w-5 h-5 text-blue-300" />
                  <span>{t.emergency.listenReportBtn}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleStartNewReport}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 font-bold px-5 py-4 text-base"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.emergency.newReportBtn}</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {pdfError && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-amber-950 text-sm">
                {pdfError}
              </div>
            )}

            {/* Quick Voice/Text Correction after generation */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!typedFallback.trim()) return;
                const txt = typedFallback.trim();
                setTypedFallback("");
                submitTextTurn(txt, { forceGenerate: true, source: "text" });
              }}
              className="rounded-2xl bg-blue-50/70 border border-blue-200 p-4 flex flex-col sm:flex-row items-center gap-3"
            >
              <span className="text-sm font-bold text-navy-900 shrink-0">
                Need a correction?
              </span>
              <input
                type="text"
                value={typedFallback}
                onChange={(e) => setTypedFallback(e.target.value)}
                placeholder="e.g., Actually the amount was 20,000, not 15,000..."
                className="flex-1 w-full rounded-xl border border-blue-300 bg-white px-3.5 py-2.5 text-base"
              />
              <button
                type="submit"
                disabled={!typedFallback.trim()}
                className="rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white font-bold px-4 py-2.5 text-sm shrink-0"
              >
                Update Report
              </button>
            </form>

            {/* 7-Section Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <h3 className="font-extrabold text-navy-900 text-base uppercase tracking-wide">
                  1. Incident Summary
                </h3>
                <p className="text-slate-700 text-base">{report.incident_summary.short_description}</p>
                <p className="text-sm text-slate-600">
                  <strong>Category:</strong> {report.incident_summary.fraud_category}
                </p>
                <p className="text-sm text-slate-600">
                  <strong>Date / Time:</strong> {report.incident_summary.incident_date} ({report.incident_summary.approximate_time})
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <h3 className="font-extrabold text-navy-900 text-base uppercase tracking-wide">
                  2. Financial Details
                </h3>
                <p className="text-lg font-extrabold text-red-700">
                  {report.financial_details.amount_lost !== "Not provided"
                    ? `${report.financial_details.currency} ${report.financial_details.amount_lost}`
                    : "Amount: Not provided"}
                </p>
                <p className="text-sm text-slate-600">
                  <strong>Payment Method:</strong> {report.financial_details.payment_method}
                </p>
                <p className="text-sm text-slate-600">
                  <strong>Transaction Ref:</strong> {report.financial_details.transaction_reference}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <h3 className="font-extrabold text-navy-900 text-base uppercase tracking-wide">
                  3. Incident Description
                </h3>
                <p className="text-sm text-slate-700">
                  <strong>How approached:</strong> {report.incident_description_section.how_fraudster_approached}
                </p>
                <p className="text-sm text-slate-700">
                  <strong>What asked:</strong> {report.incident_description_section.what_victim_was_asked}
                </p>
                <p className="text-sm text-slate-700">
                  <strong>How loss occurred:</strong> {report.incident_description_section.how_loss_occurred}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5 space-y-2">
                <h3 className="font-extrabold text-navy-900 text-base uppercase tracking-wide">
                  4 &amp; 5. Evidence &amp; Actions Taken
                </h3>
                <p className="text-sm text-slate-700">
                  <strong>Phone:</strong> {report.evidence.suspicious_phone_numbers} | <strong>URL:</strong> {report.evidence.suspicious_urls}
                </p>
                <p className="text-sm text-slate-700">
                  <strong>Bank informed:</strong> {report.actions_taken_section.bank_informed} ·{" "}
                  <strong>1930 called:</strong> {report.actions_taken_section.helpline_1930_contacted} ·{" "}
                  <strong>Portal filed:</strong> {report.actions_taken_section.cybercrime_complaint_submitted}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 space-y-2">
              <h3 className="font-extrabold text-navy-900 text-base uppercase tracking-wide">
                6. Recommended Next Steps
              </h3>
              <ol className="list-decimal list-inside space-y-1 text-base text-slate-800">
                {report.recommended_next_steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-sm text-amber-950">
              <strong>7. Important Disclaimer:</strong> {report.disclaimer}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
