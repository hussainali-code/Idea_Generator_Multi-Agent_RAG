# Idea Generator with Go / No-Go

**CS4032 Software Construction and Development, Semester Project Report**

Ahsan Khalid (24I-3073) · Hussain Ali (24I-3029)<br>
Repository: https://github.com/hussainali-code/Idea_Generator_Multi-Agent_RAG

## 1. Summary and changes from the given architecture

The system helps a student pick a project idea. **Discover** builds ranked ideas from gaps found in public data.
**Validate** takes the student's own idea and returns GO, PIVOT, NO-GO or INSUFFICIENT EVIDENCE, with evidence,
four gates, six scores, confidence and stability.

Language models only score dimensions, and every score must cite evidence from the knowledge base. The verdict
itself is computed by deterministic, unit-tested code (M11).

We kept the 14 modules of the given architecture. The changes are listed below.

| Change | Reason |
|---|---|
| Orchestrator is a small hand-written state machine with run state in Redis, not an agent framework (ADR-004) | Fixed short workflows; resumable after restarts; every call recorded for replay |
| Hybrid search (dense + BM25) with cross-encoder rerank (ADR-001) | Best recall and MRR on our query set |
| Only the tool layer M5 reaches the internet; all model calls go through M5 `/llm` (ADR-002) | One place for allow-list, robots.txt, rate limits, budgets and the prompt-injection sanitiser |
| One scoring contract shared by live scorers and training data (ADR-005) | The fine-tuned model is asked exactly what it was trained on |
| `competition@v2` and `risk@v2` rubrics | v1 turned "nothing found" into an abstention (section 3.4) |
| Validate has no automatic Skeptic round; objections come from the user's Challenge button | Kept the critic-checked challenge path simple; automatic critique is in Discover's debate |

## 2. Modules and architecture

<div class="fig">
<svg viewBox="0 0 760 330" xmlns="http://www.w3.org/2000/svg" font-family="Helvetica, Arial, sans-serif" font-size="11">
<defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#555"/></marker></defs>
<g stroke="#555" fill="none" stroke-width="1.2" marker-end="url(#a)">
<path d="M95,40 H150"/><path d="M265,40 H320"/><path d="M430,52 L430,95"/><path d="M380,52 L215,95"/>
<path d="M480,52 L620,95"/><path d="M215,135 L215,175"/><path d="M215,215 L330,255"/>
<path d="M430,135 L430,175"/><path d="M620,135 L620,175"/><path d="M500,40 H560"/>
<path d="M330,195 H285"/>
</g>
<g stroke="#333" stroke-width="1">
<rect x="10" y="22" width="85" height="36" rx="5" fill="#e8f0fe"/><text x="52" y="44" text-anchor="middle">Browser</text>
<rect x="150" y="22" width="115" height="36" rx="5" fill="#e8f0fe"/><text x="207" y="38" text-anchor="middle">M1 UI + Gateway</text><text x="207" y="51" text-anchor="middle" font-size="9">JWT, rate limits, rail</text>
<rect x="320" y="22" width="180" height="36" rx="5" fill="#fde7c8"/><text x="410" y="38" text-anchor="middle">M3 Orchestrator</text><text x="410" y="51" text-anchor="middle" font-size="9">state machine, budgets, SSE</text>
<rect x="560" y="22" width="190" height="36" rx="5" fill="#e6f4ea"/><text x="655" y="38" text-anchor="middle">M2 Profile · M13 AgentOps</text><text x="655" y="51" text-anchor="middle" font-size="9">Postgres, Redis cache, traces</text>
<rect x="150" y="95" width="130" height="40" rx="5" fill="#fde7c8"/><text x="215" y="112" text-anchor="middle">M8 Ideation</text><text x="215" y="126" text-anchor="middle" font-size="9">Ideator · Gap · Skeptic</text>
<rect x="365" y="95" width="130" height="40" rx="5" fill="#fde7c8"/><text x="430" y="112" text-anchor="middle">M9 Validators</text><text x="430" y="126" text-anchor="middle" font-size="9">4 scorers in parallel</text>
<rect x="555" y="95" width="130" height="40" rx="5" fill="#fce8e6"/><text x="620" y="112" text-anchor="middle">M11 Verdict</text><text x="620" y="126" text-anchor="middle" font-size="9">deterministic code</text>
<rect x="150" y="175" width="130" height="40" rx="5" fill="#f3e8fd"/><text x="215" y="192" text-anchor="middle">M12 Critic</text><text x="215" y="206" text-anchor="middle" font-size="9">claim check, rails</text>
<rect x="330" y="175" width="200" height="40" rx="5" fill="#f3e8fd"/><text x="430" y="192" text-anchor="middle">M10 Scorer (fine-tuned) → fallback</text><text x="430" y="206" text-anchor="middle" font-size="9">Qwen2.5-1.5B GGUF, CPU</text>
<rect x="555" y="175" width="130" height="40" rx="5" fill="#fff"/><text x="620" y="192" text-anchor="middle">config/ ConfigMap</text><text x="620" y="206" text-anchor="middle" font-size="9">weights, thresholds</text>
<rect x="250" y="255" width="260" height="40" rx="5" fill="#e6f4ea"/><text x="380" y="272" text-anchor="middle">M6 Knowledge base · M7 Analyst</text><text x="380" y="286" text-anchor="middle" font-size="9">Postgres + Qdrant, hybrid search + rerank, niches, gaps</text>
<rect x="555" y="255" width="195" height="40" rx="5" fill="#fff4cc"/><text x="652" y="272" text-anchor="middle">M5 Tool layer (only internet exit)</text><text x="652" y="286" text-anchor="middle" font-size="9">M4 scouts · M6i ingestion · /llm</text>
</g>
<g stroke="#555" fill="none" stroke-width="1.2" marker-end="url(#a)"><path d="M510,275 H550"/><path d="M430,215 L400,250"/></g>
</svg>
<p class="cap">Figure 1. Modules and main calls. Every service has its own image, /health and /ready, and its own tests.</p>
</div>

