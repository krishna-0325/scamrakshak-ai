import React from "react";
import { PhoneCall, ExternalLink, ShieldAlert, ArrowRight } from "lucide-react";

export function EmergencyBanner({
  title = "National Cyber Crime Helpline: 1930",
  description = "Lost money or shared an OTP? Call 1930 immediately (24x7) or report at cybercrime.gov.in.",
  onOpenEmergency,
  compact = false,
  badgeLabel = "24×7 Emergency SOS",
  callLabel = "Call 1930",
  guideLabel = "Emergency Guide",
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-3xl border border-red-200/90 bg-white shadow-card ${
        compact ? "p-4 sm:p-5" : "p-5 sm:p-6"
      }`}
      role="region"
      aria-label="Emergency Fraud Helpline"
    >
      {/* Left urgency accent bar */}
      <div
        className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-red-600 to-rose-600"
        aria-hidden="true"
      />

      <div className="pl-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-red-50 text-red-600 border border-red-100 shrink-0">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">
                {badgeLabel}
              </span>
            </div>
            <h3 className="mt-1 text-lg sm:text-xl font-extrabold text-navy-900">
              {title}
            </h3>
            <p className="mt-1 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="tel:1930"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-3 text-base shadow-sm transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
            <span>{callLabel}</span>
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-50 hover:bg-slate-100 text-navy-900 border border-slate-200 font-bold px-4 py-3 text-base transition-colors"
          >
            <span>cybercrime.gov.in</span>
            <ExternalLink className="w-4 h-4 text-slate-500" />
          </a>
          {onOpenEmergency && (
            <button
              type="button"
              onClick={onOpenEmergency}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-4 py-3 text-base transition-colors"
            >
              <span>{guideLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
