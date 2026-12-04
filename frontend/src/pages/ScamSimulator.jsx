import React, { useState } from "react";
import {
  GraduationCap,
  Mic,
  Square,
  Send,
  Award,
  CheckCircle2,
  XCircle,
  Volume2,
  VolumeX,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { trainingStep } from "../services/api";
import { voiceService } from "../services/voiceService";
import { SetupNotice } from "../components/SetupNotice";

const SCENARIO_LIST = [
  {
    id: "fake_bank_kyc",
    tag: "Banking",
    title: "Fake Bank KYC Verification",
    desc: "Caller threatens your bank account will be blocked today unless you verify KYC and share an OTP.",
  },
  {
    id: "fake_courier",
    tag: "Delivery",
    title: "Fake Courier Delivery Charge",
    desc: "Agent claims a parcel is held up and asks you to pay Rs. 25 via an unknown link.",
  },
  {
    id: "digital_arrest",
    tag: "Impersonation",
    title: "Digital Arrest Threat",
    desc: "Caller pretends to be Cyber Police claiming your Aadhaar is linked to an illegal parcel.",
  },
  {
    id: "lottery_scam",
    tag: "Prize Trap",
    title: "Lottery Winning Scam",
    desc: "Caller claims you won Rs. 25 Lakh and asks for a small processing fee first.",
  },
];

export function ScamSimulator({ language, t, onHistoryUpdated }) {
  const [selectedScenario, setSelectedScenario] = useState(null);
  const [conversation, setConversation] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shouldConclude, setShouldConclude] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [error, setError] = useState(null);

  const speakLine = (text, meta) => {
    if (!text) return;
    voiceService.speak({
      text,
      language,
      bcp47Locale: meta?.bcp47_locale,
      rate: 0.92,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const startScenario = async (scenario) => {
    setError(null);
    setEvaluation(null);
    setShouldConclude(false);
    setSelectedScenario(scenario);
    setLoading(true);
    voiceService.stopSpeaking();

    try {
      const data = await trainingStep({
        scenario_id: scenario.id,
        language,
        action: "start",
      });
      setConversation([{ role: "assistant", content: data.scammer_message }]);
      speakLine(data.spoken_response, data.voice_metadata);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendReply = async (e) => {
    e?.preventDefault();
    const cleaned = replyText.trim();
    if (!cleaned || !selectedScenario) return;

    const updated = [...conversation, { role: "user", content: cleaned }];
    setConversation(updated);
    setReplyText("");
    setError(null);
    setLoading(true);
    voiceService.stopSpeaking();

    try {
      const data = await trainingStep({
        scenario_id: selectedScenario.id,
        conversation: updated,
        language,
        action: "next_turn",
      });
      setConversation((prev) => [
        ...prev,
        { role: "assistant", content: data.scammer_message },
      ]);
      setShouldConclude(Boolean(data.should_conclude));
      speakLine(data.spoken_response, data.voice_metadata);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEvaluate = async () => {
    if (!selectedScenario) return;
    setError(null);
    setLoading(true);
    voiceService.stopSpeaking();

    try {
      const data = await trainingStep({
        scenario_id: selectedScenario.id,
        conversation,
        language,
        action: "evaluate",
      });
      setEvaluation(data);
      onHistoryUpdated?.();
      speakLine(data.spoken_feedback, data.voice_metadata);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceReply = async () => {
    if (isListening) {
      voiceService.stopListening();
      setIsListening(false);
      return;
    }
    setError(null);
    setIsListening(true);
    await voiceService.startListening({
      language,
      onInterim: (combined) => setReplyText(combined),
      onFinal: (finalTxt) => setReplyText(finalTxt),
      onError: (msg) => {
        setError({ message: msg });
        setIsListening(false);
      },
      onEnd: () => setIsListening(false),
    });
  };

  const resetSimulator = () => {
    voiceService.stopListening();
    voiceService.stopSpeaking();
    setSelectedScenario(null);
    setConversation([]);
    setReplyText("");
    setEvaluation(null);
    setShouldConclude(false);
    setError(null);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Always clearly labeled as fictional simulation */}
      <div className="rounded-2xl bg-navy-900 text-white px-5 py-3.5 font-bold text-sm sm:text-base flex items-center gap-3 shadow-sm border border-navy-700">
        <GraduationCap className="w-6 h-6 shrink-0 text-amber-300" />
        <span>{t.simulator.fictionalBadge}</span>
      </div>

      {!selectedScenario && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-navy-900 tracking-tight">
              {t.simulator.title}
            </h1>
            <p className="mt-2 text-base sm:text-lg text-slate-600">
              {t.simulator.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SCENARIO_LIST.map((sc, idx) => (
              <div
                key={sc.id}
                className="group rounded-3xl border border-slate-200 hover:border-electric-400 bg-surface-subtle/60 hover:bg-white p-6 flex flex-col justify-between gap-5 transition-all hover:shadow-card"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-electric-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
                      Scenario 0{idx + 1} • {sc.tag}
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-navy-900">{sc.title}</h2>
                  <p className="text-base text-slate-600 leading-relaxed">{sc.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => startScenario(sc)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-navy-900 group-hover:bg-electric-600 text-white font-bold px-5 py-3.5 text-base transition-colors"
                >
                  <span>{t.simulator.startBtn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedScenario && !evaluation && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full">
                Fictional Roleplay • {selectedScenario.tag}
              </span>
              <h2 className="mt-2 text-xl sm:text-2xl font-extrabold text-navy-900">
                {selectedScenario.title}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={() => {
                    voiceService.stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 text-white font-bold px-3.5 py-2 text-sm"
                >
                  <VolumeX className="w-4 h-4" />
                  <span>Stop Voice</span>
                </button>
              )}
              <button
                type="button"
                onClick={resetSimulator}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Change Scenario
              </button>
            </div>
          </div>

          {/* Conversation transcript */}
          <div className="space-y-3.5 max-h-96 overflow-y-auto pr-1">
            {conversation.map((turn, idx) => {
              const isScammer = turn.role === "assistant";
              return (
                <div
                  key={idx}
                  className={`rounded-2xl p-4 sm:p-5 text-base sm:text-lg leading-relaxed ${
                    isScammer
                      ? "bg-rose-50/90 border border-rose-200 text-slate-900 mr-4 sm:mr-10"
                      : "bg-blue-50/90 border border-blue-200 text-navy-950 ml-4 sm:ml-10"
                  }`}
                >
                  <p className="text-xs font-extrabold uppercase tracking-wider mb-1.5 text-slate-500">
                    {isScammer ? "Fictional Scammer Caller" : "Your Response"}
                  </p>
                  <p>{turn.content}</p>
                </div>
              );
            })}
          </div>

          <SetupNotice error={error} />

          {/* User response via Voice or Text */}
          <form onSubmit={handleSendReply} className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={toggleVoiceReply}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3.5 font-bold text-base shrink-0 transition-colors ${
                  isListening
                    ? "bg-red-600 text-white"
                    : "bg-navy-900 text-white hover:bg-navy-800"
                }`}
              >
                {isListening ? (
                  <>
                    <Square className="w-5 h-5 fill-current" />
                    <span>Stop Mic</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    <span>Speak Reply</span>
                  </>
                )}
              </button>

              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={t.simulator.replyPlaceholder}
                className="flex-1 rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base"
              />

              <button
                type="submit"
                disabled={loading || !replyText.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-electric-500 hover:bg-electric-600 disabled:opacity-50 text-white font-bold px-6 py-3.5 text-base"
              >
                <Send className="w-4 h-4" />
                <span>{t.simulator.sendReplyBtn}</span>
              </button>
            </div>

            {conversation.some((c) => c.role === "user") && (
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm sm:text-base text-slate-600">
                  {shouldConclude
                    ? "Great! Ready to see your score and coaching tips?"
                    : "You can reply once more or finish anytime to see your score."}
                </p>
                <button
                  type="button"
                  onClick={handleEvaluate}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-6 py-3.5 text-base shadow-sm"
                >
                  <Award className="w-5 h-5" />
                  <span>{loading ? "Evaluating..." : t.simulator.finishBtn}</span>
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {evaluation && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-elevated p-6 sm:p-8 space-y-6 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-electric-700">
                {evaluation.scenario_title}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
                {t.simulator.scoreTitle}: {evaluation.awareness_score}/100
              </h2>
              <div className="w-56 h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    evaluation.awareness_score >= 75
                      ? "bg-emerald-600"
                      : evaluation.awareness_score >= 50
                      ? "bg-amber-500"
                      : "bg-red-600"
                  }`}
                  style={{ width: `${evaluation.awareness_score}%` }}
                />
              </div>
            </div>

            {isSpeaking ? (
              <button
                type="button"
                onClick={() => {
                  voiceService.stopSpeaking();
                  setIsSpeaking(false);
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-3.5 text-base"
              >
                <VolumeX className="w-5 h-5" />
                <span>Stop Voice</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => speakLine(evaluation.spoken_feedback, evaluation.voice_metadata)}
                className="inline-flex items-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-5 py-3.5 text-base"
              >
                <Volume2 className="w-5 h-5 text-blue-300" />
                <span>Listen to Feedback</span>
              </button>
            )}
          </div>

          {/* 4 Core Evaluation Checks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: "Identified the scam", ok: evaluation.identified_scam },
              { label: "Refused to share OTP / PIN", ok: evaluation.refused_otp },
              { label: "Avoided transferring money", ok: evaluation.avoided_transfer },
              { label: "Verified caller independently", ok: evaluation.verified_independently },
            ].map((item, idx) => (
              <div
                key={idx}
                className={`flex items-center gap-3 rounded-2xl border p-4 font-bold text-base ${
                  item.ok
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                {item.ok ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                )}
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-blue-50/80 border border-blue-200 p-5 space-y-2">
            <h3 className="font-extrabold text-navy-900 text-lg">Best Response Example</h3>
            <p className="text-base text-slate-900 leading-relaxed">{evaluation.correct_response}</p>
          </div>

          {evaluation.mistakes_made?.length > 0 && (
            <div>
              <h3 className="font-extrabold text-navy-900 text-lg mb-2">Mistakes Made</h3>
              <ul className="list-disc list-inside space-y-1.5 text-base text-slate-800">
                {evaluation.mistakes_made.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {evaluation.warning_signs_missed?.length > 0 && (
            <div>
              <h3 className="font-extrabold text-navy-900 text-lg mb-2">Warning Signs to Watch For</h3>
              <ul className="list-disc list-inside space-y-1.5 text-base text-slate-800">
                {evaluation.warning_signs_missed.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-surface-subtle/80 border border-slate-200 p-5">
            <h3 className="font-extrabold text-navy-900 text-lg mb-1">Key Takeaway</h3>
            <p className="text-base text-slate-800 leading-relaxed">
              {evaluation.educational_explanation}
            </p>
          </div>

          <button
            type="button"
            onClick={resetSimulator}
            className="inline-flex items-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-6 py-3.5 text-base"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Practice Another Scenario</span>
          </button>
        </div>
      )}
    </div>
  );
}
