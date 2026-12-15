"""Pattern checks with a rule-based repair: weak hashing, insecure random, disabled TLS checks, hard-coded secrets.

EXTENSION: none of this is part of the paper (which analyses taint paths in Java). These are *pattern* checks, not
data-flow checks: each finds a risky construct in the syntax tree (Tree-sitter) and rewrites it to the safe form.

  CWE-328  weak hash        md5 / sha1                          -> sha256            (Python, JavaScript, Java)
  CWE-338  insecure random  random / Math.random / new Random   -> secrets / crypto / SecureRandom, but only when the
                            value is stored or returned under a name like token, secret, otp, session, salt
  CWE-295  TLS checks off   verify=False, rejectUnauthorized: false, CERT_NONE   -> checks on   (Python, JavaScript)
  CWE-798  hard-coded secret  password = "abc123"               -> read from an environment variable  (all three)

What it does NOT do, stated plainly:
  * Replacing md5/sha1 with sha256 changes the hash values, so stored hashes will no longer match, and a password
    should be hashed with bcrypt/argon2, not a plain SHA-2. The fix is the minimum; the note says so.
  * The random check looks at names. A secret generated under an innocent name is not found.
  * A secret moved to an environment variable still has to be set there, and the old value stays in the git history.
  * It is checked by a re-scan and a parse check only; the web app does not build the project or run its tests.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from .taint import Finding

PATTERN_CWES = ("CWE-328", "CWE-338", "CWE-295", "CWE-798")
NAMES = {"CWE-328": "Weak hash (MD5 / SHA-1)", "CWE-338": "Insecure random for a secret",
         "CWE-295": "TLS certificate check disabled", "CWE-798": "Hard-coded secret"}

TOKEN_CTX = re.compile(r"(?i)(token|secret|passw|pwd|otp|nonce|session|salt|csrf|api_?key|auth|reset|verif|\bpin\b|signature|captcha)")
SECRET_NAME = re.compile(r"(?i)(passw(or)?d|\bpwd\b|secret|api_?key|access_?key|private_?key|auth_?token|\btoken\b|_token$|^token_)")
NOT_SECRET_NAME = re.compile(r"(?i)(type|url|uri|path|file|name|header|field|label|prompt|hint|message|msg|expire|ttl|length|policy|regex|pattern|param|endpoint|class|env|mask|placeholder)")
PLACEHOLDER = re.compile(r"(?i)^(\s*|<.*>|\{.*\}|\$.*|%.*|x+|\*+|none|null|todo|changeme|change_me|your[_\- ].*|example.*|enter .*)$")
WEAK_HASHES = {"md5", "sha1", "sha-1"}
PY_RANDOM = {"random", "randint", "choice", "choices", "randrange", "getrandbits", "sample", "randbytes", "uniform"}
SKIP_PATHS = ("/test/", "/tests/", "/__tests__/", ".test.", ".spec.", "/node_modules/", "/venv/", "/site-packages/", "/dist/", "/build/", "/vendor/")


def _t(n, src: bytes) -> str:
    return src[n.start_byte:n.end_byte].decode("utf-8", "replace")


def _line(n) -> int:
    return n.start_point[0] + 1


@dataclass
class Hit:
    cwe: str
    line: int
    label: str
    why: str
    edits: list = field(default_factory=list)     # (start_byte, end_byte, text)
    needs: set = field(default_factory=set)
    func: str = "<module>"
    cls: str = ""


# ------------------------------------------------------------------ helpers shared by the languages
FUNC_TYPES = {"function_definition", "function_declaration", "method_declaration", "method_definition",
              "constructor_declaration", "arrow_function", "function_expression", "function"}
NAME_TYPES = {"assignment": "left", "augmented_assignment": "left", "keyword_argument": "name", "pair": "key",
              "variable_declarator": "name", "assignment_expression": "left", "field_declaration": None}


def _ctx_names(node, src: bytes) -> list[str]:
    """Names around a value: what it is assigned to or passed as, and the name of the function it sits in."""
    out, n = [], node.parent
    hops = 0
    while n is not None and hops < 12:
        if n.type in NAME_TYPES and NAME_TYPES[n.type]:
            f = n.child_by_field_name(NAME_TYPES[n.type])
            if f is not None:
                out.append(_t(f, src))
        if n.type == "field_declaration":
            for c in n.named_children:
                if c.type == "variable_declarator":
                    nm = c.child_by_field_name("name")
                    if nm is not None:
                        out.append(_t(nm, src))
        if n.type in FUNC_TYPES:
            nm = n.child_by_field_name("name")
            if nm is not None:
                out.append(_t(nm, src))
            break
        n = n.parent
        hops += 1
    return out


def _owner(node, src: bytes) -> tuple[str, str]:
    func, cls, n = "<module>", "", node.parent
    while n is not None:
        if n.type in FUNC_TYPES and func == "<module>":
            nm = n.child_by_field_name("name")
            func = _t(nm, src) if nm is not None else "<anonymous>"
        if n.type in ("class_definition", "class_declaration") and not cls:
            nm = n.child_by_field_name("name")
            cls = _t(nm, src) if nm is not None else ""
        n = n.parent
    return func, cls


def _walk(root):
    stack = [root]
    while stack:
        n = stack.pop()
        yield n
        stack.extend(reversed(n.children))


def _string_value(node, src: bytes) -> str | None:
    """Content of a plain string literal node (no interpolation), else None."""
    t = _t(node, src)
    if node.type in ("string_literal",):
        return t[1:-1] if t.startswith('"') and not t.startswith('"""') else None
    if node.type == "string":
        if any(c.type == "interpolation" for c in node.children):
            return None
        if any(c.type == "template_substitution" for c in node.children):
            return None
        m = re.match(r"""^[rRuU]?(['"])(.*)\1$""", t, re.S)
        return m.group(2) if m else None
    if node.type == "template_string" and "${" not in t:
        return t[1:-1]
    return None


