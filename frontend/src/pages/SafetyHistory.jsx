import React, { useState } from "react";
import { History, Trash2, Calendar } from "lucide-react";
import { RiskBadge } from "../components/RiskBadge";
import { clearHistory } from "../services/api";

export function SafetyHistory({ historyItems = [], language, t, onHistoryUpdated }) {
  const [clearing, setClearing] = useState(false);

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearHistory();
      onHistoryUpdated?.();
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
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 flex items-center gap-2.5">
            <History className="w-7 h-7 text-electric-600" />
            <span>{t.history.title}</span>
          </h1>
          <p className="mt-1 text-base text-slate-600">{t.history.subtitle}</p>
        </div>

        {historyItems.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            disabled={clearing}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 font-bold px-5 py-3 text-base"
          >
            <Trash2 className="w-5 h-5" />
            <span>{clearing ? "Clearing..." : t.history.clearBtn}</span>
          </button>
        )}
      </div>

      {historyItems.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-lg">
          {t.history.empty}
        </div>
      ) : (
        <div className="space-y-3.5">
          {historyItems.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                  <Calendar className="w-4 h-4" />
                  <span>{formatDate(item.created_at)}</span>
                  <span aria-hidden="true">•</span>
                  <span className="uppercase font-semibold text-xs px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                    {item.check_type}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-navy-900">
                  {item.scam_category}
                </h2>
                <p className="text-base text-slate-700">{item.short_description}</p>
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
