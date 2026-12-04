"""Official Google Gen AI SDK wrapper with timeout, retries, and strict JSON validation."""

from __future__ import annotations

import concurrent.futures
import json
import logging
import re
import time
from typing import Type, TypeVar

from google import genai
from google.genai import types
from pydantic import BaseModel, ValidationError

from config import settings

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


class GeminiConfigError(Exception):
    """Raised when GEMINI_API_KEY is missing or placeholder."""


class GeminiTransientError(Exception):
    """Raised when Gemini fails due to timeout, API error, or invalid output after retries."""


def _strip_json_fences(raw_text: str) -> str:
    cleaned = (raw_text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    # Extract outermost JSON object if extra text wraps it
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return cleaned.strip()


class GeminiService:
    """Service wrapping google-genai client with retries, timeouts, and schema parsing."""

    def __init__(self) -> None:
        self._client: genai.Client | None = None
        self._configured_key: str | None = None
        self._executor = concurrent.futures.ThreadPoolExecutor(max_workers=4)

    def _get_client(self) -> genai.Client:
        if not settings.is_gemini_configured():
            raise GeminiConfigError(
                "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and set a valid GEMINI_API_KEY."
            )
        api_key = settings.gemini_api_key
        if self._client is None or self._configured_key != api_key:
            self._client = genai.Client(api_key=api_key)
            self._configured_key = api_key
        return self._client

    def _call_with_timeout(self, fn):
        timeout = settings.gemini_timeout_seconds
        future = self._executor.submit(fn)
        try:
            return future.result(timeout=timeout)
        except concurrent.futures.TimeoutError as exc:
            raise GeminiTransientError(f"Gemini request timed out after {timeout:.0f}s") from exc

    def generate_structured_json(
        self,
        *,
        system_instruction: str,
        contents: list[types.Content] | str,
        response_schema: Type[T],
        temperature: float = 0.2,
        max_output_tokens: int = 800,
        max_retries: int = 2,
    ) -> T:
        client = self._get_client()
        last_error: Exception | None = None

        for attempt in range(max_retries + 1):
            try:
                def _invoke():
                    return client.models.generate_content(
                        model=settings.gemini_model,
                        contents=contents,
                        config=types.GenerateContentConfig(
                            system_instruction=system_instruction,
                            temperature=temperature,
                            max_output_tokens=max_output_tokens,
                            response_mime_type="application/json",
                            response_schema=response_schema,
                        ),
                    )

                response = self._call_with_timeout(_invoke)
                raw_text = getattr(response, "text", None) or ""
                if not raw_text.strip():
                    raise GeminiTransientError("Gemini returned an empty response.")
                cleaned = _strip_json_fences(raw_text)
                data = json.loads(cleaned)
                return response_schema.model_validate(data)
            except GeminiConfigError:
                raise
            except (json.JSONDecodeError, ValidationError) as exc:
                last_error = exc
                logger.warning("Gemini JSON parse/validation failed (attempt %d): %s", attempt + 1, exc)
            except GeminiTransientError as exc:
                last_error = exc
                logger.warning("Gemini transient error (attempt %d): %s", attempt + 1, exc)
            except Exception as exc:
                last_error = exc
                logger.warning("Gemini API call error (attempt %d): %s", attempt + 1, exc)

            if attempt < max_retries:
                time.sleep(0.8 * (attempt + 1))

        raise GeminiTransientError(f"Gemini failed after {max_retries + 1} attempts: {last_error}")


gemini_service = GeminiService()
