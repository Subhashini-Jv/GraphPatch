"""SQL injection (CWE-89) in Java: detection and a rule-based repair. EXTENSION, not part of the paper.

The paper's analysis (taint.py, javalang) and its catalogue (catalogues/java.yaml) are left untouched; this
module is a small separate Tree-sitter analysis so the paper's results stay reproducible. It finds a request
value (getParameter, getHeader, ...) that reaches a JDBC / JPA query string, and rewrites the common JDBC
shape into a bound-parameter query:

    stmt.executeQuery("SELECT * FROM users WHERE name = '" + name + "'")
 -> gpQuery(stmt, "SELECT * FROM users WHERE name = ?", name)

with a small private helper added to the class that prepares the statement, binds the values and runs it.
Queries it cannot rewrite safely (HQL, a table name taken from input, StringBuilder) are reported, not edited.
Like the other rule fixes, the result is checked by a re-scan and a parse check only: the web app does not
build the project or run its tests.
"""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from .sqlfix import Item, Unsupported, parameterise, render
from .taint import Finding

CWE = "CWE-089"
REQUEST_GETTERS = {"getContextPath", "getCookies", "getHeader", "getHeaders", "getParameter", "getParameterMap",
                   "getParameterValues", "getPathInfo", "getPathTranslated", "getQueryString", "getRemoteUser",
                   "getRequestURI", "getRequestURL", "getServletPath"}
# calls that run a query string; the second set is generic, so the receiver has to look like a statement or template
SQL_SINKS = {"executeQuery", "executeUpdate", "executeLargeUpdate", "prepareStatement", "prepareCall",
             "createNativeQuery", "createQuery", "queryForList", "queryForObject", "queryForMap", "queryForRowSet"}
SQL_SINKS_NEED_RECEIVER = {"execute", "addBatch", "query", "update"}
RECEIVER_OK = re.compile(r"(?i)(stmt|statement|jdbc|template|^st$|sql|connection|conn)")
CLEAN_CALLS = re.compile(r"^(parseInt|parseLong|parseDouble|parseFloat|parseBoolean|escape\w*|sanitiz\w*|quote\w*|encode\w*)$")
PASS_THROUGH = {"trim", "toString", "toLowerCase", "toUpperCase", "valueOf", "strip", "concat", "replace", "format",
                "append", "toLowerCase", "substring", "formatted", "intern"}
SKIP_PATHS = ("/test/", "/tests/")


@lru_cache(maxsize=1)
def _parser():
    import tree_sitter as ts
    import tree_sitter_java as grammar
    return ts.Parser(ts.Language(grammar.language()))


def parse(text: str):
    return _parser().parse(text.encode("utf-8", "replace"))


def parses(text: str) -> bool:
    return not parse(text).root_node.has_error


def _t(n, src: bytes) -> str:
    return src[n.start_byte:n.end_byte].decode("utf-8", "replace")


def _line(n) -> int:
    return n.start_point[0] + 1


def _short(s: str, k: int = 60) -> str:
    s = " ".join(s.split())
    return s if len(s) <= k else s[:k - 1] + "…"


