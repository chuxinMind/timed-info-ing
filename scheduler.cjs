'use strict';

/**
 * Pure scheduling helpers for 定时信息ING.
 * All wall-clock values are in the local timezone of the QQ process.
 */

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const GRACE_MS = 5 * MINUTE;
const ONCE_GRACE_MS = 10 * MINUTE;

function pad2(value) {
  return String(value).padStart(2, '0');
}

function parseHM(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || ''));
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

/** Parse YYYY-MM-DDTHH:mm as a local-time Date. Invalid or rolled-over values return null. */
function parseLocalDateTime(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(value || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || 0);
  if (hour > 23 || minute > 59 || second > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute, second, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) return null;
  return date;
}

function formatLocalDateTime(ms) {
  if (!ms || !Number.isFinite(Number(ms))) return '';
  const date = new Date(Number(ms));
  return (
    date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) +
    'T' + pad2(date.getHours()) + ':' + pad2(date.getMinutes())
  );
}

function mondayWeekday(date) {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

function dateKey(date) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

function normalizeSchedule(input) {
  const source = input && typeof input === 'object' ? input : {};
  const modes = new Set(['once', 'daily', 'weekdays', 'weekly', 'interval']);
  const mode = modes.has(source.mode) ? source.mode : 'once';
  let weekdays = Array.isArray(source.weekdays)
    ? [...new Set(source.weekdays.map(Number).filter(n => n >= 1 && n <= 7))].sort((a, b) => a - b)
    : [1, 2, 3, 4, 5];
  if (!weekdays.length) weekdays = [1, 2, 3, 4, 5];
  const n = Math.floor(Number(source.intervalMinutes));
  return {
    enabled: source.enabled === true,
    mode,
    time: parseHM(source.time) ? String(source.time) : '09:00',
    weekdays,
    intervalMinutes: Number.isFinite(n) ? Math.max(1, Math.min(100000, n)) : 60,
    onceAt: typeof source.onceAt === 'string' ? source.onceAt : '',
  };
}

function validateSchedule(input, nowMs, options = {}) {
  const schedule = normalizeSchedule(input);
  if (schedule.mode === 'once') {
    const due = parseLocalDateTime(schedule.onceAt);
    if (!due) return '请选择有效的单次发送日期和时间';
    if (options.requireFuture !== false && due.getTime() <= nowMs) return '单次发送时间必须晚于当前时间';
  }
  return '';
}

/**
 * Next occurrence strictly after now. Returns 0 when no future occurrence exists
 * (for example an already-past one-time schedule).
 *
 * runtime.intervalAnchorAt is set when an interval schedule is enabled.
 */
function nextOccurrence(scheduleInput, nowMs, runtime = {}) {
  const schedule = normalizeSchedule(scheduleInput);
  const now = Number(nowMs);
  if (!Number.isFinite(now)) return 0;
  if (schedule.mode === 'once') {
    const due = parseLocalDateTime(schedule.onceAt);
    return due && due.getTime() > now ? due.getTime() : 0;
  }
  if (schedule.mode === 'interval') {
    const interval = schedule.intervalMinutes * MINUTE;
    const anchor = Number(runtime.intervalAnchorAt) || now;
    const elapsed = Math.max(0, now - anchor);
    return anchor + (Math.floor(elapsed / interval) + 1) * interval;
  }
  const hm = parseHM(schedule.time);
  if (!hm) return 0;
  for (let offset = 0; offset <= 8; offset++) {
    const candidate = new Date(now);
    candidate.setDate(candidate.getDate() + offset);
    candidate.setHours(hm.hour, hm.minute, 0, 0);
    const hit = candidate.getTime() > now;
    if (!hit) continue;
    if (schedule.mode === 'daily') return candidate.getTime();
    if (schedule.mode === 'weekdays') {
      if (mondayWeekday(candidate) <= 5) return candidate.getTime();
      continue;
    }
    if (schedule.mode === 'weekly' && schedule.weekdays.includes(mondayWeekday(candidate))) {
      return candidate.getTime();
    }
  }
  return 0;
}

function graceFor(scheduleInput) {
  return normalizeSchedule(scheduleInput).mode === 'once' ? ONCE_GRACE_MS : GRACE_MS;
}

function describeSchedule(scheduleInput) {
  const s = normalizeSchedule(scheduleInput);
  if (s.mode === 'once') return s.onceAt ? s.onceAt.replace('T', ' ') : '未设置单次时间';
  if (s.mode === 'interval') return '每 ' + s.intervalMinutes + ' 分钟';
  if (s.mode === 'daily') return '每天 ' + s.time;
  if (s.mode === 'weekdays') return '周一至周五 ' + s.time;
  const names = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  return s.weekdays.map(day => names[day]).join('、') + ' ' + s.time;
}

module.exports = {
  MINUTE,
  DAY,
  GRACE_MS,
  ONCE_GRACE_MS,
  pad2,
  parseHM,
  parseLocalDateTime,
  formatLocalDateTime,
  mondayWeekday,
  dateKey,
  normalizeSchedule,
  validateSchedule,
  nextOccurrence,
  graceFor,
  describeSchedule,
};
