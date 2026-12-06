# M10 Scoring Model server

Owner: Ahsan Khalid (serving), Hussain Ali (training, `jobs/finetune`).

- Model: Qwen2.5-1.5B-Instruct fine-tuned with QLoRA, GGUF Q4_K_M (986 MB), GitHub Release `scorer-v1`.
  Downloaded during `docker build`, so the pod needs no internet egress. Never committed to git.
- `POST /score` takes `common.scoring.ScoreRequest` and builds the same prompt as training. The reply is validated
  against `ScoreOutput`, an invalid reply is retried once, then the server answers 502 and M9 falls back to the
  hosted model (and logs the fallback).
- `/ready` is 503 until the model file loads. One generation at a time (llama.cpp context is not thread-safe).
- Requests and limits in `k8s/apps/scorer.yaml` are starting values: measure with `kubectl top pod -l app=scorer`
  while scoring, then adjust.
