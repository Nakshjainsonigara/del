from __future__ import annotations

import base64
import io
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np


class DiagramRenderer:
    """Execute provided matplotlib code and return a base64 encoded image."""

    def render(self, python_code: str) -> str:
        """Run the diagram code within a controlled namespace and capture the PNG result."""
        buffer = io.BytesIO()
        safe_globals: dict[str, Any] = {
            "plt": plt,
            "np": np,
            "__builtins__": {
                "range": range,
                "min": min,
                "max": max,
                "abs": abs,
                "float": float,
                "int": int,
                "len": len,
                "enumerate": enumerate,
                "zip": zip,
                "__import__": __import__,
            },
        }
        exec(compile(python_code, "<diagram>", "exec"), safe_globals, {})
        plt.tight_layout()
        plt.savefig(buffer, format="png", bbox_inches="tight", dpi=200)
        plt.close()
        buffer.seek(0)
        return base64.b64encode(buffer.read()).decode("utf-8")


diagram_renderer = DiagramRenderer()