| Module | Owner | What it does | Unit tests |
|---|---|---|---|
| M1 UI + Gateway | HA | React UI; login, rate limits, input rail, owner checks, SSE proxy | 25 + 9 UI |
| M2 Profile | HA | Users, profiles, ideas, versions, verdict cache (keyed by rubric, weights, threshold, engine versions) | 17 |
| M3 Orchestrator | HA | Validate and Discover state machines, questions, approvals, challenge, what-if, replay | 37 |
| M4 Scouts, M5 Tools | AK | HN, GitHub, YC collectors; the only internet exit and `/llm` proxy with budgets | 10, 25 |
| M6 KB, M6i Ingestion, M7 Analyst | AK | Cards, chunks, hybrid search; ingestion; niches, trends, gaps | 6, 15, 6 |
| M8 Ideation | HA | Ideator, Gap Analyst, Skeptic debate, at most 3 rounds, critic filter | 18 |
| M9 Validators | HA | Facts extraction, four scorers, M10 client with hosted fallback | 28 |
| M10 Scorer | AK (serve), HA (train) | Fine-tuned scoring model behind `/score` | 12 (pipeline) |
| M11 Verdict | HA | Gates, weights, thresholds, sensitivity, what-would-make-GO | 49 |
| M12 Critic | AK | Claim checking against cited evidence, input and fetched-text rails | 8 |
| M13 AgentOps | HA | Traces, run summaries, registry, budgets, drift, metrics; evaluation harness | 13 + 10 |

## 3. Verdict design

### 3.1 Gates

Gates run in order, and the first failure decides the verdict.

| Gate | Passes when | If it fails |
|---|---|---|
| Evidence | at least 3 independent sources on at least 2 platforms | INSUFFICIENT EVIDENCE, listing what is missing |
| Feasibility | estimated hours ≤ hours/week × weeks × team size | NO-GO with the hour gap |
| Risk | no named legal, safety or platform blocker | NO-GO naming the blocker |
| Duplicate | no product with the same core features, unless differentiation ≥ 3 | NO-GO naming the product |

