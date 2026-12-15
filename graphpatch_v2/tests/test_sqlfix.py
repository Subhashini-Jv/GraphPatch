"""SQL injection (CWE-89) extension: detection and the parameterised-query rewrite (Python and JavaScript).

Not part of the paper's evaluation. The Python cases are checked by really running the patched code
against an in-memory SQLite database with an injection payload."""
import sqlite3

import pytest

from graphpatch_v2 import polyfix
from graphpatch_v2.polyglot import find_paths

PY_HEAD = "import sqlite3\n\n\n"
PAYLOAD = "x' OR '1'='1"


def _fix(text, lang, name):
    new, applied, stuck = polyfix.fix_file(text, name, lang, ["CWE-089"])
    return new, applied, stuck


def _run(code, fn, arg):
    ns = {}
    exec(compile(code, "<patched>", "exec"), ns)
    db = sqlite3.connect(":memory:")
    db.execute("create table t (id integer, name text)")
    db.executemany("insert into t values (?, ?)", [(1, "alice"), (2, "bob")])
    return ns[fn](db.cursor(), arg)


PY_FIXABLE = {
    "concat_quoted": 'def f(cur, name):\n    cur.execute("SELECT id FROM t WHERE name = \'" + name + "\'")\n    return cur.fetchall()\n',
    "fstring_quoted": 'def f(cur, name):\n    cur.execute(f"SELECT id FROM t WHERE name = \'{name}\'")\n    return cur.fetchall()\n',
    "percent_format": 'def f(cur, name):\n    cur.execute("SELECT id FROM t WHERE name = \'%s\'" % name)\n    return cur.fetchall()\n',
    "str_format": 'def f(cur, name):\n    cur.execute("SELECT id FROM t WHERE name = \'{}\'".format(name))\n    return cur.fetchall()\n',
    "via_variable": 'def f(cur, name):\n    q = "SELECT id FROM t WHERE name = \'" + name + "\'"\n    cur.execute(q)\n    return cur.fetchall()\n',
    "like_wildcards": 'def f(cur, name):\n    cur.execute("SELECT id FROM t WHERE name LIKE \'%" + name + "%\'")\n    return cur.fetchall()\n',
}


@pytest.mark.parametrize("case", sorted(PY_FIXABLE))
def test_python_fix_is_clean_and_blocks_the_payload(case):
    code = PY_HEAD + PY_FIXABLE[case]
    assert find_paths_text(code, "python"), "the scanner must flag the vulnerable query"
    # the payload really injects before the fix (LIKE-patterns need a different payload)
    bad = PAYLOAD if case != "like_wildcards" else "%' OR '1'='1' --"
    assert len(_run(code, "f", bad)) >= 1
    new, applied, stuck = _fix(code, "python", "app.py")
    assert applied and not stuck, stuck
    assert not find_paths_text(new, "python"), "the scanner must find nothing in the patched code"
    assert _run(new, "f", bad) == []                       # the payload is now just a string
    legit = {"like_wildcards": "ali", "concat_quoted": "alice"}.get(case, "alice")
    assert len(_run(new, "f", legit)) == 1                 # a normal value still works


def test_python_numeric_value_keeps_type():
    code = PY_HEAD + 'def f(cur, uid):\n    cur.execute(f"SELECT name FROM t WHERE id = {uid}")\n    return cur.fetchall()\n'
    new, applied, stuck = _fix(code, "python", "app.py")
    assert not stuck and "id = ?" in new and "(uid,)" in new
    assert _run(new, "f", 1) == [("alice",)]
    assert _run(new, "f", "1 OR 1=1") == []


def test_python_psycopg_style_uses_percent_s():
    code = "import psycopg2\n\n\ndef f(cur, name):\n    cur.execute(\"SELECT * FROM t WHERE n = '\" + name + \"'\")\n"
    new, _, stuck = _fix(code, "python", "a.py")
    assert not stuck and 'WHERE n = %s", (name,)' in new


@pytest.mark.parametrize("body, why", [
    ("import sqlite3\n\n\ndef f(cur, table):\n    cur.execute(f\"SELECT * FROM {table}\")\n", "table"),
    ("def f(cur, name):\n    cur.execute(\"SELECT * FROM t WHERE n = '\" + name + \"'\")\n", "database library"),
    ("import sqlite3\n\n\ndef f(cur, name):\n    q = 'SELECT * FROM t WHERE 1=1'\n    q += ' AND n = ' + name\n    cur.execute(q)\n", "+="),
    ("import sqlite3\n\n\ndef f(cur, col):\n    cur.execute(f\"SELECT * FROM t ORDER BY {col}\")\n", "table or column"),
])
def test_python_is_honest_when_it_cannot_fix(body, why):
    new, applied, stuck = _fix(body, "python", "a.py")
    assert new == body and not applied
    assert stuck and "CWE-89" in stuck[0]


def test_python_parameterised_query_is_not_a_finding():
    code = PY_HEAD + 'def f(cur, name):\n    cur.execute("SELECT id FROM t WHERE name = ?", (name,))\n'
    assert not find_paths_text(code, "python")


def find_paths_text(code, lang, tmp=[None]):
    import tempfile
    from pathlib import Path
    d = Path(tempfile.mkdtemp())
    ext = ".py" if lang == "python" else ".js"
    (d / f"x{ext}").write_text(code)
    return find_paths(d, [f"x{ext}"], ["CWE-089"], lang)


JS_HEAD = "const sqlite3 = require('sqlite3');\nconst db = new sqlite3.Database(':memory:');\n"


