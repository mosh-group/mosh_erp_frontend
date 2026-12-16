const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const adhan = require('../vendor/adhan-4.4.3.umd.min.js');
const source = fs.readFileSync(require.resolve('../js/mosh-prayer-times.js'), 'utf8');

function schedule(day) {
  return new adhan.PrayerTimes(new adhan.Coordinates(33.5, 36.3),
    new Date(2026, 11, day, 12), adhan.CalculationMethod.MuslimWorldLeague());
}
const today = schedule(17), tomorrow = schedule(18);

function dashboard() {
  let now = today.fajr - 60000, refresh;
  const counter = {}, properties = new Map();
  const track = {style: {
    getPropertyValue: key => properties.get(key),
    setProperty: (key, value) => properties.set(key, value)
  }};
  const button = {
    dataset: {}, hidden: true,
    closest: () => ({classList: {contains: name => name === 'active'}}),
    querySelector: key => ({'.prayer-track': track, '.mosh-prayer-countdown bdi': counter})[key]
  };
  const document = {
    documentElement: {classList: {contains: () => false}}, visibilityState: 'visible',
    getElementById: id => id === 'moshPrayerClock' ? button : null,
    addEventListener() {}
  };
  const window = {
    adhan, MoshApi: {user: {id: 'test'}, serverNow: () => now},
    MoshPreview19: {esc: String}, MoshAlerts19: {notifyLocalReminder: () => false},
    addEventListener(name, callback) { if (name === 'focus') refresh = callback; }
  };
  vm.runInNewContext(source, {document, window, navigator: {}, setTimeout() {}, clearTimeout() {}});
  return (at, name, target) => {
    now = Number(at);
    refresh();
    assert.equal(button.hidden, false);
    assert.equal(button.dataset.prayerPhase, 'next');
    const heading = button.innerHTML.match(/class="mosh-prayer-heading">([^<]+)/)?.[1];
    assert.ok(heading?.includes(name), 'Expected the next prayer to be ' + name);
    const seconds = counter.textContent.split(':').reduce((n, part) => n * 60 + Number(part), 0);
    assert.equal(seconds, (target - now) / 1000, name);
    return parseFloat(properties.get('--elapsed'));
  };
}

test('the dashboard switches to the following prayer exactly at each adhan', () => {
  const check = dashboard();
  const starts = [today.fajr, today.dhuhr, today.asr, today.maghrib, today.isha, tomorrow.fajr, tomorrow.dhuhr];
  const names = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء', 'الفجر', 'الظهر'];
  for (let i = 0; i < starts.length - 1; i++) {
    check(starts[i] - 1000, names[i], starts[i]);
    assert.equal(check(starts[i], names[i + 1], starts[i + 1]), 0);
  }
});

test('sunrise and Damascus midnight do not restart the next-prayer countdown or progress', () => {
  const check = dashboard();
  const midnight = Date.parse('2026-12-18T00:00:00+03:00');
  for (const [at, name, target] of [[today.sunrise, 'الظهر', today.dhuhr], [midnight, 'الفجر', tomorrow.fajr]]) {
    const before = check(at - 1000, name, target);
    const after = check(at, name, target);
    assert.ok(before > 0 && after >= before && after - before < 1 && after < 100, name);
  }
});
