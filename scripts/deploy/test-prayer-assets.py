"""Offline checks for the production prayer resources using the real source files."""
import base64
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('package', Path(__file__).with_name('package-release.py'))
package = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package)


class PrayerAssetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        names = package.PRAYER_AUDIO | {package.PRAYER_SOURCES}
        cls.originals = {name: (root / name).read_bytes() for name in names}

    def test_round_trip_and_attribution(self):
        files = self.originals.copy()
        mapping = package.bundle_prayer_assets(files)
        self.assertEqual(len(package.PRAYER_AUDIO), 29)
        self.assertEqual(set(mapping), set(self.originals))
        self.assertEqual(len(set(mapping.values())), len(mapping))
        self.assertEqual(set(files), set(mapping.values()))
        for source, destination in mapping.items():
            with self.subTest(source=source):
                self.assertRegex(destination, r'^vendor/prayer-[A-Za-z0-9_.-]+\.txt$')
                self.assertTrue(package.safe_name(destination, 'frontend'))
                data = files[destination]
                if source == package.PRAYER_SOURCES:
                    self.assertEqual(data, self.originals[source])
                else:
                    prefix, comma, encoded = data.partition(b',')
                    self.assertEqual(prefix + comma, b'data:audio/mpeg;base64,')
                    decoded = base64.b64decode(encoded, validate=True)
                    self.assertEqual(decoded, self.originals[source])

    def test_missing_audio_or_credits_is_rejected(self):
        for name in ('vendor/prayer/makkah.mp3', 'vendor/prayer/voice/before-15-dhuhr.mp3', package.PRAYER_SOURCES):
            with self.subTest(missing=name):
                files = self.originals.copy()
                del files[name]
                with self.assertRaises(ValueError):
                    package.bundle_prayer_assets(files)

    def test_invalid_recording_is_rejected(self):
        files = self.originals.copy()
        name = 'vendor/prayer/voice/before-5-asr.mp3'
        files[name] = b'BAD' + files[name][3:]
        with self.assertRaises(ValueError):
            package.bundle_prayer_assets(files)


if __name__ == '__main__':
    unittest.main()