def test_js_template_and_concat_and_variable():
    code = JS_HEAD + (
        "function a(name, cb) { db.get(`SELECT * FROM t WHERE n = '${name}'`, cb); }\n"
        "function b(name, cb) { db.all(\"SELECT * FROM t WHERE n = '\" + name + \"'\", cb); }\n"
        "function c(id, cb) { const sql = 'SELECT * FROM t WHERE id = ' + id; db.get(sql, cb); }\n")
    assert len(find_paths_text(code, "javascript")) == 3
    new, applied, stuck = _fix(code, "javascript", "x.js")
    assert not stuck and len(applied) == 3
    assert "WHERE n = ?`, [name], cb" in new
    assert 'WHERE n = ?", [name], cb' in new
    assert 'WHERE id = ?"' in new and "db.get(sql, [id], cb)" in new
    assert not find_paths_text(new, "javascript")


def test_js_pg_uses_numbered_placeholders():
    code = "const { Client } = require('pg');\nconst client = new Client();\nfunction f(a, b) {\n  return client.query(`SELECT * FROM t WHERE a = '${a}' AND b = ${b}`);\n}\n"
    new, _, stuck = _fix(code, "javascript", "x.js")
    assert not stuck and "a = $1 AND b = $2`, [a, b]" in new


def test_js_exec_without_params_is_not_rewritten():
    code = JS_HEAD + "function f(n) { db.exec(`DELETE FROM t WHERE n = '${n}'`); }\n"
    new, applied, stuck = _fix(code, "javascript", "x.js")
    assert new == code and stuck and "CWE-89" in stuck[0]


def test_js_bare_exec_is_not_sql():
    code = "const { exec } = require('child_process');\nfunction f(h) { exec(`ping ${h}`); }\n"
    assert not find_paths_text(code, "javascript")


# ------------------------------------------------------------------ Java (extension: sqli_java.py)
import shutil
import subprocess
from pathlib import Path

from graphpatch_v2 import sqli_java
from graphpatch_v2.scanner import scan_repo

SAMPLES = Path(__file__).resolve().parents[1] / "samples"


def test_java_sample_is_found_fixed_and_clean(tmp_path):
    work = tmp_path / "j"
    shutil.copytree(SAMPLES / "java-demo", work)
    before = [f for f in scan_repo(work, ["CWE-089"])]
    assert len(before) == 2 and all(f.cwe == "CWE-089" for f in before)
    assert before[0].steps[0].startswith("untrusted input")
    res = sqli_java.fix_repo(work, before)
    assert res["changed"] and not res["stuck"]
    assert scan_repo(work, ["CWE-089"]) == []
    text = (work / "UserRepository.java").read_text()
    assert 'WHERE name = ?", name)' in text and '"%" + term + "%")' in text
    assert sqli_java.parses(text)


@pytest.mark.skipif(shutil.which("javac") is None, reason="needs a JDK")
def test_java_patched_code_compiles(tmp_path):
    work = tmp_path / "j"
    shutil.copytree(SAMPLES / "java-demo", work)
    sqli_java.fix_repo(work, scan_repo(work, ["CWE-089"]))
    stub = tmp_path / "stub" / "javax" / "servlet" / "http"
    stub.mkdir(parents=True)
    (stub / "HttpServletRequest.java").write_text(
        "package javax.servlet.http;\npublic interface HttpServletRequest { String getParameter(String n); }\n")
    out = tmp_path / "out"
    out.mkdir()
    r = subprocess.run(["javac", "-d", str(out), str(stub / "HttpServletRequest.java"), str(work / "UserRepository.java")],
                       capture_output=True, text=True)
    assert r.returncode == 0, r.stderr


def test_java_is_honest_about_what_it_cannot_rewrite(tmp_path):
    src = (
        "package d;\nimport java.sql.*;\nimport javax.servlet.http.HttpServletRequest;\n"
        "public class A {\n"
        "  ResultSet a(HttpServletRequest r, Statement s) throws SQLException {\n"
        "    String t = r.getParameter(\"t\");\n"
        "    return s.executeQuery(\"SELECT * FROM \" + t);\n  }\n"
        "  ResultSet b(HttpServletRequest r, Connection c) throws SQLException {\n"
        "    String n = r.getParameter(\"n\");\n"
        "    return c.prepareStatement(\"SELECT * FROM u WHERE n = '\" + n + \"'\").executeQuery();\n  }\n"
        "  ResultSet c(HttpServletRequest r, Statement s) throws SQLException {\n"
        "    StringBuilder sb = new StringBuilder(\"SELECT * FROM u WHERE n = '\");\n"
        "    sb.append(r.getParameter(\"n\")).append(\"'\");\n"
        "    return s.executeQuery(sb.toString());\n  }\n}\n")
    (tmp_path / "A.java").write_text(src)
    found = scan_repo(tmp_path, ["CWE-089"])
    assert len(found) == 3
    new, applied, stuck = sqli_java.fix_file(src, "A.java")
    assert new == src and not applied and len(stuck) == 3


def test_java_parameterised_and_constant_queries_are_clean(tmp_path):
    (tmp_path / "B.java").write_text(
        "package d;\nimport java.sql.*;\nimport javax.servlet.http.HttpServletRequest;\n"
        "public class B {\n  ResultSet a(HttpServletRequest r, Connection c) throws SQLException {\n"
        "    PreparedStatement p = c.prepareStatement(\"SELECT * FROM u WHERE n = ?\");\n"
        "    p.setString(1, r.getParameter(\"n\"));\n    return p.executeQuery();\n  }\n"
        "  ResultSet b(HttpServletRequest r, Statement s) throws SQLException {\n"
        "    int id = Integer.parseInt(r.getParameter(\"id\"));\n"
        "    return s.executeQuery(\"SELECT * FROM u WHERE id = \" + id);\n  }\n}\n")
    assert scan_repo(tmp_path, ["CWE-089"]) == []
