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
    { id: "home", label: t.nav.home, icon: Home },
    { id: "detector", label: t.nav.detector, icon: Mic },
    { id: "screenshot", label: t.nav.screenshot, icon: ImageIcon },
    { id: "emergency", label: t.nav.emergency, icon: PhoneCall, urgent: true },
    { id: "simulator", label: t.nav.simulator, icon: GraduationCap },
    { id: "history", label: t.nav.history, icon: History },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate("home")}
            className="flex items-center gap-3 text-left group"
          >
            <Logo size={42} />
            <div>
              <span className="block text-xl font-extrabold tracking-tight text-navy-900 group-hover:text-electric-600 transition-colors">
                {t.brand}
              </span>
              <span className="block text-xs sm:text-sm font-medium text-slate-600">
                {t.tagline}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-3">
            <LanguageSelector language={language} onChange={onLanguageChange} />
            <a
              href="tel:1930"
              className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold px-4 py-2.5 text-sm shadow-sm transition-colors"
            >
              <PhoneCall className="w-4 h-4" />
              <span>1930</span>
            </a>
          </div>
        </div>

        {/* Desktop Nav */}
        <nav
          aria-label="Main navigation"
          className="hidden md:block border-t border-slate-100 bg-slate-50/70"
        >
          <div className="max-w-6xl mx-auto px-6 py-2 flex items-center gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-base font-semibold transition-all ${
                    isActive
                      ? item.urgent
                        ? "bg-red-600 text-white shadow-sm"
                        : "bg-navy-900 text-white shadow-sm"
                      : item.urgent
                      ? "text-red-700 bg-red-50 hover:bg-red-100 border border-red-200"
                      : "text-slate-700 hover:bg-white hover:text-navy-900"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-lg px-1 py-1.5 grid grid-cols-6 gap-0.5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl text-[11px] font-semibold leading-tight transition-colors ${
                isActive
                  ? item.urgent
                    ? "bg-red-600 text-white"
                    : "bg-navy-900 text-white"
                  : item.urgent
                  ? "text-red-700 bg-red-50"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-5 h-5 mb-1" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
