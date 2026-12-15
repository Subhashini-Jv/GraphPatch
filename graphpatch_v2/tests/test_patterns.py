"""Extension checks (not in the paper): weak hash, insecure random, TLS off, hard-coded secret, open redirect."""
import hashlib
import shutil
import subprocess
import tempfile
from pathlib import Path

import pytest

from graphpatch_v2 import patterns, polyfix
from graphpatch_v2.scanner import scan_repo

ALL = ["CWE-328", "CWE-338", "CWE-295", "CWE-798", "CWE-601"]


def _scan_text(code, ext, cwes=ALL):
    d = Path(tempfile.mkdtemp())
    (d / f"x{ext}").write_text(code)
    return scan_repo(d, cwes), d


def _fix_all(code, ext):
    found, d = _scan_text(code, ext)
    assert found, "the scanner must flag the code"
    res = polyfix.fix_repo(d, found, ALL) if ext != ".java" else patterns.fix_repo(d, found, ALL)
    new = (d / f"x{ext}").read_text()
    return found, new, scan_repo(d, ALL), res


PY = {
    "md5": ("import hashlib\n\ndef h(p):\n    return hashlib.md5(p.encode()).hexdigest()\n", "hashlib.sha256(", "CWE-328"),
    "sha1_from_import": ("from hashlib import sha1\n\ndef h(p):\n    return sha1(p.encode()).hexdigest()\n", "hashlib.sha256(", "CWE-328"),
    "hashlib_new": ("import hashlib\n\ndef h(p):\n    return hashlib.new('md5', p).hexdigest()\n", "hashlib.new('sha256'", "CWE-328"),
    "random_token": ("import random\n\ndef make_token():\n    return random.randint(0, 999999)\n", "secrets.SystemRandom().randint(", "CWE-338"),
    "random_assign": ("import random\n\nreset_code = random.choice('abcdef')\n", "secrets.SystemRandom().choice(", "CWE-338"),
    "verify_false": ("import requests\n\ndef g(u):\n    return requests.get(u, verify=False)\n", "verify=True", "CWE-295"),
    "cert_none": ("import ssl\n\nctx = ssl.create_default_context()\nctx.check_hostname = False\nctx.verify_mode = ssl.CERT_NONE\n", "ssl.CERT_REQUIRED", "CWE-295"),
    "secret_literal": ("SECRET_KEY = 'dev-secret-123'\n", 'SECRET_KEY = os.environ["SECRET_KEY"]', "CWE-798"),
    "secret_kwarg": ("import pymysql\n\ndef c():\n    return pymysql.connect(host='h', password='hunter2')\n", 'password=os.environ["PASSWORD"]', "CWE-798"),
    "open_redirect": ("from flask import redirect, request\n\ndef go():\n    return redirect(request.args.get('next'))\n", "safe_redirect_target(request.args.get('next'))", "CWE-601"),
}


@pytest.mark.parametrize("case", sorted(PY))
def test_python_pattern_found_fixed_and_clean(case):
    code, expect, cwe = PY[case]
    found, new, after, res = _fix_all(code, ".py")
    assert cwe in {f.cwe for f in found}
    assert expect in new, new
    assert after == [], [(f.cwe, f.line) for f in after]
    compile(new, "x.py", "exec")                      # still valid Python


def test_python_fixed_code_really_runs():
    code = ("import hashlib, random\n\ndef h(p):\n    return hashlib.md5(p.encode()).hexdigest()\n\n"
            "def make_token():\n    return random.randint(0, 9)\n")
    _, new, _, _ = _fix_all(code, ".py")
    ns = {}
    exec(compile(new, "x.py", "exec"), ns)
    assert ns["h"]("a") == hashlib.sha256(b"a").hexdigest() and 0 <= ns["make_token"]() <= 9


def test_python_redirect_helper_only_allows_relative_paths():
    code = "from flask import redirect, request\n\ndef go():\n    return redirect(request.args.get('next'))\n"
    _, new, _, _ = _fix_all(code, ".py")
    ns = {}
    exec(compile(new.replace("from flask import redirect, request", "redirect = lambda u: u\nclass R: args = {}\nrequest = R()"), "x", "exec"), ns)
    f = ns["safe_redirect_target"]
    assert f("/home") == "/home" and f("https://evil.example") == "/" and f("//evil.example") == "/" and f("/\\evil") == "/"


