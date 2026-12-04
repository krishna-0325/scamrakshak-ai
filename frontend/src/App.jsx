import React, { useCallback, useEffect, useState } from "react";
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
      // Backend may not be running yet during static preview
    }
  }, []);

  useEffect(() => {
    checkHealth()
      .then((h) => setBackendHealth(h))
      .catch(() => setBackendHealth(null));
    refreshHistory();
  }, [refreshHistory]);

  const handleStartVoiceCheck = () => {
    setAutoStartListening(true);
    setActivePage("detector");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-24 md:pb-8">
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        language={language}
        onLanguageChange={setLanguage}
        t={t}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activePage === "home" && (
          <HomeDashboard
            language={language}
            onLanguageChange={setLanguage}
            t={t}
            onNavigate={setActivePage}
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
            onNavigate={setActivePage}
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
            onNavigate={setActivePage}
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
    </div>
  );
}
