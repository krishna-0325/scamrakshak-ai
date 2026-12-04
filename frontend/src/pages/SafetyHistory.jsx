import React, { useState } from "react";
import { History, Trash2, Calendar } from "lucide-react";
import { RiskBadge } from "../components/RiskBadge";
import { clearHistory } from "../services/api";

export function SafetyHistory({ historyItems = [], language, t, onHistoryUpdated }) {
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState("");

  const handleClear = async () => {
    setClearing(true);
    setError("");
    try {
      await clearHistory();
      onHistoryUpdated?.();
    } catch (err) {
      setError(err.message || "Could not clear history right now.");
    } finally {
      setClearing(false);
    }
  };

  const formatDate = (iso) => {
    try {
      return new Date(iso).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8 space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 flex items-center gap-3">
            <span className="p-2.5 rounded-2xl bg-blue-50 text-electric-600">
              <History className="w-6 h-6" />
            </span>
            <span>{t.history.title}</span>
          </h1>
          <p className="mt-1.5 text-base text-slate-600">{t.history.subtitle}</p>
        </div>

        {historyItems.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            disabled={clearing}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 font-bold px-5 py-3 text-base transition-colors"
          >
            <Trash2 className="w-5 h-5" />
            <span>{clearing ? "Clearing..." : t.history.clearBtn}</span>
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-800 font-semibold text-base">
          {error}
        </div>
      )}

      {historyItems.length === 0 ? (
        <div className="rounded-2xl bg-surface-subtle/70 border border-dashed border-slate-300 text-center py-12 px-4 text-slate-500 text-lg">
          {t.history.empty}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
          {historyItems.map((item) => (
            <div
              key={item.id}
              className="bg-white hover:bg-slate-50/80 transition-colors p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>{formatDate(item.created_at)}</span>
                  <span aria-hidden="true">•</span>
                  <span className="uppercase font-bold text-[11px] tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
                    {item.check_type}
                  </span>
                </div>
                <h2 className="text-lg font-extrabold text-navy-900">
                  {item.scam_category}
                </h2>
                <p className="text-base text-slate-700 break-words">
                  {item.short_description}
                </p>
              </div>

              <div className="shrink-0">
                <RiskBadge verdict={item.verdict} language={language} size="sm" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
