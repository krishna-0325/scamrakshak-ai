import React, { useState } from "react";
import { Upload, Image as ImageIcon, Loader2, AlertTriangle, FileText } from "lucide-react";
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
    setSelectedFile(null);
    setPreviewUrl("");
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-navy-900">
            {t.screenshot.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-600">
            {t.screenshot.subtitle}
          </p>
        </div>

        <label
          htmlFor="screenshot-upload"
          className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-blue-300 bg-blue-50/50 hover:bg-blue-50 cursor-pointer p-8 text-center transition-colors"
        >
          <div className="p-4 rounded-2xl bg-white shadow-sm text-electric-600 mb-3">
            <Upload className="w-8 h-8" />
          </div>
          <span className="text-lg font-bold text-navy-900">
            {t.screenshot.uploadPrompt}
          </span>
          <span className="mt-1 text-sm text-slate-600">
            Supports SMS, WhatsApp, UPI payment alerts (max 8 MB)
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
          <div className="flex flex-col sm:flex-row items-center gap-6 rounded-2xl bg-slate-50 border border-slate-200 p-4">
            <img
              src={previewUrl}
              alt="Uploaded screenshot preview"
              className="max-h-64 rounded-xl border border-slate-300 object-contain bg-white"
            />
            <div className="space-y-3 flex-1">
              <p className="font-bold text-navy-900 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-electric-600" />
                <span>{selectedFile?.name}</span>
              </p>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-2xl bg-electric-500 hover:bg-electric-600 disabled:opacity-50 text-white font-bold px-6 py-3.5 text-lg shadow-sm"
              >
                {loading && <Loader2 className="w-5 h-5 animate-spin" />}
                <span>{loading ? "Reading Screenshot..." : t.screenshot.analyzeBtn}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <SetupNotice error={error} />

      {result && (
        <div className="space-y-5">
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

          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-2">
            <h3 className="text-lg font-bold text-navy-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-electric-600" />
              <span>{t.screenshot.extractedTitle}</span>
            </h3>
            <p className="whitespace-pre-wrap rounded-2xl bg-slate-50 border border-slate-200 p-4 text-base text-slate-800">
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
