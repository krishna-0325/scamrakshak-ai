"""Voice metadata and extensible speech provider abstraction."""

from __future__ import annotations

import re
from abc import ABC, abstractmethod
from models.schemas import LanguageCode, VoiceMetadata


class SpeechProviderInterface(ABC):
    """Abstraction allowing future integration of streaming STT/TTS providers (e.g., Bhashini, Sarvam, Deepgram)."""

    @abstractmethod
    def get_voice_metadata(self, language: LanguageCode, text: str = "") -> VoiceMetadata:
        raise NotImplementedError


class WebSpeechProvider(SpeechProviderInterface):
    """Default browser Web Speech API / SpeechSynthesis metadata provider."""

    def get_voice_metadata(self, language: LanguageCode, text: str = "") -> VoiceMetadata:
        has_devanagari = bool(re.search(r"[\u0900-\u097F]", text or ""))
        if language == "hi":
            locale = "hi-IN"
        elif language == "hinglish":
            # Romanized Hinglish is pronounced more clearly by Indian English voices in browser TTS
            locale = "hi-IN" if has_devanagari else "en-IN"
        else:
            locale = "en-IN"

        return VoiceMetadata(
            language_code=language,
            bcp47_locale=locale,
            speech_rate=0.92,
            provider="web-speech-api",
        )


speech_provider: SpeechProviderInterface = WebSpeechProvider()


def build_voice_metadata(language: LanguageCode, text: str = "") -> VoiceMetadata:
    return speech_provider.get_voice_metadata(language=language, text=text)