def _env_name(name: str) -> str:
    name = name.rsplit(".", 1)[-1]
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name)
    return re.sub(r"[^A-Za-z0-9]+", "_", name).strip("_").upper() or "SECRET"


def _secret_value_ok(val: str) -> bool:
    return bool(val) and len(val) >= 3 and not PLACEHOLDER.match(val) and not re.search(r"\s", val)


def _secret_name_ok(name: str) -> bool:
    last = name.rsplit(".", 1)[-1]
    return bool(SECRET_NAME.search(last)) and not NOT_SECRET_NAME.search(last)


# ------------------------------------------------------------------ Python
def _py_hits(root, src: bytes, text: str) -> list[Hit]:
    hits: list[Hit] = []
    has_from_hashlib = re.search(r"from\s+hashlib\s+import\s+[^\n]*\b(md5|sha1)\b", text)
    for n in _walk(root):
        t = n.type
        if t == "call":
            fn = n.child_by_field_name("function")
            callee = _t(fn, src) if fn is not None else ""
            args = n.child_by_field_name("arguments")
            plain = [a for a in (args.named_children if args is not None else []) if a.type not in ("keyword_argument", "comment")]
            if callee in ("hashlib.md5", "hashlib.sha1"):
                hits.append(Hit("CWE-328", _line(n), callee, f"`{callee}` is a weak hash", [(fn.start_byte, fn.end_byte, "hashlib.sha256")]))
            elif callee in ("md5", "sha1") and has_from_hashlib:
                hits.append(Hit("CWE-328", _line(n), callee, f"`{callee}` (from hashlib) is a weak hash",
                                [(fn.start_byte, fn.end_byte, "hashlib.sha256")], {"import hashlib"}))
            elif callee == "hashlib.new" and plain:
                v = _string_value(plain[0], src)
                if v and v.lower() in WEAK_HASHES:
                    q = _t(plain[0], src)[0]
                    hits.append(Hit("CWE-328", _line(n), "hashlib.new", f"hashlib.new({v!r}) is a weak hash",
                                    [(plain[0].start_byte, plain[0].end_byte, f"{q}sha256{q}")]))
            m = re.fullmatch(r"random\.(\w+)", callee)
            if m and m.group(1) in PY_RANDOM:
                names = _ctx_names(n, src)
                if any(TOKEN_CTX.search(x) for x in names):
                    obj = fn.child_by_field_name("object")
                    hits.append(Hit("CWE-338", _line(n), callee, f"`{callee}` is predictable but used for `{next(x for x in names if TOKEN_CTX.search(x))}`",
                                    [(obj.start_byte, obj.end_byte, "secrets.SystemRandom()")], {"import secrets"}))
            if callee == "ssl._create_unverified_context":
                hits.append(Hit("CWE-295", _line(n), callee, "an SSL context that skips certificate checks",
                                [(fn.start_byte, fn.end_byte, "ssl.create_default_context")]))
        elif t == "keyword_argument":
            nm, val = n.child_by_field_name("name"), n.child_by_field_name("value")
            if nm is not None and val is not None:
                name = _t(nm, src)
                if name == "verify" and _t(val, src) == "False":
                    hits.append(Hit("CWE-295", _line(n), "verify=False", "HTTPS certificate verification is switched off",
                                    [(val.start_byte, val.end_byte, "True")]))
                elif _secret_name_ok(name):
                    v = _string_value(val, src)
                    if v is not None and _secret_value_ok(v):
                        env = _env_name(name)
                        hits.append(Hit("CWE-798", _line(n), name, f"`{name}` is a literal in the code",
                                        [(val.start_byte, val.end_byte, f'os.environ["{env}"]')], {"import os"}))
        elif t == "assignment":
            left, right = n.child_by_field_name("left"), n.child_by_field_name("right")
            if left is None or right is None:
                continue
            lt = _t(left, src)
            if lt.endswith("check_hostname") and _t(right, src) == "False":
                hits.append(Hit("CWE-295", _line(n), lt, "hostname checking is switched off", [(right.start_byte, right.end_byte, "True")]))
            elif left.type in ("identifier", "attribute") and _secret_name_ok(lt):
                v = _string_value(right, src)
                if v is not None and _secret_value_ok(v):
                    hits.append(Hit("CWE-798", _line(n), lt, f"`{lt}` is a literal in the code",
                                    [(right.start_byte, right.end_byte, f'os.environ["{_env_name(lt)}"]')], {"import os"}))
        elif t == "attribute" and _t(n, src) == "ssl.CERT_NONE":
            hits.append(Hit("CWE-295", _line(n), "ssl.CERT_NONE", "certificates are not required",
                            [(n.start_byte, n.end_byte, "ssl.CERT_REQUIRED")]))
    return hits


