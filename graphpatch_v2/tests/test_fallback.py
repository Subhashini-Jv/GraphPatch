"""Free-model fallback: a rate-limited model hands over to the next free one; the paper's single-model path is unchanged."""
import pytest

from graphpatch_v2 import llm as L


class Resp:
    def __init__(self, status, body=None, text=""):
        self.status_code, self._body, self.text, self.headers = status, body, text, {}

    def json(self):
        return self._body


def ok(text="done"):
    return Resp(200, {"choices": [{"message": {"content": text}, "finish_reason": "stop"}],
                      "usage": {"prompt_tokens": 10, "completion_tokens": 5}})


@pytest.fixture(autouse=True)
def _env(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "k" * 30)
    monkeypatch.delenv("GP_LLM_FALLBACK", raising=False)
    monkeypatch.setattr(L.time, "sleep", lambda s: None)


def test_switches_when_first_model_is_rate_limited(monkeypatch):
    seen = []

    def post(url, json, headers, timeout):
        seen.append(json["model"])
        return Resp(429, text="rate limited") if json["model"] == "gemini-3.8-flash" else ok("from second")

    monkeypatch.setattr(L.requests, "post", post)
    msgs = []
    m = L.make_llm("gemini", "gemini-3.8-flash")
    m.on_retry = msgs.append
    assert isinstance(m, L.FallbackLLM)
    assert m.chat("s", "u") == "from second"
    assert m.model == "gemini-3.6-flash" and m.used == ["gemini-3.8-flash", "gemini-3.6-flash"]
    assert seen[:2] == ["gemini-3.8-flash", "gemini-3.8-flash"]      # two 429s, then it moves on
    assert any("switching to gemini-3.6-flash" in x for x in msgs)
    assert m.usage.calls == 1 and m.usage.prompt_tokens == 10


def test_daily_quota_also_switches(monkeypatch):
    def post(url, json, headers, timeout):
        return Resp(429, text="PerDay quota") if json["model"] == "gemini-3.8-flash" else ok()

    monkeypatch.setattr(L.requests, "post", post)
    m = L.make_llm("gemini", "gemini-3.8-flash")
    assert m.chat("s", "u") == "done" and m.model == "gemini-3.6-flash"


def test_every_model_limited_raises(monkeypatch):
    monkeypatch.setattr(L.requests, "post", lambda *a, **k: Resp(429, text="slow down"))
    m = L.make_llm("gemini", "gemini-3.8-flash")
    m.max_attempts = 3
    with pytest.raises(L.LLMError):
        m.chat("s", "u")


def test_custom_model_and_off_switch_use_a_single_model(monkeypatch):
    assert type(L.make_llm("gemini", "gemini-3.5-flash-lite")) is L.LLM
    monkeypatch.setenv("GP_LLM_FALLBACK", "off")
    assert type(L.make_llm("gemini", "gemini-3.8-flash")) is L.LLM


def test_plain_llm_never_gives_up_early_by_default(monkeypatch):
    calls = []

    def post(url, json, headers, timeout):
        calls.append(1)
        return Resp(429, text="busy") if len(calls) < 4 else ok("late")

    monkeypatch.setattr(L.requests, "post", post)
    assert L.LLM("gemini", "gemini-3.8-flash").chat("s", "u") == "late"     # batch behaviour unchanged
