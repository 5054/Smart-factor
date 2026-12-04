import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { msUntil, scheduleDaily } from '../src/jobs/scheduler.js';

const at = (hh, mm) => new Date(2026, 11, 4, hh, mm, 0, 0);   // local time
const MIN = 60_000;

describe('msUntil', () => {
  test('later today, or the same time tomorrow once it has passed', () => {
    assert.equal(msUntil('06:30', at(6, 0)), 30 * MIN);
    assert.equal(msUntil('06:30', at(6, 30)), 24 * 60 * MIN);
    assert.equal(msUntil('06:30', at(7, 0)), 23 * 60 * MIN + 30 * MIN);
  });

  test('refuses a time that is not HH:MM', () => {
    for (const bad of ['6:30', '24:00', '06:60', 'soon']) assert.throws(() => msUntil(bad, at(0, 0)), /HH:MM/);
  });
});

describe('scheduleDaily', () => {
  // A fake clock: timers are recorded, and fired by hand.
  function fakeTimers() {
    const timers = [];
    return {
      timers,
      setTimer: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; },
      clearTimer: (t) => { t.cleared = true; },
    };
  }
  const quiet = () => {};

  test('waits until the time, runs, then plans the next day', async () => {
    const clock = fakeTimers();
    let runs = 0;
    scheduleDaily({ name: 't', at: '06:30', run: async () => { runs += 1; }, now: () => at(6, 0), ...clock, log: quiet });
    assert.equal(clock.timers[0].ms, 30 * MIN);
    await clock.timers[0].fn();
    assert.equal(runs, 1);
    assert.equal(clock.timers.length, 2);
  });

  test('a failing run is logged and the next one is still planned', async () => {
    const clock = fakeTimers();
    const lines = [];
    scheduleDaily({ name: 't', at: '06:30', run: async () => { throw new Error('VSDC exploded'); }, now: () => at(6, 0), ...clock, log: (l) => lines.push(l) });
    await clock.timers[0].fn();
    assert.ok(lines.some((l) => /failed: VSDC exploded/.test(l)));
    assert.equal(clock.timers.length, 2);
  });

  test('never runs twice at once', async () => {
    const clock = fakeTimers();
    let runs = 0;
    let release;
    const job = scheduleDaily({
      name: 't', at: '06:30', now: () => at(6, 0), ...clock, log: quiet,
      run: () => { runs += 1; return new Promise((resolve) => { release = resolve; }); },
    });
    const first = job.runNow();
    await job.runNow();          // skipped while the first is still going
    release();
    await first;
    assert.equal(runs, 1);
  });

  test('stop() cancels the planned run', () => {
    const clock = fakeTimers();
    const job = scheduleDaily({ name: 't', at: '06:30', run: async () => {}, now: () => at(6, 0), ...clock, log: quiet });
    job.stop();
    assert.equal(clock.timers[0].cleared, true);
  });
});
