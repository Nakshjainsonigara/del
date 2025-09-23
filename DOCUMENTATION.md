# AnsSolver PoC Documentation

## Overview
AnsSolver provides a paired workflow for parsing K-12 question papers and their marking schemes from PDFs, reconstructing any diagrams via matplotlib code, and generating LaTeX-formatted solutions aligned with the official rubric. The system is composed of a FastAPI backend that interfaces with Google Gemini models and a React + Vite frontend styled for a calm "Swiss café" learning aesthetic.

Key capabilities:
- Upload a question paper PDF together with its marking scheme PDF.
- Send both documents to a Gemini structured-output call that extracts paper metadata, LaTeX-formatted questions, matplotlib code for diagrams, and detailed marking schemes.
- Execute returned matplotlib snippets server-side and deliver base64 PNGs to the client.
- Generate reasoning-heavy LaTeX answers per question, explicitly following the marking scheme.
- Allow educators to inspect, approve, or revoke generated answers through the UI.

## Backend
### Structure
```
backend/
  app/
    api/routes.py              # REST endpoints (upload, list, detail, answer gen, approval)
    core/settings.py           # Environment + model config loader
    main.py                    # FastAPI app with CORS middleware
    models/                    # Domain + response schemas
    repositories/paper_repository.py  # JSON-based persistence
    services/
      gemini_client.py         # Vertex-enabled Gemini client helper
      parser.py                # Structured parsing call + diagram rendering
      answer_generator.py      # Answer generation with high thinking budget
      diagram_renderer.py      # Safe matplotlib execution to PNG
  model_config.toml            # Model toggles and parameters
  .env.example
  pyproject.toml
```

### Environment Variables
Create `backend/.env` from the example and populate exactly one authentication path:
- Developer API (recommended for this PoC): set `GEMINI_API_KEY`, leave `USE_VERTEXAI=false` and `GCP_PROJECT_ID` empty.
- Vertex AI: set `USE_VERTEXAI=true` and provide `GCP_PROJECT_ID` and `GCP_LOCATION` (ADC required). Do not set `GEMINI_API_KEY` simultaneously.
- `STORAGE_PATH` – Relative disk location for persisted paper JSON (default `storage`).

> Vertex AI requires credentials. Export `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service-account JSON with Vertex permissions or run inside an authenticated environment (e.g., `gcloud auth application-default login`).

### Installation & Run
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e .
cp .env.example .env  # edit values
python -m app  # runs uvicorn app.main:app on port 8000 with reload
```

The API base path is `/api`. CORS is open to simplify local development.

### Core Service Flow
1. **Upload** – `POST /api/papers` accepts multipart form fields (`paper_name`, `subject`, `grade`, `year`, `question_pdf`, `marking_pdf`). Files are persisted under `storage/<paper_id>/`.
2. **Parsing** – `services/parser.py` uploads both PDFs to Gemini using the system prompt (`prompts/system_parser.txt`). It enforces structured output with `google.genai.types.Schema`, builds domain models, renders any matplotlib code to base64 PNGs, and persists the result.
3. **Listing / detail** – `GET /api/papers` and `GET /api/papers/{id}` expose processed data. Responses map 1:1 to the TypeScript interfaces in `frontend/src/types/api.ts`.
4. **Answer generation** – `POST /api/papers/{paper_id}/questions/{question_id}/answer` pulls the marking scheme, attaches it to the prompt defined in `prompts/answer_generation.txt`, and requests high thinking budget reasoning from Gemini. Results are stored with status tracking.
5. **Approval** – `POST /api/papers/{paper_id}/questions/{question_id}/approve` toggles an approval flag for downstream workflows.

### Model Configuration
`model_config.toml` centralizes model names and inference parameters. Adjust the `models.*` entries and temperature/token budgets without altering code. The backend loads these values via `Settings.config`.

