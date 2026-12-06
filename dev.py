#!/usr/bin/env python3
"""Run the Flask server and Vite client together on macOS/Linux."""

import os
from pathlib import Path
import signal
import subprocess
import sys
import time


def signal_group(process, signum):
    try:
        os.killpg(process.pid, signum)
    except ProcessLookupError:
        pass


def main():
    if not os.environ.get("KILO_API_KEY", "").strip():
        print("KILO_API_KEY is missing or blank. Set your Kilo gateway key before launching:\n"
              "  export KILO_API_KEY='your-kilo-api-key'", file=sys.stderr)
        return 1
    root = Path(__file__).resolve().parent
    python = root / "server/venv/bin/python"
    if not python.is_file():
        python = sys.executable
    processes = []
    stop_signal = 0

    def stop(signum, _frame):
        nonlocal stop_signal
        stop_signal = signum

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    try:
        processes.append(subprocess.Popen([str(python), "app.py"], cwd=root / "server", start_new_session=True))
        if stop_signal:
            return 128 + stop_signal
        processes.append(subprocess.Popen(
            ["npm", "run", "dev", "--", "--host", "127.0.0.1", "--port", "5173", "--strictPort"],
            cwd=root / "client", start_new_session=True,
        ))
        print("Server: http://127.0.0.1:5001\nClient: http://127.0.0.1:5173\nPress Ctrl+C to stop both.", flush=True)
        while True:
            if stop_signal:
                return 128 + stop_signal
            for process in processes:
                code = process.poll()
                if code is not None:
                    return code if code >= 0 else 128 - code
            time.sleep(.1)
    except OSError as error:
        print(f"Could not start development servers: {error}", file=sys.stderr)
        return 1
    finally:
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        for process in processes:
            signal_group(process, signal.SIGTERM)
        for process in processes:
            try:
                process.wait(timeout=3)
            except subprocess.TimeoutExpired:
                pass
        # npm and Flask's reloader can leave descendants after their parent exits.
        time.sleep(.1)
        for process in processes:
            signal_group(process, signal.SIGKILL)
            process.wait()


if __name__ == "__main__":
    raise SystemExit(main())
