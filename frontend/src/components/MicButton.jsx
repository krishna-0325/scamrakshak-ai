import React from "react";
import { Mic, Square, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";

/**
 * Large accessible microphone button with explicit states:
 * idle | listening | processing | success | error
 */
export function MicButton({
  state = "idle",
  onClick,
  label,
  sublabel,
  size = "lg",
}) {
  const isListening = state === "listening";
  const isProcessing = state === "processing";
  const isSuccess = state === "success";
  const isError = state === "error";

  const dimensions = size === "lg" ? "w-32 h-32 sm:w-36 sm:h-36" : "w-24 h-24";

  let bgClass =
    "bg-gradient-to-br from-navy-900 via-navy-800 to-electric-600 hover:from-navy-800 hover:to-electric-500 text-white shadow-xl";
  if (isListening) {
    bgClass = "bg-gradient-to-br from-red-600 to-rose-500 text-white shadow-xl shadow-red-500/30";
  } else if (isProcessing) {
    bgClass = "bg-gradient-to-br from-electric-600 to-indigo-700 text-white shadow-lg";
  } else if (isSuccess) {
    bgClass = "bg-gradient-to-br from-emerald-600 to-green-600 text-white shadow-lg";
  } else if (isError) {
    bgClass = "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg";
  }

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex items-center justify-center">
        {isListening && (
          <>
            <span
              className="absolute inset-0 rounded-full bg-red-400 mic-ring-animate pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="absolute -inset-3 rounded-full border-4 border-red-300/60 mic-ring-animate pointer-events-none"
              aria-hidden="true"
            />
          </>
        )}

        <button
          type="button"
          onClick={onClick}
          disabled={isProcessing}
          aria-label={label || "Microphone button"}
          className={`relative z-10 ${dimensions} rounded-full flex flex-col items-center justify-center transition-transform duration-200 active:scale-95 disabled:opacity-90 disabled:cursor-wait ${bgClass}`}
        >
          {isListening ? (
            <Square className="w-10 h-10 sm:w-12 sm:h-12 fill-current" />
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

      {label && (
        <p className="mt-4 text-lg sm:text-xl font-bold text-navy-900">
          {label}
        </p>
      )}
      {sublabel && (
        <p className="mt-1 text-base text-slate-600 max-w-md">{sublabel}</p>
      )}
    </div>
  );
}