An unknown effort estimate cannot pass the feasibility gate. It gives INSUFFICIENT EVIDENCE, never an assumed pass.

### 3.2 Weights and thresholds (`config/weights.yaml` w1, `config/thresholds.yaml` t1)

| Goal | Demand | Competition | Differentiation | Feasibility | Risk | Learning |
|---|---|---|---|---|---|---|
| startup | 25 | 20 | 20 | 15 | 15 | 5 |
| portfolio | 15 | 15 | 15 | 25 | 10 | 20 |
| course project | 10 | 10 | 15 | 35 | 10 | 20 |

Score = Σ weight × score / 5, on a 0 to 100 scale. The thresholds are:

- **GO:** score ≥ 70, and none of the first five dimensions below the floor of 1.5.
- **PIVOT:** score ≥ 50, or a GO-level score with a floor breach.
- **NO-GO:** anything below 50.

Confidence = 0.7 × mean dimension confidence + 0.3 × min(1, sources/5). Below 0.5 the engine abstains.

**Sensitivity:** the verdict is recomputed 14 times. Each of the six weights is moved ±20% (redistributed in
proportion), and the least confident score is moved ±1. Any flip makes the verdict BORDERLINE.

**Challenge:** each objection the critic accepts costs its dimension 0.5 score (at most 1.0) and 0.1 confidence.

### 3.3 Worked example

Portfolio goal, 10 h/week × 12 weeks × 2 people = 240 h. The estimate is 150 h, there are 5 sources on 2
platforms, and every confidence is 0.8.

| | Demand | Competition | Differentiation | Feasibility | Risk | Learning |
|---|---|---|---|---|---|---|
| score | 3.5 | 2.0 | 3.0 | 4.0 | 3.5 | 4.5 |
| weight | 15 | 15 | 15 | 25 | 10 | 20 |

- **Score:** (52.5 + 30 + 45 + 100 + 35 + 90) / 5 = **70.5**, so **GO**.
- **Confidence:** 0.86.
- **Stability:** 4 of the 14 sensitivity runs flip it to PIVOT, so it is **BORDERLINE**. The flips are
  competition weight +20% (69.42), feasibility −20% (69.87), learning −20% (69.53) and demand −1 (67.5).
- **Weakest dimension:** competition.
- **What would make it a stable GO:** feasibility 4.0→4.5 (73.0), competition 2.0→3.0 (73.5) or
  demand 3.5→4.5 (73.5).
- **Applying the competition change** creates version 2 at **73.5, GO, STABLE**. With feasibility −20% it is
  still 73.1.

All of these numbers are asserted by the unit tests. The engine has 49 tests and 100% line coverage, and CI fails
below 95%.

### 3.4 Rubrics

There is one versioned YAML file per dimension. Each has anchors 0 to 5, the code-computed features, rules and an
example per level. Every verdict stores the rubric, weight, threshold and engine versions it used, and the cache key
includes them.

Drafting labels exposed a flaw: "no competitor found" and "no risk found" had nothing to cite, so the evidence rule
turned the best score into an abstention. `competition@v2` and `risk@v2` now ask the scorer to cite the items it
checked.

We found two further problems in the shared scoring code (ADR-005), and the fixes reached the live system too:

- **Bare card ids.** Models often cited `card_x` or `x` instead of `card_x#c0`, and those scores were discarded.
  Zero labels fell from 81% to 50% after the fix.
- **Abstaining on profile-based dimensions.** Feasibility, learning and risk need a hint to score from the
  computed features when the retrieved posts are only loosely related.

### 3.5 Tuning

The labelled set has 36 ideas with student profiles: clear GO, clear NO-GO, borderline and thin evidence. It also
has two prompt-injection texts. The ideas are excluded from fine-tuning data. Labelling and tuning are prepared but
**not yet run**:

- **HA's labels** are a reviewed AI draft: all 36 drafts were accepted, as recorded in `label_methods.json`.
- **AK labels blind.**
- **After resolving disagreements,** `run_eval.py` runs every idea through the gateway. It reports agreement, the
  confusion matrix and the GO-on-human-NO-GO count separately, plus behaviour checks: tools used, evidence cited,
  budget kept and injection resisted.