class _Method:
    """Taint inside one method body."""

    def __init__(self, node, src: bytes, file: str, cls: str):
        self.node, self.src, self.file, self.cls = node, src, file, cls
        name = node.child_by_field_name("name")
        self.name = _t(name, src) if name is not None else "<init>"
        self.taint: dict[str, tuple] = {}
        self.defs: dict[str, list] = {}        # name -> [(line, value node, is_augmented)]
        self.sinks: list = []

    def nodes(self):
        out, stack = [], [self.node]
        while stack:
            n = stack.pop()
            out.append(n)
            for c in reversed(n.named_children):
                if c.type in ("class_declaration", "lambda_expression") and c is not self.node:
                    pass
                stack.append(c)
        return out

    def eval(self, n) -> tuple | None:
        if n is None:
            return None
        t, src = n.type, self.src
        if t == "identifier":
            return self.taint.get(_t(n, src))
        if t == "method_invocation":
            name = n.child_by_field_name("name")
            nm = _t(name, src) if name is not None else ""
            if nm in REQUEST_GETTERS:
                return (f"untrusted input `{_short(_t(n, src), 40)}` (line {_line(n)})",)
            if CLEAN_CALLS.match(nm):
                return None
            obj = n.child_by_field_name("object")
            if obj is not None and _t(obj, src) in ("Integer", "Long", "Double", "Float", "Boolean", "UUID", "Math"):
                return None
            args = n.child_by_field_name("arguments")
            cand = [self.eval(a) for a in (args.named_children if args is not None else [])]
            if obj is not None and (nm in PASS_THROUGH or not cand or any(cand)):
                cand.append(self.eval(obj))
            r = next((c for c in cand if c), None)
            if r and (nm in PASS_THROUGH or r):
                return r + (f"`.{nm}(...)` carries it (line {_line(n)})",)
            return None
        if t in ("string_literal", "decimal_integer_literal", "character_literal", "true", "false", "null_literal",
                 "lambda_expression"):
            return None
        out = None
        for c in n.named_children:
            r = self.eval(c)
            if r:
                out = r
                break
        return out

    def run(self):
        order = self.nodes()
        for _ in range(2):                      # twice so a value assigned in a loop is seen
            for n in order:
                if n.type == "variable_declarator":
                    nm, val = n.child_by_field_name("name"), n.child_by_field_name("value")
                    if nm is not None and val is not None:
                        self._assign(_t(nm, self.src), val, _line(n), False)
                elif n.type == "assignment_expression":
                    left, right = n.child_by_field_name("left"), n.child_by_field_name("right")
                    op = n.child_by_field_name("operator")
                    if left is not None and left.type == "identifier" and right is not None:
                        self._assign(_t(left, self.src), right, _line(n), op is not None and _t(op, self.src) != "=")
                elif n.type == "method_invocation":
                    name = n.child_by_field_name("name")
                    obj = n.child_by_field_name("object")
                    if name is not None and _t(name, self.src) == "append" and obj is not None and obj.type == "identifier":
                        args = n.child_by_field_name("arguments")
                        r = next((self.eval(a) for a in (args.named_children if args is not None else []) if self.eval(a)), None)
                        if r:
                            self.taint.setdefault(_t(obj, self.src), r + (f"appended to `{_t(obj, self.src)}` (line {_line(n)})",))
        found = {}
        for n in order:
            if n.type != "method_invocation":
                continue
            name = n.child_by_field_name("name")
            nm = _t(name, self.src) if name is not None else ""
            obj = n.child_by_field_name("object")
            if nm in SQL_SINKS or (nm in SQL_SINKS_NEED_RECEIVER and obj is not None and RECEIVER_OK.search(_t(obj, self.src))):
                args = n.child_by_field_name("arguments")
                first = args.named_children[0] if args is not None and args.named_children else None
                r = self.eval(first)
                if r:
                    sink = f"{(_t(obj, self.src) + '.') if obj is not None else ''}{nm}(...)"
                    f = Finding(CWE, self.file, self.cls, self.name, _line(n), _short(sink, 40),
                                r + (f"SINK `{_short(sink, 40)}` at line {_line(n)}",))
                    found.setdefault(f.key, (f, n))
        self.sinks = list(found.values())
        return self.sinks

    def _assign(self, name: str, value, line: int, augmented: bool):
        self.defs.setdefault(name, []).append((line, value, augmented))
        r = self.eval(value)
        if r:
            self.taint.setdefault(name, r + (f"stored in `{name}` (line {line})",))


