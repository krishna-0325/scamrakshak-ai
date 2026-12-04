import React, { useEffect, useRef, useState } from "react";
import { Send, VolumeX, Sparkles, AlertTriangle, MessageSquareText } from "lucide-react";
import { MicButton } from "../components/MicButton";
import { ResultCard } from "../components/ResultCard";
import { SetupNotice } from "../components/SetupNotice";
import { analyzeScam, analyzeScamAudio } from "../services/api";
import { voiceService } from "../services/voiceService";

export function VoiceDetector({
  language,
  t,
  autoStartListening = false,
  onConsumeAutoStart,
  onHistoryUpdated,
  onNavigate,
}) {
  const [micState, setMicState] = useState("idle");
  const [voiceMode, setVoiceMode] = useState(null);
  const [transcript, setTranscript] = useState("");
  const [micMessage, setMicMessage] = useState("");
  const [result, setResult] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [conversationHistory, setConversationHistory] = useState([]);
  const [followUpCount, setFollowUpCount] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const latestTranscriptRef = useRef("");
  latestTranscriptRef.current = transcript;
  const autoStartedRef = useRef(false);

  const speakResponse = (spokenText, voiceMeta) => {
    if (!spokenText) return;
    voiceService.speak({
      text: spokenText,
      language,
      bcp47Locale: voiceMeta?.bcp47_locale,
      rate: voiceMeta?.speech_rate || 0.92,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleAnalysisSuccess = (data, usedTranscript) => {
    const resolvedText = data.transcript || usedTranscript;
    if (resolvedText) {
      setTranscript(resolvedText);
    }
    setResult(data);
    setMicState("success");
    setConversationHistory((prev) => [
      ...prev,
      { role: "user", content: resolvedText },
      { role: "assistant", content: data.summary },
    ]);
    if (data.follow_up_question) {
      setFollowUpCount((c) => c + 1);
    }
    onHistoryUpdated?.();
    speakResponse(data.spoken_response, data.voice_metadata);
  };

  const runAnalysis = async (textToAnalyze, { isFollowUp = false, source = "voice" } = {}) => {
    const cleaned = (textToAnalyze || "").trim();
    if (!cleaned) {
      setMicState("error");
      setMicMessage("Please speak or type a message first before checking.");
      return;
    }

    setApiError(null);
    setMicMessage("");
    setMicState("processing");
    voiceService.stopSpeaking();

    try {
      const data = await analyzeScam({
        transcript: cleaned,
        language,
        conversationHistory,
        followUpCount,
        source,
      });
      if (isFollowUp && !data.follow_up_question) {
        setFollowUpCount((c) => c + 1);
      }
      handleAnalysisSuccess(data, cleaned);
    } catch (err) {
      setMicState("error");
      setApiError(err);
    }
  };

  const runAudioAnalysis = async (blob) => {
    setApiError(null);
    setMicMessage("");
    setMicState("processing");
    voiceService.stopSpeaking();

    try {
      const data = await analyzeScamAudio({
        blob,
        language,
        followUpCount,
      });
      handleAnalysisSuccess(data, data.transcript || "(Voice recording)");
    } catch (err) {
      setMicState("error");
      setApiError(err);
    }
  };

  const startVoiceCapture = async () => {
    setApiError(null);
    setMicMessage("");
    voiceService.stopSpeaking();
    setMicState("listening");

    await voiceService.startListening({
      language,
      onModeChange: (mode) => setVoiceMode(mode),
      onInterim: (combined) => setTranscript(combined),
      onFinal: (finalText) => setTranscript(finalText),
      onAudioCaptured: (blob) => runAudioAnalysis(blob),
      onError: (errMsg) => {
        setMicState("error");
        setMicMessage(errMsg);
      },
      onEnd: () => {
        setMicState((current) => (current === "listening" ? "idle" : current));
      },
    });
  };

  const handleMicToggle = () => {
    if (micState === "listening") {
      const modeUsed = voiceMode;
      voiceService.stopListening();
      if (modeUsed === "media-recorder") {
        setMicState("processing");
      } else {
        setMicState("idle");
        if (latestTranscriptRef.current.trim()) {
          runAnalysis(latestTranscriptRef.current, { source: "voice" });
        }
      }
    } else {
      startVoiceCapture();
    }
  };

  useEffect(() => {
    if (autoStartListening && !autoStartedRef.current) {
      autoStartedRef.current = true;
      onConsumeAutoStart?.();
      startVoiceCapture();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartListening]);

  useEffect(() => {
    return () => {
      voiceService.stopListening();
      voiceService.stopSpeaking();
    };
  }, []);

  const handleReset = () => {
    voiceService.stopListening();
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    setMicState("idle");
    setVoiceMode(null);
    setTranscript("");
    setMicMessage("");
    setResult(null);
    setApiError(null);
    setConversationHistory([]);
    setFollowUpCount(0);
  };

  const micLabel = {
    idle: t.detector.tapToSpeak,
    listening:
      voiceMode === "media-recorder"
        ? "Recording voice... Tap red square when finished"
        : t.detector.listening,
    processing: t.detector.processing,
    success: t.detector.success,
    error: t.detector.error,
  }[micState];

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card overflow-hidden">
        {/* Clean Header */}
        <div className="px-6 sm:px-8 pt-6 sm:pt-8 pb-5 border-b border-slate-100 text-center max-w-2xl mx-auto space-y-2">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-navy-900 tracking-tight">
            {t.detector.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-600">
            {t.detector.subtitle}
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-7">
          {micMessage && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-amber-950"
            >
              <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-base space-y-0.5">
                <p className="font-bold">Microphone Notice</p>
                <p>{micMessage}</p>
              </div>
            </div>
          )}

          {/* Voice Capture Stage */}
          <div className="rounded-3xl bg-gradient-to-b from-surface-subtle/80 to-white border border-slate-200/80 py-7 px-4 flex flex-col items-center">
            <MicButton
              state={micState}
              onClick={handleMicToggle}
              label={micLabel}
              stateLabels={t.micStates}
              sublabel={
                micState === "listening"
                  ? "Tap the red square when you finish speaking."
                  : undefined
              }
            />

            {isSpeaking && (
              <button
                type="button"
                onClick={() => {
                  voiceService.stopSpeaking();
                  setIsSpeaking(false);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-3 text-base shadow-sm transition-colors"
              >
                <VolumeX className="w-5 h-5" />
                <span>{t.detector.stopSpeakBtn}</span>
              </button>
            )}
          </div>

          {/* Live Transcript & Text Fallback */}
          <div className="space-y-3">
            <label
              htmlFor="scam-transcript"
              className="flex items-center gap-2 text-base font-bold text-navy-900"
            >
              <MessageSquareText className="w-5 h-5 text-electric-600" />
              <span>{t.detector.transcriptLabel}</span>
            </label>
            <textarea
              id="scam-transcript"
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={t.detector.placeholder}
              className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 bg-slate-50/70 focus:bg-white px-4 py-3.5 text-lg text-slate-900 leading-relaxed transition-colors"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={micState === "processing" || !transcript.trim()}
                onClick={() => runAnalysis(transcript, { source: "text" })}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-electric-500 hover:bg-electric-600 disabled:opacity-50 text-white font-bold px-7 py-3.5 text-lg shadow-sm transition-all w-full sm:w-auto"
              >
                <Send className="w-5 h-5" />
                <span>{t.detector.analyzeBtn}</span>
              </button>

              {transcript && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-slate-600 hover:text-navy-900 font-semibold text-base px-4 py-2"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Quick Sample Scenarios */}
          {!result && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-sm font-bold text-slate-600 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-electric-500" />
                <span>{t.detector.examplesTitle}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {t.detector.examples.map((sample, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setTranscript(sample);
                      runAnalysis(sample, { source: "text" });
                    }}
                    className="text-left rounded-2xl bg-surface-subtle/70 hover:bg-blue-50 border border-slate-200/80 hover:border-blue-300 px-4 py-3 text-sm sm:text-base text-slate-800 font-medium transition-colors"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <SetupNotice error={apiError} />

      <ResultCard
        result={result}
        language={language}
        t={t}
        isSpeaking={isSpeaking}
        onReplay={() => speakResponse(result?.spoken_response, result?.voice_metadata)}
        onStopSpeaking={() => {
          voiceService.stopSpeaking();
          setIsSpeaking(false);
        }}
        onReset={handleReset}
        onFollowUpSubmit={(answer) => {
          setTranscript(answer);
          runAnalysis(answer, { isFollowUp: true, source: "text" });
        }}
        onOpenEmergency={() => onNavigate("emergency")}
        isSubmittingFollowUp={micState === "processing"}
      />
    </div>
  );
}