- **`tune.py`** searches T_go, T_no and the floor on the stored scores with the real engine. A GO on a human NO-GO
  counts as three errors, and ties go to the values closest to the current ones, to limit overfitting.

**Status:** the before and after matrices need a run on the deployed system. They are not available for this
submission (section 8). The current values (t1) are the starting values from the brief.

## 4. Knowledge base

| Item | Value |
|---|---|
| Cards | **2,744** (minimum 1,500): 2,059 products, 685 complaints |
| Sources | Hacker News 1,226 · Y Combinator 899 · GitHub 619 (Reddit and Product Hunt are ready but need keys) |
| Date range | 2007-08 to 2026-12; snapshot committed (`data/snapshots/cards.jsonl.gz`) |
| Storage | Postgres (cards, sources, chunks, runs) and Qdrant (dense `bge-small` + sparse BM25 per chunk) |
| Ids | `card_<sha1>` and `card_<id>#c<n>` per chunk; re-running ingestion adds 0 cards |
| Dedupe | Same URL skipped; same name and cosine ≥ 0.85 merged (multi-platform evidence); cosine ≥ 0.97 dropped |

Complaint quality was the main data problem. Generic remarks ("I would pay for…") were attached to unrelated ideas.
Scouts now search a topic plus a complaint cue, and keep only the passage where the two meet. This raised the share
of top-5 complaints that pass the critic's relevance gate from 78% to 98% on 12 sample ideas. That figure is a proxy
measured with our own models. **Limitation:** some topics overlap our evaluation ideas, which may flatter the
evaluation.

**Retrieval** was evaluated on 24 queries (22 scored) at card level, k = 10. The relevance labels are drafts pooled
from all four modes.

| Mode | Recall@5 | Recall@10 | MRR@10 | nDCG@10 | p50 latency |
|---|---|---|---|---|---|
| dense | 0.367 | 0.604 | 0.689 | 0.576 | 56 ms |
| sparse (BM25) | 0.293 | 0.491 | 0.764 | 0.501 | 54 ms |
| hybrid (RRF) | 0.338 | 0.576 | 0.760 | 0.570 | 56 ms |
| **hybrid + rerank** | 0.337 | **0.616** | **0.829** | **0.620** | 723 ms |

Hybrid with rerank is the default: it has the best Recall@10, MRR and nDCG, and it puts a relevant card first more
often. It costs about 0.7 s per query on CPU, which is acceptable because results are cached. On the earlier
label set (q1) its margin was larger: Recall@10 0.795 against 0.700 for dense.

The CI retrieval gate fails a pull request if hybrid + rerank falls more than 0.02 below the stored baseline.

## 5. Fine-tuning

**Data.** 75 seed ideas × 6 dimensions = 450 (idea, evidence, dimension) examples. They were built from the
snapshot with the same prompt and feature code as the live scorers. Evidence was retrieved with the KB's own
embedding and rerank models.

- **Evidence variety.** The amount and relevance of evidence was varied on purpose (full, some, few, mixed,
  off-topic), so that low scores and abstentions occur.
- **Labels.** 327 examples were labelled with hosted models through Groq: gpt-oss-120b 97, gpt-oss-20b 134 and
  qwen3.8-27b 96. Three models were used because of free-tier daily limits.
- **Split.** By idea, 80/20; validation is also split by idea. The result is 213 train, 24 validation and 60
  hand-checked test examples. HA checked 30 (all drafts kept); AK checked 30 (24 corrected).
- **Coverage.** Every score level 0 to 5 occurs, but 37% of labels are 0.

**Settings.**

