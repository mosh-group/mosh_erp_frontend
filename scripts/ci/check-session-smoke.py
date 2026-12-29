#!/usr/bin/env python3
"""Run synthetic account transport and notification tests without real network calls."""
import json
from pathlib import Path
import re
import subprocess
import sys


def main():
    files = ['tests/session_account_transport.cjs', 'tests/web_push_notifications.cjs',
             'tests/login_account_choice.cjs', 'tests/sales_boards.cjs',
             'tests/sales_stationery.cjs', 'tests/sales_stationery_ui.cjs',
             'tests/sales_document_model.cjs', 'tests/sales_documents_render.cjs']
    if not all(Path(name).is_file() for name in files):
        raise RuntimeError('A required frontend smoke test file is missing.')
    run = subprocess.run(['node', '--test', '--test-reporter=tap', *files], capture_output=True, text=True, timeout=120)
    counts = {key: int(value) for key, value in re.findall(r'^# (tests|pass|fail|skipped|cancelled|todo) (\d+)\s*$', run.stdout, re.M)}
    print(json.dumps(counts))
    if run.returncode or counts.get('tests', 0) < 8 or counts.get('pass', 0) != counts.get('tests') or any(counts.get(key, 1) for key in ('fail', 'skipped', 'cancelled', 'todo')):
        raise RuntimeError('Frontend smoke tests failed or coverage decreased. Run the selected Node test files locally for details.')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('CHECK FAILED: ' + str(error), file=sys.stderr)
        raise SystemExit(1)
