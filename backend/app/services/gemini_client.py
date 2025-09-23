from __future__ import annotations

from pathlib import Path
from typing import Sequence

from google import genai
from google.genai import types as genai_types

from ..core.settings import settings


class GeminiClient:
    """Wrapper around the Google GenAI client with Vertex support."""

    def __init__(self) -> None:
        self._client = genai.Client(**settings.as_client_kwargs())

    def build_pdf_part(self, file_path: Path) -> genai_types.Part:
        """Create a Part representing the PDF for inline or URI delivery."""
        data = file_path.read_bytes()
        return genai_types.Part.from_bytes(data=data, mime_type="application/pdf")

    def _build_user_content(
        self,
        prompt: str,
        media_parts: Sequence[genai_types.Part] | None,
        extra_parts: Sequence[genai_types.Part] | None = None,
    ) -> list[genai_types.Content]:
        """Compose a single user message blending prompt text with optional media."""
        parts: list[genai_types.Part] = [genai_types.Part.from_text(text=prompt)]
        if media_parts:
            parts.extend(media_parts)
        if extra_parts:
            parts.extend(extra_parts)
        return [genai_types.Content(role="user", parts=parts)]

    def generate_structured(
        self,
        *,
        model: str,
        system_instruction: str,
        prompt: str,
        media_parts: Sequence[genai_types.Part] | None,
        schema: genai_types.Schema,
        temperature: float,
        max_output_tokens: int,
    ) -> genai_types.GenerateContentResponse:
        """Call Gemini with structured output enforced by a schema."""
        contents = self._build_user_content(prompt, media_parts)
        config = genai_types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature,
            max_output_tokens=max_output_tokens,
            response_mime_type="application/json",
            response_schema=schema,
        )
        response = self._client.models.generate_content(
            model=model,
            contents=contents,
            config=config,
        )
        return response

    def generate_text(
        self,
        *,
        model: str,
        system_instruction: str,
        prompt: str,
        temperature: float,
        max_output_tokens: int,
        thinking_budget: str,
        references: Sequence[genai_types.Part] | None = None,
    ) -> genai_types.GenerateContentResponse:
        """Generate free-form text with optional context and thinking budget."""
        extra_parts: Sequence[genai_types.Part] | None = references or None
        contents = self._build_user_content(prompt, None, extra_parts)
        config = genai_types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature,
            max_output_tokens=max_output_tokens,
        )
        response = self._client.models.generate_content(
            model=model,
            contents=contents,
            config=config,
        )
        return response


gemini_client = GeminiClient()
