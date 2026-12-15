"""Rule repair for Python and JavaScript: the scanner must find nothing in the patched samples."""
import shutil
from pathlib import Path

import pytest

from graphpatch_v2 import polyfix
from graphpatch_v2.scanner import scan_repo

CWES = ["CWE-022", "CWE-078", "CWE-079", "CWE-094"]
SAMPLES = Path(__file__).resolve().parents[1] / "samples"


@pytest.mark.parametrize("folder", ["python-demo", "javascript-demo"])
def test_rule_fix_closes_every_path(tmp_path, folder):
    work = tmp_path / folder
    shutil.copytree(SAMPLES / folder, work)
    before = scan_repo(work, CWES)
    assert len(before) >= 4
    res = polyfix.fix_repo(work, before, CWES)
    assert res["changed"] and not res["stuck"]
    assert scan_repo(work, CWES) == []


def test_python_keeps_base_directory(tmp_path):
    work = tmp_path / "p"
    shutil.copytree(SAMPLES / "python-demo", work)
    polyfix.fix_repo(work, scan_repo(work, CWES), CWES)
    assert "os.path.join(UPLOADS, os.path.basename(name))" in (work / "app.py").read_text()