# ------------------------------------------------------------------ JavaScript
def _js_hits(root, src: bytes, text: str) -> list[Hit]:
    hits: list[Hit] = []
    for n in _walk(root):
        t = n.type
        if t == "call_expression":
            fn = n.child_by_field_name("function")
            callee = _t(fn, src) if fn is not None else ""
            args = n.child_by_field_name("arguments")
            plain = list(args.named_children) if args is not None else []
            if callee.rsplit(".", 1)[-1] == "createHash" and plain:
                v = _string_value(plain[0], src)
                if v and v.lower() in WEAK_HASHES:
                    q = _t(plain[0], src)[0]
                    hits.append(Hit("CWE-328", _line(n), "createHash", f"createHash({v!r}) is a weak hash",
                                    [(plain[0].start_byte, plain[0].end_byte, f"{q}sha256{q}")]))
            if callee == "Math.random":
                names = _ctx_names(n, src)
                if any(TOKEN_CTX.search(x) for x in names):
                    hits.append(Hit("CWE-338", _line(n), "Math.random", f"`Math.random` is predictable but used for `{next(x for x in names if TOKEN_CTX.search(x))}`",
                                    [(n.start_byte, n.end_byte, "(crypto.randomBytes(4).readUInt32BE(0) / 4294967296)")], {"crypto"}))
        elif t == "pair":
            k, v = n.child_by_field_name("key"), n.child_by_field_name("value")
            if k is None or v is None:
                continue
            key = _t(k, src).strip("'\"")
            if key == "rejectUnauthorized" and _t(v, src) == "false":
                hits.append(Hit("CWE-295", _line(n), "rejectUnauthorized: false", "HTTPS certificate verification is switched off",
                                [(v.start_byte, v.end_byte, "true")]))
            elif _secret_name_ok(key):
                s = _string_value(v, src)
                if s is not None and _secret_value_ok(s):
                    hits.append(Hit("CWE-798", _line(n), key, f"`{key}` is a literal in the code",
                                    [(v.start_byte, v.end_byte, f"process.env.{_env_name(key)}")]))
        elif t == "variable_declarator":
            nm, v = n.child_by_field_name("name"), n.child_by_field_name("value")
            if nm is not None and v is not None and nm.type == "identifier" and _secret_name_ok(_t(nm, src)):
                s = _string_value(v, src)
                if s is not None and _secret_value_ok(s):
                    hits.append(Hit("CWE-798", _line(n), _t(nm, src), f"`{_t(nm, src)}` is a literal in the code",
                                    [(v.start_byte, v.end_byte, f"process.env.{_env_name(_t(nm, src))}")]))
        elif t == "assignment_expression":
            left, right = n.child_by_field_name("left"), n.child_by_field_name("right")
            if left is None or right is None:
                continue
            lt = _t(left, src)
            if lt.endswith("NODE_TLS_REJECT_UNAUTHORIZED") and _string_value(right, src) == "0":
                q = _t(right, src)[0]
                hits.append(Hit("CWE-295", _line(n), "NODE_TLS_REJECT_UNAUTHORIZED", "HTTPS certificate verification is switched off",
                                [(right.start_byte, right.end_byte, f"{q}1{q}")]))
            elif left.type in ("identifier", "member_expression") and _secret_name_ok(lt):
                s = _string_value(right, src)
                if s is not None and _secret_value_ok(s):
                    hits.append(Hit("CWE-798", _line(n), lt, f"`{lt}` is a literal in the code",
                                    [(right.start_byte, right.end_byte, f"process.env.{_env_name(lt)}")]))
    return hits


