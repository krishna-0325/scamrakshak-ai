import React from "react";
import { ShieldAlert, AlertTriangle, HelpCircle, ShieldCheck } from "lucide-react";
import { VERDICT_LABELS } from "../constants/translations";

export function RiskBadge({ verdict, language = "en", size = "lg" }) {
  const label = VERDICT_LABELS[verdict]?.[language] || VERDICT_LABELS[verdict]?.en || verdict;

  let styles = "bg-slate-100 text-slate-800 border-slate-300";
  let dotColor = "bg-slate-500";
  let Icon = HelpCircle;

  if (verdict === "SCAM") {
    styles = "bg-red-600 text-white border-red-700 shadow-sm";
    dotColor = "bg-white";
    Icon = ShieldAlert;
  } else if (verdict === "SUSPICIOUS") {
    styles = "bg-amber-100 text-amber-950 border-amber-400";
    dotColor = "bg-amber-600";
    Icon = AlertTriangle;
  } else if (verdict === "NO_OBVIOUS_WARNING_SIGNS") {
    styles = "bg-emerald-100 text-emerald-950 border-emerald-400";
    dotColor = "bg-emerald-600";
    Icon = ShieldCheck;
  } else if (verdict === "NOT_SURE") {
    styles = "bg-slate-100 text-slate-900 border-slate-300";
    dotColor = "bg-slate-600";
    Icon = HelpCircle;
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-2xl border font-bold tracking-tight ${styles} ${
        size === "lg" ? "px-4 py-2 text-base sm:text-lg" : "px-3 py-1 text-xs sm:text-sm"
      }`}
    >
      {size === "lg" ? (
        <Icon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
      ) : (
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
      )}
      <span>{label}</span>
    </div>
  );
}
