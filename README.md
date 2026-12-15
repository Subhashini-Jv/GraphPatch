# GraphPatch

**Find vulnerabilities in Java, Python and JavaScript code, see the attack path, fix it, and re-scan to check. Free and open source.**

GraphPatch builds a taint graph from sources (user input) to sinks (files, commands, queries, output), shows each path, proposes a fix, and re-scans the patched code to see whether the path is gone. It has a light web app and a Python backend, and it is the application built on the paper *GraphPatch: A Zero-Cost, Graph-Verified Multi-Agent Framework for Automated Path Traversal Remediation*.

> **Status wording.** The web app never builds or tests an uploaded project, so it never says "Verified". A repaired finding is shown as **Fixed (re-scan clean)**, and a clean scan reads **"No vulnerabilities detected by the available checks"**. That is not a guarantee that the code is secure.

## What it finds

| CWE | Vulnerability | Origin |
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

The paper's experiments and Java catalogue (CWE-22, 78, 79, 94) are unchanged. The other six are additions for the app.

## Fixes

- **Rule fixes need no key.** They run offline. On the bundled sample projects (`graphpatch_v2/samples/`, written for this repo) they fixed 32 of 32 findings, each re-scanned clean. That is a result on our own samples, not a general fix rate.
- **AI agents need a key.** Java CWE-78, 79 and 94 are repaired by a Planner, Coder and Critic. Set a key in the app (Settings) or in the environment (for example `GEMINI_API_KEY`). The key stays in server memory and is never written to disk. A local Qwen model through Ollama also works, offline.

## Run the app

Needs Python 3.10+ and Node.js 18+.

```bash
python -m pip install -r graphpatch_v2/requirements.txt
cd frontend && npm install && npm run build && cd ..
python -m graphpatch_v2.server          # open http://localhost:8000
```

`frontend/dist` is not stored in the repository, so run the build once. You can scan a GitHub repository, a ZIP, pasted code or a bundled sample, open each finding, apply a fix, and download the patched project.

Tests: `python -m pytest graphpatch_v2/tests`

## How the Java repair works (the paper)

```
Java project -> taint graph -> vulnerable paths -> Planner -> Coder
   -> G1 compile -> G2 tests -> G3 taint graph -> accepted
              (a failing gate sends feedback to the Critic and back to the Coder)
   -> held-out oracles: Verified / Plausible / Rejected
```

The taint graph decides which code the agents see and acts as a security gate. A patch is accepted only if it compiles, keeps the existing tests passing and closes the vulnerable path. Final verdicts come from held-out oracles that no agent sees. The benchmark, the attack tests and the dependency check are Java only.

To reproduce the paper's benchmark (JDK 8 and 17, Maven or Docker, and a model):

```bash
python -m graphpatch_v2.run_eval calibrate
python -m graphpatch_v2.run_eval run --mode full --provider ollama --model qwen2.5-coder-24k --cves CVE-2022-25842
python -m graphpatch_v2.run_eval summarize
```

See `RUN_QWEN.md` and `graphpatch_v2/README.md` for every mode and option.

## Folder layout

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
```