| Setting | Value |
|---|---|
| Base model | Qwen2.5-1.5B-Instruct |
| Method | QLoRA (4-bit NF4), TRL SFT on the assistant JSON only |
| LoRA | r = 16, α = 32, dropout 0.05, all linear layers |
| Training | lr 2e-4, 3 epochs, batch 2 × 8 accumulation, max length 3,072 tokens, seed 7 |
| Hardware | Colab T4: fp16 base, fp32 LoRA weights (a T4 has no bf16) |
| Validation loss by epoch | 1.012 → 0.909 → 0.895 |
| Output | Merged, quantised to GGUF Q4_K_M (986 MB); GitHub Release `scorer-v1`, not in git |

**Comparison** on the 60 hand-checked test examples:

| Model | MAE (points) | Within 1 point | Valid JSON | Real evidence ids | Latency per score | Cost per score |
|---|---|---|---|---|---|---|
| Base Qwen2.5-1.5B (4-bit) | 1.57 | 55% | 70% | 57% | 7.6 s (T4 GPU) | none (own hardware) |
| **Fine-tuned (QLoRA)** | **1.15** | **73%** | **100%** | **100%** | 12.4 s (T4, adapter unmerged); 10.9 s CPU as GGUF | none (own hardware) |
| Hosted qwen3.8-27b (Groq) | 1.98 | 50% | 100% | 81% | 0.9 s (network) | USD 0 on the free tier; ~984 tokens in, ~152 out |

The hosted comparison model is qwen3.8-27b, which drafted none of the 60 test labels. Two of the drafting models
would be graded against their own drafts where the check kept them, which favours them. The fine-tuned model's
slower GPU time is not from longer answers (about 103 tokens out against 95 for base): it was evaluated with the
LoRA adapter unmerged on the 4-bit model. The merged GGUF has no such overhead.

Base and fine-tuned latency was measured on the Colab T4 GPU, and hosted latency includes the network.

**CPU serving.** The served GGUF (Q4_K_M) was measured on CPU only, with 2 threads on an 8 GB Apple M2 laptop
(`jobs/finetune/cpu_bench.py`). On 10 test examples it gave **10/10 valid JSON**, median **10.9 s** and at most
13.0 s per score, for prompts of 379 to 1,030 tokens. This is why the scorer is a single-replica service with one
generation at a time, and why M9 keeps the hosted fallback.

**Findings.**

- **Format.** Fine-tuning fixed the format: valid JSON and real evidence ids went to 100%. The base model invented
  ids such as `a01812111feb` or returned no JSON in 30% of cases.
- **Agreement.** Mean absolute error fell from 1.57 to 1.15 points. The fine-tuned 1.5B model agreed with the
  human labels better than the 27B hosted model (1.98), which scored above the human label in 33 of 60
  cases (below in 5) and cited 17 shortened ids that the evidence check has to repair.

**Where fine-tuning did not help.**

- **The password-manager risk case.** For *"self-hosted password manager for small student societies"* (risk;
  human label 3), the base model gave 3. The fine-tuned model abstained with score 0, although its own reason
  named the moderate privacy concern. It copied a pattern from its training labels: 37% of them are 0, often
  abstentions where the drafting model cited nothing. It learned that "unclear evidence → 0", which is wrong for a
  dimension that depends mostly on the features.
- **Label noise.** In *"dashboard of stale open-source issues"* (risk), the fine-tuned model gave a well-reasoned 5
  (no personal data, no flags). The test label of 0 was an unchanged hosted draft. Here the "error" is in the
  label, which shows the limit of checking a label without changing it.
- **Next step.** Re-label abstentions in the training set and drop off-topic examples for these dimensions.

## 6. AgenticOps

