"""M10 Scoring Model server: the fine-tuned Qwen2.5-1.5B (GGUF, CPU) behind POST /score.

Same prompt as training (common.scoring, no anchors: the model learned them). Every reply is validated against
ScoreOutput; an invalid reply is retried once, then the server answers 502 and M9 falls back to the hosted model.
"""

import os
import threading
import time
from typing import Any

from fastapi import FastAPI, HTTPException, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Histogram, generate_latest
from pydantic import ValidationError

from common.health import health_router
from common.llm import parse_json
from common.scoring import ScoreOutput, ScoreRequest, system_prompt, user_prompt

MODEL_NAME = os.getenv("SCORER_MODEL_NAME", "qwen2.5-1.5b-scorer-v1-q4_k_m")
SCORES = Counter("scorer_requests_total", "Score requests", ["outcome"])
LATENCY = Histogram("scorer_latency_seconds", "Time per score", buckets=(0.5, 1, 2, 5, 10, 20, 40, 80))


def load_llama(path: str):  # pragma: no cover - needs the real model file
    from llama_cpp import Llama

    return Llama(model_path=path, n_ctx=int(os.getenv("N_CTX", "4096")), n_threads=int(os.getenv("N_THREADS", "2")),
                 verbose=False)


def create_app(llm: Any = None) -> FastAPI:
    app = FastAPI(title="M10 Scoring Model", version="1.0.0")
    state: dict[str, Any] = {"llm": llm}
    lock = threading.Lock()  # llama.cpp contexts are not thread-safe: one generation at a time

    def model():
        if state["llm"] is None:
            path = os.getenv("MODEL_PATH", "/models/scorer.gguf")
            if not os.path.exists(path):
                raise RuntimeError(f"model file missing: {path}")
            state["llm"] = load_llama(path)
        return state["llm"]

    app.include_router(health_router({"model": model}))

    @app.get("/metrics")
    def metrics():
        return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)

    @app.post("/score")
    def score(req: ScoreRequest) -> dict[str, Any]:
        try:
            llm = model()
        except RuntimeError as e:
            SCORES.labels("not_ready").inc()
            raise HTTPException(503, str(e)) from None
        msgs = [
            {"role": "system", "content": system_prompt(req.dimension, req.rubric_version)},
            {"role": "user", "content": user_prompt(req.idea, req.evidence, req.features, req.profile)},
        ]
        t = time.perf_counter()
        last = ""
        for attempt in range(2):  # first try + one retry (Guide 6.2)
            with lock:
                out = llm.create_chat_completion(messages=msgs, temperature=0, max_tokens=400,
                                                 response_format={"type": "json_object"})
            text = out["choices"][0]["message"]["content"] or ""
            try:
                parsed = ScoreOutput.model_validate(parse_json(text))
            except (ValueError, ValidationError) as e:
                last = str(e)[:200]
                continue
            LATENCY.observe(time.perf_counter() - t)
            SCORES.labels("ok" if attempt == 0 else "ok_after_retry").inc()
            return {"score_output": parsed.model_dump(), "model": MODEL_NAME, "retries": attempt,
                    "latency_ms": int((time.perf_counter() - t) * 1000)}
        SCORES.labels("invalid").inc()
        raise HTTPException(502, f"invalid output after retry: {last}")

    return app


def build() -> FastAPI:  # uvicorn --factory src.main:build
    return create_app()
