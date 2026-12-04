import React from "react";
import { ShieldAlert, AlertTriangle, HelpCircle, ShieldCheck } from "lucide-react";
import { VERDICT_LABELS } from "../constants/translations";

export function RiskBadge({ verdict, language = "en", size = "lg" }) {
  const label = VERDICT_LABELS[verdict]?.[language] || VERDICT_LABELS[verdict]?.en || verdict;

  let styles = "bg-slate-100 text-slate-800 border-slate-300";
  let Icon = HelpCircle;

  if (verdict === "SCAM") {
    styles = "bg-red-50 text-red-900 border-red-300";
    Icon = ShieldAlert;
  } else if (verdict === "SUSPICIOUS") {
    styles = "bg-amber-50 text-amber-900 border-amber-300";
    Icon = AlertTriangle;
  } else if (verdict === "NO_OBVIOUS_WARNING_SIGNS") {
    styles = "bg-emerald-50 text-emerald-900 border-emerald-300";
    Icon = ShieldCheck;
  } else if (verdict === "NOT_SURE") {
    styles = "bg-amber-50/70 text-amber-950 border-amber-300";
    Icon = HelpCircle;
  }

  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-2xl border-2 font-bold ${styles} ${
        size === "lg" ? "px-4 py-2.5 text-base sm:text-lg" : "px-3 py-1 text-sm"
      }`}
    >
      <Icon className={size === "lg" ? "w-6 h-6 shrink-0" : "w-4 h-4 shrink-0"} />
      <span>{label}</span>
    </div>
  );
}
