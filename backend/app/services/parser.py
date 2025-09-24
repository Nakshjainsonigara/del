from __future__ import annotations

import json
import logging
import re
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any, Callable

from google.genai import types as genai_types
from google.genai.errors import ServerError

from ..core.settings import settings
from ..models.domain import (
    DiagramArtifact,
    MarkingScheme,
    MarkingStep,
    Paper,
    PaperMetadata,
    PaperStatus,
    Question,
    QuestionPart,
)
from ..repositories.paper_repository import repository
from .diagram_renderer import diagram_renderer
from .gemini_client import gemini_client


logger = logging.getLogger("anssolver.parser")


def build_question_schema() -> genai_types.Schema:
    """Schema for question metadata extraction."""
    return genai_types.Schema(
        type=genai_types.Type.OBJECT,
        properties={
            "paperMetadata": genai_types.Schema(
                type=genai_types.Type.OBJECT,
                properties={
                    "title": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                    "subject": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                    "grade": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                    "year": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                },
            ),
            "questions": genai_types.Schema(
                type=genai_types.Type.ARRAY,
                items=genai_types.Schema(
                    type=genai_types.Type.OBJECT,
                    properties={
                        "questionNumber": genai_types.Schema(type=genai_types.Type.STRING),
                        "promptLatex": genai_types.Schema(type=genai_types.Type.STRING),
                        "marks": genai_types.Schema(type=genai_types.Type.NUMBER, nullable=True),
                        "diagram": genai_types.Schema(
                            type=genai_types.Type.OBJECT,
                            nullable=True,
                            properties={
                                "description": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                                "matplotlibCode": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                            },
                        ),
                        "subQuestions": genai_types.Schema(
                            type=genai_types.Type.ARRAY,
                            nullable=True,
                            items=genai_types.Schema(
                                type=genai_types.Type.OBJECT,
                                properties={
                                    "label": genai_types.Schema(type=genai_types.Type.STRING),
                                    "promptLatex": genai_types.Schema(type=genai_types.Type.STRING),
                                    "marks": genai_types.Schema(type=genai_types.Type.NUMBER, nullable=True),
                                    "diagram": genai_types.Schema(
                                        type=genai_types.Type.OBJECT,
                                        nullable=True,
                                        properties={
                                            "description": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                                            "matplotlibCode": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                                        },
                                    ),
                                },
                            ),
                        ),
                    },
                ),
            ),
        },
        required=["paperMetadata", "questions"],
    )


def build_marking_schema() -> genai_types.Schema:
    """Schema for marking scheme extraction."""
    return genai_types.Schema(
        type=genai_types.Type.OBJECT,
        properties={
            "markingSchemes": genai_types.Schema(
                type=genai_types.Type.ARRAY,
                items=genai_types.Schema(
                    type=genai_types.Type.OBJECT,
                    properties={
                        "questionNumber": genai_types.Schema(type=genai_types.Type.STRING),
                        "totalMarks": genai_types.Schema(type=genai_types.Type.NUMBER, nullable=True),
                        "steps": genai_types.Schema(
                            type=genai_types.Type.ARRAY,
                            items=genai_types.Schema(
                                type=genai_types.Type.OBJECT,
                                properties={
                                    "label": genai_types.Schema(type=genai_types.Type.STRING),
                                    "description": genai_types.Schema(type=genai_types.Type.STRING),
                                    "guidance": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                                    "marks": genai_types.Schema(type=genai_types.Type.NUMBER, nullable=True),
                                },
                            ),
                        ),
                        "notes": genai_types.Schema(type=genai_types.Type.STRING, nullable=True),
                    },
                ),
            ),
        },
        required=["markingSchemes"],
    )


def _with_retries(call: Callable[[], genai_types.GenerateContentResponse]) -> genai_types.GenerateContentResponse:
    """Retry Gemini calls on transient server errors."""
    last_error: ServerError | None = None
    for attempt in range(3):
        try:
            return call()
        except ServerError as err:  # type: ignore[unused-ignore]
            last_error = err
            if getattr(err, "status", "").upper() != "UNAVAILABLE":
                raise
            logger.warning("Gemini returned %s on attempt %s; retrying", err.status, attempt + 1)
            time.sleep(1.5 * (attempt + 1))
    if last_error:
        logger.error("Gemini call failed after retries: %s", last_error)
        raise last_error
    raise RuntimeError("Gemini call failed without raising ServerError")