# ------------------------------------------------------------------ Java
def _java_hits(root, src: bytes, text: str) -> list[Hit]:
    hits: list[Hit] = []
    for n in _walk(root):
        t = n.type
        if t == "method_invocation":
            name, obj = n.child_by_field_name("name"), n.child_by_field_name("object")
            nm, ob = (_t(name, src) if name is not None else ""), (_t(obj, src) if obj is not None else "")
            args = n.child_by_field_name("arguments")
            plain = list(args.named_children) if args is not None else []
            if nm == "getInstance" and ob.endswith("MessageDigest") and plain:
                v = _string_value(plain[0], src)
                if v and v.lower().replace("-", "") in ("md5", "sha1"):
                    hits.append(Hit("CWE-328", _line(n), "MessageDigest.getInstance", f"MessageDigest {v} is a weak hash",
                                    [(plain[0].start_byte, plain[0].end_byte, '"SHA-256"')]))
            if nm == "random" and ob == "Math":
                names = _ctx_names(n, src)
                if any(TOKEN_CTX.search(x) for x in names):
                    hits.append(Hit("CWE-338", _line(n), "Math.random", f"`Math.random` is predictable but used for `{next(x for x in names if TOKEN_CTX.search(x))}`",
                                    [(n.start_byte, n.end_byte, "new java.security.SecureRandom().nextDouble()")]))
        elif t == "object_creation_expression":
            ty = n.child_by_field_name("type")
            if ty is not None and _t(ty, src) in ("Random", "java.util.Random"):
                names = _ctx_names(n, src)
                if any(TOKEN_CTX.search(x) for x in names):
                    hits.append(Hit("CWE-338", _line(n), "new Random", f"`java.util.Random` is predictable but used for `{next(x for x in names if TOKEN_CTX.search(x))}`",
                                    [(n.start_byte, n.end_byte, "new java.security.SecureRandom()")]))
        elif t == "variable_declarator":
            nm, v = n.child_by_field_name("name"), n.child_by_field_name("value")
            if nm is not None and v is not None and v.type == "string_literal" and _secret_name_ok(_t(nm, src)):
                s = _string_value(v, src)
                par = n.parent
                typ = par.child_by_field_name("type") if par is not None else None
                if s is not None and _secret_value_ok(s) and typ is not None and _t(typ, src) == "String":
                    hits.append(Hit("CWE-798", _line(n), _t(nm, src), f"`{_t(nm, src)}` is a literal in the code",
                                    [(v.start_byte, v.end_byte, f'System.getenv("{_env_name(_t(nm, src))}")')]))
    return hits


