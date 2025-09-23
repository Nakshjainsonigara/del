from __future__ import annotations

import json

from google.genai import types as genai_types

from ..core.settings import settings
from ..models.domain import Paper, Question, MarkingScheme, MarkingStep
from ..repositories.paper_repository import repository
from .gemini_client import gemini_client


def extract_text(response: genai_types.GenerateContentResponse) -> str:
    """Extract textual content from a Gemini response."""
    if hasattr(response, "text") and response.text:
        return response.text
    if hasattr(response, "candidates"):
        candidates = getattr(response, "candidates", [])
        if candidates:
            parts = getattr(candidates[0], "content", {}).parts if hasattr(candidates[0], "content") else None
            if parts:
                texts = [getattr(part, "text", "") for part in parts]
                joined = "\n".join(filter(None, texts))
                if joined:
                    return joined
    return ""


def _collect_scheme(paper: Paper, qnum: str) -> MarkingScheme | None:
    exact = paper.find_marking_scheme(qnum)
    if exact:
        return exact
    # Aggregate sub-schemes like 7(a), 7(b)
    related = [s for s in paper.marking_schemes if s.question_number.startswith(f"{qnum}(")]
    if not related:
        return None
    steps: list[MarkingStep] = []
    notes: list[str] = []
    total = 0.0
    for s in related:
        steps.extend(s.steps)
        if s.total_marks:
            total += float(s.total_marks)
        if s.examiner_notes:
            notes.append(s.examiner_notes)
    combined = MarkingScheme(
        question_number=qnum,
        total_marks=total if total else None,
        steps=steps,
        examiner_notes="\n\n".join(notes) if notes else None,
    )
    return combined


def generate_answer(paper: Paper, question: Question) -> Question:
    """Produce a LaTeX answer for a question using its marking scheme."""
    scheme = _collect_scheme(paper, question.question_number)
    if scheme is None:
        question.answer_status = "marking_scheme_missing"
        return question
    system_instruction = (settings.prompts_dir / "answer_generation.txt").read_text(encoding="utf-8")
    prompt_payload = {
        "paperMetadata": paper.metadata.model_dump(),
        "question": {
            "questionNumber": question.question_number,
            "marks": question.marks,
            "promptLatex": question.prompt_latex,
            "subQuestions": [
                {
                    "label": part.label,
                    "marks": part.marks,
                    "promptLatex": part.prompt_latex,
                }
                for part in question.sub_questions
            ],
        },
        "marking_scheme": scheme.model_dump(),
    }
    prompt = "Generate the solution for the provided question using the marking scheme guidance.\n" + json.dumps(prompt_payload, indent=2)
    response = gemini_client.generate_text(
        model=settings.config.models.answer,
        system_instruction=system_instruction,
        prompt=prompt,
        temperature=settings.config.answer_generation.temperature,
        max_output_tokens=settings.config.answer_generation.max_output_tokens,
        thinking_budget=settings.config.models.thinking_budget,
    )
    answer = extract_text(response)
    question.answer_latex = answer.strip()
    question.answer_status = "generated" if answer.strip() else "empty"
    repository.update(paper)
    return question
