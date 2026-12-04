import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { TRANSLATIONS } from "./constants/translations";
import { checkHealth, fetchHistory } from "./services/api";
import { Navbar } from "./components/Navbar";
import { HomeDashboard } from "./pages/HomeDashboard";
import { VoiceDetector } from "./pages/VoiceDetector";
import { EmergencyAssistance } from "./pages/EmergencyAssistance";
import { ScreenshotAnalyzer } from "./pages/ScreenshotAnalyzer";
import { ScamSimulator } from "./pages/ScamSimulator";
import { SafetyHistory } from "./pages/SafetyHistory";

export default function App() {
  const [activePage, setActivePage] = useState("home");
  const [language, setLanguage] = useState("en");
  const [autoStartListening, setAutoStartListening] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);
  const [backendHealth, setBackendHealth] = useState(null);

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  const refreshHistory = useCallback(async () => {
    try {
      const data = await fetchHistory(50);
      setHistoryItems(data.items || []);
    } catch {
      // Backend may not be reachable yet during static preview
    }
  }, []);

  useEffect(() => {
    checkHealth()
      .then((h) => setBackendHealth(h))
      .catch(() => setBackendHealth(null));
    refreshHistory();
  }, [refreshHistory]);

  const handleNavigate = (page) => {
    setActivePage(page);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleStartVoiceCheck = () => {
    setAutoStartListening(true);
    handleNavigate("detector");
  };

  return (
    <div className="min-h-screen flex flex-col pb-24 md:pb-10">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        language={language}
        onLanguageChange={setLanguage}
        t={t}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {activePage === "home" && (
          <HomeDashboard
            language={language}
            onLanguageChange={setLanguage}
            t={t}
            onNavigate={handleNavigate}
            onStartVoiceCheck={handleStartVoiceCheck}
            recentHistory={historyItems}
            backendHealth={backendHealth}
          />
        )}

        {activePage === "detector" && (
          <VoiceDetector
            language={language}
            t={t}
            autoStartListening={autoStartListening}
            onConsumeAutoStart={() => setAutoStartListening(false)}
            onHistoryUpdated={refreshHistory}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === "emergency" && (
          <EmergencyAssistance
            language={language}
            t={t}
            onHistoryUpdated={refreshHistory}
          />
        )}

        {activePage === "screenshot" && (
          <ScreenshotAnalyzer
            language={language}
            t={t}
            onHistoryUpdated={refreshHistory}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === "simulator" && (
          <ScamSimulator
            language={language}
            t={t}
            onHistoryUpdated={refreshHistory}
          />
        )}

        {activePage === "history" && (
          <SafetyHistory
            historyItems={historyItems}
            language={language}
            t={t}
            onHistoryUpdated={refreshHistory}
          />
        )}
      </main>

      <footer className="hidden md:block max-w-6xl w-full mx-auto px-6 lg:px-8 mt-12">
        <div className="border-t border-slate-200/80 pt-5 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-medium text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              ScamRakshak AI • Never asks for OTP, ATM/UPI PIN, CVV, or bank passwords.
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>24×7 Cyber Helpline: <strong className="text-red-700">1930</strong></span>
            <span>•</span>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-navy-900 underline underline-offset-2"
            >
              cybercrime.gov.in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
