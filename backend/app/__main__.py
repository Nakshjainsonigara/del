from __future__ import annotations

import uvicorn


def run() -> None:
    """Run the FastAPI application using uvicorn."""
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)


if __name__ == "__main__":
    run()

