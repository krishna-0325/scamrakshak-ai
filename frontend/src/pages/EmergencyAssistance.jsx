import React, { useState } from "react";
import {
  PhoneCall,
  ExternalLink,
  Landmark,
  FileCheck2,
  ShieldAlert,
  Download,
  CheckCircle2,
  Copy,
  Check,
} from "lucide-react";
import { submitEmergencyReport } from "../services/api";

export function EmergencyAssistance({ language, t, onHistoryUpdated }) {
  const [form, setForm] = useState({
    incident_datetime: "",
    amount_lost: "",
    payment_method: "UPI (GPay / PhonePe / Paytm)",
    fraud_type: "Fake Bank / KYC Scam",
    transaction_reference: "",
    description: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reportResponse, setReportResponse] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.incident_datetime.trim() || !form.amount_lost.trim()) {
      setError("Please fill in the approximate date/time and amount lost.");
      return;
    }

    setLoading(true);
    try {
      const data = await submitEmergencyReport({
        ...form,
        transaction_reference: form.transaction_reference.trim() || null,
        description: form.description.trim() || null,
        language,
      });
      setReportResponse(data);
      onHistoryUpdated?.();
    } catch (err) {
      setError(err.message || "Could not generate report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadReport = () => {
    if (!reportResponse?.report_text) return;
    const blob = new Blob([reportResponse.report_text], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${reportResponse.report_id || "ScamRakshak-Report"}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyReport = async () => {
    if (!reportResponse?.report_text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(reportResponse.report_text);
      } else {
        const el = document.createElement("textarea");
        el.value = reportResponse.report_text;
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        el.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Please use Download Report (.txt).");
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Immediate Action Header — NEVER blocked on AI */}
      <section className="rounded-[2rem] bg-gradient-to-br from-red-800 via-red-700 to-rose-800 text-white shadow-elevated p-6 sm:p-8 lg:p-10 space-y-6">
        <div className="space-y-2.5 max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-4 py-1.5 text-xs sm:text-sm font-bold uppercase tracking-wider">
            <ShieldAlert className="w-4 h-4" />
            <span>Immediate Emergency Action</span>
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t.emergency.heading}
          </h1>
          <p className="text-lg text-red-50/95">{t.emergency.subheading}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Call 1930 */}
          <div className="rounded-3xl bg-white text-slate-900 p-6 shadow-md flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-red-50 text-red-700 border border-red-100 shrink-0">
                <PhoneCall className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-red-700">
                  Step 01 • Priority
                </span>
                <h2 className="text-xl font-extrabold text-navy-900 mt-0.5">
                  {t.emergency.call1930Title}
                </h2>
                <p className="mt-1.5 text-base text-slate-600 leading-relaxed">
                  {t.emergency.call1930Desc}
                </p>
              </div>
            </div>
            <a
              href="tel:1930"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold px-5 py-3.5 text-lg shadow-sm transition-colors"
            >
              <PhoneCall className="w-5 h-5" />
              <span>Call 1930 Now</span>
            </a>
          </div>

          {/* 2. cybercrime.gov.in */}
          <div className="rounded-3xl bg-white text-slate-900 p-6 shadow-md flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-blue-50 text-electric-600 border border-blue-100 shrink-0">
                <ExternalLink className="w-7 h-7" />
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-electric-700">
                  Step 02 • Official Portal
                </span>
                <h2 className="text-xl font-extrabold text-navy-900 mt-0.5">
                  {t.emergency.portalTitle}
                </h2>
                <p className="mt-1.5 text-base text-slate-600 leading-relaxed">
                  {t.emergency.portalDesc}
                </p>
              </div>
            </div>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 text-white font-bold px-5 py-3.5 text-lg shadow-sm transition-colors"
            >
              <span>Open cybercrime.gov.in</span>
              <ExternalLink className="w-5 h-5" />
            </a>
          </div>

          {/* 3. Official Bank Channel */}
          <div className="rounded-3xl bg-white/95 text-slate-900 p-6 shadow-md flex items-start gap-3.5">
            <div className="p-3 rounded-2xl bg-amber-50 text-amber-700 border border-amber-100 shrink-0">
              <Landmark className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                Step 03 • Freeze Account / Card
              </span>
              <h2 className="text-lg font-extrabold text-navy-900 mt-0.5">
                {t.emergency.bankTitle}
              </h2>
              <p className="mt-1 text-base text-slate-600 leading-relaxed">
                {t.emergency.bankDesc}
              </p>
            </div>
          </div>

          {/* 4. Preserve Evidence */}
          <div className="rounded-3xl bg-white/95 text-slate-900 p-6 shadow-md flex items-start gap-3.5">
            <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-100 shrink-0">
              <FileCheck2 className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                Step 04 • Save Proof
              </span>
              <h2 className="text-lg font-extrabold text-navy-900 mt-0.5">
                {t.emergency.evidenceTitle}
              </h2>
              <p className="mt-1 text-base text-slate-600 leading-relaxed">
                {t.emergency.evidenceDesc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Conversational Incident Report Builder */}
      <section className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-2xl font-extrabold text-navy-900">
            {t.emergency.formTitle}
          </h2>
          <p className="mt-1 text-base text-slate-600">
            {t.emergency.formSubtitle}
          </p>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-amber-950 font-semibold text-base">
          {t.emergency.neverAskWarning}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="incident_datetime"
                className="block text-base font-bold text-navy-900 mb-2"
              >
                1. When did this happen? (Date & approximate time) *
              </label>
              <input
                id="incident_datetime"
                type="text"
                required
                placeholder="e.g., Today around 10:30 AM"
                value={form.incident_datetime}
                onChange={(e) =>
                  setForm({ ...form, incident_datetime: e.target.value })
                }
                className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base bg-slate-50/50 focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="amount_lost"
                className="block text-base font-bold text-navy-900 mb-2"
              >
                2. Approximate amount lost (Rs.) *
              </label>
              <input
                id="amount_lost"
                type="text"
                required
                placeholder="e.g., Rs. 15,000"
                value={form.amount_lost}
                onChange={(e) =>
                  setForm({ ...form, amount_lost: e.target.value })
                }
                className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base bg-slate-50/50 focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="payment_method"
                className="block text-base font-bold text-navy-900 mb-2"
              >
                3. How was the payment made? *
              </label>
              <select
                id="payment_method"
                value={form.payment_method}
                onChange={(e) =>
                  setForm({ ...form, payment_method: e.target.value })
                }
                className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base bg-white"
              >
                <option>UPI (GPay / PhonePe / Paytm)</option>
                <option>Bank Transfer (NEFT / IMPS / RTGS)</option>
                <option>Debit / Credit Card</option>
                <option>Net Banking</option>
                <option>Other / Not Sure</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="fraud_type"
                className="block text-base font-bold text-navy-900 mb-2"
              >
                4. What kind of scam was it? *
              </label>
              <select
                id="fraud_type"
                value={form.fraud_type}
                onChange={(e) =>
                  setForm({ ...form, fraud_type: e.target.value })
                }
                className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base bg-white"
              >
                <option>Fake Bank / KYC Scam</option>
                <option>Digital Arrest / Fake Police Call</option>
                <option>UPI Payment / Collect Request Fraud</option>
                <option>Fake Courier / Delivery Scam</option>
                <option>OTP / Screen Sharing App Fraud</option>
                <option>Lottery / Prize / Investment Scam</option>
                <option>Other</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="transaction_reference"
              className="block text-base font-bold text-navy-900 mb-2"
            >
              5. Transaction Reference / UTR Number (Optional — share only if you want)
            </label>
            <input
              id="transaction_reference"
              type="text"
              placeholder="Optional UTR / Reference ID (never enter PIN, CVV, or OTP)"
              value={form.transaction_reference}
              onChange={(e) =>
                setForm({ ...form, transaction_reference: e.target.value })
              }
              className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base bg-slate-50/50 focus:bg-white transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="incident_desc"
              className="block text-base font-bold text-navy-900 mb-2"
            >
              6. Short note on what happened (Optional)
            </label>
            <textarea
              id="incident_desc"
              rows={3}
              placeholder="e.g., Caller claimed to be from bank KYC desk and sent a link..."
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full rounded-2xl border-2 border-slate-200 focus:border-electric-500 px-4 py-3.5 text-base bg-slate-50/50 focus:bg-white transition-colors"
            />
          </div>

          {error && (
            <p className="text-red-700 font-semibold text-base">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white font-bold px-7 py-4 text-lg shadow-sm transition-colors"
          >
            <span>{loading ? "Preparing Report..." : t.emergency.submitBtn}</span>
          </button>
        </form>
      </section>

      {/* Generated Downloadable Report */}
      {reportResponse && (
        <section className="bg-white rounded-3xl border-2 border-emerald-300 shadow-elevated p-6 sm:p-8 space-y-5 animate-fade-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
              <div>
                <h3 className="text-2xl font-extrabold text-navy-900">
                  Incident Summary Ready ({reportResponse.report_id})
                </h3>
                <p className="text-slate-600 text-base">
                  Keep this summary handy when calling 1930 or filing on cybercrime.gov.in.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-navy-900 font-bold px-4 py-3.5 text-base"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadReport}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3.5 text-base shadow-sm"
              >
                <Download className="w-5 h-5" />
                <span>{t.emergency.downloadBtn}</span>
              </button>
            </div>
          </div>

          <pre className="whitespace-pre-wrap rounded-2xl bg-navy-950 text-slate-100 p-5 text-sm sm:text-base overflow-x-auto leading-relaxed">
            {reportResponse.report_text}
          </pre>
        </section>
      )}
    </div>
  );
}
