import React from "react";
import {
  ShieldAlert,
  GraduationCap,
  Image as ImageIcon,
  ArrowRight,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { MicButton } from "../components/MicButton";
import { LanguageSelector } from "../components/LanguageSelector";
import { EmergencyBanner } from "../components/EmergencyBanner";
import { RiskBadge } from "../components/RiskBadge";

export function HomeDashboard({
  language,
  onLanguageChange,
  t,
  onNavigate,
  onStartVoiceCheck,
  recentHistory = [],
  backendHealth,
}) {
  return (
    <div className="space-y-8">
      {/* Backend Gemini Config Hint (honest status, never hides or fakes) */}
      {backendHealth && !backendHealth.gemini_configured && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 sm:p-5 text-amber-950">
          <p className="font-bold text-base">
            Setup Needed: Gemini API key is not configured yet
          </p>
          <p className="text-sm sm:text-base mt-1">
            {backendHealth.setup_message} Emergency 1930 guidance and History still work immediately.
          </p>
        </div>
      )}

      {/* Hero Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white shadow-xl p-6 sm:p-10">
        <div className="relative z-10 flex flex-col items-center text-center max-w-2xl mx-auto space-y-6">
          <LanguageSelector
            language={language}
            onChange={onLanguageChange}
            size="lg"
          />

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {t.home.heading}
            </h1>
            <p className="text-xl sm:text-2xl font-medium text-blue-100">
              {t.home.subtitle}
            </p>
          </div>

          <div className="bg-white/95 text-slate-900 rounded-3xl px-8 py-7 shadow-2xl w-full max-w-md flex flex-col items-center">
            <MicButton
              state="idle"
              onClick={onStartVoiceCheck}
              label={t.home.mainCta}
              sublabel={t.home.micHint}
              size="lg"
            />
          </div>

          {/* Primary Action Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 w-full pt-2">
            <button
              type="button"
              onClick={() => onNavigate("emergency")}
              className="flex items-center justify-between gap-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-4 text-left text-base shadow-md transition-colors"
            >
              <span className="flex items-center gap-3">
                <ShieldAlert className="w-6 h-6 shrink-0" />
                <span>{t.home.secondaryCta}</span>
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate("simulator")}
              className="flex items-center justify-between gap-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold px-5 py-4 text-left text-base transition-colors"
            >
              <span className="flex items-center gap-3">
                <GraduationCap className="w-6 h-6 shrink-0" />
                <span>{t.home.thirdCta}</span>
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate("screenshot")}
              className="flex items-center justify-between gap-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold px-5 py-4 text-left text-base transition-colors"
            >
              <span className="flex items-center gap-3">
                <ImageIcon className="w-6 h-6 shrink-0" />
                <span>{t.home.screenshotCta}</span>
              </span>
              <ArrowRight className="w-5 h-5 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* Prominent 1930 Emergency Helpline */}
      <EmergencyBanner
        title={`${t.home.helplineBannerTitle}: ${t.home.helplineNumber}`}
        description={t.home.helplineDesc}
        onOpenEmergency={() => onNavigate("emergency")}
      />

      {/* Quick Trust Promises */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            title: "Voice-First & Simple",
            desc: "Speak naturally in Hindi, English, or Hinglish—no confusing technical terms.",
          },
          {
            title: "Built for Indian Scams",
            desc: "Detects Digital Arrest, fake bank KYC, OTP theft, courier & UPI traps.",
          },
          {
            title: "Never Asks for Passwords",
            desc: "We never ask for your OTP, ATM PIN, UPI PIN, CVV, or bank passwords.",
          },
        ].map((card, i) => (
          <div
            key={i}
            className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex items-start gap-3"
          >
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-navy-900 text-lg">{card.title}</h3>
              <p className="text-slate-600 text-base mt-1">{card.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Recent Safety Checks */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <Clock className="w-6 h-6 text-electric-600" />
            <h2 className="text-xl sm:text-2xl font-bold text-navy-900">
              {t.home.recentTitle}
            </h2>
          </div>
          {recentHistory.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate("history")}
              className="text-electric-600 hover:text-electric-700 font-bold text-base inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {recentHistory.length === 0 ? (
          <p className="text-slate-600 text-base py-4">{t.home.noRecent}</p>
        ) : (
          <div className="space-y-3">
            {recentHistory.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4"
              >
                <div className="space-y-1">
                  <p className="font-bold text-navy-900 text-base">
                    {item.scam_category}
                  </p>
                  <p className="text-slate-700 text-sm sm:text-base line-clamp-1">
                    {item.short_description}
                  </p>
                </div>
                <RiskBadge verdict={item.verdict} language={language} size="sm" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
