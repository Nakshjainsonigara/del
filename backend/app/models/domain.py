from __future__ import annotations

from enum import Enum
from pathlib import Path
from typing import Optional
from uuid import uuid4

from pydantic import BaseModel, Field


class PaperStatus(str, Enum):
    processing = "processing"
    ready = "ready"
    error = "error"


class DiagramArtifact(BaseModel):
    description: Optional[str] = None
    python_code: Optional[str] = None
    image_base64: Optional[str] = None


class MarkingStep(BaseModel):
    label: str
    description: str
    marks: float | None = None
    guidance: Optional[str] = None


class MarkingScheme(BaseModel):
    question_number: str
    total_marks: float | None = None
    steps: list[MarkingStep] = Field(default_factory=list)
    examiner_notes: Optional[str] = None


class QuestionPart(BaseModel):
    label: str
    prompt_latex: str
    marks: float | None = None
    diagram: Optional[DiagramArtifact] = None


class Question(BaseModel):
    id: str = Field(default_factory=lambda: uuid4().hex)
    question_number: str
    prompt_latex: str
    marks: float | None = None
    diagram: Optional[DiagramArtifact] = None
    answer_latex: Optional[str] = None
    answer_explanation: Optional[str] = None
    answer_status: str = Field(default="pending")
    approved: bool = Field(default=False)
    sub_questions: list[QuestionPart] = Field(default_factory=list)


class PaperMetadata(BaseModel):
    title: Optional[str] = None
    subject: Optional[str] = None
    grade: Optional[str] = None
    year: Optional[str] = None
    source_filename: Optional[str] = None


class Paper(BaseModel):
    id: str = Field(default_factory=lambda: uuid4().hex)
    metadata: PaperMetadata = Field(default_factory=PaperMetadata)
    status: PaperStatus = Field(default=PaperStatus.processing)
    question_pdf_path: Optional[Path] = None
    marking_pdf_path: Optional[Path] = None
    questions: list[Question] = Field(default_factory=list)
    marking_schemes: list[MarkingScheme] = Field(default_factory=list)

    def find_question(self, question_id: str) -> Question | None:
        """Return the question matching the identifier if present."""
        for question in self.questions:
            if question.id == question_id:
                return question
        return None

    def find_marking_scheme(self, question_number: str) -> MarkingScheme | None:
        """Return the marking scheme associated with the provided question number."""
        for scheme in self.marking_schemes:
            if scheme.question_number == question_number:
                return scheme
        return None


class AnswerRequest(BaseModel):
    question_id: str
    regenerate: bool = Field(default=False)


class ApprovalRequest(BaseModel):
    question_id: str
    approve: bool = Field(default=True)
