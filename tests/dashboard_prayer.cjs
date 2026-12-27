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

const minute = 60_000;
const leadKey = id => 'mosh.prayer-leads.v1.' + encodeURIComponent(id);
function alarmClock(leads = {}) {
  const values = new Map([[leadKey('a/b'), JSON.stringify(leads)]]);
  const localStorage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  const heard = [];
  function tab(visibilityState = 'visible') {
    let now = today.fajr - 120 * minute;
    const listeners = {};
    const document = {
      documentElement: {classList: {contains: () => false}}, visibilityState,
      getElementById() { return null; }, addEventListener() {}
    };
    const api = {user: {id: 'a/b'}, serverNow: () => now};
    const window = {
      adhan, localStorage, MoshApi: api, MoshPreview19: {},
      MoshAlerts19: {notifyLocalReminder(id, ar, en, variant) { heard.push(variant); return true; }},
      addEventListener(name, fn) { listeners[name] = fn; }
    };
    vm.runInNewContext(source, {document, window, localStorage, navigator: {}, setTimeout() {}, clearTimeout() {}});
    return {
      at(time, id = 'a/b') { now = Number(time); api.user = {id}; listeners.focus(); },
      change(leads) {
        const key = leadKey(api.user.id), newValue = JSON.stringify(leads);
        localStorage.setItem(key, newValue);
        listeners.storage({key, newValue, storageArea: localStorage});
      }
    };
  }
  return {heard, tab, ...tab()};
}

test('Dhuhr alarms fire once each across tabs and follow changes in daily prayer time', () => {
  const clock = alarmClock({dhuhr: [15, 5]}), other = clock.tab();
  const first = today.dhuhr - 15 * minute;
  clock.at(first - 1000);
  assert.deepEqual(clock.heard, []);
  clock.at(first);
  clock.at(first + 1000);
  other.at(first + 2000);
  assert.deepEqual(clock.heard, ['dhuhr:before-15']);
  clock.at(today.dhuhr - 5 * minute);
  clock.at(today.dhuhr);
  clock.at(today.asr - 15 * minute);
  clock.at(tomorrow.dhuhr - 15 * minute);
  assert.deepEqual(clock.heard, ['dhuhr:before-15', 'dhuhr:before-5', 'dhuhr:start', 'dhuhr:before-15']);
  const shifted = schedule(19).dhuhr - 15 * minute;
  clock.at(shifted - minute);
  assert.equal(clock.heard.length, 4);
  clock.at(shifted);
  assert.equal(clock.heard[4], 'dhuhr:before-15');
});

test('a hidden tab cannot consume the visible tab’s silent reminder', () => {
  const clock = alarmClock({dhuhr:[15],sounds:{'dhuhr:before-15':'silent'}});
  const at = today.dhuhr - 15 * minute;
  clock.tab('hidden').at(at);
  assert.deepEqual(clock.heard, []);
  clock.at(at);
  assert.deepEqual(clock.heard, ['dhuhr:before-15']);
});

test('all five prayers support each preset and the start alert', () => {
  const keys = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const offsets = [30, 15, 10, 5];
  const clock = alarmClock(Object.fromEntries(keys.map(key => [key, offsets])));
  for (const key of keys) {
    for (const minutes of offsets) clock.at(today[key] - minutes * minute);
    clock.at(today[key]);
  }
  assert.deepEqual(clock.heard, keys.flatMap(key =>
    [...offsets.map(n=>key+':before-'+n), key+':start']));
});

test('changing saved alarms takes effect immediately and stays with the signed-in user', () => {
  const clock = alarmClock();
  clock.at(today.dhuhr - 15 * minute);
  clock.change({dhuhr: [10, 5]});
  clock.at(today.dhuhr - 10 * minute, 'other');
  assert.deepEqual(clock.heard, []);
  clock.at(today.dhuhr - 10 * minute);
  clock.change({});
  clock.at(today.dhuhr - 5 * minute);
  assert.deepEqual(clock.heard, ['dhuhr:before-10']);
});

test('a five-minute Asr alarm combines with the Dhuhr ending reminder without losing other defaults', () => {
  const clock = alarmClock({asr: [5]});
  clock.at(today.sunrise - 5 * minute);
  clock.at(today.asr - 5 * minute);
  clock.at(today.asr);
  clock.at(today.maghrib - 5 * minute);
  assert.deepEqual(clock.heard, ['fajr:ending', 'asr:before-5', 'asr:start', 'asr:ending']);
});

test('only whole-minute leads between 1 and 60 are scheduled', () => {
  const clock = alarmClock({dhuhr: [61, 60, 2.5, 1, 0, -1]});
  for (const minutes of [61, 60, 2.5, 1, 0, -1]) clock.at(today.dhuhr - minutes * minute);
  assert.deepEqual(clock.heard, ['dhuhr:before-60', 'dhuhr:before-1', 'dhuhr:start']);
});
