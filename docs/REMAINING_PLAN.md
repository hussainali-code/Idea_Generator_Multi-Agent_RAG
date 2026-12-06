# Remaining work plan

Status on 2026-12-06. Owners: **AK** = Ahsan Khalid, **HA** = Hussain Ali. Deadline: fill in.

## Where we are

| Area | State |
|---|---|
| All services except M10 serving | Code and unit tests in `main`; CI green with 32 required checks |
| Full system on kind | **Not run yet** (only AK's services have been seen running) |
| Fine-tuning | 327 drafted labels (#28); HA's 30 test checks done; AK's 30 in progress; not trained |
| Verdict evaluation | Harness in `main`; HA's 36 labels (reviewed AI draft); AK's blind labels missing; never run on the cluster |
| M10 scorer server | Only a README |
| Grafana dashboard, HPA on gateway | Missing |
| Report | Section 3 (verdict design) drafted; rest missing |
| ADRs | 5 (requirement: 3) |
| Screenshots | 2 of about 20 |

## Critical path

The order matters: each line waits on the one before.

1. AK finishes the 30 fine-tune checks, then merges #28.
2. HA runs `export.py`, trains on Colab, and downloads the predictions and the GGUF file.
3. HA uploads the GGUF to a GitHub Release (never into git).
4. AK builds the M10 scorer server, which loads the GGUF from that Release, and deploys it.
5. AK runs the full system on kind; HA fixes whatever breaks.
6. Both: run the verdict evaluation on the cluster, tune, store the baseline.
7. Both: take the screenshots, write the report, sign the contribution table.

Step 5 does not need steps 2 to 4 (M9 falls back to the hosted model), so start it now in parallel.

## 1. Fine-tuning (M10t, M10)

| # | Task | Owner | Done when |
|---|---|---|---|
| 1.1 | Hand-check 30 test labels (`python review.py --who ahsan` on branch `data/finetune-labels`) | AK | 60 rows have `checked_by` |
| 1.2 | Redo HA's 30 checks properly (the first pass accepted every draft in about 90 s) | HA | `changed` set where a draft was wrong |
| 1.3 | `python export.py`, then upload `train/val/test.jsonl` to Colab, run `train.ipynb` | HA | `predictions_base/finetuned.jsonl`, `training_log.json`, GGUF downloaded |
| 1.4 | `python eval.py --run-hosted`, then commit `results.md`, `training_log.json`, predictions | HA | Comparison table exists |
| 1.5 | Pick the "fine-tuning did not help" example from `results.md` and explain it | HA | Paragraph in the report |
| 1.6 | GGUF as a GitHub Release asset | HA | Release URL in `jobs/finetune/README.md` |
| 1.7 | M10 server: llama-cpp-python, `/score`, `/health`, `/ready`, schema check, init container downloads the GGUF | AK | Pod Ready; M9 calls it, falls back on failure |
| 1.8 | Measure CPU and RAM with `kubectl top`, set requests and limits | AK | Numbers in the report |

## 2. Run the whole system on kind

| # | Task | Owner |
|---|---|---|
| 2.1 | `.env` with `JWT_SECRET` and `LLM_API_KEY`; `kind-up`, `create_secrets`, `push_images`, `deploy`, load the snapshot | AK |
| 2.2 | Send every failing command's output to HA | AK |
| 2.3 | Fix bugs found (gateway, UI, orchestrator, validators, verdict) | HA |
| 2.4 | Extend `scripts/smoke_test.sh` to the new services (gateway login, validate one idea, verdict returned) | HA |
| 2.5 | HPA on the gateway | AK |
| 2.6 | Re-check the retrieval-eval Job memory (it was OOMKilled once) | AK |

## 3. Verdict evaluation and tuning (Guide section 10)

| # | Task | Owner |
|---|---|---|
| 3.1 | Label the 36 ideas blind: `python label.py --who ahsan`, without opening `labels_ai_draft.json` | AK |
| 3.2 | Settle disagreements together: `python label.py --resolve` | both |
| 3.3 | `python run_eval.py --api http://localhost:8081/api` on the cluster | HA (run on AK's laptop) |
| 3.4 | `python tune.py`, adopt values in `config/thresholds.yaml` (new version), re-run, `--save-baseline` | HA |
| 3.5 | Nightly Jenkins runs `check_verdict_eval.sh`; one green run | AK |

## 4. AgenticOps and platform

| # | Task | Owner |
|---|---|---|
| 4.1 | Prometheus and Grafana: cost per verdict, latency per agent, cache hit rate, fallbacks, approvals, blocked injections (metric names in `services/agentops/src/main.py`) | AK |
| 4.2 | Show a trace (`/runs/{id}/trace`) and a drift report (`POST /drift/report`) | HA |
| 4.3 | Replay one stored run with `python -m src.replay` | HA |
| 4.4 | Bad release, then `kubectl rollout undo` | AK |
| 4.5 | One failing and one green Jenkins run | AK |
| 4.6 | One failing GitHub Actions run (a PR with a broken test), then fix it | HA |
| 4.7 | Deliberate merge conflict: both edit the same line of `config/thresholds.yaml` on two branches, resolve in the PR | both |

## 5. Screenshots (Guide submission item 3), into `docs/report/screenshots/`

| Screenshot | Owner | Have |
|---|---|---|
| Protected main and a PR with required checks | HA | yes (01, 02) |
| Merge-conflict PR | both | |
| Green and failing GitHub Actions run | HA | |
| Green and failing Jenkins run | AK | |
| All pods running (full system) | AK | |
| Rollout and rollback | AK | |
| NetworkPolicy test | AK | |
| UI: profile, Discover results, verdict card, challenge, what-if version 2, INSUFFICIENT EVIDENCE | HA (on AK's cluster) | |
| Trace, dashboard, drift report | HA (trace, drift), AK (dashboard) | |
| Retrieval result table, fine-tuning comparison table | AK, HA | |

Crop out personal tabs and notifications; the repo is public. Each gets a one-line caption in the report.

## 6. Report (PDF, at most 10 pages, screenshots not counted)

| Section | Owner |
|---|---|
| 1. Summary and changes from the given architecture | both |
| 2. Modules and architecture figure | HA |
| 3. Verdict design, tuning before and after matrices, worked example | HA (draft exists) |
| 4. Knowledge base: sources, card counts, retrieval results | AK |
| 5. Fine-tuning: data, settings, comparison table, the case where it did not help | HA (data, training), AK (serving) |
| 6. AgenticOps results | HA |
| 7. Platform: pipeline, Kubernetes design, how requests and limits were measured, NetworkPolicy | AK |
| 8. Known limits and next steps | both |

Limits to state honestly:
- labels are AI drafts from three models;
- HA's verdict labels are a reviewed AI draft;
- complaint topics overlap the evaluation ideas;
- 37% of fine-tune labels are 0;
- the Validate flow has no automatic Skeptic step (challenge is user-triggered).

## 7. Paperwork

| # | Task | Owner |
|---|---|---|
| 7.1 | Each member reviews their AI-usage log rows; fill "what you changed" only with what you really changed | both |
| 7.2 | Contribution table: modules, PRs authored and reviewed (from GitHub), hours, signatures; must match git history | both |
| 7.3 | README: start the system in about 5 commands; both test it on a clean clone | AK |
| 7.4 | Read every ADR and report section with your name on it before submitting (viva) | both |
| 7.5 | GCR submission: repo link, report PDF, screenshots, AI log, ADRs, contribution table | both |

## Risks

| Risk | Plan |
|---|---|
| Full system fails on kind close to the deadline | Do section 2 first, in parallel with fine-tuning |
| HA's laptop (8 GB RAM, 12 GB free disk) cannot run the cluster | All cluster work on AK's laptop; HA fixes code and joins by screen share for UI screenshots |
| Groq free-tier limits | The hosted comparison needs only 60 calls; avoid re-drafting labels |
| Fine-tuned model worse than base | Report it honestly; the guide asks for a case where it did not help anyway |
