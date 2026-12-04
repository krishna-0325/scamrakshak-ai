import React from "react";
import {
  ShieldAlert,
  GraduationCap,
  Image as ImageIcon,
  ArrowRight,
  Clock,
  ShieldCheck,
  Mic,
  Lock,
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
    <div className="space-y-8 animate-fade-up">
      {/* Backend Gemini Config Hint (honest status) */}
      {backendHealth && !backendHealth.gemini_configured && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 sm:p-5 text-amber-950 shadow-sm">
          <p className="font-bold text-base">
            Setup Needed: Gemini API key is not configured yet
          </p>
          <p className="text-sm sm:text-base mt-1">
            {backendHealth.setup_message} Emergency 1930 guidance and History still work immediately.
          </p>
        </div>
      )}

      {/* Editorial Fintech Split Hero */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white shadow-elevated p-6 sm:p-10 lg:p-12">
        {/* Subtle ambient accent glow */}
        <div
          className="pointer-events-none absolute -top-28 -right-24 w-96 h-96 rounded-full bg-electric-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-blue-400/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Clarity, Trust & Action Paths */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="flex flex-col sm:flex-row items-center lg:items-start justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-blue-100">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Voice-First Fraud Guardian • Hindi · English · Hinglish</span>
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-white">
                {t.home.heading}
              </h1>
              <p className="text-lg sm:text-2xl font-medium text-blue-100/90 max-w-xl mx-auto lg:mx-0">
                {t.home.subtitle}
              </p>
            </div>

            <div className="flex justify-center lg:justify-start">
              <LanguageSelector
                language={language}
                onChange={onLanguageChange}
                size="lg"
                variant="dark"
              />
            </div>

            {/* Secondary Action Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("emergency")}
                className="group flex items-center justify-between gap-2.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold px-4 py-4 text-left text-base shadow-md transition-all"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                  <span className="leading-snug">{t.home.secondaryCta}</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("screenshot")}
                className="group flex items-center justify-between gap-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold px-4 py-4 text-left text-base backdrop-blur-sm transition-all"
              >
                <span className="flex items-center gap-2.5">
                  <ImageIcon className="w-5 h-5 shrink-0 text-blue-200" />
                  <span className="leading-snug">{t.home.screenshotCta}</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-blue-200 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate("simulator")}
                className="group flex items-center justify-between gap-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold px-4 py-4 text-left text-base backdrop-blur-sm transition-all"
              >
                <span className="flex items-center gap-2.5">
                  <GraduationCap className="w-5 h-5 shrink-0 text-amber-300" />
                  <span className="leading-snug">{t.home.thirdCta}</span>
                </span>
                <ArrowRight className="w-4 h-4 shrink-0 text-blue-200 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>

          {/* Right: Tactile Voice Guardian Stage */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-sm rounded-[1.75rem] bg-white text-slate-900 p-7 sm:p-8 shadow-2xl border border-white/60">
              <MicButton
                state="idle"
                onClick={onStartVoiceCheck}
                label={t.home.mainCta}
                sublabel={t.home.micHint}
                size="lg"
                stateLabels={t.micStates}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Prominent 1930 Emergency Helpline */}
      <EmergencyBanner
        title={`${t.home.helplineBannerTitle}: ${t.home.helplineNumber}`}
        description={t.home.helplineDesc}
        onOpenEmergency={() => onNavigate("emergency")}
        badgeLabel={t.result?.emergencyBadge}
        callLabel={t.result?.call1930Btn}
        guideLabel={t.result?.emergencyGuideBtn}
      />

      {/* Designed for Trust — 3 Crisp Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            icon: Mic,
            iconBg: "bg-blue-50 text-electric-600 border-blue-100",
            title: "Speak Naturally, Zero Jargon",
            desc: "Describe any suspicious call or WhatsApp message in Hindi, English, or Hinglish and hear the answer aloud.",
          },
          {
            icon: ShieldCheck,
            iconBg: "bg-emerald-50 text-emerald-700 border-emerald-100",
            title: "Built for Indian Scams",
            desc: "Recognizes Digital Arrest threats, fake bank KYC blocks, OTP traps, courier fees, and UPI collect scams.",
          },
          {
            icon: Lock,
            iconBg: "bg-amber-50 text-amber-700 border-amber-100",
            title: "Zero-Credential Promise",
            desc: "ScamRakshak AI never asks for your OTP, ATM PIN, UPI PIN, CVV, or bank login passwords.",
          },
        ].map((card, i) => {
          const Icon = card.icon;
          return (
            <div
              key={i}
              className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-card flex items-start gap-4"
            >
              <div className={`p-3 rounded-2xl border shrink-0 ${card.iconBg}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-navy-900 text-lg">{card.title}</h3>
                <p className="text-slate-600 text-base mt-1.5 leading-relaxed">{card.desc}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Recent Safety Checks */}
      <section className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 text-electric-600">
              <Clock className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900">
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
          <div className="rounded-2xl bg-surface-subtle/70 border border-dashed border-slate-300 px-5 py-7 text-center text-slate-600 text-base">
            {t.home.noRecent}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
            {recentHistory.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-slate-50/80 transition-colors p-4 sm:px-5"
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-bold text-navy-900 text-base">
                    {item.scam_category}
                  </p>
                  <p className="text-slate-600 text-sm sm:text-base truncate">
                    {item.short_description}
                  </p>
                </div>
                <div className="shrink-0">
                  <RiskBadge verdict={item.verdict} language={language} size="sm" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