def _parse(text: str, language: str):
    if language == "java":
        from . import sqli_java
        return sqli_java.parse(text)
    from . import polyglot
    return polyglot.parse(text, language)


def scan_text(text: str, rel: str, language: str, cwes: list[str]) -> list[Hit]:
    src = text.encode("utf-8", "replace")
    root = _parse(text, language).root_node
    hits = {"python": _py_hits, "javascript": _js_hits, "java": _java_hits}[language](root, src, text)
    # attach the function and class of every hit (for the finding's location)
    by_line: dict[int, tuple[str, str]] = {}
    for n in _walk(root):
        if n.type in FUNC_TYPES or n.type in ("class_definition", "class_declaration"):
            for h in hits:
                if n.start_point[0] + 1 <= h.line <= n.end_point[0] + 1:
                    nm = n.child_by_field_name("name")
                    if nm is None:
                        continue
                    if n.type in FUNC_TYPES:
                        h.func = _t(nm, src)
                    else:
                        h.cls = _t(nm, src)
    return [h for h in hits if h.cwe in cwes]


def find_paths(repo: Path, files: list[str], cwes: list[str], language: str) -> list[Finding]:
    cwes = [c for c in cwes if c in PATTERN_CWES]
    if not cwes:
        return []
    out: list[Finding] = []
    for rel in files:
        if any(k in f"/{rel}" for k in SKIP_PATHS):
            continue
        try:
            text = (Path(repo) / rel).read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        for h in scan_text(text, rel, language, cwes):
            cls = h.cls or Path(rel).stem
            out.append(Finding(h.cwe, rel, cls, h.func, h.line, f"{h.label} (line {h.line})",
                               (f"pattern: {h.why}", f"SINK `{h.label}` at line {h.line}")))
    return out


# ------------------------------------------------------------------ repair
FIX_NOTES = {
    "CWE-328": "replaced with SHA-256; stored hashes will change, and passwords need bcrypt/argon2",
    "CWE-338": "replaced with a cryptographically secure generator",
    "CWE-295": "certificate verification switched back on",
    "CWE-798": "now read from an environment variable; set it before running and rotate the old value",
}


def fix_file(text: str, rel: str, language: str, cwes: list[str]) -> tuple[str, list[str], list[str]]:
    cwes = [c for c in cwes if c in PATTERN_CWES]
    hits = scan_text(text, rel, language, cwes)
    if not hits:
        return text, [], []
    src = text.encode("utf-8", "replace")
    edits = sorted({e for h in hits for e in h.edits}, key=lambda e: (e[0], -e[1]))
    out, pos = b"", 0
    for s, e, new in edits:
        if s < pos:
            continue
        out += src[pos:s] + new.encode()
        pos = e
    out += src[pos:]
    new_text = out.decode("utf-8", "replace")
    needs = {x for h in hits for x in h.needs}
    if needs and language in ("python", "javascript"):
        from .polyfix import _add_support
        new_text = _add_support(new_text, language, needs)
    applied = [f"line {h.line}: {h.cwe} {h.label}: {FIX_NOTES[h.cwe]}" for h in hits]
    return new_text, applied, []


def fix_repo(repo: Path, findings: list, cwes: list[str]) -> dict:
    from . import polyglot
    changed: dict[str, list[str]] = {}
    for rel in sorted({f.file for f in findings if f.cwe in PATTERN_CWES}):
        lang = "java" if rel.endswith(".java") else polyglot.language_of(rel)
        if lang is None:
            continue
        p = Path(repo) / rel
        old = p.read_text(encoding="utf-8", errors="replace")
        new, applied, _ = fix_file(old, rel, lang, cwes)
        if new != old:
            p.write_text(new, encoding="utf-8")
            changed[rel] = applied
    return {"changed": changed, "stuck": {}}
