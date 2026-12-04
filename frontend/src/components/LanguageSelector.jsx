import React from "react";
import { Globe } from "lucide-react";

const LANGUAGES = [
  { id: "hi", label: "हिंदी" },
  { id: "en", label: "English" },
  { id: "hinglish", label: "Hinglish" },
];

export function LanguageSelector({ language, onChange, size = "md" }) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-2xl bg-slate-100 p-1.5 border border-slate-200"
      role="group"
      aria-label="Select Language"
    >
      <span className="pl-2 pr-1 text-slate-500 hidden sm:inline-flex" aria-hidden="true">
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
            className={`rounded-xl font-semibold transition-all ${
              size === "lg" ? "px-5 py-2.5 text-base" : "px-3.5 py-2 text-sm"
            } ${
              active
                ? "bg-navy-900 text-white shadow-sm"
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
