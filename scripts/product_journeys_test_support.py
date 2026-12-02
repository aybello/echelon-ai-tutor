"""Test-only installed wire fixtures; subprocesses never inherit service settings."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def serializer_fixtures():
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Installed Node is required for real SuperJSON fixtures")
    with tempfile.TemporaryDirectory(prefix="audit-serializer-") as home:
        env = {key: os.environ[key] for key in ("PATH", "LANG", "LC_ALL", "SYSTEMROOT") if key in os.environ}
        env.update(HOME=home, TMPDIR=home, NODE_ENV="test", DEPLOYMENT_ENV="test",
                   DOTENV_CONFIG_PATH="/dev/null", PYTHONDONTWRITEBYTECODE="1", CI="1", NO_COLOR="1")
        result = subprocess.run([node, "--require", str(ROOT / "scripts/test-safety.cjs"),
            str(ROOT / "scripts/product-journeys.serializer.test.mjs"), "--fixtures"],
            cwd=ROOT, env=env, capture_output=True, text=True, check=True, timeout=15)
        return json.loads(result.stdout)
