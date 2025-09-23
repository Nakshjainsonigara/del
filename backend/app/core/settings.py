from __future__ import annotations

from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict
try:
    import tomllib
except ModuleNotFoundError:
    import tomli as tomllib


class ModelToggles(BaseModel):
    parser: str = Field(default="gemini-2.5-pro")
    marking_scheme: str = Field(default="gemini-2.5-pro")
    answer: str = Field(default="gemini-2.5-pro")
    thinking_budget: str = Field(default="high")


class ParsingConfig(BaseModel):
    temperature: float = Field(default=0.0)
    max_output_tokens: int = Field(default=8192)


class AnswerGenerationConfig(BaseModel):
    temperature: float = Field(default=0.2)
    max_output_tokens: int = Field(default=16384)
    use_thinking: bool = Field(default=True)


class DiagramConfig(BaseModel):
    backend: str = Field(default="matplotlib")


class ModelConfig(BaseModel):
    models: ModelToggles = Field(default_factory=ModelToggles)
    parsing: ParsingConfig = Field(default_factory=ParsingConfig)
    answer_generation: AnswerGenerationConfig = Field(default_factory=AnswerGenerationConfig)
    diagram_codegen: DiagramConfig = Field(default_factory=DiagramConfig)

    @classmethod
    def load(cls, path: Path) -> "ModelConfig":
        if not path.exists():
            return cls()
        data = tomllib.loads(path.read_text(encoding="utf-8"))
        return cls(**data)


class Settings(BaseSettings):
    gcp_project_id: str | None = Field(default=None, alias="GCP_PROJECT_ID")
    gcp_location: str = Field(default="us-central1", alias="GCP_LOCATION")
    gemini_api_key: str | None = Field(default=None, alias="GEMINI_API_KEY")
    use_vertexai: bool = Field(default=False, alias="USE_VERTEXAI")
    storage_path: Path = Field(default=Path("storage"), alias="STORAGE_PATH")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="allow")

    @property
    def base_dir(self) -> Path:
        return Path(__file__).resolve().parents[2]

    @property
    def prompts_dir(self) -> Path:
        return Path(__file__).resolve().parents[1] / "prompts"

    @property
    def model_config_path(self) -> Path:
        return self.base_dir / "model_config.toml"

    @property
    def config(self) -> ModelConfig:
        return ModelConfig.load(self.model_config_path)

    def as_client_kwargs(self) -> dict[str, Any]:
        """Choose Developer API by default; use Vertex only when explicitly enabled."""
        if self.use_vertexai and self.gcp_project_id:
            return {
                "project": self.gcp_project_id,
                "location": self.gcp_location,
                "vertexai": True,
            }
        if self.gemini_api_key:
            return {"api_key": self.gemini_api_key}
        # If neither API key nor explicit Vertex is provided, raise a clear error
        raise ValueError(
            "Missing credentials: set GEMINI_API_KEY for the Developer API, or set USE_VERTEXAI=true and GCP_PROJECT_ID for Vertex."
        )


settings = Settings()
