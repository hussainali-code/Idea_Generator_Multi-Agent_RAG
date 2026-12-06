"""CPU latency of the served GGUF on test examples (needs llama-cpp-python):

    python cpu_bench.py path/to/scorer-q4_k_m.gguf [n]
"""

import json
import sys
import time

from pydantic import ValidationError

from common.llm import parse_json
from common.scoring import ScoreOutput
from common_io import DATA, read_jsonl


def main() -> None:
    from llama_cpp import Llama

    n = int(sys.argv[2]) if len(sys.argv) > 2 else 10
    llm = Llama(model_path=sys.argv[1], n_ctx=4096, n_threads=2, n_gpu_layers=0, verbose=False)
    out = []
    for r in read_jsonl(DATA / "test.jsonl")[:n]:
        msgs = [{"role": "system", "content": r["system"]}, {"role": "user", "content": r["user"]}]
        t = time.perf_counter()
        res = llm.create_chat_completion(
            messages=msgs, temperature=0, max_tokens=400, response_format={"type": "json_object"}
        )
        ms = int((time.perf_counter() - t) * 1000)
        try:
            ScoreOutput.model_validate(parse_json(res["choices"][0]["message"]["content"]))
            valid = True
        except (ValueError, ValidationError):
            valid = False
        out.append({"id": r["id"], "ms": ms, "valid": valid, "tokens_in": res["usage"]["prompt_tokens"]})
        print(out[-1], flush=True)
    ms_sorted = sorted(o["ms"] for o in out)
    summary = {"n": len(out), "valid_json": sum(o["valid"] for o in out), "p50_ms": ms_sorted[len(out) // 2],
               "max_ms": ms_sorted[-1], "threads": 2}
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