def parse_paper(
    *,
    paper: Paper,
    question_pdf: Path,
    marking_pdf: Path,
    original_filename: str,
) -> Paper:
    """Parse the uploaded PDFs and persist the resulting paper."""
    paper.question_pdf_path = question_pdf
    paper.marking_pdf_path = marking_pdf
    question_part = gemini_client.build_pdf_part(question_pdf)
    marking_part = gemini_client.build_pdf_part(marking_pdf)
    system_instruction = (settings.prompts_dir / "system_parser.txt").read_text(encoding="utf-8")
    question_schema = build_question_schema()
    marking_schema = build_marking_schema()

    def call_questions() -> genai_types.GenerateContentResponse:
        return gemini_client.generate_structured(
            model=settings.config.models.parser,
            system_instruction=system_instruction,
            prompt=(
                "Extract paper metadata and ordered questions from the question paper PDF. "
                "Return each question with LaTeX-formatted text, marks, and diagram code when present. "
                "If a question contains subparts (e.g., (a), (i), etc.), capture them in the `subQuestions` array, preserving their labels, LaTeX prompts, marks, and any diagrams for the subpart."
            ),
            media_parts=[question_part],
            schema=question_schema,
            temperature=settings.config.parsing.temperature,
            max_output_tokens=settings.config.parsing.max_output_tokens,
        )

    def call_markings() -> genai_types.GenerateContentResponse:
        prompt_text = (
            "Extract the official marking scheme from the attached marking scheme PDF. "
            "For every question number present you must emit: questionNumber, totalMarks, and a steps array. "
            "Each step must copy the mark code from the Marks column into `label`, use the Answer column text for `description`, "
            "preserve the Guidance/Notes column verbatim in `guidance` (empty string if none), and provide the numeric mark value in `marks`. "
            "When the table includes sections labelled 'Alternative method', 'Alternative approach', or similar, do not list those rows in the primary `steps` array. "
            "Instead, summarise or transcribe the alternative method block inside `notes`, keeping the original order, wording, and mark attributions in plain text. "
            "Render all mathematical expressions in LaTeX enclosed by $...$ for inline math (or \\[...\\] for multi-line). Convert fractions, logarithms, exponents, etc., to LaTeX form (e.g. $\\ln\\left(\\frac{x+5}{x}\\right)$, $e^{5+\\ln x}$). "
            "Keep the original ordering and wording, include alternative approaches and examiner comments within guidance, and place any overarching comments inside `notes`."
        )
        return gemini_client.generate_structured(
            model=settings.config.models.marking_scheme,
            system_instruction=system_instruction,
            prompt=prompt_text,
            media_parts=[marking_part],
            schema=marking_schema,
            temperature=settings.config.parsing.temperature,
            max_output_tokens=settings.config.parsing.max_output_tokens,
        )

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            question_future = executor.submit(_with_retries, call_questions)
            marking_future = executor.submit(_with_retries, call_markings)
            question_response = question_future.result()
            marking_response = marking_future.result()
    except ServerError as err:
        if getattr(err, "status", "").upper() != "UNAVAILABLE":
            raise
        # Fallback: retry sequentially with a short backoff to give the model time to recover.
        logger.warning("Parallel parse hit %s; retrying sequentially", err.status)
        time.sleep(2)
        question_response = _with_retries(call_questions)
        marking_response = _with_retries(call_markings)
    parsed_payload = getattr(question_response, 'parsed', None)
    if not parsed_payload:
        raw_text = getattr(question_response, "text", None)
        if isinstance(raw_text, str) and raw_text.strip():
            try:
                parsed_payload = json.loads(raw_text)
            except json.JSONDecodeError:
                parsed_payload = {}
        elif isinstance(raw_text, list) and raw_text:
            candidate = raw_text[0]
            if isinstance(candidate, str):
                try:
                    parsed_payload = json.loads(candidate)
                except json.JSONDecodeError:
                    parsed_payload = {}
        if not parsed_payload and getattr(question_response, "candidates", None):
            for candidate in question_response.candidates:
                content = getattr(candidate, "content", None)
                if not content:
                    continue
                for part in getattr(content, "parts", []) or []:
                    text_value = getattr(part, "text", None)
                    if isinstance(text_value, str) and text_value.strip():
                        try:
                            parsed_payload = json.loads(text_value)
                            break
                        except json.JSONDecodeError:
                            continue
                if parsed_payload:
                    break
    parsed: dict[str, Any] = parsed_payload if isinstance(parsed_payload, dict) else {}
    metadata_block = parsed.get("paperMetadata", {})
    existing_metadata = paper.metadata
    metadata = PaperMetadata(
        title=metadata_block.get("title") or existing_metadata.title,
        subject=metadata_block.get("subject") or existing_metadata.subject,
        grade=metadata_block.get("grade") or existing_metadata.grade,
        year=metadata_block.get("year") or existing_metadata.year,
        source_filename=existing_metadata.source_filename or original_filename,
    )
    paper.metadata = metadata
    paper.questions.clear()
    paper.marking_schemes.clear()
    if not parsed.get("questions"):
        logger.error("Gemini returned no questions for paper")
        raise ValueError("Parsing failed: no questions returned from model.")

    for item in parsed.get("questions", []):
        diagram_block = item.get("diagram") or {}
        diagram = None
        code = diagram_block.get("matplotlibCode")
        if code:
            try:
                image_base64 = diagram_renderer.render(code)
            except Exception:
                image_base64 = None
            diagram = DiagramArtifact(
                description=diagram_block.get("description"),
                python_code=code,
                image_base64=image_base64,
            )
        sub_questions_data = item.get("subQuestions") or []
        sub_questions: list[QuestionPart] = []
        for part in sub_questions_data:
            part_diagram = None
            part_code = (part.get("diagram") or {}).get("matplotlibCode")
            if part_code:
                try:
                    part_image = diagram_renderer.render(part_code)
                except Exception:
                    part_image = None
                part_diagram = DiagramArtifact(
                    description=(part.get("diagram") or {}).get("description"),
                    python_code=part_code,
                    image_base64=part_image,
                )
            sub_questions.append(
                QuestionPart(
                    label=str(part.get("label", "")),
                    prompt_latex=part.get("promptLatex", ""),
                    marks=part.get("marks"),
                    diagram=part_diagram,
                )
            )
        question_prompt = item.get("promptLatex", "") or ""
        question_number = str(item.get("questionNumber"))
        if not question_prompt and sub_questions:
            question_prompt = "\n".join(part.prompt_latex for part in sub_questions if part.prompt_latex)
        question = Question(
            question_number=question_number,
            prompt_latex=question_prompt,
            marks=item.get("marks"),
            diagram=diagram,
            sub_questions=sub_questions,
        )
        paper.questions.append(question)
    marking_payload = getattr(marking_response, "parsed", None)
    if not marking_payload:
        raw_text = getattr(marking_response, "text", None)
        if isinstance(raw_text, str) and raw_text.strip():
            try:
                marking_payload = json.loads(raw_text)
            except json.JSONDecodeError:
                marking_payload = {}
        if not marking_payload and getattr(marking_response, "candidates", None):
            for candidate in marking_response.candidates:
                content = getattr(candidate, "content", None)
                if not content:
                    continue
                for part in getattr(content, "parts", []) or []:
                    text_value = getattr(part, "text", None)
                    if isinstance(text_value, str) and text_value.strip():
                        try:
                            marking_payload = json.loads(text_value)
                            break
                        except json.JSONDecodeError:
                            continue
                if marking_payload:
                    break
    marking_data = marking_payload if isinstance(marking_payload, dict) else {}
    for entry in marking_data.get("markingSchemes", []):
        steps = [
            MarkingStep(
                label=step.get("label", ""),
                description=step.get("description", ""),
                marks=step.get("marks"),
                guidance=step.get("guidance") or None,
            )
            for step in entry.get("steps", [])
        ]
        raw_number = str(entry.get("questionNumber"))
        normalized_number = re.match(r"\d+", raw_number)
        question_number = normalized_number.group(0) if normalized_number else raw_number
        scheme = MarkingScheme(
            question_number=question_number,
            total_marks=entry.get("totalMarks"),
            steps=steps,
            examiner_notes=entry.get("notes"),
        )
        paper.marking_schemes.append(scheme)
    if not paper.marking_schemes:
        logger.error("Gemini returned no marking schemes for paper")
        raise ValueError("Parsing failed: marking schemes missing from Gemini response. Please retry later.")
    paper.status = PaperStatus.ready
    repository.save(paper)
    return paper