def _methods(root, src: bytes, file: str):
    stack = [(root, "")]
    while stack:
        n, cls = stack.pop()
        if n.type in ("class_declaration", "interface_declaration", "enum_declaration", "record_declaration"):
            nm = n.child_by_field_name("name")
            cls = _t(nm, src) if nm is not None else cls
        if n.type in ("method_declaration", "constructor_declaration"):
            yield _Method(n, src, file, cls)
        for c in reversed(n.children):
            stack.append((c, cls))


def analyse_text(text: str, file: str):
    src = text.encode("utf-8", "replace")
    root = parse(text).root_node
    out = []
    for m in _methods(root, src, file):
        for f, node in m.run():
            out.append((m, f, node))
    return out


def find_paths(repo: Path, files: list[str]) -> list[Finding]:
    found: list[Finding] = []
    for rel in files:
        if any(k in f"/{rel}" for k in SKIP_PATHS):
            continue
        try:
            text = (Path(repo) / rel).read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        if not re.search(r"(?i)sql|query|statement", text):
            continue
        found += [f for _, f, _ in analyse_text(text, rel)]
    return found


# ------------------------------------------------------------------ repair
def _java_items(node, m: _Method) -> tuple[list[Item], str]:
    src = m.src
    t = node.type
    if t == "parenthesized_expression" and node.named_children:
        return _java_items(node.named_children[0], m)
    if t == "string_literal":
        raw = _t(node, src)
        if raw.startswith('"""'):
            raise Unsupported("text block")
        return [Item("lit", raw[1:-1])], "plain"
    if t == "binary_expression":
        op = node.child_by_field_name("operator")
        if op is not None and _t(op, src) == "+":
            li, _ = _java_items(node.child_by_field_name("left"), m)
            ri, _ = _java_items(node.child_by_field_name("right"), m)
            return li + ri, "concat"
    if t == "method_invocation":
        obj, name = node.child_by_field_name("object"), node.child_by_field_name("name")
        if obj is not None and name is not None and _t(obj, src) == "String" and _t(name, src) == "format":
            args = node.child_by_field_name("arguments").named_children
            if args and args[0].type == "string_literal":
                fmt = _t(args[0], src)[1:-1]
                rest = args[1:]
                items, i = [], 0
                for p in re.split(r"(%%|%[sd])", fmt):
                    if p == "%%":
                        items.append(Item("lit", "%"))
                    elif re.fullmatch(r"%[sd]", p):
                        if i >= len(rest):
                            raise Unsupported("fewer arguments than format fields")
                        items.append(Item("expr", _t(rest[i], src), tainted=True, node=rest[i]))
                        i += 1
                    else:
                        items.append(Item("lit", p))
                if i != len(rest):
                    raise Unsupported("more arguments than format fields")
                return items, "format"
            raise Unsupported("String.format with a non-literal pattern")
    return [Item("expr", _t(node, src), tainted=bool(m.eval(node)), node=node)], "plain"


HELPERS = {
    "gpQuery": '''
    // Added by GraphPatch (CWE-89): runs the query with bound parameters instead of text concatenation.
    private static java.sql.ResultSet gpQuery(java.sql.Statement stmt, String sql, Object... params) throws java.sql.SQLException {
        java.sql.PreparedStatement ps = stmt.getConnection().prepareStatement(sql);
        for (int i = 0; i < params.length; i++) {
            ps.setObject(i + 1, params[i]);
        }
        ps.closeOnCompletion();
        return ps.executeQuery();
    }
''',
    "gpUpdate": '''
    // Added by GraphPatch (CWE-89): runs the statement with bound parameters instead of text concatenation.
    private static int gpUpdate(java.sql.Statement stmt, String sql, Object... params) throws java.sql.SQLException {
        try (java.sql.PreparedStatement ps = stmt.getConnection().prepareStatement(sql)) {
            for (int i = 0; i < params.length; i++) {
                ps.setObject(i + 1, params[i]);
            }
            return ps.executeUpdate();
        }
    }
''',
}
HELPER_FOR = {"executeQuery": "gpQuery", "executeUpdate": "gpUpdate"}


