from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable

from pydantic import BaseModel

from ..core.settings import settings
from ..models.domain import Paper, PaperStatus


class PaperRepository:
    """Provide persistence for papers using JSON files."""

    def __init__(self, storage_dir: Path | None = None) -> None:
        self.storage_dir = storage_dir or (settings.base_dir / settings.storage_path)
        self.storage_dir.mkdir(parents=True, exist_ok=True)

    def _paper_path(self, paper_id: str) -> Path:
        return self.storage_dir / f"{paper_id}.json"

    def save(self, paper: Paper) -> Paper:
        """Persist the paper to disk."""
        payload = json.loads(paper.model_dump_json(by_alias=True, exclude_none=False))
        path = self._paper_path(paper.id)
        path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        return paper

    def get(self, paper_id: str) -> Paper | None:
        """Load a paper if it exists."""
        path = self._paper_path(paper_id)
        if not path.exists():
            return None
        data = json.loads(path.read_text(encoding="utf-8"))
        return Paper.model_validate(data)

    def list(self) -> list[Paper]:
        """Return all stored papers ordered by filename."""
        papers: list[Paper] = []
        for file_path in sorted(self.storage_dir.glob("*.json")):
            data = json.loads(file_path.read_text(encoding="utf-8"))
            papers.append(Paper.model_validate(data))
        return papers

    def update(self, paper: Paper) -> Paper:
        """Alias for save to keep interface intention explicit."""
        return self.save(paper)


repository = PaperRepository()

