import React from "react";
import { Mic, Square, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";

/**
 * Tactile, high-contrast voice control button with explicit visual states:
 * idle | listening | processing | success | error
 */
export function MicButton({
  state = "idle",
  onClick,
  label,
  sublabel,
  size = "lg",
  stateLabels,
}) {
  const isListening = state === "listening";
  const isProcessing = state === "processing";
  const isSuccess = state === "success";
  const isError = state === "error";

  const dimensions = size === "lg" ? "w-32 h-32 sm:w-36 sm:h-36" : "w-24 h-24";

  let bgClass =
    "bg-gradient-to-br from-navy-900 via-navy-800 to-electric-600 hover:from-navy-800 hover:to-electric-500 text-white shadow-mic ring-4 ring-blue-100";
  let badgeText = stateLabels?.idle || "Tap to Speak";
  let badgeColor = "bg-blue-50 text-electric-700 border-blue-200";

  if (isListening) {
    bgClass =
      "bg-gradient-to-br from-red-600 to-rose-500 text-white shadow-mic-live ring-4 ring-red-100";
    badgeText = stateLabels?.listening || "Listening Live";
    badgeColor = "bg-red-50 text-red-700 border-red-200";
  } else if (isProcessing) {
    bgClass =
      "bg-gradient-to-br from-electric-600 to-indigo-700 text-white shadow-lg ring-4 ring-indigo-100";
    badgeText = stateLabels?.processing || "Analyzing";
    badgeColor = "bg-indigo-50 text-indigo-700 border-indigo-200";
  } else if (isSuccess) {
    bgClass =
      "bg-gradient-to-br from-emerald-600 to-green-600 text-white shadow-lg ring-4 ring-emerald-100";
    badgeText = stateLabels?.success || "Check Ready";
    badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (isError) {
    bgClass =
      "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg ring-4 ring-amber-100";
    badgeText = stateLabels?.error || "Type or Retry";
    badgeColor = "bg-amber-50 text-amber-800 border-amber-200";
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex items-center justify-center my-2">
        {/* Soft concentric acoustic rings */}
        <span
          className={`absolute -inset-4 rounded-full border pointer-events-none transition-opacity ${
            isListening
              ? "border-red-300/80 mic-ring-animate opacity-100"
              : "border-blue-200/60 opacity-60"
          }`}
          aria-hidden="true"
        />
        {isListening && (
          <span
            className="absolute -inset-8 rounded-full bg-red-400/20 mic-ring-animate pointer-events-none"
            aria-hidden="true"
          />
        )}

        <button
          type="button"
          onClick={onClick}
          disabled={isProcessing}
          aria-label={label || "Microphone button"}
          className={`relative z-10 ${dimensions} rounded-full flex flex-col items-center justify-center transition-all duration-200 hover:scale-[1.03] active:scale-95 disabled:opacity-90 disabled:cursor-wait ${bgClass}`}
        >
          {isListening ? (
            <Square className="w-10 h-10 sm:w-11 sm:h-11 fill-current" />
          ) : isProcessing ? (
            <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 animate-spin" />
          ) : isSuccess ? (
            <CheckCircle2 className="w-11 h-11 sm:w-12 sm:h-12" />
          ) : isError ? (
            <AlertTriangle className="w-10 h-10 sm:w-11 sm:h-11" />
          ) : (
            <Mic className="w-11 h-11 sm:w-14 sm:h-14" />
          )}
        </button>
      </div>

      {/* Equalizer indicator while listening */}
      <div className="mt-4 flex items-center justify-center gap-2">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${badgeColor}`}
        >
          {isListening && (
            <span className="inline-flex items-center gap-0.5 h-3" aria-hidden="true">
              <span className="w-0.5 h-3 bg-red-600 rounded-full voice-bar" />
              <span
                className="w-0.5 h-3 bg-red-600 rounded-full voice-bar"
                style={{ animationDelay: "0.18s" }}
              />
              <span
                className="w-0.5 h-3 bg-red-600 rounded-full voice-bar"
                style={{ animationDelay: "0.36s" }}
              />
            </span>
          )}
          <span>{badgeText}</span>
        </span>
      </div>

      {label && (
        <p className="mt-2.5 text-lg sm:text-xl font-extrabold text-navy-900 tracking-tight">
          {label}
        </p>
      )}
      {sublabel && (
        <p className="mt-1 text-sm sm:text-base text-slate-600 max-w-sm leading-relaxed">
          {sublabel}
        </p>
      )}
    </div>
  );
}