| Capability | Implementation |
|---|---|
| Tracing | Every agent step, tool call and model call writes a record (Guide 2.3) to M13 under the run id. Records are stored as JSONL on a volume, with an arrival number for ordering and live tailing. Fields over 100 KB are clipped. |
| Replay | Every orchestrator call records input and output. `python -m src.replay <run>` re-runs a stored run from the trace with no model or network, and fails loudly if a recorded result is missing. |
| Budgets | Per run (b1): 60,000 tokens, 40 pages, 80 steps, USD 0.05. Enforced in M3 (steps, synced spend) and M5 (tokens, cost, pages; HTTP 402). Over budget, the run pauses with an approval dialog showing the cost. |
| Registry | Prompts and rubrics are versioned files. `GET /registry` lists them, and every verdict stores the versions it used. |
| Evaluation harness | `jobs/evaluation`: labelled ideas through the gateway, agreement, confusion matrix, behaviour checks, baseline comparison. Runs as a Kubernetes Job (`scripts/check_verdict_eval.sh`) from the nightly Jenkins stage. |
| Drift | `POST /drift/report` (CronJob every 6 h): data freshness, niche coverage and a verdict-distribution shift. Alert when the total-variation distance exceeds 0.2. |
| Dashboard | `k8s/monitoring`: Prometheus (pod annotation discovery) and Grafana with one panel each for cost per verdict, latency per agent, cache hit rate, fallbacks, approvals and blocked injections. Metrics are Prometheus counters and histograms: cost per verdict, latency per agent, cache hits, fallbacks, approvals, blocked injections, errors, verdicts by label |
| Behaviour tests | Recorded model responses replayed in unit tests: invalid JSON from a scorer, tool timeout, empty source, poisoned page, budget exceeded, critic down (fail closed) |

**Results so far** come from tests only.

- **Unit tests:** 300+ across modules; replay and behaviour tests pass in CI on every pull request.
- **The guide's behaviour cases:**
  - Invalid JSON makes the scorer retry once, then fall back to the hosted model, then abstain.
  - A KB timeout makes only that scorer abstain.
  - An empty source abstains without a model call.
  - A poisoned page is wrapped as data and does not change the score.
- **Not yet run:** live traces, the dashboard and drift on a running cluster (section 8).

## 7. Platform

**GitHub Actions** (`pr-checks.yml`) runs on every pull request and push. It has seven jobs:

- **Lint:** ruff, mypy per service, and the UI type check.
- **Unit:** a matrix of 17 test suites, with the verdict-engine coverage floor of 95%.
- **UI:** Vitest and the build.
- **Retrieval gate:** Postgres and Qdrant service containers, the snapshot loaded, and a comparison against the
  baseline.
- **Docker:** builds every image listed in `scripts/images.txt` and fails on any CRITICAL Trivy finding. PyJWT
  2.10.1 was caught this way and upgraded.
- **Manifests:** kubeconform.

`main` is protected. Changes need a pull request, 1 approval and 32 required checks, and force pushes and deletion
are blocked. 27 pull requests were merged (HA authored 16, AK 11).

**Jenkins** (`Jenkinsfile`, Jenkins in Docker with the kind kubeconfig as a credential) runs these stages:

1. Checkout.
2. Lint and unit tests, in a throwaway image.
3. Build and push every image, tagged with the commit SHA, to the local registry.
4. Deploy, pinned to that tag, waiting for each rollout.
5. Smoke test.

A failed deploy or smoke test triggers `rollout undo`. The nightly timer build runs the retrieval and verdict
evaluations against their baselines.

**Kubernetes.** The cluster is kind with the default CNI disabled and Calico installed, because kindnet does not
enforce NetworkPolicy. It also runs a local registry, ingress-nginx and metrics-server.

- **Workloads:** 15 Deployments, 3 StatefulSets (Postgres, Qdrant, Redis), CronJobs for the scouts, ingestion and
  drift, and Jobs for snapshot loading and evaluation.
- **Probes:** every container has `/ready` and `/health`, and runs non-root without privilege escalation.
- **Rollouts:** rolling updates use `maxUnavailable: 0`.
- **Config:** the ConfigMaps are generated from `config/*.yaml`. Secrets come from a local `.env` that is never
  committed.
- **Ingress:** `/` goes to the UI and `/api` to the gateway, with SSE buffering off.

**NetworkPolicy.** Egress is denied by default. DNS and in-namespace traffic are allowed. The UI may only reach the
gateway, and **only the tool layer (`app=tools`) may reach the internet** (ports 80 and 443, private ranges
excluded). `scripts/netpol_test.sh` checks this: every pod should print BLOCKED for an internet call, the tool layer
REACHED, and internal calls should still work.

