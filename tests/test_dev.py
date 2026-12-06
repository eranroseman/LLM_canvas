import json
import os
from pathlib import Path
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import unittest


LAUNCHER = Path(__file__).resolve().parents[1] / "dev.py"
STUB = """import json, os, signal, subprocess, sys, time
from pathlib import Path
name = 'server' if Path(sys.argv[0]).name == 'python' else 'client'
failure = int(os.environ.get('FAIL_CLIENT', '0')) if name == 'client' else 0
child = None if failure else subprocess.Popen([sys.executable, '-c', 'import time; time.sleep(60)'])
def stop(*_):
    child.wait(timeout=3)
    sys.exit(0)
if child: signal.signal(signal.SIGTERM, stop)
Path(os.environ['LAUNCHER_RECORD'], name + '.json').write_text(json.dumps({
    'pid': os.getpid(), 'child': child.pid if child else None,
    'cwd': os.getcwd(), 'args': sys.argv[1:],
}))
if failure: sys.exit(failure)
while True: time.sleep(.05)
"""


class DevLauncherTest(unittest.TestCase):
    def launch(self, failure=0, interrupt_startup=False, api_key="test-only-key", wait_for_start=True):
        self.assertTrue(LAUNCHER.is_file(), "dev.py launcher is missing")
        temporary = tempfile.TemporaryDirectory(prefix="llm canvas launcher ")
        self.addCleanup(temporary.cleanup)
        root = Path(temporary.name)
        (root / "server/venv/bin").mkdir(parents=True)
        (root / "client").mkdir()
        (root / "bin").mkdir()
        shutil.copy(LAUNCHER, root / "dev.py")
        for target in [root / "server/venv/bin/python", root / "bin/npm"]:
            target.write_text(f"#!{sys.executable}\n" + STUB)
            target.chmod(0o755)
        command = [sys.executable, str(root / "dev.py")]
        if interrupt_startup:
            wrapper = root / "interrupt.py"
            wrapper.write_text("""import os, runpy, signal, subprocess, time
from pathlib import Path
original = subprocess.Popen
def interrupt(*args, **kwargs):
    process = original(*args, **kwargs)
    while not Path(os.environ['LAUNCHER_RECORD'], 'server.json').exists(): time.sleep(.01)
    os.kill(os.getpid(), signal.SIGINT)
    return process
subprocess.Popen = interrupt
runpy.run_path(str(Path(__file__).with_name('dev.py')), run_name='__main__')
""")
            command = [sys.executable, str(wrapper)]
        environment = {**os.environ, "PATH": str(root / "bin"), "LAUNCHER_RECORD": str(root), "FAIL_CLIENT": str(failure)}
        if api_key is None:
            environment.pop("KILO_API_KEY", None)
        else:
            environment["KILO_API_KEY"] = api_key
        process = subprocess.Popen(
            command, cwd="/",
            env=environment,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
        )
        def cleanup():
            if process.poll() is None:
                process.terminate()
            process.communicate(timeout=10)
        self.addCleanup(cleanup)
        if not wait_for_start:
            return process, root, []
        deadline = time.monotonic() + 5
        names = ["server"] if interrupt_startup else ["server", "client"]
        while not all((root / (name + ".json")).exists() for name in names):
            if process.poll() is not None:
                self.fail(process.communicate()[0])
            self.assertLess(time.monotonic(), deadline, "Both services did not start")
            time.sleep(.02)
        records = [json.loads((root / (name + ".json")).read_text()) for name in names]
        def cleanup_groups():
            for record in records:
                try:
                    os.killpg(record["pid"], signal.SIGTERM)
                except ProcessLookupError:
                    pass
        self.addCleanup(cleanup_groups)
        return process, root, records

    def assert_stopped(self, records):
        for record in records:
            for pid in [record["pid"], record["child"]]:
                if pid:
                    with self.assertRaises(ProcessLookupError):
                        os.kill(pid, 0)

    def test_starts_from_any_directory_and_ctrl_c_stops_process_trees(self):
        process, root, records = self.launch()
        self.assertEqual([record["cwd"] for record in records], [str(root / "server"), str(root / "client")])
        self.assertEqual(records[0]["args"], ["app.py"])
        self.assertEqual(records[1]["args"], ["run", "dev", "--", "--host", "127.0.0.1", "--port", "5173", "--strictPort"])
        process.send_signal(signal.SIGINT)
        self.assertEqual(process.wait(timeout=10), 130)
        self.assert_stopped(records)

    def test_service_failure_stops_the_other_service(self):
        process, _, records = self.launch(failure=7)
        self.assertEqual(process.wait(timeout=10), 7)
        self.assert_stopped(records)

    def test_interrupt_during_startup_still_cleans_the_new_process_group(self):
        process, root, records = self.launch(interrupt_startup=True)
        self.assertEqual(process.wait(timeout=10), 130)
        self.assertFalse((root / "client.json").exists())
        self.assert_stopped(records)

    def test_missing_or_blank_key_stops_before_starting_services(self):
        for value in [None, "", " \t"]:
            with self.subTest(api_key=value):
                process, root, _ = self.launch(api_key=value, wait_for_start=False)
                deadline = time.monotonic() + 2
                while process.poll() is None and time.monotonic() < deadline:
                    if (root / "server.json").exists() or (root / "client.json").exists():
                        break
                    time.sleep(.02)
                self.assertIsNotNone(process.poll(), "Services started without a Kilo API key")
                output = process.communicate(timeout=2)[0]
                self.assertEqual(process.returncode, 1)
                self.assertIn("KILO_API_KEY", output)
                self.assertIn("export", output)
                self.assertFalse((root / "server.json").exists())
                self.assertFalse((root / "client.json").exists())


if __name__ == "__main__":
    unittest.main()
