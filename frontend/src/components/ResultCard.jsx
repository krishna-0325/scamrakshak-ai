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
  ShieldAlert,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import { RiskBadge } from "./RiskBadge";
import { EmergencyBanner } from "./EmergencyBanner";

const VERDICT_THEMES = {
  SCAM: {
    headerBg: "bg-gradient-to-r from-red-50 via-rose-50/70 to-white border-red-200",
    barColor: "bg-red-600",
    iconWrap: "bg-red-600 text-white",
    Icon: ShieldAlert,
  },
  SUSPICIOUS: {
    headerBg: "bg-gradient-to-r from-amber-50 via-orange-50/60 to-white border-amber-200",
    barColor: "bg-amber-500",
    iconWrap: "bg-amber-500 text-white",
    Icon: AlertTriangle,
  },
  NOT_SURE: {
    headerBg: "bg-gradient-to-r from-slate-100 via-slate-50 to-white border-slate-200",
    barColor: "bg-slate-500",
    iconWrap: "bg-slate-600 text-white",
    Icon: HelpCircle,
  },
  NO_OBVIOUS_WARNING_SIGNS: {
    headerBg: "bg-gradient-to-r from-emerald-50 via-teal-50/50 to-white border-emerald-200",
    barColor: "bg-emerald-600",
    iconWrap: "bg-emerald-600 text-white",
    Icon: ShieldCheck,
  },
};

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

  const theme = VERDICT_THEMES[result.verdict] || VERDICT_THEMES.NOT_SURE;
  const VerdictIcon = theme.Icon;
  const confidencePct = Math.max(0, Math.min(100, Number(result.confidence || 0)));
  const rText = t?.result || {};

  const handleFollowUp = (e) => {
    e.preventDefault();
    if (!followUpText.trim() || !onFollowUpSubmit) return;
    onFollowUpSubmit(followUpText.trim());
    setFollowUpText("");
  };

  return (
    <div className="space-y-5 animate-fade-up">
      {(result.already_victim || result.verdict === "SCAM") && (
        <EmergencyBanner
          compact
          onOpenEmergency={onOpenEmergency}
          badgeLabel={rText.emergencyBadge || "24×7 Emergency SOS"}
          callLabel={rText.call1930Btn || "Call 1930"}
          guideLabel={rText.emergencyGuideBtn || "Emergency Guide"}
          title={
            result.already_victim
              ? (rText.victimTitle || "Immediate Action Needed – Call 1930 Now")
              : (rText.scamBannerTitle || "High Fraud Risk – Protect Yourself")
          }
          description={
            result.already_victim
              ? (rText.victimDesc || "If money has already been transferred, call 1930 immediately and report at cybercrime.gov.in to maximize chances of freezing the transfer.")
              : (rText.scamBannerDesc || "Do NOT share OTP, PIN, or transfer money. If you already shared details or lost funds, call 1930 right away.")
          }
        />
      )}

      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-elevated overflow-hidden">
        {/* Prominent Verdict Header */}
        <div className={`p-6 sm:p-8 border-b ${theme.headerBg}`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className={`p-3.5 rounded-2xl shadow-sm shrink-0 ${theme.iconWrap}`}>
                <VerdictIcon className="w-8 h-8" />
              </div>
              <div className="space-y-2.5">
                <RiskBadge verdict={result.verdict} language={language} size="lg" />
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:text-base text-slate-700">
                  <span className="font-bold text-navy-900">
                    {result.scam_category}
                  </span>
                  <span className="text-slate-400" aria-hidden="true">•</span>
                  <span>
                    {rText.patternSignal || "Pattern Signal"}: <strong className="text-navy-900">{confidencePct}/100</strong>
                  </span>
                </div>
                {/* Visual Signal Meter */}
                <div className="max-w-xs space-y-1">
                  <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${theme.barColor}`}
                      style={{ width: `${confidencePct}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-500">{result.confidence_note}</p>
                </div>
              </div>
            </div>

            {/* Voice Playback Action */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isSpeaking ? (
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
                    <span>{rText.speakingNow || "Speaking aloud..."}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onStopSpeaking}
                    className="inline-flex items-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-3.5 text-base shadow-sm transition-colors"
                  >
                    <VolumeX className="w-5 h-5" />
                    <span>{t.detector.stopSpeakBtn}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onReplay}
                  className="inline-flex items-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-5 py-3.5 text-base shadow-sm transition-colors"
                >
                  <Volume2 className="w-5 h-5 text-blue-300" />
                  <span>{t.detector.speakBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Plain Language Summary */}
          <div className="rounded-2xl bg-surface-subtle/70 border border-slate-200/80 p-5 sm:p-6">
            <p className="text-xs font-extrabold uppercase tracking-wider text-electric-700 mb-2">
              {rText.clearExplanation || "Why & What This Means"}
            </p>
            <p className="text-lg sm:text-xl text-navy-950 leading-relaxed font-semibold">
              {result.summary}
            </p>
            {result.reasoning && (
              <p className="mt-3 text-base text-slate-700 leading-relaxed">
                {result.reasoning}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Warning Signs */}
            {result.risk_signals && result.risk_signals.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-lg font-extrabold text-navy-900 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-amber-600" />
                  <span>{rText.warningSigns || "Detected Warning Signs"}</span>
                </h3>
                <ul className="space-y-2.5">
                  {result.risk_signals.map((signal, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 px-4 py-3.5 text-base text-slate-900"
                    >
                      <span className="mt-2 w-2 h-2 rounded-full bg-amber-600 shrink-0" />
                      <span>{signal}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Recommended Next Actions */}
            <div className={result.risk_signals?.length ? "space-y-3" : "lg:col-span-2 space-y-3"}>
              <h3 className="text-lg font-extrabold text-navy-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>{rText.nextSteps || "Recommended Next Steps"}</span>
              </h3>
              <ol className="space-y-2.5">
                {result.recommended_actions.map((action, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 px-4 py-3.5 text-base text-slate-900 font-medium"
                  >
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-600 text-white text-sm font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{action}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Follow-up Question */}
          {result.follow_up_question && onFollowUpSubmit && (
            <form
              onSubmit={handleFollowUp}
              className="rounded-2xl bg-blue-50/80 border border-blue-200 p-5 sm:p-6 space-y-3.5"
            >
              <div className="flex items-start gap-3">
                <HelpCircle className="w-6 h-6 text-electric-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-electric-700">
                    {t.detector.followUpTitle}
                  </p>
                  <p className="mt-1 text-lg font-bold text-navy-900">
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
                  className="flex-1 rounded-2xl border border-blue-300 bg-white px-4 py-3.5 text-base text-slate-900 shadow-sm"
                />
                <button
                  type="submit"
                  disabled={isSubmittingFollowUp || !followUpText.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white font-bold px-6 py-3.5 text-base shadow-sm"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.detector.sendFollowUp}</span>
                </button>
              </div>
            </form>
          )}

          {/* Safety Disclaimer */}
          <div className="flex items-start gap-3 rounded-2xl bg-slate-100/90 px-4 py-3.5 text-sm text-slate-600">
            <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{result.safety_disclaimer}</p>
          </div>

          {/* Bottom Actions */}
          {onReset && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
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
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold px-5 py-3.5 text-base transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.detector.readAloudBtn}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