**Requests and limits** were set from measurements on AK's cluster with `kubectl top`, for example:

- **KB:** 512 Mi request and 1.5 Gi limit, after the reranker peaked at 669 MiB with batch 8 (2.2 GiB at the
  default batch of 64 got the pod OOM-killed).
- **Ingestion job:** 3 Gi limit, after a run was OOM-killed at 1.5 Gi.
- **Small services:** requests of 50 to 100 m CPU and 96 to 128 Mi.

- **Scorer (M10):** the Q4_K_M model uses about 915 MiB resident and 2 m CPU when idle (`kubectl top`, screenshot 19),
  inside its 1.25 Gi request and 2 Gi limit. One request takes 9 to 22 s on 2 CPU threads.
- **Gateway HPA:** 1 to 3 replicas at 70% CPU; it showed 2% at rest (screenshot 7).

Screenshots 03 to 08 and 19 (pods, smoke test, NetworkPolicy test, rollout and rollback, HPA, `kubectl top`) come from
AK's kind cluster at commit `1211951` plus the fixes in section 8.

## 8. Known limits and next steps

What was verified on the cluster and what was not, stated plainly:

1. **End-to-end run.** All 20 pods ran together on kind; the smoke test passed (screenshot 4) and the UI flows were run
   from a browser (screenshots 09 to 16). Three defects found on the first full run were fixed or worked around:
   - the profile service's migration could not import its own package (`alembic.ini` lacked `prepend_sys_path`), so
     nobody could register until it was fixed;
   - the pinned `llama-cpp-python==0.3.16` wheel no longer exists on the wheel index, so the scorer image would not
     build (now 0.3.38);
   - the verdict cache stores a verdict in which every scorer abstained, and replays it as a cache hit. It should
     not cache abstained verdicts. This is **not fixed**; the cache was flushed by hand before the screenshots.
2. **Scorer timeouts.** The CPU scorer serves one request at a time at 9 to 22 s each, and one validation needs six.
   With the 30 s per-scorer budget, most scorers abstained. We therefore ran the validators on the hosted model
   (`SCORER_URL` empty, which the validators support) and raised `retries.timeout_s` from 30 to 120 s in
   `config/budgets.yaml`, because four concurrent knowledge-base searches took about 7.5 s each on the laptop CPU.
   The M10 model is deployed and healthy, but it is **not in the live scoring path** for the screenshots.
3. **Verdict tuning.** The before and after confusion matrices need the blind labels and the evaluation run
   (section 3.5); see the evaluation results file if it was produced before submission.
4. **Monitoring.** Prometheus, Grafana and the AgenticOps dashboard were applied and show live data (screenshot 17); the
   drift report ran (screenshot 18). Cost per verdict reads 0 because the hosted model is on a free tier.
5. **Labels.** All labels are AI drafts. HA's 30 fine-tune checks and 36 verdict labels accepted the drafts
   unchanged; AK corrected 24 of 30. Retrieval relevance labels are AI drafts awaiting checks.
6. **Data.** Complaint data is HN-heavy (685 complaints, 2 multi-platform cards), and topics overlap the evaluation
   ideas. The last UI run also hit a hosted-model rate limit (HTTP 429) on the risk scorer, and the evidence gate reported 0 sources although two scorers had cited cards, which looks like a gate input bug that is **not fixed**. In the UI runs the evidence gate often found 0 independent sources, so the verdict was INSUFFICIENT
   EVIDENCE; this is the system declining to guess, but it also shows the knowledge base is thin for some ideas.

**Next steps.**

- Run the verdict evaluation and tune.
- Put the GGUF back in the scoring path: batch or parallelise it, or raise its CPU, so six calls fit the budget.
- Do not cache verdicts whose scorers all abstained.
- Re-label the abstentions in the fine-tune training data.
- Add Reddit and Product Hunt with keys for multi-platform evidence.

## AI use

Both members used Claude Code for most code and for first drafts of documents, including this report. Every use is
logged in `docs/ai-usage-log.md`. Labels drafted by models are marked as such in the data files.
