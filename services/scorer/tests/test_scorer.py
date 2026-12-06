import json

from fastapi.testclient import TestClient

from src.main import create_app

REQ = {"dimension": "risk", "rubric_version": "risk@v2", "idea": "A habit tracker for students",
       "evidence": [{"evidence_id": "card_a1#c0", "quote": "q", "source": "hackernews"}], "features": {}}


class Fake:
    def __init__(self, replies):
        self.replies, self.calls = list(replies), []

    def create_chat_completion(self, messages, **kw):
        self.calls.append(messages)
        return {"choices": [{"message": {"content": self.replies.pop(0)}}]}


def good(score=4):
    return json.dumps({"score": score, "confidence": 0.8, "evidence_ids": ["card_a1#c0"], "reason": "ok"})


def test_valid_reply_uses_the_training_prompt():
    fake = Fake([good()])
    r = TestClient(create_app(fake)).post("/score", json=REQ)
    assert r.status_code == 200 and r.json()["score_output"]["score"] == 4 and r.json()["retries"] == 0
    system, user = fake.calls[0]
    assert system["content"].startswith("Score the idea on risk using rubric risk@v2.")
    assert "Scale" not in system["content"]  # the fine-tuned model learned the anchors
    assert user["content"].startswith("IDEA: A habit tracker")


def test_invalid_reply_is_retried_once():
    r = TestClient(create_app(Fake(["not json", good(2)]))).post("/score", json=REQ)
    assert r.status_code == 200 and r.json()["retries"] == 1


def test_two_invalid_replies_give_502_so_m9_falls_back():
    r = TestClient(create_app(Fake(["{}", '{"score": 9}']))).post("/score", json=REQ)
    assert r.status_code == 502


def test_not_ready_without_a_model(monkeypatch, tmp_path):
    monkeypatch.setenv("MODEL_PATH", str(tmp_path / "missing.gguf"))
    c = TestClient(create_app())
    assert c.get("/health").status_code == 200
    assert c.get("/ready").status_code == 503
    assert c.post("/score", json=REQ).status_code == 503
