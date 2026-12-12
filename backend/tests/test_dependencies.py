"""The two dependency lists must match.

Vercel installs the backend from ``pyproject.toml``; developers and CI use
``requirements.txt``. A package in only one of them works locally and is
missing in production.
"""

import tomllib
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent


def test_pyproject_and_requirements_list_the_same_packages():
    project = tomllib.loads((BACKEND / "pyproject.toml").read_text(encoding="utf-8"))
    lines = (BACKEND / "requirements.txt").read_text(encoding="utf-8").splitlines()
    required = {line.split("#")[0].strip() for line in lines} - {""}
    assert set(project["project"]["dependencies"]) == required
