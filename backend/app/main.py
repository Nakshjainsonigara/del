from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router
from .core.settings import settings


app = FastAPI(title="AnsSolver Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


@app.on_event("startup")
async def startup_event() -> None:
    """Ensure storage directories exist at startup."""
    storage_dir = settings.base_dir / settings.storage_path
    storage_dir.mkdir(parents=True, exist_ok=True)

