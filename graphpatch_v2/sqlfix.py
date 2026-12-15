"""Rule-based repair for SQL injection (CWE-89) in Python and JavaScript.

EXTENSION: the paper evaluates path-traversal repair on Java only. This module is not part of that
evaluation; it is a deterministic, no-model repair that turns a query built from text into a
parameterised query, the standard fix:

    cursor.execute("SELECT * FROM users WHERE name = '" + name + "'")
 -> cursor.execute("SELECT * FROM users WHERE name = ?", (name,))

It only edits a query when it can prove the tainted value sits in a *value* position (after =, <, >, LIKE,
IN (, VALUES (, LIMIT ...), because identifiers (table and column names) cannot be bound as parameters.
It also needs to know the placeholder style of the database driver (sqlite3 and mysql use different ones),
read from the imports. When it cannot tell, it leaves the code alone and reports the path as not fixed.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from .polyglot import _t


class Unsupported(Exception):
    """The rules cannot rewrite this query safely; the message says why."""


@dataclass
class Item:
    kind: str                 # "lit" or "expr"
    text: str                 # raw source text (lit: content between quotes; expr: the expression)
    tainted: bool = False
    fmt: bool = False         # the expression came from an f-string / template literal
    node: object = None


VALUE_END = re.compile(r"(?is)(?:[=<>(,+\-*/]|\b(?:like|ilike|in|limit|offset|between|and|or|not|values|then|else|when|is|any|all)\b)\s*$")
IDENT_WORD = re.compile(r"(?is)\b(?:from|join|into|update|table|by|as|select|distinct|having|group|order)\s*$")


# ------------------------------------------------------------------ driver detection
def placeholder_style(text: str, language: str) -> str | None:
    """'?', '%s' or '$n', from the database library the file imports; None when it cannot be told."""
    found = set()
    if language == "python":
        if re.search(r"(?m)^\s*(import|from)\s+(sqlite3|pyodbc|mariadb)\b", text):
            found.add("?")
        if re.search(r"(?m)^\s*(import|from)\s+(psycopg2|psycopg|pymysql|MySQLdb|mysql|pg8000|django)\b", text):
            found.add("%s")
    else:
        if re.search(r"""require\(\s*['"](sqlite3|better-sqlite3|mysql|mysql2|knex)(/promise)?['"]\s*\)|from\s+['"](sqlite3|better-sqlite3|mysql2?|knex)(/promise)?['"]""", text):
            found.add("?")
        if re.search(r"""require\(\s*['"]pg['"]\s*\)|from\s+['"]pg['"]""", text):
            found.add("$n")
    return found.pop() if len(found) == 1 else None


# ------------------------------------------------------------------ turning a query expression into items
def _py_string(node, src: bytes):
    """(prefix, delimiter, items) of a Python string literal; items split at {interpolations}."""
    kids = node.children
    start = next((c for c in kids if c.type == "string_start"), None)
    end = next((c for c in reversed(kids) if c.type == "string_end"), None)
    if start is None or end is None:
        raise Unsupported("unrecognised string literal")
    head = _t(start, src)
    m = re.match(r"([A-Za-z]*)(.*)$", head, re.S)
    prefix, delim = m.group(1), m.group(2)
    if "b" in prefix.lower():
        raise Unsupported("bytes query")
    items, pos = [], start.end_byte
    for c in kids:
        if c.type == "interpolation":
            items.append(Item("lit", src[pos:c.start_byte].decode("utf-8", "replace")))
            extra = [k for k in c.named_children if k.type in ("format_specifier", "type_conversion")]
            expr = c.child_by_field_name("expression")
            if extra or expr is None:
                raise Unsupported("f-string with a format spec or conversion")
            items.append(Item("expr", _t(expr, src), fmt=True, node=expr))
            pos = c.end_byte
    items.append(Item("lit", src[pos:end.start_byte].decode("utf-8", "replace")))
    return prefix, delim, items


def _js_string(node, src: bytes):
    t = node.type
    if t == "string":
        raw = _t(node, src)
        return raw[0], [Item("lit", raw[1:-1])]
    items, pos = [], node.start_byte + 1
    for c in node.children:
        if c.type == "template_substitution":
            items.append(Item("lit", src[pos:c.start_byte].decode("utf-8", "replace")))
            inner = c.named_children[0] if c.named_children else None
            if inner is None:
                raise Unsupported("empty template substitution")
            items.append(Item("expr", _t(inner, src), fmt=True, node=inner))
            pos = c.end_byte
    items.append(Item("lit", src[pos:node.end_byte - 1].decode("utf-8", "replace")))
    return "`", items


def _flatten(node, src, language, an, line) -> tuple[list[Item], str]:
    """Items of a query expression and its form: 'fstring' | 'template' | 'concat' | 'format' | 'plain'."""
    t = node.type
    if language == "python":
        if t == "parenthesized_expression" and node.named_children:
            return _flatten(node.named_children[0], src, language, an, line)
        if t == "string":
            prefix, delim, items = _py_string(node, src)
            if "f" in prefix.lower():
                return items, "fstring"
            return items, "plain"
        if t == "binary_operator":
            op = node.child_by_field_name("operator")
            opt = _t(op, src) if op is not None else ""
            left, right = node.child_by_field_name("left"), node.child_by_field_name("right")
            if opt == "+":
                li, _ = _flatten(left, src, language, an, line)
                ri, _ = _flatten(right, src, language, an, line)
                return li + ri, "concat"
            if opt == "%" and left.type == "string":
                _, _, items = _py_string(left, src)
                if len(items) != 1:
                    raise Unsupported("% format on an f-string")
                args = []
                if right.type == "tuple":
                    args = [a for a in right.named_children]
                elif right.type == "parenthesized_expression" and right.named_children:
                    args = [right.named_children[0]]
                elif right.type == "dictionary":
                    raise Unsupported("named % formatting")
                else:
                    args = [right]
                return _percent_items(items[0].text, args, src, an, line), "format"
        if t == "call":
            fn = node.child_by_field_name("function")
            if fn is not None and fn.type == "attribute" and _t(fn, src).endswith(".format"):
                obj = fn.child_by_field_name("object")
                if obj is not None and obj.type == "string":
                    _, _, items = _py_string(obj, src)
                    args = node.child_by_field_name("arguments")
                    plain = [a for a in (args.named_children if args is not None else [])]
                    if any(a.type in ("keyword_argument", "list_splat", "dictionary_splat") for a in plain):
                        raise Unsupported("named str.format fields")
                    return _brace_items(items[0].text, plain, src, an, line), "format"
    else:
        if t == "parenthesized_expression" and node.named_children:
            return _flatten(node.named_children[0], src, language, an, line)
        if t == "template_string":
            _, items = _js_string(node, src)
            return items, "template"
        if t == "string":
            _, items = _js_string(node, src)
            return items, "plain"
        if t == "binary_expression":
            op = node.child_by_field_name("operator")
            if op is not None and _t(op, src) == "+":
                li, _ = _flatten(node.child_by_field_name("left"), src, language, an, line)
                ri, _ = _flatten(node.child_by_field_name("right"), src, language, an, line)
                return li + ri, "concat"
    return [Item("expr", _t(node, src), tainted=bool(an.eval(node, line)), node=node)], "plain"


def _percent_items(fmt: str, args, src, an, line) -> list[Item]:
    parts = re.split(r"(%%|%[sdif])", fmt)
    items, i = [], 0
    for p in parts:
        if p == "%%":
            items.append(Item("lit", "%"))
        elif re.fullmatch(r"%[sdif]", p):
            if i >= len(args):
                raise Unsupported("fewer arguments than % fields")
            items.append(Item("expr", _t(args[i], src), tainted=True, node=args[i]))
            i += 1
        else:
            items.append(Item("lit", p))
    if i != len(args):
        raise Unsupported("more arguments than % fields")
    return items


def _brace_items(fmt: str, args, src, an, line) -> list[Item]:
    parts = re.split(r"(\{\{|\}\}|\{\d*\})", fmt)
    items, auto = [], 0
    for p in parts:
        if p in ("{{", "}}"):
            items.append(Item("lit", p[0]))
        elif re.fullmatch(r"\{\d*\}", p):
            idx = int(p[1:-1]) if p[1:-1] else auto
            auto += 0 if p[1:-1] else 1
            if idx >= len(args):
                raise Unsupported("fewer arguments than {} fields")
            items.append(Item("expr", _t(args[idx], src), tainted=True, node=args[idx]))
        else:
            items.append(Item("lit", p))
    return items


# ------------------------------------------------------------------ parameterising
def _merge(items: list[Item]) -> list[Item]:
    out: list[Item] = []
    for it in items:
        if out and it.kind == "lit" and out[-1].kind == "lit":
            out[-1] = Item("lit", out[-1].text + it.text)
        else:
            out.append(it)
    return out


def _param_value(it: Item, language: str, pre: bool, post: bool) -> str:
    text = it.text
    m = re.fullmatch(r"(?:str|String)\(\s*(.+?)\s*\)", text, re.S)
    if m:
        text = m.group(1)
    if not (pre or post):
        return text
    py = language == "python"
    wrap = f"str({text})" if py else text
    return " + ".join(([f'"%"'] if pre else []) + [wrap] + ([f'"%"'] if post else []))


def parameterise(items: list[Item], language: str, style: str) -> tuple[list[Item], list[str]]:
    """Replace every tainted value with a placeholder. Returns (items, parameter expressions)."""
    items = _merge(items)
    if not any(i.kind == "expr" and i.tainted for i in items):
        raise Unsupported("the tainted value is not part of the query text")
    out: list[Item] = []
    params: list[str] = []
    i = 0
    while i < len(items):
        it = items[i]
        if it.kind == "lit" or not it.tainted:
            out.append(it)
            i += 1
            continue
        prev = out[-1].text if out and out[-1].kind == "lit" else None
        nxt = "" if i + 1 == len(items) else (items[i + 1].text if items[i + 1].kind == "lit" else None)
        if prev is None or nxt is None:
            raise Unsupported("the value touches another expression, so its position in the SQL is unclear")
        m = re.search(r"""(['"])(%?)$""", prev)
        pre = post = False
        if m:
            q = m.group(1)
            m2 = re.match(r"(%?)" + re.escape(q), nxt)
            if not m2:
                raise Unsupported("a quote opens before the value but does not close right after it")
            pre, post = bool(m.group(2)), bool(m2.group(1))
            head, tail = prev[:m.start()], nxt[m2.end():]
        else:
            head, tail = prev, nxt
        if IDENT_WORD.search(head) or not VALUE_END.search(head):
            raise Unsupported("the value is in a table or column position, which cannot be a parameter")
        n = len(params) + 1
        params.append(_param_value(it, language, pre, post))
        out[-1] = Item("lit", head + "\x00" + {"?": "?", "%s": "%s", "$n": f"${n}"}[style] + "\x01")
        if i + 1 < len(items):
            items[i + 1] = Item("lit", tail)
        elif tail:
            out.append(Item("lit", tail))
        i += 1
    return _merge(out), params


# ------------------------------------------------------------------ rendering
def _dq(content: str) -> str:
    """Content of a string, escaped for a double-quoted literal (a bare quote can only come from a '...' source)."""
    return re.sub(r'(?<!\\)"', r'\\"', content)


def _finish(text: str, style: str) -> str:
    """Double a literal % (psycopg and mysql drivers treat % as a marker once parameters are passed); placeholders
    were written between \x00 and \x01 so they are left alone."""
    parts = re.split(r"(\x00[^\x01]*\x01)", text)
    return "".join(p[1:-1] if p.startswith("\x00") else (p.replace("%", "%%") if style == "%s" else p) for p in parts)


def render(items: list[Item], language: str, style: str, form: str, delim: str, prefix: str = "") -> str:
    kept = [i for i in items if i.kind == "expr"]
    items = [Item("lit", _finish(i.text, style)) if i.kind == "lit" else i for i in items]
    if language == "python" and form == "fstring":
        body = "".join(i.text if i.kind == "lit" else "{" + i.text + "}" for i in items)
        p = prefix if kept else prefix.replace("f", "").replace("F", "")
        if not kept:
            body = body.replace("{{", "{").replace("}}", "}")
        return f"{p}{delim}{body}{delim}"
    if language == "javascript" and form == "template":
        return "`" + "".join(i.text if i.kind == "lit" else "${" + i.text + "}" for i in items) + "`"
    # concatenation (also "format" and "plain")
    parts = []
    for i in items:
        if i.kind == "lit":
            if i.text == "" and len(items) > 1:
                continue
            if "\n" in i.text:
                raise Unsupported("a multi-line literal inside a concatenation")
            parts.append('"' + _dq(i.text) + '"')
        else:
            parts.append(f"str({i.text})" if language == "python" and i.fmt else i.text)
    return " + ".join(parts) if parts else '""'


# ------------------------------------------------------------------ the entry point
FIXABLE = {"python": {"execute", "raw"}, "javascript": {"query", "execute", "run", "all", "get", "each", "raw"}}


@dataclass
class SqlEdit:
    start: int
    end: int
    text: str


def _find_definition(an, name: str, line: int, language: str):
    """The last plain assignment of `name` before `line` in this function: its right-hand side node."""
    best = None
    for n in an.nodes():
        if n.type in ("assignment", "variable_declarator", "assignment_expression", "augmented_assignment",
                      "augmented_assignment_expression"):
            left = n.child_by_field_name("left") or n.child_by_field_name("name")
            if left is None or _t(left, an.src) != name or n.start_point[0] + 1 > line:
                continue
            if n.type.startswith("augmented"):
                raise Unsupported(f"`{name}` is built up with +=")
            right = n.child_by_field_name("right") or n.child_by_field_name("value")
            if right is not None:
                best = right
    return best


def fix_sql(an, call, language: str, text: str) -> list[SqlEdit]:
    """Edits that parameterise the query of the sink `call`, or raises Unsupported."""
    src = an.src
    fn = call.child_by_field_name("function")
    callee = _t(fn, src) if fn is not None else ""
    name = callee.rsplit(".", 1)[-1]
    if name not in FIXABLE[language]:
        raise Unsupported(f"`{name}` takes no bound parameters in this form")
    args = call.child_by_field_name("arguments")
    plain = [a for a in (args.named_children if args is not None else []) if a.type != "comment"]
    if not plain:
        raise Unsupported("no query argument")
    q = plain[0]
    style = placeholder_style(text, language)
    if style is None:
        raise Unsupported("cannot tell which database library is used, so the placeholder style is unknown")
    if language == "python" and len(plain) > 1:
        raise Unsupported("the call already passes parameters")
    if language == "javascript" and len(plain) > 1 and plain[1].type == "array":
        raise Unsupported("the call already passes parameters")
    if language == "python" and name == "raw" and style != "%s":
        raise Unsupported("raw() parameters use %s")
    line = call.start_point[0] + 1
    target = q
    if q.type == "identifier":
        defn = _find_definition(an, _t(q, src), line, language)
        if defn is None:
            raise Unsupported("the query variable is not assigned in this function")
        target = defn
    items, form = _flatten(target, src, language, an, line)
    for it in items:
        if it.kind == "expr" and it.node is not None and not it.tainted:
            it.tainted = bool(an.eval(it.node, line))
    # a query that is a bare variable or call is not text we can rewrite
    if form == "plain" and all(i.kind == "expr" for i in items):
        raise Unsupported("the query is built elsewhere")
    delim, prefix = '"', ""
    if form in ("fstring", "plain") and target.type == "string" and language == "python":
        pre, dl, _ = _py_string(target, src)
        prefix, delim = pre, dl
    new_items, params = parameterise(items, language, style)
    try:
        new_query = render(new_items, language, style, form, delim, prefix)
    except Unsupported:
        raise
    plist = ("(" + ", ".join(params) + ("," if len(params) == 1 else "") + ")") if language == "python" else "[" + ", ".join(params) + "]"
    edits = []
    if target is q:
        edits.append(SqlEdit(q.start_byte, q.end_byte, f"{new_query}, {plist}"))
    else:
        edits.append(SqlEdit(target.start_byte, target.end_byte, new_query))
        edits.append(SqlEdit(q.end_byte, q.end_byte, f", {plist}"))
    return edits
