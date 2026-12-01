"""Static deployment checks (run everywhere). Real Docker build/run happens in CI (.github/workflows/trading-ci.yml)."""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def cli_commands():
    src = (ROOT / "ats" / "cli.py").read_text()
    return set(re.findall(r'sp\.add_parser\("([a-z-]+)"', src))


def test_scripts_reference_existing_cli_commands():
    cmds = cli_commands()
    for f in (ROOT / "scripts").glob("*"):
        if f.suffix in (".sh", ".ps1"):
            for c in re.findall(r"ats\.cli[\"']?,?\s*[\"']?([a-z-]+)", f.read_text()):
                assert c in cmds, f"{f.name} calls unknown command {c}"
    for f in ("Dockerfile", "docker-compose.yml"):
        for c in re.findall(r'"ats\.cli",\s*"([a-z-]+)"', (ROOT / f).read_text()):
            assert c in cmds, f"{f} calls unknown command {c}"


def test_shell_scripts_have_valid_syntax():
    for f in (ROOT / "scripts").glob("*.sh"):
        assert subprocess.run(["bash", "-n", str(f)]).returncode == 0, f.name


def test_powershell_scripts_avoid_ps7_only_syntax():
    for f in (ROOT / "scripts").glob("*.ps1"):
        txt = f.read_text()
        assert not re.search(r"\)\s*\?\s*\"", txt), f"{f.name}: ternary operator not available in Windows PowerShell 5.1"
        assert "&&" not in txt and "||" not in txt, f"{f.name}: pipeline chain operators need PowerShell 7"


def test_dockerfile_copy_sources_exist_and_no_secrets_baked():
    df = (ROOT / "Dockerfile").read_text()
    for src in re.findall(r"^COPY (?:--chown=\S+ )?(\S+) ", df, re.M):
        assert (ROOT / src).exists(), src
    di = (ROOT / ".dockerignore").read_text()
    assert ".env" in di and "data" in di
    assert "USER ats" in df and "HEALTHCHECK" in df


@pytest.mark.skipif(shutil.which("docker") is None, reason="docker CLI not installed – NOT TESTED")
def test_compose_file_is_valid(tmp_path):
    env = ROOT / ".env"
    created = not env.exists()
    if created:
        shutil.copy(ROOT / ".env.example", env)
    try:
        r = subprocess.run(["docker", "compose", "config", "-q"], cwd=ROOT, capture_output=True, text=True)
        assert r.returncode == 0, r.stderr
    finally:
        if created:
            env.unlink()
