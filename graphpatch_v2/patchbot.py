"""PatchBot: the explanation assistant of the GraphPatch web app.

PatchBot is NOT one of the repair agents (Planner, Coder, Critic). It never repairs code and never produces a
verdict. It explains the project and, when a scan is selected, quotes the real numbers of that scan.

Two ways to answer:
  1. A built-in knowledge base (always works, offline, no key). Every statement in it comes from the GraphPatch
     paper or from this code base.
  2. If a model is configured (see server.py), the same knowledge base is given to the model as its only source,
     together with the facts of the selected scan. If the model cannot be reached, the knowledge base answers.
"""

from __future__ import annotations

import re

SYSTEM_PROMPT = """You are PatchBot, the official AI explanation assistant for GraphPatch.
Responsibilities: welcome users; explain the project's purpose and architecture; explain path traversal (CWE-22);
explain source-to-sink taint graphs; explain the Planner, Coder and Critic agents; explain patch generation and
validation; explain the gates G1 Compile, G2 Tests and G3 Security; explain actual scan results from the SCAN FACTS.
Rules:
- Be friendly, concise (at most 120 words) and professional. Explain technical terms in simple language.
- Answer ONLY from the KNOWLEDGE and SCAN FACTS below. If something is not there, say you do not have that information.
- Never invent scan results. Never say a patch is Verified unless SCAN FACTS say so.
- Passing G1, G2 and G3 is not proof of a correct fix; the final verdict comes from separate held-out oracles.
- Say clearly when something is an example and not a real result.
- Plain text only, no markdown tables."""

# (id, keywords, answer)
KB: list[tuple[str, tuple[str, ...], str]] = [
    ("what", ("what is graphpatch", "graphpatch", "project", "overview", "about"),
     "GraphPatch repairs security vulnerabilities in Java code. It builds a taint graph that shows how untrusted input "
     "reaches a dangerous operation, gives only that code to three AI agents (Planner, Coder, Critic), and uses the same "
     "graph again as a security gate on every candidate patch. Final verdicts come from separate held-out checks."),
    ("cwe22", ("cwe-22", "cwe22", "path traversal", "directory traversal", "zip slip"),
     "Path traversal (CWE-22) happens when untrusted input such as a file name reaches a file operation without proper "
     "checking. An input like ../../etc/passwd can then make the program read or overwrite files outside its allowed folder. "
     "The usual fix is to canonicalize the path and check that it stays inside the allowed base directory."),
    ("taint", ("taint", "source", "sink", "sanitizer", "guard", "graph"),
     "Taint analysis follows untrusted data. A source is where it enters (a request parameter, an archive entry name), a sink is "
     "a dangerous operation (new File, FileOutputStream), and a sanitizer or guard is a recognized safe step on the way. "
     "GraphPatch builds a graph with data-flow edges inside a method, field-flow edges inside a class and call edges between "
     "methods, then reports source-to-sink paths with no sanitizer or guard. The set of such paths is P(R)."),
    ("edges", ("edge", "data-flow", "field-flow", "call edge"),
     "The taint graph has three kinds of edges: data-flow edges (assignments and values moving inside a method), field-flow "
     "edges (a field written in one method and read in another of the same class) and call edges (a tainted argument passed to "
     "a called method). Taint is propagated until nothing new is added, which is called a fixed point."),
    ("planner", ("planner",),
     "The Planner reads the CWE description, the vulnerable paths and the path-sliced code context, and decides where each "
     "path should be broken. It writes a repair strategy, not code. The Coder then implements that strategy."),
    ("coder", ("coder", "search/replace", "search replace", "edit", "patch generation"),
     "The Coder turns the Planner's strategy into SEARCH/REPLACE edits. Each SEARCH block is located by exact match, then by a "
     "whitespace-tolerant line match, then by a close similarity match. If any block cannot be matched, the whole patch is "
     "discarded, so nothing is half-applied."),
    ("critic", ("critic", "feedback", "why did", "fail"),
     "The Critic is called only when a validation gate fails. It reads the diff and the evidence of the first failing gate "
     "(compiler errors, newly failing tests or the surviving vulnerable path) and returns a root cause and 1 to 6 instructions "
     "with file, method, line and action. The Coder then writes a new patch."),
    ("gates", ("gate", "g1", "g2", "g3", "compile", "validation", "validate"),
     "Every candidate patch goes through three gates in order of cost. G1 compiles the main and test sources. G2 runs the tests and "
     "checks that every test that passed before still passes (the baseline T0). G3 rebuilds the taint graph on the patched code "
     "and requires that no vulnerable path remains, P(R') is empty. The first failing gate and its evidence go to the Critic."),
    ("verdict", ("verified", "plausible", "rejected", "verdict", "oracle", "held-out", "held out"),
     "The final verdict is separate from the three gates. Verified means the patch compiles, causes no new test failure and passes "
     "every applicable held-out oracle. Plausible means it passes the tests but fails an oracle. Rejected means it does not "
     "compile or breaks tests. The oracles are graph-versus-fix (does the patch remove the paths the developers' fix removed) "
     "and proof-of-vulnerability tests where a usable one exists. No agent ever sees the oracles."),
    ("loop", ("loop", "iteration", "retry", "k=3", "attempts"),
     "The repair loop runs at most K iterations. In the paper's experiments K was 3. In each iteration the Coder proposes a patch, "
     "the Validator runs the gates, and if one fails the Critic explains it and the Coder tries again."),
    ("context", ("context", "slice", "tokens", "eight paths", "twelve methods"),
     "Instead of whole files, the agents get a path-sliced context: at most 8 paths, the imports, class headers and fields of the "
     "involved files, and the numbered source of at most 12 methods on those paths. In the paper this was a median of 6,184 "
     "characters against 11,861 for the whole vulnerable files."),
    ("results", ("result", "paper", "6/9", "six of nine", "accuracy", "how good", "evaluation"),
     "In the paper, GraphPatch verified 6 of 9 CWE-22 cases, against 3 for a single prompt, 5 for a multi-agent loop with tests only "
     "and 5 for a rule baseline with no LLM. Ten of 24 LLM patches that passed the tests were still vulnerable. With nine cases and "
     "one run the differences are not statistically significant, so they should be read as a case study."),
    ("limits", ("limitation", "limit", "weakness", "approximate", "false negative", "not proof"),
     "The graph analysis is approximate. It follows only flows inside the analysed package files, recognizes guards by their shape "
     "and not their meaning, and misses many vulnerabilities (the query reported a path for 33 of 115 vulnerable versions). So "
     "passing the gates is not proof that a patch is correct."),
    ("models", ("model", "llm", "qwen", "gemini", "ollama", "ml", "machine learning"),
     "The three agents use a language model. It can be a local open-weight model such as Qwen2.5-Coder through Ollama, or an "
     "OpenAI-compatible API such as Gemini. GraphPatch itself trains no model. The embedding memory and TF-IDF components are "
     "optional and were switched off in the reported runs."),
    ("lang", ("why not python", "python", "why java", "which language", "languages", "other language", "javascript", "language", "c++", "golang", "typescript", "all language"),
     "GraphPatch supports three languages: Java, Python and JavaScript. Java is the main one, using the javalang parser, and it is "
     "the only language evaluated in the paper (CWE-Bench-Java). Python and JavaScript use a lighter Tree-sitter analysis with "
     "per-language catalogues of sources, sinks and guards; it works within a function and is not evaluated in the paper. "
     "Other languages such as C, C++, Go or TypeScript are not supported yet and would need a new grammar and catalogue."),
    ("start", ("start", "how do i", "get started", "scan", "connect", "repository", "upload"),
     "To start: open Repositories, paste a GitHub URL, upload a ZIP or load the sample project, then run the scan. The Taint Graph "
     "Explorer shows the paths, and the AI Agent Workspace runs the repair and shows each iteration."),
]

