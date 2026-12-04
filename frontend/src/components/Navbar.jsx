import React from "react";
import {
  Home,
  Mic,
  Image as ImageIcon,
  PhoneCall,
  GraduationCap,
  History,
} from "lucide-react";
import { Logo } from "./Logo";
import { LanguageSelector } from "./LanguageSelector";

export function Navbar({ activePage, onNavigate, language, onLanguageChange, t }) {
  const navItems = [
    { id: "home", label: t.nav.home, desktopLabel: t.nav.home, mobileLabel: t.nav.home, icon: Home },
    { id: "detector", label: t.nav.detector, desktopLabel: t.nav.detector, mobileLabel: "Voice", icon: Mic },
    { id: "screenshot", label: t.nav.screenshot, desktopLabel: t.nav.screenshot, mobileLabel: "Scan", icon: ImageIcon },
    { id: "emergency", label: t.nav.emergency, desktopLabel: language === "hi" ? t.nav.emergency : "Emergency", mobileLabel: "1930", icon: PhoneCall, urgent: true },
    { id: "simulator", label: t.nav.simulator, desktopLabel: t.nav.simulator, mobileLabel: "Practice", icon: GraduationCap },
    { id: "history", label: t.nav.history, desktopLabel: t.nav.history, mobileLabel: "History", icon: History },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-xl border-b border-slate-200/80 shadow-[0_1px_12px_rgba(10,27,59,0.04)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-2 sm:gap-3 text-left group min-w-0 shrink-0"
          >
            <Logo size={34} />
            <div className="leading-tight">
              <span className="block text-base sm:text-xl font-extrabold tracking-tight text-navy-900 group-hover:text-electric-600 transition-colors whitespace-nowrap">
                {t.brand}
              </span>
              <span className="hidden 2xl:block text-xs font-medium text-slate-500 whitespace-nowrap">
                {t.tagline}
              </span>
            </div>
          </button>

          {/* Desktop Single-Row Navigation (xl and above) */}
          <nav
            aria-label="Main navigation"
            className="hidden xl:flex items-center gap-0.5 rounded-2xl bg-slate-100/80 p-1 border border-slate-200/70"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-150 ${
                    isActive
                      ? item.urgent
                        ? "bg-red-600 text-white shadow-sm"
                        : "bg-navy-900 text-white shadow-sm"
                      : item.urgent
                      ? "text-red-700 hover:bg-red-50"
                      : "text-slate-700 hover:bg-white hover:text-navy-900"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.desktopLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSelector language={language} onChange={onLanguageChange} />
            <a
              href="tel:1930"
              aria-label="Call 1930 Cyber Crime Helpline"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold px-3.5 py-2 text-sm whitespace-nowrap shadow-sm transition-colors"
            >
              <PhoneCall className="w-4 h-4 shrink-0" />
              <span>1930</span>
            </a>
          </div>
        </div>

        {/* Tablet & Small-Laptop Secondary Nav (md to lg) */}
        <nav
          aria-label="Secondary navigation"
          className="hidden md:flex xl:hidden border-t border-slate-100 bg-slate-50/70 px-6 py-2 items-center justify-center gap-2 overflow-x-auto"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? item.urgent
                      ? "bg-red-600 text-white shadow-sm"
                      : "bg-navy-900 text-white shadow-sm"
                    : item.urgent
                    ? "text-red-700 bg-red-50 hover:bg-red-100"
                    : "text-slate-700 hover:bg-white hover:text-navy-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Mobile Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-slate-200 shadow-[0_-6px_24px_rgba(10,27,59,0.08)] px-1.5 py-1.5 grid grid-cols-6 gap-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center min-h-[54px] py-1.5 px-1 rounded-xl text-[11px] font-bold leading-tight transition-all ${
                isActive
                  ? item.urgent
                    ? "bg-red-600 text-white shadow-sm"
                    : "bg-navy-900 text-white shadow-sm"
                  : item.urgent
                  ? "text-red-700 bg-red-50/90"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-5 h-5 mb-1 shrink-0" />
              <span>{language === "hi" ? item.label : item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
