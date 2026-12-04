import React from "react";
import { Globe } from "lucide-react";

const LANGUAGES = [
  { id: "hi", label: "हिंदी" },
  { id: "en", label: "English" },
  { id: "hinglish", label: "Hinglish" },
];

export function LanguageSelector({ language, onChange, size = "md", variant = "light" }) {
  const isDark = variant === "dark";

  return (
    <div
      className={`inline-flex items-center gap-0.5 sm:gap-1 rounded-2xl p-1 transition-colors shrink-0 ${
        isDark
          ? "bg-white/10 border border-white/15 backdrop-blur-md"
          : "bg-slate-100/90 border border-slate-200/90"
      }`}
      role="group"
      aria-label="Select Language"
    >
      <span
        className={`pl-2 pr-0.5 hidden xl:inline-flex ${
          isDark ? "text-blue-200" : "text-slate-500"
        }`}
        aria-hidden="true"
      >
        <Globe className="w-4 h-4" />
      </span>
      {LANGUAGES.map((item) => {
        const active = language === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-pressed={active}
            className={`rounded-xl font-semibold whitespace-nowrap transition-all duration-150 ${
              size === "lg"
                ? "px-4 sm:px-5 py-2.5 text-sm sm:text-base"
                : "px-2 sm:px-3 py-1.5 text-xs sm:text-sm"
            } ${
              active
                ? isDark
                  ? "bg-white text-navy-950 shadow-sm"
                  : "bg-navy-900 text-white shadow-sm"
                : isDark
                ? "text-blue-100 hover:bg-white/10 hover:text-white"
                : "text-slate-700 hover:bg-white hover:text-navy-900"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