## Frontend
### Structure Highlights
- React 18 + Vite + TypeScript, styled with Tailwind and Shadcn UI.
- Warm neutral palette defined in `src/index.css` to deliver the requested Swiss café ambiance.
- API helpers in `src/lib/api.ts` that respect `VITE_API_BASE_URL` (default `http://localhost:8000/api`).
- Strong typing via `src/types/api.ts` reflecting backend payloads.
- `Dashboard` shows statistics and the papers library with improved alignment and animations.
- `UploadPapers` handles metadata entry, PDF selection, upload animation, and toast feedback.
- `PaperView` drives the question workspace, coordinating answer generation and approval mutations.
- `QuestionViewer` lays out a fixed three-column grid: question list sidebar, main question/answer panel, and marking scheme sidebar. Diagram code is viewable in a dialog; executed images render inline. LaTeX is rendered through KaTeX with custom handling of `\begin{solution}` blocks.

### Local Development
```bash
cd frontend
npm install
cp .env.example .env  # create and set VITE_API_BASE_URL if needed
npm run dev -- --host --port 5173
```
Ensure the backend runs on `http://localhost:8000`. Update `VITE_API_BASE_URL` accordingly when deploying behind HTTPS or a proxy.

### Build Verification
`npm run build` succeeds (checked during implementation). The output resides in `frontend/dist` for static hosting.

## Data Contracts
The Gemini parser is required to emit JSON with the following structure (reflected in both backend schemas and `frontend/src/types/api.ts`):
```json
{
  "paperMetadata": {
    "title": "...",
    "subject": "...",
    "grade": "...",
    "year": "..."
  },
  "questions": [
    {
      "questionNumber": "1",
      "promptLatex": "...",
      "marks": 5,
      "diagram": {
        "description": "...",
        "matplotlibCode": "..."
      }
    }
  ],
  "markingSchemes": [
    {
      "questionNumber": "1",
      "totalMarks": 5,
      "steps": [
        { "label": "Method", "description": "...", "marks": 2 }
      ],
      "notes": "..."
    }
  ]
}
```
The backend normalizes missing fields and binds marking schemes to questions via `questionNumber`.

## Notable Considerations
- **Structured outputs & diagrams**: The backend enforces schemas for Gemini responses and executes matplotlib code inside a constrained namespace to mitigate risk while supporting numpy utilities.
- **Thinking budget**: Answer generation enables `thinking` with a 2048 token budget when `models.thinking_budget` is set to `high`, aligning with Google guidance.citeturn0search2
- **Vertex integration**: The Google GenAI client is instantiated with `vertex=True`, `project`, and `location` in accordance with the latest library documentation.citeturn0search0
- **Structured output schema support**: `google.genai.types.Schema` enforces response shapes, ensuring consistent downstream parsing even as Gemini evolves.citeturn0search1
- **API key mode**: When no GCP project is configured the backend automatically switches to the hosted Gemini API using `GEMINI_API_KEY` only, so you can operate without Vertex credentials.citeturn0search2
- **File handling**: Vertex currently omits the `files.upload` endpoint; PDFs are streamed inline as binary `Part` attachments so both Vertex and Developer clients work without extra storage plumbing.
- **Answer synthesis prompt**: Solutions are wrapped in `\begin{solution}…\end{solution}`, and the frontend highlights this block with a dedicated presentation.

## Operational Flow
1. Launch backend and frontend.
2. Upload a paper pair; monitor toast updates while parsing occurs.
3. Open the new paper from the dashboard sidebar; select questions via the left panel.
4. Inspect diagrams, generated code, and marking schemes; trigger `Generate Answer` for LLM output with the corresponding rubric.
5. Approve or revoke answers; approvals render in the sidebar using shield icons.

## Deviations & Notes
- Diagram code returned by Gemini may include Python comments with `#`; these are preserved to maintain fidelity with the original diagrams.
- Persistence currently uses JSON files for simplicity of the PoC. Swap `PaperRepository` with a PostgreSQL-backed implementation if durable multi-user storage is required.
- Security hardening (e.g., sandboxing matplotlib execution, auth) is outside the PoC scope and should be reviewed before production.

## Next Steps
- Integrate background processing (e.g., Celery or FastAPI BackgroundTasks) to release the upload request immediately.
- Add websocket or SSE updates for parsing/answer generation progress.
- Expand diagram execution sandboxing using `pyodide` or containerized renderers for stricter isolation.
- Add regression tests once API keys are available; currently, Gemini calls require live credentials and were not executed within this environment.