@pytest.mark.parametrize("code", [
    "import random\n\ndef pick_color():\n    return random.choice(['red', 'blue'])\n",      # not a secret
    "import hashlib\n\ndef h(p):\n    return hashlib.sha256(p).hexdigest()\n",
    "import requests\n\nrequests.get('https://x', verify=True)\n",
    "import os\n\nPASSWORD = os.environ['PASSWORD']\n",
    "token_type = 'Bearer'\npassword_prompt = 'Enter your password'\nAPI_KEY = ''\nsecret = '<your secret>'\n",
    "from flask import redirect, url_for\n\ndef go():\n    return redirect(url_for('home'))\n",
])
def test_python_no_false_alarms(code):
    found, _ = _scan_text(code, ".py")
    assert found == []


JS = {
    "createHash": ("const crypto = require('crypto');\nfunction h(p) { return crypto.createHash('md5').update(p).digest('hex'); }\n", "createHash('sha256')", "CWE-328"),
    "math_random": ("function makeToken() { return Math.random().toString(36); }\n", "crypto.randomBytes(4)", "CWE-338"),
    "reject_unauthorized": ("const https = require('https');\nconst agent = new https.Agent({ rejectUnauthorized: false });\n", "rejectUnauthorized: true", "CWE-295"),
    "tls_env": ("process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';\n", "NODE_TLS_REJECT_UNAUTHORIZED = '1'", "CWE-295"),
    "secret_const": ("const apiKey = 'sk_live_abcdef123456';\n", "const apiKey = process.env.API_KEY;", "CWE-798"),
    "secret_prop": ("const cfg = { password: 'hunter2', host: 'h' };\n", "password: process.env.PASSWORD", "CWE-798"),
    "open_redirect": ("const express = require('express');\nconst app = express();\napp.get('/go', (req, res) => { res.redirect(req.query.next); });\n", "res.redirect(safeRedirectTarget(req.query.next))", "CWE-601"),
}


@pytest.mark.parametrize("case", sorted(JS))
def test_javascript_pattern_found_fixed_and_clean(case):
    code, expect, cwe = JS[case]
    found, new, after, res = _fix_all(code, ".js")
    assert cwe in {f.cwe for f in found}
    assert expect in new, new
    assert after == [], [(f.cwe, f.line) for f in after]


def test_javascript_crypto_is_required_when_missing():
    _, new, _, _ = _fix_all("function makeToken() { return Math.random().toString(36); }\n", ".js")
    assert "const crypto = require('crypto');" in new


JAVA = {
    "md5": ('import java.security.MessageDigest;\npublic class A {\n  byte[] h(byte[] p) throws Exception {\n    return MessageDigest.getInstance("MD5").digest(p);\n  }\n}\n',
            'getInstance("SHA-256")', "CWE-328"),
    "random_token": ("import java.util.Random;\npublic class A {\n  String makeToken() {\n    Random r = new Random();\n    return Long.toString(r.nextLong());\n  }\n}\n",
                     "new java.security.SecureRandom()", "CWE-338"),
    "secret": ('public class A {\n  private static final String DB_PASSWORD = "hunter2";\n}\n', 'System.getenv("DB_PASSWORD")', "CWE-798"),
}


@pytest.mark.parametrize("case", sorted(JAVA))
def test_java_pattern_found_fixed_and_clean(case):
    code, expect, cwe = JAVA[case]
    found, new, after, res = _fix_all(code, ".java")
    assert cwe in {f.cwe for f in found}
    assert expect in new and after == []
    from graphpatch_v2 import sqli_java
    assert sqli_java.parses(new)


@pytest.mark.skipif(shutil.which("javac") is None, reason="needs a JDK")
def test_java_patched_code_compiles(tmp_path):
    code = ("import java.security.MessageDigest;\nimport java.util.Random;\n\npublic class A {\n"
            '  private static final String DB_PASSWORD = "hunter2";\n'
            '  byte[] h(byte[] p) throws Exception { return MessageDigest.getInstance("MD5").digest(p); }\n'
            "  String makeToken() { Random r = new Random(); return Long.toString(r.nextLong()); }\n}\n")
    found, d = _scan_text(code, ".java")
    patterns.fix_repo(d, found, ALL)
    (d / "A.java").write_text((d / "x.java").read_text())
    r = subprocess.run(["javac", "-d", str(tmp_path), str(d / "A.java")], capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
