"""Rule-based repair for Python and JavaScript findings (no language model).

The Tree-sitter scanner in polyglot.py reports a tainted value reaching a sink. This module makes the
smallest source change that the same scanner accepts as clean:

  * CWE-22  wrap the tainted path in os.path.basename(...) / path.basename(...)
  * CWE-78  wrap the tainted part of the command in shlex.quote(...) / escapeShellArg(...)
  * CWE-79  wrap the tainted part of the page in html.escape(...) / escapeHtml(...)
  * CWE-89  turn the query text into a parameterised query (sqlfix.py; an extension, not in the paper)
  * CWE-94  swap the dangerous call for its data-only form (eval -> ast.literal_eval / JSON.parse,
            pickle.loads -> json.loads, yaml.load -> yaml.safe_load)

It never claims more than the scanner can show: the caller re-scans the patched files, and a path the
rules cannot close stays "still vulnerable". These repairs are checked by a re-scan only; the project is not
built and no tests are run, and the paper evaluates repair on Java only.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from . import polyglot, sqlfix
from .polyglot import NODES, _Analysis, _t, spec, units

# what to put around tainted data, per language and CWE: (wrapper text, import/helper needed)
WRAP = {
    "python": {
        "CWE-022": ("os.path.basename({})", "import os"),
        "CWE-078": ("shlex.quote(str({}))", "import shlex"),
        "CWE-079": ("html.escape(str({}))", "import html"),
        "CWE-601": ("safe_redirect_target({})", "helper:safe_redirect_target"),
    },
    "javascript": {
        "CWE-022": ("path.basename(String({}))", "path"),
        "CWE-078": ("escapeShellArg({})", "helper:escapeShellArg"),
        "CWE-079": ("escapeHtml({})", "helper:escapeHtml"),
        "CWE-601": ("safeRedirectTarget({})", "helper:safeRedirectTarget"),
    },
}
# dangerous call -> data-only call
SWAP = {
    "python": {
        "eval": ("ast.literal_eval", "import ast"),
        "pickle.loads": ("json.loads", "import json"),
        "pickle.load": ("json.load", "import json"),
        "marshal.loads": ("json.loads", "import json"),
        "yaml.load": ("yaml.safe_load", None),
        "yaml.unsafe_load": ("yaml.safe_load", None),
    },
    "javascript": {"eval": ("JSON.parse", None)},
}
JS_HELPERS = {
    "escapeShellArg": "\nfunction escapeShellArg(value) {\n  return \"'\" + String(value).replace(/'/g, \"'\\\\''\") + \"'\";\n}\n",
    "escapeHtml": "\nfunction escapeHtml(value) {\n  return String(value).replace(/[&<>\"']/g, (c) => "
                  "({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]));\n}\n",
}
JS_HELPERS["safeRedirectTarget"] = ("\nfunction safeRedirectTarget(value) {\n  const url = String(value);\n"
                                   "  return url.startsWith('/') && !url.startsWith('//') && !url.includes('\\\\') ? url : '/';\n}\n")
PY_HELPERS = {
    "safe_redirect_target": (
        "\n\ndef safe_redirect_target(url):\n"
        "    \"\"\"Allow only a relative path on this site (added by GraphPatch, CWE-601).\"\"\"\n"
        "    url = str(url)\n"
        "    if url.startswith(\"/\") and not url.startswith(\"//\") and \"\\\\\" not in url:\n"
        "        return url\n"
        "    return \"/\"\n"),
}
LEAF = {"identifier", "attribute", "subscript", "call", "member_expression", "subscript_expression",
        "call_expression", "new_expression"}


@dataclass
class Edit:
    start: int
    end: int
    text: str            # replacement; "{}" stands for the (already patched) original text when wrap is True
    wrap: bool = False


# calls that only pass their arguments through (join, format, str ...): patch the argument, not the whole call
TRANSPARENT = {"join", "format", "str", "String", "concat", "resolve", "normalize", "strip", "lower", "upper", "trim",
               "toLowerCase", "toUpperCase", "Path", "PurePath", "toString", "encode", "decode", "replace", "lstrip", "rstrip"}


class _Recorder(_Analysis):
    """The ordinary analysis, but it remembers which call or assignment each finding came from."""

    def __init__(self, *a, **k):
        super().__init__(*a, **k)
        self.hits: list[tuple[str, object]] = []

    def add(self, cwe, n, sink, r):
        self.hits.append((cwe, n))
        super().add(cwe, n, sink, r)


def _targets(an: _Recorder, node, line: int) -> list:
    """The smallest sub-expressions of `node` that carry the tainted value."""
    if node is None or not an.eval(node, line):
        return []
    if node.type in ("call", "call_expression"):
        callee = node.child_by_field_name("function")
        last = _t(callee, an.src).rsplit(".", 1)[-1] if callee is not None else ""
        if last in TRANSPARENT:
            inner = []
            for a in _call_args(an, node):
                inner += _targets(an, a, line)
            if inner:
                return inner
        return [node]
    if node.type in LEAF:
        return [node]
    out = []
    for c in node.named_children:
        if c.type in ("keyword_argument", "comment"):
            continue
        out += _targets(an, c, line)
    return out or [node]


def _call_args(an: _Recorder, call) -> list:
    args = call.child_by_field_name("arguments")
    if args is None:
        return []
    out = []
    for a in args.named_children:
        if a.type in ("keyword_argument", "comment", "list_splat", "dictionary_splat", "spread_element"):
            continue
        out.append(a)
    return out


def _swap_key(callee: str, lang: str) -> str | None:
    for name in SWAP[lang]:
        if callee == name or callee.endswith("." + name) or ("." not in name and callee.rsplit(".", 1)[-1] == name):
            return name
    return None


def fix_file(text: str, rel: str, language: str, cwes: list[str]) -> tuple[str, list[str], list[str]]:
    """(new text, applied descriptions, paths the rules cannot close)."""
    sp = spec(language)
    cwes = [c for c in cwes if c in sp.sinks]
    src = text.encode("utf-8", "replace")
    edits: list[Edit] = []
    needs: set[str] = set()
    applied: list[str] = []
    stuck: list[str] = []
    for u in units(text, rel, language):
        an = _Recorder(u, src, sp, rel, cwes)
        an.run()
        for cwe, n in an.hits:
            line = n.start_point[0] + 1
            before = len(edits)
            if cwe == "CWE-089":
                try:
                    for e in sqlfix.fix_sql(an, n, language, text):
                        edits.append(Edit(e.start, e.end, e.text))
                    applied.append(f"line {line}: CWE-89 query turned into a parameterised query (placeholder + bound value)")
                except sqlfix.Unsupported as why:
                    stuck.append(f"line {line}: CWE-89 not rewritten automatically: {why}")
                continue
            if n.type in NODES[language]["call"]:
                callee_node = n.child_by_field_name("function") or n.child_by_field_name("constructor")
                callee = _t(callee_node, src) if callee_node is not None else ""
                if cwe == "CWE-094":
                    key = _swap_key(callee, language)
                    if key:
                        new, need = SWAP[language][key]
                        edits.append(Edit(callee_node.start_byte, callee_node.end_byte, new))
                        if need:
                            needs.add(need)
                        applied.append(f"line {line}: `{callee}` -> `{new}` (data only, no code is run)")
                elif cwe in WRAP[language]:
                    pat, need = WRAP[language][cwe]
                    for a in _call_args(an, n):
                        for t in _targets(an, a, line):
                            edits.append(Edit(t.start_byte, t.end_byte, pat, True))
                            needs.add(need)
                    if len(edits) > before:
                        applied.append(f"line {line}: {cwe} tainted value wrapped with {pat.split('(')[0]}")
            elif n.type == "assignment_expression" and cwe in WRAP[language]:
                pat, need = WRAP[language][cwe]
                for t in _targets(an, n.child_by_field_name("right"), line):
                    edits.append(Edit(t.start_byte, t.end_byte, pat, True))
                    needs.add(need)
                if len(edits) > before:
                    applied.append(f"line {line}: {cwe} tainted value wrapped with {pat.split('(')[0]}")
            if len(edits) == before:
                stuck.append(f"line {line}: no automatic rule for {cwe} at this sink")
    # an edit may contain another (escapeHtml(eval(x)) and eval -> JSON.parse): build the text from the inside out
    edits = sorted({(e.start, e.end, e.text, e.wrap) for e in edits}, key=lambda t: (t[0], -t[1]))
    kept = [Edit(*t) for t in edits]

    def render(lo: int, hi: int, items: list[Edit]) -> bytes:
        out, pos, i = b"", lo, 0
        while i < len(items):
            e = items[i]
            j = i + 1
            while j < len(items) and items[j].start < e.end:
                j += 1
            inner = render(e.start, e.end, items[i + 1:j]) if j > i + 1 else src[e.start:e.end]
            out += src[pos:e.start] + (e.text.format(inner.decode("utf-8", "replace")).encode() if e.wrap else e.text.encode())
            pos, i = e.end, j
        return out + src[pos:hi]

    new = render(0, len(src), kept).decode("utf-8", "replace")
    if kept:
        new = _add_support(new, language, needs)
    return new, applied, stuck


def _add_support(text: str, language: str, needs: set[str]) -> str:
    if language == "python":
        have = set(re.findall(r"^\s*import\s+([\w.]+)", text, re.M))
        lines = text.split("\n")
        at = next((i for i, l in enumerate(lines) if re.match(r"\s*(import|from)\s", l)), 0)
        if lines and lines[0].startswith("#!"):
            at = max(at, 1)
        add = [n for n in sorted(needs) if n and n.startswith("import ") and n.split()[1] not in have]
        if "os.path.basename" in text and "os" not in have and "import os" not in add:
            add.append("import os")
        body = "\n".join(lines[:at] + add + lines[at:])
        for n in sorted(needs):
            if n.startswith("helper:") and f"def {n[7:]}(" not in body:
                body = body.rstrip("\n") + "\n" + PY_HELPERS[n[7:]]
        return body
    # JavaScript
    esm = bool(re.search(r"^\s*import\s.+from\s", text, re.M))
    head, tail = [], ""
    for n in sorted(needs):
        if n == "path" and not re.search(r"""require\(['"](node:)?path['"]\)|from\s+['"](node:)?path['"]""", text):
            head.append("import path from 'path';" if esm else "const path = require('path');")
        elif n == "crypto" and not re.search(r"""require\(['"](node:)?crypto['"]\)|from\s+['"](node:)?crypto['"]""", text):
            head.append("import crypto from 'crypto';" if esm else "const crypto = require('crypto');")
        elif n.startswith("helper:") and f"function {n[7:]}" not in text:
            tail += JS_HELPERS[n[7:]]
    return ("\n".join(head) + "\n" if head else "") + text.rstrip("\n") + "\n" + tail


def fix_repo(repo: Path, findings: list, cwes: list[str]) -> dict:
    """Patch every Python and JavaScript file that has findings, in place. Returns what was done."""
    by_file: dict[str, str] = {}
    for f in findings:
        lang = polyglot.language_of(f.file)
        if lang in polyglot.LANGUAGES:
            by_file[f.file] = lang
    changed: dict[str, list[str]] = {}
    stuck: dict[str, list[str]] = {}
    for rel, lang in by_file.items():
        p = Path(repo) / rel
        old = p.read_text(encoding="utf-8", errors="replace")
        new, applied, left = fix_file(old, rel, lang, cwes)
        from . import patterns
        new, more, _ = patterns.fix_file(new, rel, lang, cwes)
        applied = applied + more
        if new != old:
            p.write_text(new, encoding="utf-8")
            changed[rel] = applied
        if left:
            stuck[rel] = left
    return {"changed": changed, "stuck": stuck}
