'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const scheduler = require('../scheduler.cjs');

test('daily next occurrence is later today when time has not passed', () => {
  const now = new Date(2026, 11, 19, 16, 30, 0).getTime();
  const next = scheduler.nextOccurrence({ mode: 'daily', time: '17:00' }, now);
  assert.equal(next, new Date(2026, 11, 19, 17, 0, 0).getTime());
});

test('daily next occurrence rolls to tomorrow when time has passed', () => {
  const now = new Date(2026, 11, 19, 16, 30, 0).getTime();
  const next = scheduler.nextOccurrence({ mode: 'daily', time: '16:00' }, now);
  assert.equal(next, new Date(2026, 11, 20, 16, 0, 0).getTime());
});

test('weekdays skips Saturday and Sunday', () => {
  const fridayAfter = new Date(2026, 11, 18, 10, 0, 0).getTime();
  const next = scheduler.nextOccurrence({ mode: 'weekdays', time: '09:00' }, fridayAfter);
  assert.equal(next, new Date(2026, 11, 21, 9, 0, 0).getTime());
});

test('weekly picks only selected days', () => {
  const now = new Date(2026, 11, 19, 10, 0, 0).getTime(); // Saturday
  const next = scheduler.nextOccurrence({ mode: 'weekly', time: '11:00', weekdays: [1, 3] }, now);
  assert.equal(next, new Date(2026, 11, 21, 11, 0, 0).getTime());
});

test('interval advances one interval from its anchor', () => {
  const now = new Date(2026, 11, 19, 16, 30, 0).getTime();
  const next = scheduler.nextOccurrence({ mode: 'interval', intervalMinutes: 10 }, now, { intervalAnchorAt: now });
  assert.equal(next, now + 10 * 60 * 1000);
});

test('one-time schedule is local time and rejects past/empty values', () => {
  const now = new Date(2026, 11, 19, 16, 30, 0).getTime();
  assert.equal(scheduler.validateSchedule({ mode: 'once', onceAt: '' }, now), '请选择有效的单次发送日期和时间');
  assert.equal(scheduler.validateSchedule({ mode: 'once', onceAt: '2026-12-19T16:00' }, now), '单次发送时间必须晚于当前时间');
  assert.equal(scheduler.validateSchedule({ mode: 'once', onceAt: '2026-12-19T17:00' }, now), '');
  assert.equal(scheduler.parseLocalDateTime('2026-02-30T17:00'), null);
});

test('one-time schedule has its own grace period', () => {
  assert.equal(scheduler.graceFor({ mode: 'once' }), scheduler.ONCE_GRACE_MS);
  assert.equal(scheduler.graceFor({ mode: 'daily' }), scheduler.GRACE_MS);
});
