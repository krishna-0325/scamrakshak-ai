/**
 * Modular voice abstraction layer for ScamRakshak AI.
 * Supports:
 * 1. Web Speech API (SpeechRecognition + SpeechSynthesis) for live streaming transcript.
 * 2. MediaRecorder + Gemini multimodal audio fallback when Web Speech API is unsupported
 *    or blocked (e.g., embedded webviews, Firefox, or blocked Google Speech endpoint).
 */

export function getRecognitionLocale(language) {
  // Chrome/Android hi-IN handles both Hindi and Romanized Hinglish code-mixing naturally
  if (language === "hi" || language === "hinglish") return "hi-IN";
  return "en-IN";
}

export function getSynthesisLocale(language, text = "") {
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if (language === "hi" || hasDevanagari) return "hi-IN";
  return "en-IN";
}

class WebSpeechVoiceProvider {
  constructor() {
    this.recognition = null;
    this.mediaRecorder = null;
    this.mediaStream = null;
    this.audioChunks = [];
    this.activeMode = null; // "web-speech" | "media-recorder" | null
    this._prewarmSynthesisVoices();
  }

  _prewarmSynthesisVoices() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // Ignore browser quirks
      }
    }
  }

  isRecognitionSupported() {
    return Boolean(
      typeof window !== "undefined" &&
        (window.SpeechRecognition || window.webkitSpeechRecognition)
    );
  }

  isMediaRecorderSupported() {
    return Boolean(
      typeof navigator !== "undefined" &&
        navigator.mediaDevices?.getUserMedia &&
        typeof MediaRecorder !== "undefined"
    );
  }

  isSynthesisSupported() {
    return Boolean(typeof window !== "undefined" && "speechSynthesis" in window);
  }

  async _startMediaRecorder({ onModeChange, onAudioCaptured, onError, onEnd }) {
    if (!this.isMediaRecorderSupported()) {
      onError?.(
        "Microphone capture is unavailable in this browser window. Please open http://localhost:5173 in Chrome or Edge, or type your message below."
      );
      onEnd?.();
      return false;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        onError?.(
          "Microphone permission was blocked. Allow mic access in Chrome/Edge (or open http://localhost:5173 in an external browser if viewing inside an IDE tab), or type your message below."
        );
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        onError?.(
          "No microphone device was detected on your computer. Please connect a mic or type your message below."
        );
      } else {
        onError?.(
          `Could not start microphone (${err?.message || "device unavailable"}). You can open http://localhost:5173 in Chrome/Edge or type below.`
        );
      }
      onEnd?.();
      return false;
    }

    const preferredTypes = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || "";

    let recorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      onError?.("Audio recording could not be initialized. Please type your message below.");
      onEnd?.();
      return false;
    }

    this.mediaStream = stream;
    this.mediaRecorder = recorder;
    this.audioChunks = [];
    this.activeMode = "media-recorder";
    onModeChange?.("media-recorder");

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      this._cleanupMedia();
      onError?.("Audio recording encountered an error. Please try again or type below.");
      onEnd?.();
    };

    recorder.onstop = () => {
      const chunks = [...this.audioChunks];
      const finalType = recorder.mimeType || "audio/webm";
      this._cleanupMedia();
      if (chunks.length > 0) {
        const blob = new Blob(chunks, { type: finalType });
        if (blob.size > 0) {
          onAudioCaptured?.(blob);
        }
      }
      onEnd?.();
    };

    recorder.start(250);
    return true;
  }

  _cleanupMedia() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
    if (this.activeMode === "media-recorder") {
      this.activeMode = null;
    }
  }

  async startListening({
    language = "en",
    onInterim,
    onFinal,
    onAudioCaptured,
    onModeChange,
    onError,
    onEnd,
  }) {
    this.stopListening();

    // If Web Speech Recognition isn't supported, fall back to MediaRecorder only if caller accepts audio blobs
    if (!this.isRecognitionSupported()) {
      if (onAudioCaptured) {
        return this._startMediaRecorder({ onModeChange, onAudioCaptured, onError, onEnd });
      }
      onError?.(
        "Live speech-to-text is not supported in this browser. Please type your reply below."
      );
      onEnd?.();
      return false;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRec();
    recognition.lang = getRecognitionLocale(language);
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";
    let fellBackToRecorder = false;

    this.recognition = recognition;
    this.activeMode = "web-speech";
    onModeChange?.("web-speech");

    recognition.onresult = (event) => {
      if (this.recognition !== recognition) return;
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalTranscript += (finalTranscript ? " " : "") + piece.trim();
        } else {
          interimTranscript += piece;
        }
      }
      const combined = [finalTranscript, interimTranscript.trim()].filter(Boolean).join(" ");
      onInterim?.(combined, finalTranscript);
    };

    recognition.onerror = async (event) => {
      if (this.recognition !== recognition) return;
      const code = event?.error;

      // Embedded webviews / Chromium builds without Google Speech keys throw "network" or "service-not-allowed".
      // Automatically fall back to MediaRecorder + Gemini audio transcription!
      if ((code === "network" || code === "service-not-allowed") && onAudioCaptured) {
        fellBackToRecorder = true;
        this.recognition = null;
        this.activeMode = null;
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        await this._startMediaRecorder({ onModeChange, onAudioCaptured, onError, onEnd });
        return;
      }

      if (code === "not-allowed") {
        onError?.(
          "Microphone permission was blocked. Allow mic access in your browser bar (or open http://localhost:5173 in Chrome/Edge), or type your message below."
        );
      } else if (code === "no-speech") {
        onError?.("I didn't hear anything. Please tap the microphone and speak again, or type below.");
      } else if (code === "audio-capture") {
        onError?.("No microphone detected. Please check your device microphone or type below.");
      } else if (code === "network" || code === "service-not-allowed") {
        onError?.(
          "Live speech-to-text service is unavailable in this browser. Please type your reply below."
        );
      } else if (code !== "aborted") {
        onError?.("Voice input stopped unexpectedly. You can try again or type below.");
      }
    };

    recognition.onend = () => {
      if (fellBackToRecorder) return;
      if (this.recognition === recognition) {
        this.recognition = null;
        if (this.activeMode === "web-speech") {
          this.activeMode = null;
        }
      }
      if (finalTranscript.trim()) {
        onFinal?.(finalTranscript.trim());
      }
      onEnd?.();
    };

    try {
      recognition.start();
      return true;
    } catch {
      if (this.recognition === recognition) {
        this.recognition = null;
        this.activeMode = null;
      }
      return this._startMediaRecorder({ onModeChange, onAudioCaptured, onError, onEnd });
    }
  }

  stopListening() {
    if (this.recognition) {
      const rec = this.recognition;
      this.recognition = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      try {
        this.mediaRecorder.stop();
      } catch {
        this._cleanupMedia();
      }
    }
    if (this.activeMode === "web-speech") {
      this.activeMode = null;
    }
  }

  speak({ text, language = "en", bcp47Locale, rate = 0.92, onStart, onEnd, onError }) {
    if (!this.isSynthesisSupported() || !text?.trim()) {
      onEnd?.();
      return false;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const targetLocale = bcp47Locale || getSynthesisLocale(language, text);
      utterance.lang = targetLocale;
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices() || [];
      const exactVoice = voices.find((v) => v.lang?.toLowerCase() === targetLocale.toLowerCase());
      const prefixVoice = voices.find((v) =>
        v.lang?.toLowerCase().startsWith(targetLocale.split("-")[0].toLowerCase())
      );
      if (exactVoice || prefixVoice) {
        utterance.voice = exactVoice || prefixVoice;
      }

      utterance.onstart = () => onStart?.();
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => {
        onError?.();
        onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      onError?.();
      onEnd?.();
      return false;
    }
  }

  stopSpeaking() {
    if (this.isSynthesisSupported()) {
      window.speechSynthesis.cancel();
    }
  }
}

export const voiceService = new WebSpeechVoiceProvider();
