from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, Field

from .domain import DiagramArtifact, MarkingScheme, MarkingStep, Paper, PaperMetadata, PaperStatus, Question, QuestionPart


class PaperSummary(BaseModel):
    id: str
    title: Optional[str]
    subject: Optional[str]
    grade: Optional[str]
    year: Optional[str]
    status: PaperStatus
    question_count: int = Field(default=0)

    @classmethod
    def from_paper(cls, paper: Paper) -> "PaperSummary":
        """Construct a summary object from a paper instance."""
        return cls(
            id=paper.id,
            title=paper.metadata.title,
            subject=paper.metadata.subject,
            grade=paper.metadata.grade,
            year=paper.metadata.year,
            status=paper.status,
            question_count=len(paper.questions),
        )


class DiagramResponse(BaseModel):
    description: Optional[str]
    python_code: Optional[str]
    image_base64: Optional[str]

    @classmethod
    def from_artifact(cls, artifact: DiagramArtifact | None) -> "DiagramResponse | None":
        """Convert a diagram artifact to an API response payload."""
        if artifact is None:
            return None
        return cls(
            description=artifact.description,
            python_code=artifact.python_code,
            image_base64=artifact.image_base64,
        )


class QuestionResponse(BaseModel):
    id: str
    question_number: str
    prompt_latex: str
    marks: float | None
    diagram: Optional[DiagramResponse]
    answer_latex: Optional[str]
    answer_explanation: Optional[str]
    answer_status: str
    approved: bool
    sub_questions: list["QuestionPartResponse"] = Field(default_factory=list)

    @classmethod
    def from_question(cls, question: Question) -> "QuestionResponse":
        """Transform a domain question into the outbound schema."""
        return cls(
            id=question.id,
            question_number=question.question_number,
            prompt_latex=question.prompt_latex,
            marks=question.marks,
            diagram=DiagramResponse.from_artifact(question.diagram),
            answer_latex=question.answer_latex,
            answer_explanation=question.answer_explanation,
            answer_status=question.answer_status,
            approved=question.approved,
            sub_questions=[QuestionPartResponse.from_part(part) for part in question.sub_questions],
        )


class QuestionPartResponse(BaseModel):
    label: str
    prompt_latex: str
    marks: float | None
    diagram: Optional[DiagramResponse]

    @classmethod
    def from_part(cls, part: QuestionPart) -> "QuestionPartResponse":
        return cls(
            label=part.label,
            prompt_latex=part.prompt_latex,
            marks=part.marks,
            diagram=DiagramResponse.from_artifact(part.diagram),
        )


class PaperDetail(BaseModel):
    id: str
    metadata: PaperMetadata
    status: PaperStatus
    questions: list[QuestionResponse]
    marking_schemes: list[MarkingScheme]

    @classmethod
    def from_paper(cls, paper: Paper) -> "PaperDetail":
        """Produce a full detail payload for a paper."""
        return cls(
            id=paper.id,
            metadata=paper.metadata,
            status=paper.status,
            questions=[QuestionResponse.from_question(q) for q in paper.questions],
            marking_schemes=paper.marking_schemes,
        )


class UploadResponse(BaseModel):
    paper: PaperDetail


class AnswerResponse(BaseModel):
    question: QuestionResponse
    marking_scheme: Optional[MarkingScheme]


class ApproveResponse(BaseModel):
    question: QuestionResponse
