from __future__ import annotations

import logging

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile, status

from ..models.domain import Paper, PaperMetadata, PaperStatus
from ..models.schemas import AnswerResponse, ApproveResponse, PaperDetail, PaperSummary, QuestionResponse, UploadResponse
from ..repositories.paper_repository import repository
from ..services.answer_generator import generate_answer
from ..services.parser import parse_paper

logger = logging.getLogger("anssolver.api")

router = APIRouter()



@router.get("/health")
def health() -> dict[str, str]:
    """Simple health probe."""
    return {"status": "ok"}


@router.get("/papers", response_model=list[PaperSummary])
def list_papers() -> list[PaperSummary]:
    """Return all processed papers."""
    return [PaperSummary.from_paper(paper) for paper in repository.list()]


@router.get("/papers/{paper_id}", response_model=PaperDetail)
def get_paper(paper_id: str) -> PaperDetail:
    """Fetch full details for a paper."""
    paper = repository.get(paper_id)
    if not paper:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paper not found")
    return PaperDetail.from_paper(paper)


@router.post("/papers", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
async def create_paper(
    background_tasks: BackgroundTasks,
    question_pdf: UploadFile = File(...),
    marking_pdf: UploadFile = File(...),
    paper_name: str | None = Form(default=None),
    subject: str | None = Form(default=None),
    grade: str | None = Form(default=None),
    year: str | None = Form(default=None),
) -> UploadResponse:
    """Upload a pair of PDFs and trigger parsing."""
    paper = Paper(
        metadata=PaperMetadata(
            title=paper_name or None,
            subject=subject or None,
            grade=grade or None,
            year=year or None,
            source_filename=question_pdf.filename,
        ),
        status=PaperStatus.processing,
    )
    repository.save(paper)
    paper_dir = repository.storage_dir / paper.id
    paper_dir.mkdir(parents=True, exist_ok=True)
    question_path = paper_dir / "question.pdf"
    marking_path = paper_dir / "marking.pdf"
    question_path.write_bytes(await question_pdf.read())
    marking_path.write_bytes(await marking_pdf.read())
    def process_job() -> None:
        try:
            parsed = parse_paper(
                paper=paper,
                question_pdf=question_path,
                marking_pdf=marking_path,
                original_filename=question_pdf.filename or paper.metadata.source_filename or "paper.pdf",
            )
            repository.update(parsed)
        except Exception as error:  # noqa: BLE001
            paper.status = PaperStatus.error
            repository.update(paper)
            logger.exception("Failed to parse paper %s", paper.id)

    background_tasks.add_task(process_job)
    return UploadResponse(paper=PaperDetail.from_paper(paper))


@router.post("/papers/{paper_id}/questions/{question_id}/answer", response_model=AnswerResponse)
async def answer_question(paper_id: str, question_id: str) -> AnswerResponse:
    """Generate or regenerate an answer for a question."""
    paper = repository.get(paper_id)
    if not paper:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paper not found")
    question = paper.find_question(question_id)
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    try:
        updated_question = generate_answer(paper, question)
    except Exception as error:
        logger.exception("Answer generation failed for paper=%s question=%s", paper_id, question_id)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(error))
    scheme = paper.find_marking_scheme(updated_question.question_number)
    return AnswerResponse(
        question=QuestionResponse.from_question(updated_question),
        marking_scheme=scheme,
    )


@router.post("/papers/{paper_id}/questions/{question_id}/approve", response_model=ApproveResponse)
async def approve_question(paper_id: str, question_id: str) -> ApproveResponse:
    """Mark a generated answer as approved or revert approval."""
    paper = repository.get(paper_id)
    if not paper:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paper not found")
    question = paper.find_question(question_id)
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    question.approved = not question.approved
    repository.update(paper)
    summary = PaperDetail.from_paper(paper)
    for q in summary.questions:
        if q.id == question_id:
            return ApproveResponse(question=q)
    raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Approval update failed")
