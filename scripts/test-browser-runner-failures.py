#!/usr/bin/env python3
"""Linux synthetic child-process failures; no Chrome or external service used."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

RUNNER = Path(__file__).with_name('workspace-browser-runner.mjs')


class BrowserRunnerFailures(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.profile = self.root / 'private-profile'

    def run_driver(self, browser, timeout=8, startup_ms=None):
        args = ['node', str(RUNNER), str(browser),
                'file:///synthetic-private-page', str(self.profile), '500,1100']
        if startup_ms is not None:
            args.extend(['15000', str(startup_ms)])
        return subprocess.run(args, capture_output=True, text=True, timeout=timeout)

    def diagnostic(self, result):
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, '')
        value = json.loads(result.stderr.splitlines()[0])
        self.assertEqual(value['event'], 'browser-witness-failure')
        self.assertEqual(value['stage'], 'devtools-port')
        self.assertEqual(value['authority'], 'none')
        self.assertIs(value['production_verified'], False)
        self.assertIsInstance(value['startup_signals'], list)
        self.assertIsInstance(value['malformed_port_observed'], bool)
        self.assertNotIn(str(self.root), result.stderr)
        self.assertNotIn('synthetic-private-page', result.stderr)
        self.assertNotIn('SECRET_BROWSER_STDERR', result.stderr)
        return value

    def test_deadline_beyond_hard_cap_is_denied_before_browser_launch(self):
        result = subprocess.run(['node', str(RUNNER), str(self.root / 'absent'),
            'file:///synthetic-private-page', str(self.profile), '500,1100',
            '60001'], capture_output=True, text=True, timeout=2)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, '')
        self.assertFalse(self.profile.exists())
        self.assertIn('bounded private inputs', result.stderr)

    def test_explicit_heavy_budget_still_has_hard_cap_and_fails_on_exit(self):
        env = {**os.environ, 'NEXUS_HEAVY_BROWSER_WITNESS_MS': '120000'}
        args = ['node', str(RUNNER), str(self.root / 'absent'),
                'file:///synthetic-private-page', str(self.profile), '500,1100']
        result = subprocess.run(args + ['120001'], env=env,
                                capture_output=True, text=True, timeout=3)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.profile.exists())
        self.assertIn('bounded private inputs', result.stderr)
        browser = self.root / 'heavy-exit'
        browser.write_text('#!/bin/sh\nexit 0\n')
        browser.chmod(0o700)
        args[2] = str(browser)
        result = subprocess.run(args + ['120000'], env=env,
                                capture_output=True, text=True, timeout=8)
        self.assertIs(self.diagnostic(result)['process_exited'], True)

    def test_invalid_deadline_is_denied(self):
        result = subprocess.run(['node', str(RUNNER), str(self.root / 'absent'),
            'file:///synthetic-private-page', str(self.profile), '500,1100',
            'not-a-number'], capture_output=True, text=True, timeout=2)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.profile.exists())

    def test_startup_deadline_out_of_bounds_or_invalid_is_denied_before_launch(self):
        for deadline in ('9999', '30001', '-1', 'NaN', '1.5', 'Infinity'):
            with self.subTest(deadline=deadline):
                result = subprocess.run(
                    ['node', str(RUNNER), str(self.root / 'must-not-launch'),
                     'file:///synthetic-private-page', str(self.profile),
                     '500,1100', '15000', deadline],
                    capture_output=True, text=True, timeout=3)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, '')
                self.assertFalse(self.profile.exists())
                self.assertIn('bounded private inputs', result.stderr)

    def test_extra_arguments_are_refused_before_profile_creation(self):
        result = subprocess.run(
            ['node', str(RUNNER), str(self.root / 'must-not-launch'),
             'file:///synthetic-private-page', str(self.profile),
             '500,1100', '15000', '25000', 'unexpected-extra'],
            capture_output=True, text=True, timeout=3)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.profile.exists())
        self.assertEqual(result.stdout, '')

    def test_valid_opted_in_grace_cannot_turn_browser_exit_into_pass(self):
        browser = self.root / 'exit-opted-in'
        browser.write_text('#!/bin/sh\necho SECRET_BROWSER_STDERR >&2\nexit 0\n')
        browser.chmod(0o700)
        result = self.run_driver(browser, startup_ms=25000)
        value = self.diagnostic(result)
        self.assertIs(value['process_exited'], True)
        self.assertIs(value['launch_failed'], False)

    def test_missing_executable_finishes_without_waiting_for_exit(self):
        # The old cleanup always waited three seconds for a nonexistent child.
        value = self.diagnostic(self.run_driver(self.root / 'absent', timeout=2.5))
        self.assertIs(value['launch_failed'], True)

    def test_immediate_child_exit_is_failure_and_stderr_is_not_forwarded(self):
        browser = self.root / 'exit-browser'
        browser.write_text('#!/bin/sh\necho SECRET_BROWSER_STDERR >&2\nexit 0\n')
        browser.chmod(0o700)
        value = self.diagnostic(self.run_driver(browser))
        self.assertIs(value['process_exited'], True)
        self.assertIs(value['launch_failed'], False)

    def test_startup_signals_are_fixed_labels_and_never_raw_stderr(self):
        browser = self.root / 'diagnostic-browser'
        browser.write_text('#!/bin/sh\n'
                           'echo "DevTools listening on ws://SECRET_BROWSER_STDERR" >&2\n'
                           'echo "error while loading shared libraries: SECRET_BROWSER_STDERR" >&2\n'
                           'echo "profile appears to be in use: SECRET_BROWSER_STDERR" >&2\n'
                           'exit 1\n')
        browser.chmod(0o700)
        value = self.diagnostic(self.run_driver(browser))
        self.assertEqual(value['startup_signals'], [
            'debugger-listening-reported', 'missing-library-reported', 'profile-lock-reported'])
        self.assertIs(value['malformed_port_observed'], False)

    def test_invalid_port_is_not_used_and_value_is_not_logged(self):
        browser = self.root / 'malformed-port-browser'
        browser.write_text('#!/bin/sh\n'
                           'echo 99999 > "' + str(self.profile / 'DevToolsActivePort') + '"\n'
                           'sleep 1\nexit 1\n')
        browser.chmod(0o700)
        result = self.run_driver(browser)
        value = self.diagnostic(result)
        self.assertIs(value['malformed_port_observed'], True)
        self.assertNotIn('99999', result.stderr)

    def test_existing_profile_is_refused_without_launch(self):
        self.profile.mkdir()
        sentinel = self.profile / 'sentinel'
        sentinel.write_text('unchanged')
        browser = self.root / 'must-not-launch'
        marker = self.root / 'launched'
        browser.write_text('#!/bin/sh\ntouch "' + str(marker) + '"\n')
        browser.chmod(0o700)
        result = self.run_driver(browser)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, '')
        self.assertFalse(marker.exists())
        self.assertEqual(sentinel.read_text(), 'unchanged')

    def test_missing_port_times_out_and_terminates_owned_child(self):
        browser = self.root / 'sleep-browser'
        pidfile = self.root / 'owned-pid'
        browser.write_text('#!/bin/sh\necho $$ > "' + str(pidfile) + '"\nexec sleep 60\n')
        browser.chmod(0o700)
        result = self.run_driver(browser, timeout=20)
        value = self.diagnostic(result)
        self.assertIs(value['process_exited'], False)
        self.assertGreaterEqual(value['elapsed_ms'], 9900)
        self.assertLess(value['elapsed_ms'], 15000)
        with self.assertRaises(ProcessLookupError):
            os.kill(int(pidfile.read_text()), 0)


if __name__ == '__main__':
    unittest.main()
