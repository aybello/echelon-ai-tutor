"""Run with python3 -I -B scripts/auditWastewaterMockCoverage.test.py."""
from importlib.util import module_from_spec, spec_from_file_location
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


SOURCE = Path(__file__).with_name("auditWastewaterMockCoverage.py")
spec = spec_from_file_location("coverage_gate", SOURCE)
gate = module_from_spec(spec)
spec.loader.exec_module(gate)


class SnapshotLaunch(unittest.TestCase):
    def test_preloads_safety_under_private_runner_and_cleans_up_on_failure(self):
        repo = Path("/home/ubuntu/echelon-ai-tutor")
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            snapshot, output = root / "fixture.json", root / "output.json"
            snapshot.write_text("{}")
            receipt = root / f"echelon-wastewater-mock-coverage-{os.getuid()}.json"

            def inspect(command, cwd):
                self.assertEqual(cwd, repo)
                self.assertEqual(receipt.stat().st_mode & 0o777, 0o600)
                self.assertEqual(json.loads(receipt.read_text()), {"input": str(snapshot), "output": str(output)})
                self.assertEqual(command[:10], [
                    "python3", "/home/ubuntu/pr-review/run_audit_safe.py", "--cwd", str(repo), "--",
                    "node", "--require", "./scripts/test-safety.cjs", "./node_modules/vitest/vitest.mjs", "run",
                ])
                self.assertEqual(command[10:], [
                    "server/wastewaterMockAreaResolver.test.ts", "server/wastewaterMockSnapshot.test.ts",
                    "server/ontarioWastewaterMock.test.ts", "server/ontarioWastewaterMockRouter.test.ts",
                    "server/mockExamSession.test.ts", "server/exam.submitMock.test.ts",
                ])
                return gate.subprocess.CompletedProcess(command, 7)

            args = [SOURCE.name, "--snapshot", str(snapshot), "--output", str(output)]
            with patch.object(gate, "__file__", str(repo / "scripts" / SOURCE.name)), \
                    patch("sys.argv", args), patch.object(gate.tempfile, "gettempdir", return_value=tmp), \
                    patch.object(gate.subprocess, "run", side_effect=inspect) as runner:
                self.assertEqual(gate.main(), 7)
                runner.assert_called_once()
                self.assertFalse(receipt.exists())
                self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
