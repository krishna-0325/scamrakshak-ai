import React, { useEffect, useState } from "react";
import { Upload, Image as ImageIcon, Loader2, AlertTriangle, FileText, X } from "lucide-react";
import { analyzeScreenshotFile } from "../services/api";
import { voiceService } from "../services/voiceService";
import { ResultCard } from "../components/ResultCard";
import { SetupNotice } from "../components/SetupNotice";

export function ScreenshotAnalyzer({ language, t, onHistoryUpdated, onNavigate }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setError(null);
    setResult(null);
    voiceService.stopSpeaking();
    setIsSpeaking(false);

    if (!file) return;
    const validTypes = ["image/jpeg", "image/jpg", "image/png"];
    if (!validTypes.includes(file.type)) {
      setError({ message: "Please upload a JPG, JPEG, or PNG screenshot." });
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setError(null);
    voiceService.stopSpeaking();
    try {
      const data = await analyzeScreenshotFile({ file: selectedFile, language });
      setResult(data);
      onHistoryUpdated?.();
      if (data.spoken_response) {
        voiceService.speak({
          text: data.spoken_response,
          language,
          bcp47Locale: data.voice_metadata?.bcp47_locale,
          rate: 0.92,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
          onError: () => setIsSpeaking(false),
        });
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    voiceService.stopSpeaking();
    setIsSpeaking(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl("");
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-navy-900 tracking-tight">
            {t.screenshot.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-600">
            {t.screenshot.subtitle}
          </p>
        </div>

        <label
          htmlFor="screenshot-upload"
          className="group flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-blue-300 bg-surface-subtle/60 hover:bg-blue-50/70 cursor-pointer p-8 sm:p-10 text-center transition-colors"
        >
          <div className="p-4 rounded-2xl bg-white shadow-sm border border-blue-100 text-electric-600 mb-3 group-hover:scale-105 transition-transform">
            <Upload className="w-8 h-8" />
          </div>
          <span className="text-lg sm:text-xl font-bold text-navy-900">
            {t.screenshot.uploadPrompt}
          </span>
          <span className="mt-1.5 text-sm sm:text-base text-slate-600">
            Supports SMS, WhatsApp chats, and UPI payment alerts (max 8 MB)
          </span>
          <input
            id="screenshot-upload"
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {previewUrl && (
          <div className="flex flex-col sm:flex-row items-center gap-6 rounded-3xl bg-surface-subtle/70 border border-slate-200 p-5">
            <div className="relative rounded-2xl bg-white p-2 border border-slate-200 shadow-sm">
              <img
                src={previewUrl}
                alt="Uploaded screenshot preview"
                className="max-h-64 rounded-xl object-contain"
              />
            </div>
            <div className="space-y-4 flex-1 text-center sm:text-left">
              <p className="font-bold text-navy-900 text-lg flex items-center justify-center sm:justify-start gap-2">
                <ImageIcon className="w-5 h-5 text-electric-600 shrink-0" />
                <span className="break-all">{selectedFile?.name}</span>
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                <button
                  type="button"
                  onClick={handleAnalyze}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-2xl bg-electric-500 hover:bg-electric-600 disabled:opacity-50 text-white font-bold px-6 py-3.5 text-lg shadow-sm transition-colors"
                >
                  {loading && <Loader2 className="w-5 h-5 animate-spin" />}
                  <span>{loading ? "Reading Screenshot..." : t.screenshot.analyzeBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold px-4 py-3.5 text-base"
                >
                  <X className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <SetupNotice error={error} />

      {result && (
        <div className="space-y-5 animate-fade-up">
          {!result.sufficient_evidence && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 flex items-start gap-3 text-amber-950">
              <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-bold">
                  {t.screenshot.insufficientBanner}
                </h3>
                <p className="mt-1 text-base">{result.evidence_note}</p>
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-card p-6 space-y-3">
            <h3 className="text-lg font-extrabold text-navy-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-electric-600" />
              <span>{t.screenshot.extractedTitle}</span>
            </h3>
            <p className="whitespace-pre-wrap rounded-2xl bg-surface-subtle/80 border border-slate-200 p-4 text-base text-slate-800 leading-relaxed font-medium">
              {result.extracted_text}
            </p>
            {result.sufficient_evidence && result.evidence_note && (
              <p className="text-sm text-slate-600 pt-1">{result.evidence_note}</p>
            )}
          </div>

          <ResultCard
            result={result}
            language={language}
            t={t}
            isSpeaking={isSpeaking}
            onReplay={() =>
              voiceService.speak({
                text: result.spoken_response,
                language,
                bcp47Locale: result.voice_metadata?.bcp47_locale,
                rate: 0.92,
                onStart: () => setIsSpeaking(true),
                onEnd: () => setIsSpeaking(false),
              })
            }
            onStopSpeaking={() => {
              voiceService.stopSpeaking();
              setIsSpeaking(false);
            }}
            onReset={handleReset}
            onOpenEmergency={() => onNavigate("emergency")}
          />
        </div>
      )}
    </div>
  );
}