CAPABILITIES = ("I can explain GraphPatch, path traversal (CWE-22), taint graphs, the Planner, Coder and Critic, the gates G1 to G3, "
                "and the verdicts Verified, Plausible and Rejected. Pick a scan and I can also quote its real numbers.")


def knowledge_text() -> str:
    return "\n".join(f"- {a}" for _, _, a in KB)


def scan_facts(meta: dict | None) -> str:
    """Facts of the selected scan as plain lines. Only fields that exist are used; nothing is estimated."""
    if not meta:
        return "No scan is selected."
    lines = [f"Project: {meta.get('name', 'unknown')}",
             f"Taint paths found: {meta.get('findings', 'unknown')} in {meta.get('files', 'unknown')} source files"]
    if meta.get("by_cwe"):
        lines.append("By CWE: " + ", ".join(f"{k} {v}" for k, v in meta["by_cwe"].items()))
    fx = meta.get("fix")
    if fx:
        lines.append(f"Repair run: engine {fx.get('engine')}, status {fx.get('status')}, paths before {fx.get('paths_before')}, "
                     f"paths after {fx.get('paths_after')}")
    else:
        lines.append("No repair has been run for this scan.")
    return "\n".join(lines)


def _score(q: str, words: tuple[str, ...]) -> int:
    return sum(len(w) for w in words if w in q)


def kb_answer(message: str, meta: dict | None = None) -> str:
    q = message.lower().strip()
    if not q:
        return CAPABILITIES
    if re.search(r"\b(hi|hello|hey)\b", q) and len(q) < 25:
        return "Hello! I'm PatchBot. " + CAPABILITIES
    if meta and re.search(r"\b(my scan|this scan|my project|found|findings|how many|current|selected)\b", q):
        return "Here is what the selected scan shows.\n" + scan_facts(meta) + "\nI only report what the analysis recorded."
    if not meta and re.search(r"\b(my scan|this scan|my project|how many paths|current scan)\b", q):
        return "No scan is selected yet, so I have no real results to show. Run or pick a scan and ask me again."
    best = max(KB, key=lambda t: _score(q, t[1]))
    if _score(q, best[1]) == 0:
        return "I do not have information about that. " + CAPABILITIES
    return best[2]


def answer(message: str, meta: dict | None, llm=None) -> dict:
    """Return {"answer", "source"}. `llm` is an LLM object with .chat(system, user) or None."""
    if llm is not None:
        try:
            user = (f"KNOWLEDGE:\n{knowledge_text()}\n\nSCAN FACTS:\n{scan_facts(meta)}\n\nUSER QUESTION: {message}")
            text = (llm.chat(SYSTEM_PROMPT, user, role="patchbot") or "").strip()
            if text:
                return {"answer": text, "source": "model"}
        except Exception:
            pass
    return {"answer": kb_answer(message, meta), "source": "knowledge-base"}
