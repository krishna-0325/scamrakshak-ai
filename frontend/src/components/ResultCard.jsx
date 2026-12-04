import React, { useState } from "react";
import {
  Volume2,
  VolumeX,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Info,
  HelpCircle,
  Send,
  RefreshCw,
} from "lucide-react";
import { RiskBadge } from "./RiskBadge";
import { EmergencyBanner } from "./EmergencyBanner";

export function ResultCard({
  result,
  language,
  t,
  isSpeaking,
  onReplay,
  onStopSpeaking,
  onReset,
  onFollowUpSubmit,
  onOpenEmergency,
  isSubmittingFollowUp = false,
}) {
  const [followUpText, setFollowUpText] = useState("");

  if (!result) return null;

  const handleFollowUp = (e) => {
    e.preventDefault();
    if (!followUpText.trim() || !onFollowUpSubmit) return;
    onFollowUpSubmit(followUpText.trim());
    setFollowUpText("");
  };

  return (
    <div className="space-y-5">
      {(result.already_victim || result.verdict === "SCAM") && (
        <EmergencyBanner
          compact
          onOpenEmergency={onOpenEmergency}
          title={
            result.already_victim
              ? "Immediate Action Needed – Call 1930 Now"
              : "High Fraud Risk – Protect Yourself"
          }
          description={
            result.already_victim
              ? "If money has already been transferred, call 1930 immediately and report at cybercrime.gov.in to maximize chances of freezing the transfer."
              : "Do NOT share OTP, PIN, or transfer money. If you already shared details or lost funds, call 1930 right away."
          }
        />
      )}

      <div className="bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6">
        {/* Top Row: Verdict + Audio Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-2">
            <RiskBadge verdict={result.verdict} language={language} size="lg" />
            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
              <span className="font-semibold text-navy-900">
                Category: {result.scam_category}
              </span>
              <span aria-hidden="true">•</span>
              <span>
                Signal Strength: <strong>{result.confidence}/100</strong>
              </span>
            </div>
            <p className="text-xs text-slate-500">{result.confidence_note}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSpeaking ? (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex items-center gap-2 rounded-2xl bg-red-100 hover:bg-red-200 text-red-800 font-bold px-4 py-3 text-base transition-colors"
              >
                <VolumeX className="w-5 h-5" />
                <span>{t.detector.stopSpeakBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex items-center gap-2 rounded-2xl bg-electric-500 hover:bg-electric-600 text-white font-bold px-4 py-3 text-base shadow-sm transition-colors"
              >
                <Volume2 className="w-5 h-5" />
                <span>{t.detector.speakBtn}</span>
              </button>
            )}
          </div>
        </div>

        {/* Spoken / Plain Summary */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
          <h3 className="text-base font-bold text-navy-900 mb-2">
            What This Means
          </h3>
          <p className="text-lg sm:text-xl text-slate-900 leading-relaxed font-medium">
            {result.summary}
          </p>
          {result.reasoning && (
            <p className="mt-3 text-base text-slate-700 leading-relaxed">
              {result.reasoning}
            </p>
          )}
        </div>

        {/* Warning Signs */}
        {result.risk_signals && result.risk_signals.length > 0 && (
          <div>
            <h3 className="text-lg font-bold text-navy-900 mb-3 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              <span>Detected Warning Signs</span>
            </h3>
            <ul className="space-y-2.5">
              {result.risk_signals.map((signal, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-xl bg-amber-50/70 border border-amber-200 px-4 py-3 text-base text-slate-900"
                >
                  <span className="mt-1 w-2 h-2 rounded-full bg-amber-600 shrink-0" />
                  <span>{signal}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Recommended Next Actions */}
        <div>
          <h3 className="text-lg font-bold text-navy-900 mb-3 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>Recommended Next Steps</span>
          </h3>
          <ol className="space-y-2.5">
            {result.recommended_actions.map((action, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-xl bg-emerald-50/60 border border-emerald-200 px-4 py-3 text-base text-slate-900 font-medium"
              >
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white text-sm font-bold shrink-0">
                  {idx + 1}
                </span>
                <span>{action}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Follow-up Question (if any and handler provided) */}
        {result.follow_up_question && onFollowUpSubmit && (
          <form
            onSubmit={handleFollowUp}
            className="rounded-2xl bg-blue-50 border-2 border-blue-200 p-5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <HelpCircle className="w-6 h-6 text-electric-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold uppercase tracking-wide text-electric-600">
                  {t.detector.followUpTitle}
                </p>
                <p className="mt-1 text-lg font-semibold text-navy-900">
                  {result.follow_up_question}
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={followUpText}
                onChange={(e) => setFollowUpText(e.target.value)}
                placeholder={t.detector.followUpPlaceholder}
                className="flex-1 rounded-xl border border-blue-300 bg-white px-4 py-3 text-base text-slate-900"
              />
              <button
                type="submit"
                disabled={isSubmittingFollowUp || !followUpText.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white font-bold px-5 py-3 text-base"
              >
                <Send className="w-4 h-4" />
                <span>{t.detector.sendFollowUp}</span>
              </button>
            </div>
          </form>
        )}

        {/* Safety Disclaimer */}
        <div className="flex items-start gap-2.5 rounded-2xl bg-slate-100 px-4 py-3.5 text-sm text-slate-700">
          <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
          <p>{result.safety_disclaimer}</p>
        </div>

        {/* Bottom Actions */}
        {onReset && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-6 py-3.5 text-base shadow-sm transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
              <span>{t.detector.clearBtn}</span>
            </button>
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold px-5 py-3.5 text-base"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t.detector.readAloudBtn}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
