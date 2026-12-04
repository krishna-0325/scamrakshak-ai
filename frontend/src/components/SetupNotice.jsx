import React from "react";
import { KeyRound, AlertTriangle } from "lucide-react";

export function SetupNotice({ error }) {
  if (!error) return null;

  const isConfigIssue = error.errorCode === "GEMINI_NOT_CONFIGURED";

  return (
    <div
      className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 text-amber-950 space-y-3"
      role="alert"
    >
      <div className="flex items-start gap-3">
        {isConfigIssue ? (
          <KeyRound className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
        )}
        <div>
          <h3 className="text-lg font-bold">
            {isConfigIssue ? "Gemini API Key Required" : "Could Not Complete Request"}
          </h3>
          <p className="mt-1 text-base">{error.message}</p>
        </div>
      </div>

      {error.setupInstructions && error.setupInstructions.length > 0 && (
        <ol className="list-decimal list-inside space-y-1 text-sm sm:text-base bg-white/80 rounded-xl p-4 border border-amber-200">
          {error.setupInstructions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
