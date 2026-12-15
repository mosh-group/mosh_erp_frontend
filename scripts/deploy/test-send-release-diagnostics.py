import importlib.util
from pathlib import Path
import unittest
spec = importlib.util.spec_from_file_location('sender', Path(__file__).with_name('send-release.py'))
sender = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sender)

class DiagnosticsTests(unittest.TestCase):
    def test_fixed_labels_never_echo_private_material(self):
        cases = {
            'connect to host PRIVATE_HOST port 22: Connection timed out': 'connection-timeout',
            'PRIVATE_USER@PRIVATE_HOST: Permission denied (publickey).': 'public-key-authentication-failed',
            'Host key verification failed. PRIVATE_KEY': 'host-key-verification-failed',
            'PRIVATE_HOST: Connection refused': 'connection-refused',
            'PRIVATE_HOST: No route to host': 'network-unreachable',
            'Connection reset by PRIVATE_HOST': 'connection-closed',
            'Load key PRIVATE_PATH: error in libcrypto': 'private-key-load-failed',
            'PRIVATE_UNKNOWN_OUTPUT': 'ssh-transport-failed',
        }
        for message, expected in cases.items():
            with self.subTest(expected=expected):
                self.assertEqual(sender.failure_category(255, message), expected)
    def test_remote_errors_are_not_classified_as_network_errors(self):
        self.assertEqual(sender.failure_category(1, 'Connection timed out PRIVATE_REMOTE'), 'remote-command-failed')
    def test_missing_receipt_is_not_success(self):
        self.assertEqual(sender.failure_category(0, 'PRIVATE_OUTPUT'), 'missing-success-confirmation')

if __name__ == '__main__':
    unittest.main()
