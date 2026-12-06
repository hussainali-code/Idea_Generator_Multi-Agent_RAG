# M10t Fine-tuning pipeline

Owner: Hussain Ali (data and training), Ahsan Khalid (serving). Model weights are never committed.

Run from this folder, with the repo's virtual environment (`pip install -e ../../libs/common`; step 1 also needs `pip install -e ../../libs/kbcore`).

| Step | Command | Output |
|---|---|---|
| 1. Build examples | `python build_dataset.py` | `data/examples.jsonl` |
| 2. Draft labels (needs `LLM_API_KEY` in `.env`; resumable) | `python label_draft.py` | `data/labelled.jsonl` |
| 2b. Second model, training rows only | `python label_draft.py --model openai/gpt-oss-20b --split train --out labelled_20b.jsonl` | `data/labelled_20b.jsonl` |
| 3. Hand-check 30 each | `python review.py --who hussain` / `--who ahsan` | `checked_by` set |
| 4. Export | `python export.py` | `data/train.jsonl`, `val.jsonl`, `test.jsonl` |
| 5. Train (Colab T4) | `train.ipynb` | predictions, training log, GGUF |
| 6. Compare | `python eval.py --run-hosted` | `data/results.md` |

## Data

- 75 seed ideas (`data/ideas.txt`, drafted with an AI tool) x 6 dimensions = 450 examples.
- Evidence comes from the committed card snapshot, found with the knowledge base's own embedding and reranking
  models. Difference from live search: no sparse (BM25) fusion before reranking.
- Evidence amount and relevance are varied (`mix` field) so that low scores and abstentions occur.
- Split by idea, 80 / 20. Validation is also split by idea. Ideas found in `eval/verdict/` are excluded.
- Hand-checked labels are test rows only. Training labels are unchecked hosted-model drafts.
- Two drafting models, because of free-tier daily limits: all test rows and some training rows by
  `openai/gpt-oss-120b`; the remaining training rows by `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`, the last
  working from the end of the list (field `drafted_by`).
- 327 labelled examples (237 train, 90 test; the guide asks for at least 300), not all 450. By model: gpt-oss-20b 134,
  gpt-oss-120b 97, qwen3.8-27b 96. Every score level 0-5 occurs overall; per dimension a few levels are missing
  (demand 5, competition 1, differentiation 5, learning 1 and 2). 37% of labels are 0, mostly where the evidence
  was deliberately off-topic or the model cited no evidence.
- The hosted model drafted the labels, so its agreement with the checked labels is biased upwards where a draft
  was accepted unchanged. Report this next to the comparison table.

## Settings and results

Trained on Colab T4 on 2026-12-06: Qwen2.5-1.5B-Instruct, QLoRA 4-bit NF4, LoRA r=16, alpha=32, dropout 0.05,
all linear layers, lr 2e-4, 3 epochs, batch 2 x 8 accumulation, max length 3,072, seed 7; fp16 base with fp32 LoRA
weights (a T4 has no bf16). Library versions: `data/versions.txt`.

| Epoch | Validation loss |
|---|---|
| 1 | 1.012 |
| 2 | 0.909 |
| 3 | 0.895 |

Comparison on the 60 hand-checked test examples: `data/results.md` (`python eval.py`).
CPU serving benchmark of the GGUF: `data/cpu_benchmark.json` (`python cpu_bench.py <gguf>`).

Model: merged and quantised to GGUF Q4_K_M (986 MB), GitHub Release
[scorer-v1](https://github.com/hussainali-code/Idea_Generator_Multi-Agent_RAG/releases/tag/scorer-v1). Not in git.

The Colab run needed three fixes, now in the notebook or noted here: fp16/fp32 dtypes for the T4; the merge cell ran
out of RAM after training (run it in a fresh session); after the session restart, Colab's torchvision and
tensorflow clashed with the upgraded torch (uninstall both, set `USE_TF=0`).

Base and fine-tuned latency in `results.md` is measured on the T4 GPU; CPU latency is in `cpu_benchmark.json` (laptop, not yet the cluster).
