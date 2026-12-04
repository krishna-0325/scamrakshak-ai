import React from "react";
import { PhoneCall, ExternalLink, ShieldAlert } from "lucide-react";

export function EmergencyBanner({
  title = "National Cyber Crime Helpline: 1930",
  description = "Lost money or shared an OTP? Call 1930 immediately (24x7) or report at cybercrime.gov.in.",
  onOpenEmergency,
  compact = false,
}) {
  return (
    <div
      className={`rounded-2xl border-2 border-red-200 bg-gradient-to-r from-red-50 via-white to-rose-50 shadow-sm ${
        compact ? "p-4" : "p-5 sm:p-6"
      }`}
      role="region"
      aria-label="Emergency Fraud Helpline"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-3 rounded-2xl bg-red-600 text-white shrink-0">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-red-900">
              {title}
            </h3>
            <p className="mt-1 text-base text-red-800 leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <a
            href="tel:1930"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-3 text-base shadow-sm transition-colors"
          >
            <PhoneCall className="w-5 h-5" />
            <span>Call 1930</span>
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-red-50 text-red-800 border-2 border-red-300 font-bold px-4 py-3 text-base transition-colors"
          >
            <span>cybercrime.gov.in</span>
            <ExternalLink className="w-4 h-4" />
          </a>
          {onOpenEmergency && (
            <button
              type="button"
              onClick={onOpenEmergency}
              className="inline-flex items-center justify-center rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-4 py-3 text-base transition-colors"
            >
              Emergency Guide
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
