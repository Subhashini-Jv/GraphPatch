# GraphPatch: project details

## 1. Purpose
GraphPatch is a free tool that finds security vulnerabilities in Java, Python and JavaScript code, explains each one as an attack path, fixes it, and re-scans to check the path is closed. It turns the research in the paper *GraphPatch: A Zero-Cost, Graph-Verified Multi-Agent Framework for Automated Path Traversal Remediation* into a product anyone can run.

The core idea of the paper is unchanged: a **taint graph** decides which code the AI agents see, and it also acts as a **gate** that a patch must pass.

## 2. Core idea: the taint graph
- A **source** is where untrusted input enters, such as a request parameter, an uploaded file name or an archive entry.
- A **sink** is a dangerous operation, such as opening a file, running a command, running a query or writing to a page.
- A **path** is a route where data flows from a source to a sink with no check in between. That is a vulnerability.
- A **sanitizer or guard** (for example a canonical-path check against a base folder) cleans the data. After it, the path is closed.

Sources, sinks and guards are listed in YAML files (`catalogues/java.yaml`, `python.yaml`, `javascript.yaml`), not hard-coded, so the rules are easy to read and extend.

## 3. The ten vulnerability types

| CWE | Type | Origin |
|---|---|---|
| 22 | Path traversal | paper |
| 78 | OS command injection | paper |
| 79 | Cross-site scripting | paper |
| 94 | Code injection | paper |
| 89 | SQL injection | extension |
| 328 | Weak hash | extension |
| 338 | Insecure random | extension |
| 295 | TLS certificate check turned off | extension |
| 798 | Hard-coded secret | extension |
| 601 | Open redirect | extension |

The paper tested only the four paper types, on Java. The six extensions were added for the app. The paper's catalogue and results are untouched.

## 4. How a scan and a fix work
1. **Input.** A GitHub repository, a ZIP, pasted code, or a bundled sample.
2. **Detection.** Java is parsed with `javalang` and analysed in `taint.py`. Python and JavaScript are parsed with Tree-sitter (`polyglot.py`). The extension types are found by detectors in `patterns.py`, `sqli_java.py` and `sqlfix.py`.
3. **Findings.** Each finding has the CWE, file and line, the path from source to sink, an explanation, and a risk score from 0 to 100. The score is a triage aid, not a probability.
4. **Fix.** There are two routes:
   - **Rule fixes** (`polyfix.py`, `sqlfix.py`) are fixed patterns. They need no key and work offline.
   - **AI agents** (`agents.py`, `pipeline.py`): a Planner (where to break the path), a Coder (writes SEARCH/REPLACE edits) and a Critic (explains what to change after a failed check). Java CWE-78, 79 and 94 use them and need a key.
5. **Re-scan.** The patched code is scanned again. If the path is gone, the finding shows **Fixed (re-scan clean)**.
6. **Output.** Review the patch side by side and download the patched project. A SARIF 2.1.0 report (`sarif.py`) can be exported for code scanning in CI.

## 5. The research pipeline (from the paper, Java only)
A patch in the benchmark must pass three gates:
- **G1:** it compiles.
- **G2:** the existing tests still pass, compared with a baseline run on the unpatched code, so only new failures count.
- **G3:** the taint graph is rebuilt and every path is gone.

Then **held-out oracles** that no agent sees (graph-versus-fix comparison, proof-of-vulnerability tests, optionally CodeQL) give the final verdict: Verified, Plausible or Rejected. The web app does not run this benchmark pipeline, which is why it never says "Verified".

## 6. Models
- **Hosted:** a Gemini chain that falls back automatically from one model to the next. Other OpenAI-compatible providers also work.
- **Local:** Qwen2.5-Coder through Ollama, with no key and offline.
- **Key handling:** the key is set in the app and held in the server's process memory only. It is never written to disk.

## 7. The web app
Built with React 18, Vite and Tailwind, in a light-green "Sentinel" theme.
- **Welcome and sign-in:** a landing page and sign-in card. No account is needed; it only stores a display name in the browser.
- **Dashboard:** scans and findings at a glance.
- **Scan:** GitHub repository, ZIP, pasted code, or one of three bundled samples.
- **Results and finding detail:** each path, its risk and the vulnerable code.
- **Repair:** apply a fix, review it side by side, download the project.
- **Settings:** choose the model and set the key.

## 8. Backend
Python with FastAPI (`server.py`). It serves the built frontend and the API for scanning, fixing and model settings. Other main modules:
- `scanner.py`: scanning and the risk score.
- `llm.py`: the model client with the fallback chain and constrained JSON for the Critic.
- `sarif.py`: SARIF export.
- `ml.py`, `stats.py`, `analyze_clusters.py`: the paper's analysis tools (TF-IDF log analysis, fix memory, Wilson intervals, McNemar test, K-Means difficulty clusters).

## 9. Test results
- **Backend tests:** 206 passed, 1 skipped.
- **Sample projects:** the rule fixes repaired 32 of 32 findings (Java 8, Python 12, JavaScript 12), each re-scanned clean.
- **Limit:** those samples were written for this repository, so 32 of 32 is not a general success rate on real-world code.

## 10. Limitations
- It finds only the ten types above, using the available checks. A clean scan reads "No vulnerabilities detected by the available checks", which does not mean the code is secure.
- Java CWE-78, 79 and 94 fixes need an AI key, and AI fixes can be wrong, so review each one.
- Python and JavaScript scanning is lighter than the Java analysis. The benchmark, attack tests and dependency check are Java only.
- The web app does not compile or run tests on uploaded projects, so it never says "Verified".

## 11. Repository layout
```
frontend/              React web app (build output goes to frontend/dist)
graphpatch_v2/
  server.py            web API
  scanner.py           project scanner and risk score
  polyfix.py sqlfix.py rule fixes (no key needed)
  taint.py agents.py pipeline.py   taint analysis and the repair loop
  catalogues/*.yaml    sources, sinks and guards
  samples/             Java, Python and JavaScript demo projects
  tests/               tests
README.md              front page
RUN_QWEN.md            run the paper's benchmark with Qwen
```