def _definition(m: _Method, name: str, line: int):
    best = None
    for ln, value, aug in m.defs.get(name, []):
        if ln <= line:
            if aug:
                raise Unsupported(f"`{name}` is built up with +=")
            best = value
    return best


def fix_file(text: str, rel: str) -> tuple[str, list[str], list[str]]:
    """(new text, applied, stuck) for the SQL injection findings of one Java file."""
    src = text.encode("utf-8", "replace")
    edits: list[tuple[int, int, str]] = []
    applied, stuck, need = [], [], set()
    for m, f, call in analyse_text(text, rel):
        line = f.line
        try:
            name_n = call.child_by_field_name("name")
            nm = _t(name_n, src)
            if nm not in HELPER_FOR:
                raise Unsupported(f"`{nm}` is not rewritten automatically (use a PreparedStatement with setString / setInt)")
            obj = call.child_by_field_name("object")
            if obj is None:
                raise Unsupported("the statement object is not visible")
            args = call.child_by_field_name("arguments").named_children
            if len(args) != 1:
                raise Unsupported("the call already has more than the query argument")
            q = args[0]
            target = q
            if q.type == "identifier":
                target = _definition(m, _t(q, src), line)
                if target is None:
                    raise Unsupported("the query variable is not assigned in this method")
            items, form = _java_items(target, m)
            if form == "plain" and all(i.kind == "expr" for i in items):
                raise Unsupported("the query is built elsewhere")
            for i in items:
                if i.kind == "expr" and i.node is not None and not i.tainted:
                    i.tainted = bool(m.eval(i.node))
            new_items, params = parameterise(items, "java", "?")
            new_query = render(new_items, "java", "?", "concat", '"')
        except Unsupported as why:
            stuck.append(f"line {line}: CWE-89 not rewritten automatically: {why}")
            continue
        helper = HELPER_FOR[nm]
        need.add(helper)
        plist = "".join(", " + p for p in params)
        if target is q:
            edits.append((call.start_byte, call.end_byte, f"{helper}({_t(obj, src)}, {new_query}{plist})"))
        else:
            edits.append((target.start_byte, target.end_byte, new_query))
            edits.append((call.start_byte, call.end_byte, f"{helper}({_t(obj, src)}, {_t(q, src)}{plist})"))
        applied.append(f"line {line}: CWE-89 query rewritten to bound parameters via {helper}()")
    if not edits:
        return text, applied, stuck
    out, pos = b"", 0
    for s, e, new in sorted(set(edits)):
        if s < pos:
            continue
        out += src[pos:s] + new.encode()
        pos = e
    out += src[pos:]
    new_text = out.decode("utf-8", "replace")
    new_text = _add_helpers(new_text, need)
    return new_text, applied, stuck


def _add_helpers(text: str, need: set[str]) -> str:
    root = parse(text).root_node
    src = text.encode("utf-8", "replace")
    top = next((c for c in root.children if c.type in ("class_declaration", "enum_declaration", "record_declaration")), None)
    if top is None:
        return text
    body = top.child_by_field_name("body")
    close = body.end_byte - 1 if body is not None else None
    if close is None:
        return text
    add = "".join(HELPERS[h] for h in sorted(need) if f" {h}(java.sql.Statement" not in text)
    return (src[:close].decode("utf-8", "replace").rstrip() + "\n" + add + src[close:].decode("utf-8", "replace"))


def fix_repo(repo: Path, findings: list) -> dict:
    changed, stuck = {}, {}
    for rel in sorted({f.file for f in findings if f.file.endswith(".java") and f.cwe == CWE}):
        p = Path(repo) / rel
        old = p.read_text(encoding="utf-8", errors="replace")
        new, applied, left = fix_file(old, rel)
        if new != old:
            p.write_text(new, encoding="utf-8")
            changed[rel] = applied
        if left:
            stuck[rel] = left
    return {"changed": changed, "stuck": stuck}
