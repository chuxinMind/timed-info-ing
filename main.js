// 定时信息ING 2.0 · SnowLora 主进程
// 每个已登录 QQ 进程只读写自己的账号配置；v1.1/enabled.json 为每个 QQ 保存独立启用标记，可同时启用。
const require = process.getBuiltinModule('module').createRequire(snowlora.script);
const util = require('node:util');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { app, BrowserWindow, ipcMain, dialog, nativeImage } = require('electron');
const scheduler = require('./scheduler.cjs');

const APP_ID = 'timed-info-ing';
const BUILD = 'v1p1login';
const PLUGIN_VERSION = 'v1.1';
const PLUGIN_NAME = '定时信息ING';
const ROOT = path.dirname(snowlora.script);
const DATA_DIR = path.join(app.getPath('userData'), 'snowlora', APP_ID);
const V1_CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const LEGACY_V2_DIR = path.join(DATA_DIR, 'v2');
const LEGACY_V3_DIR = path.join(DATA_DIR, 'v3');
const LEGACY_V4_DIR = path.join(DATA_DIR, 'v4');
const LEGACY_V5_DIR = path.join(DATA_DIR, 'v5');
const LEGACY_V6_DIR = path.join(DATA_DIR, 'v6');
const V2_DIR = path.join(DATA_DIR, 'v1.1');
const ACCOUNTS_DIR = path.join(V2_DIR, 'accounts');
const AVATAR_CACHE = path.join(V2_DIR, 'avatars');
const ENABLED_FILE = path.join(V2_DIR, 'enabled.json');
const LOG_FILE = path.join(V2_DIR, 'plugin.log');
const TEMPLATE_DIR = path.join(DATA_DIR, 'templates');
const UPLOAD_DIR = path.join(TEMPLATE_DIR, 'uploads');
const SEND_CACHE = path.join(DATA_DIR, 'send-cache');
const THUMB_DIR = path.join(V2_DIR, 'thumbnails');
const RENDERER_FILE = path.join(ROOT, 'renderer.js');
const TOKEN = '__TII2_' + crypto.randomUUID().replace(/-/g, '') + '__';
const MAX_LOG_ENTRIES = 120;
const RUNTIME_LOG_MAX_BYTES = 512 * 1024;
const THUMBNAIL_MAX_PX = 360;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_IMAGES_PER_TEMPLATE = 9;
const MAX_BRIDGE_REQUEST = 20 * 1024 * 1024;
const IMG_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp']);
const DEBUG = process.env.TII_DEBUG === '1';

for (const dir of [DATA_DIR, V2_DIR, ACCOUNTS_DIR, AVATAR_CACHE, TEMPLATE_DIR, UPLOAD_DIR, SEND_CACHE, THUMB_DIR]) {
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
}

function nowIso() { return new Date().toISOString(); }
function log(message) {
  try { fs.appendFileSync(LOG_FILE, nowIso() + ' ' + String(message).replace(/\r?\n/g, ' | ') + '\n'); } catch (_) {}
  try {
    if (fs.statSync(LOG_FILE).size > 2 * 1024 * 1024) fs.writeFileSync(LOG_FILE, fs.readFileSync(LOG_FILE).subarray(-700 * 1024));
  } catch (_) {}
}
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return fallback; } }
function sleepSync(ms) { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (_) {} }
function writeJsonAtomic(file, value) {
  const data = JSON.stringify(value, null, 2);
  const temp = file + '.tmp-' + process.pid + '-' + Math.random().toString(16).slice(2, 8);
  fs.writeFileSync(temp, data, 'utf8');
  for (let attempt = 0; attempt < 6; attempt++) {
    try { fs.renameSync(temp, file); return; } catch (_) { sleepSync(25); }
  }
  try { fs.writeFileSync(file, data, 'utf8'); } finally { try { fs.unlinkSync(temp); } catch (_) {} }
}
function newId(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + crypto.randomBytes(3).toString('hex'); }

function toPlain(value, depth = 0, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value.length > 1500 ? value.slice(0, 1500) + '…' : value;
  if (['number', 'boolean'].includes(typeof value)) return value;
  if (typeof value === 'bigint') return String(value);
  if (typeof value === 'function') return '[function]';
  if (depth > 7) return '[depth]';
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '[circular]';
  try {
    if (ArrayBuffer.isView(value)) return '[binary ' + (value.byteLength || 0) + ' bytes]';
    if (value instanceof ArrayBuffer) return '[binary ' + value.byteLength + ' bytes]';
  } catch (_) {}
  seen.add(value);
  if (value instanceof Map) { const out = {}; let n = 0; for (const [k, v] of value) { if (n++ >= 80) break; out[String(k)] = toPlain(v, depth + 1, seen); } return out; }
  if (Array.isArray(value)) return value.slice(0, 100).map(x => toPlain(x, depth + 1, seen));
  const out = {};
  for (const key of Object.keys(value)) { try { out[key] = toPlain(value[key], depth + 1, seen); } catch (_) { out[key] = '[unreadable]'; } }
  return out;
}
function inspectNative(value) {
  try {
    return {
      type: typeof value, ctor: value && value.constructor ? value.constructor.name : '',
      names: value && typeof value === 'object' ? Object.getOwnPropertyNames(value).slice(0, 50) : [],
      inspect: util.inspect(value, { depth: 5, maxArrayLength: 8, maxStringLength: 600, breakLength: 220 }).slice(0, 3500),
    };
  } catch (e) { return { error: e.message }; }
}

/* ─────────────────────────── 账号识别与 v1 迁移 ─────────────────────────── */

function detectSelfUin() {
  try {
    const cmd = '(Get-CimInstance Win32_Process -Filter "ProcessId=' + process.pid + '").CommandLine';
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    const m = /--from-multiple-login\s+(\d{5,12})/.exec(String(out || ''));
    if (m) return m[1];
  } catch (_) {}
  try { const m = /--from-multiple-login[= ](\d{5,12})/.exec(process.argv.join(' ')); if (m) return m[1]; } catch (_) {}
  return '';
}
async function detectSelfUinFromLoggedInWindow() {
  try {
    const wcs = BrowserWindow.getAllWindows().map(w => w.webContents).filter(wc => isAlive(wc) && /#\/main(\/|$)/.test(String(wc.getURL() || '')));
    for (const wc of wcs) {
      let nickname = '';
      try {
        nickname = await wc.executeJavaScript(`(() => { try { const primary = document.querySelector('.user-profile-card, .profile-card, .sidebar__profile') || document.body; const lines = String((primary && primary.innerText) || '').split(/\\n+/).map(s => s.trim()).filter(Boolean); const first = lines[0] || ''; return first && first.length <= 40 && !/编辑个性签名|登录|消息|联系人/.test(first) ? first : ''; } catch (_) { return ''; } })()`, true);
      } catch (_) {}
      nickname = String(nickname || '').trim(); if (!nickname) continue;
      try {
        for (const name of fs.readdirSync(ACCOUNTS_DIR)) {
          if (!/^\d{5,12}$/.test(name)) continue;
          const cfg = readJson(accountConfigFile(name), null);
          if (cfg && cfg.profile && String(cfg.profile.nickname || '').trim() === nickname) return name;
        }
      } catch (_) {}
    }
  } catch (_) {}
  return '';
}
const V1_SNAPSHOT = readJson(V1_CONFIG_FILE, null);
let SELF_UIN = detectSelfUin();
if (!SELF_UIN && process.argv.includes('--relaunch') && V1_SNAPSHOT && /^\d{5,12}$/.test(String(V1_SNAPSHOT.senderUin || ''))) {
  SELF_UIN = String(V1_SNAPSHOT.senderUin);
}
let SELF_KEY = SELF_UIN || ('pid' + process.pid);

function accountDir(uin) { return path.join(ACCOUNTS_DIR, String(uin)); }
function accountConfigFile(uin) { return path.join(accountDir(uin), 'config.json'); }
function accountRuntimeFile(uin) { return path.join(accountDir(uin), 'runtime.json'); }
function accountRuntimeLogFile(uin) { return path.join(accountDir(uin), 'runtime-log.jsonl'); }
function accountGroupsCacheFile(uin) { return path.join(accountDir(uin), 'groups-cache.json'); }

function avatarUrlForUser(uin) { return 'https://q1.qlogo.cn/g?b=qq&nk=' + encodeURIComponent(String(uin)) + '&s=640'; }
function avatarUrlForGroup(code) { return 'https://p.qlogo.cn/gh/' + encodeURIComponent(String(code)) + '/' + encodeURIComponent(String(code)) + '/640'; }
function blankSchedule() { return scheduler.normalizeSchedule({ enabled: false, mode: 'once', time: '09:00', weekdays: [1, 2, 3, 4, 5], intervalMinutes: 60, onceAt: '' }); }
function blankTemplate() { return { id: newId('tpl'), text: '', images: [] }; }
function normalizeTemplateImages(raw) {
  const list = Array.isArray(raw.images) ? raw.images : (raw.image ? [raw.image] : []);
  return list.map(normalizeImage).filter(Boolean).slice(0, MAX_IMAGES_PER_TEMPLATE);
}
function newScheduleGroup(name, codes = [], schedule = null) {
  return { id: newId('sg'), name: name || ('发送组' + (Math.floor(Math.random() * 900) + 100)), groupCodes: codes, schedule: schedule || blankSchedule() };
}
function defaultAccountConfig(uin) {
  return {
    schema: 2,
    profile: { uin: String(uin), nickname: 'QQ ' + uin, avatarUrl: avatarUrlForUser(uin) },
    selectedGroups: [],
    templates: [blankTemplate()],
    scheduleGroups: [newScheduleGroup('发送组1', [])],
    revision: 1,
    updatedAt: Date.now(),
  };
}

function migrateV1IfNeeded() {
  try { fs.mkdirSync(accountDir(SELF_KEY), { recursive: true }); } catch (_) {}
  let existing = readJson(accountConfigFile(SELF_KEY), null);
  if (existing && existing.schema === 2) return existing;
  // v1.1: unified display/data version. Account config format is unchanged from v6.
  const legacyV6 = readJson(path.join(LEGACY_V6_DIR, 'accounts', SELF_KEY, 'config.json'), null);
  if (legacyV6 && Number(legacyV6.schema) === 2) {
    const migrated = normalizeImportedConfig(legacyV6, SELF_UIN);
    writeJsonAtomic(accountConfigFile(SELF_KEY), migrated);
    log('v6 -> v1.1 migration for uin=' + SELF_UIN + ' revision=' + migrated.revision + ' templates=' + migrated.templates.map(t => t.images.length).join(','));
    return migrated;
  }
  // v6: each QQ has its own enable flag; template/account config is otherwise unchanged from v5.
  const legacyV5 = readJson(path.join(LEGACY_V5_DIR, 'accounts', SELF_KEY, 'config.json'), null);
  if (legacyV5 && Number(legacyV5.schema) === 2) {
    const migrated = normalizeImportedConfig(legacyV5, SELF_UIN);
    writeJsonAtomic(accountConfigFile(SELF_KEY), migrated);
    log('v5 -> v6 multi-account migration for uin=' + SELF_UIN + ' revision=' + migrated.revision + ' templates=' + migrated.templates.map(t => t.images.length).join(','));
    return migrated;
  }
  // v5: multi-image templates. v4 used one `image` per template; normalizeTemplateImages upgrades it to `images: [...]`.
  const legacyV4 = readJson(path.join(LEGACY_V4_DIR, 'accounts', SELF_KEY, 'config.json'), null);
  if (legacyV4 && Number(legacyV4.schema) === 2) {
    const migrated = normalizeImportedConfig(legacyV4, SELF_UIN);
    writeJsonAtomic(accountConfigFile(SELF_KEY), migrated);
    log('v4 -> v5 multi-image migration for uin=' + SELF_UIN + ' revision=' + migrated.revision + ' templates=' + migrated.templates.map(t => t.images.length).join(','));
    return migrated;
  }
  // One-time migration from the accepted v3 layout used while hardening multi-runtime isolation.
  const legacyV3 = readJson(path.join(LEGACY_V3_DIR, 'accounts', SELF_KEY, 'config.json'), null);
  if (legacyV3 && Number(legacyV3.schema) === 2) {
    const migrated = normalizeImportedConfig(legacyV3, SELF_UIN);
    writeJsonAtomic(accountConfigFile(SELF_KEY), migrated);
    log('v3 -> v4 migration for uin=' + SELF_UIN + ' revision=' + migrated.revision);
    return migrated;
  }
  // One-time migration from the development v2 layout. v3 keeps the same schema and files.
  const legacyV2 = readJson(path.join(LEGACY_V2_DIR, 'accounts', SELF_KEY, 'config.json'), null);
  if (legacyV2 && Number(legacyV2.schema) === 2) {
    const migrated = normalizeImportedConfig(legacyV2, SELF_UIN);
    writeJsonAtomic(accountConfigFile(SELF_KEY), migrated);
    log('v2 -> v3 migration for uin=' + SELF_UIN + ' revision=' + migrated.revision);
    return migrated;
  }
  const cfg = defaultAccountConfig(SELF_UIN);
  const v1 = readJson(V1_CONFIG_FILE, null);
  if (v1 && Number(v1.schema) === 1 && String(v1.senderUin || '') === SELF_UIN) {
    log('v1 migration for uin=' + SELF_UIN);
    // Materials: v1 one object had elements [text, image]; v2 keeps it as template 1 (text+image).
    const templates = [];
    const rawMessages = Array.isArray(v1.template && v1.template.messages) ? v1.template.messages : [];
    for (const message of rawMessages) {
      const elements = Array.isArray(message && message.elements) ? message.elements : [];
      const text = elements.filter(el => el && el.type === 'text' && typeof el.text === 'string').map(el => el.text).join('');
      const img = elements.find(el => el && el.type === 'image' && el.file);
      const image = img ? { file: img.file, width: img.width || 0, height: img.height || 0, md5: img.md5 || '', picSubType: img.picSubType, picType: img.picType } : null;
      if (text.trim() || image) templates.push({ id: newId('tpl'), text, images: image ? [image] : [] });
    }
    if (!templates.length) templates.push(blankTemplate());
    cfg.templates = templates;
    const codes = Array.isArray(v1.groups) ? [...new Set(v1.groups.map(String).filter(c => /^\d{5,12}$/.test(c)))] : [];
    cfg.selectedGroups = codes.map(code => ({
      groupCode: code,
      groupName: code,
      avatarUrl: avatarUrlForGroup(code),
    }));
    const sched = scheduler.normalizeSchedule(v1.schedule || {});
    if (codes.length) {
      cfg.scheduleGroups = [{ id: newId('sg'), name: '发送组1', groupCodes: codes, schedule: sched }];
    }
    // Stop old v1 runtime from executing its own schedule. V2 has taken over.
    try {
      const fresh = readJson(V1_CONFIG_FILE, null);
      if (fresh && fresh.schedule && fresh.schedule.enabled) {
        fresh.schedule.enabled = false;
        writeJsonAtomic(V1_CONFIG_FILE, fresh);
        log('old v1 schedule disabled after migration');
      }
    } catch (e) { log('v1 disable failed: ' + e.message); }
  }
  writeJsonAtomic(accountConfigFile(SELF_KEY), cfg);
  return cfg;
}

function loadEnabledState() {
  let e = readJson(ENABLED_FILE, null);
  if (!e || typeof e !== 'object' || !Array.isArray(e.enabledUins)) {
    // One-time migration: preserve the per-account enabled set from v6, then retire the old process.
    const legacyV6Enabled = readJson(path.join(LEGACY_V6_DIR, 'enabled.json'), null);
    let initialUins = null;
    if (legacyV6Enabled && Array.isArray(legacyV6Enabled.enabledUins)) initialUins = legacyV6Enabled.enabledUins;
    if (!initialUins) {
      // Fallbacks for very old single-active development layouts.
      let uin = '';
      const legacyV5Active = readJson(path.join(LEGACY_V5_DIR, 'active.json'), null);
      const legacyV4Active = readJson(path.join(LEGACY_V4_DIR, 'active.json'), null);
      const legacyV3Active = readJson(path.join(LEGACY_V3_DIR, 'active.json'), null);
      const legacyActive = readJson(path.join(LEGACY_V2_DIR, 'active.json'), null);
      if (legacyV5Active && typeof legacyV5Active.activeUin === 'string') uin = String(legacyV5Active.activeUin || '');
      else if (legacyV4Active && typeof legacyV4Active.activeUin === 'string') uin = String(legacyV4Active.activeUin || '');
      else if (legacyV3Active && typeof legacyV3Active.activeUin === 'string') uin = String(legacyV3Active.activeUin || '');
      else if (legacyActive && typeof legacyActive.activeUin === 'string') uin = String(legacyActive.activeUin || '');
      else if (V1_SNAPSHOT && /^\d{5,12}$/.test(String(V1_SNAPSHOT.senderUin || ''))) uin = String(V1_SNAPSHOT.senderUin);
      initialUins = /^\d{5,12}$/.test(uin) ? [uin] : [];
    }
    e = { schema: 1, enabledUins: initialUins, updatedAt: Date.now(), migratedFrom: 'v6-enabled' };
    try { writeJsonAtomic(ENABLED_FILE, e); } catch (_) {}
    // Retire v6 and older runtimes. v6 reads its enabled.json; older versions read legacy active.json files.
    try { writeJsonAtomic(path.join(LEGACY_V6_DIR, 'enabled.json'), { schema: 1, enabledUins: [], updatedAt: Date.now(), retiredBy: 'v1.1' }); } catch (_) {}
    try { writeJsonAtomic(path.join(LEGACY_V5_DIR, 'active.json'), { activeUin: '', updatedAt: Date.now(), retiredBy: 'v6' }); } catch (_) {}
    try { writeJsonAtomic(path.join(LEGACY_V4_DIR, 'active.json'), { activeUin: '', updatedAt: Date.now(), retiredBy: 'v5' }); } catch (_) {}
    try { writeJsonAtomic(path.join(LEGACY_V3_DIR, 'active.json'), { activeUin: '', updatedAt: Date.now(), retiredBy: 'v4' }); } catch (_) {}
    try { writeJsonAtomic(path.join(LEGACY_V2_DIR, 'active.json'), { activeUin: '', updatedAt: Date.now(), retiredBy: 'v3' }); } catch (_) {}
  }
  e.schema = 1;
  e.enabledUins = [...new Set((Array.isArray(e.enabledUins) ? e.enabledUins : []).map(v => String(v || '')).filter(v => /^\d{5,12}$/.test(v)))];
  return e;
}

function normalizeImage(image) {
  if (!image || typeof image !== 'object' || typeof image.file !== 'string') return null;
  const abs = path.resolve(DATA_DIR, image.file);
  if (!abs.startsWith(path.resolve(DATA_DIR) + path.sep)) return null;
  if (!fs.existsSync(abs)) return null;
  return {
    file: image.file.replace(/\\/g, '/'), width: Math.max(0, Number(image.width) || 0), height: Math.max(0, Number(image.height) || 0),
    md5: String(image.md5 || ''), picSubType: Number.isFinite(Number(image.picSubType)) ? Number(image.picSubType) : 0,
    picType: Number.isFinite(Number(image.picType)) ? Number(image.picType) : 0, name: String(image.name || path.basename(abs)).slice(0, 120),
  };
}

function normalizeImportedConfig(raw, uin) {
  const base = defaultAccountConfig(uin);
  if (!raw || typeof raw !== 'object') return base;
  base.profile = { ...base.profile, ...(raw.profile || {}) }; base.profile.uin = String(uin); base.profile.avatarUrl = avatarUrlForUser(uin);
  base.selectedGroups = (Array.isArray(raw.selectedGroups) ? raw.selectedGroups : []).filter(g => g && /^\d{5,12}$/.test(String(g.groupCode || ''))).map(g => ({
    groupCode: String(g.groupCode), groupName: String(g.groupName || g.groupCode), avatarUrl: avatarUrlForGroup(g.groupCode), memberCount: Number(g.memberCount) || 0,
  }));
  const tpls = (Array.isArray(raw.templates) ? raw.templates : []).map(t => ({ id: /^tpl-[A-Za-z0-9-]+$/.test(String(t.id || '')) ? String(t.id) : newId('tpl'), text: typeof t.text === 'string' ? t.text.slice(0, 12000) : '', images: normalizeTemplateImages(t) }));
  base.templates = tpls.length ? tpls : [blankTemplate()];
  const sgs = (Array.isArray(raw.scheduleGroups) ? raw.scheduleGroups : []).map(g => ({
    id: /^sg-[A-Za-z0-9-]+$/.test(String(g.id || '')) ? String(g.id) : newId('sg'), name: String(g.name || '发送组').trim().slice(0, 30) || '发送组',
    groupCodes: [...new Set((Array.isArray(g.groupCodes) ? g.groupCodes : []).map(String).filter(c => /^\d{5,12}$/.test(c)))], schedule: scheduler.normalizeSchedule(g.schedule || {}),
  }));
  base.scheduleGroups = sgs.length ? sgs : [newScheduleGroup('发送组1', [])];
  base.revision = Math.max(1, Number(raw.revision) || 1); base.updatedAt = Number(raw.updatedAt) || Date.now();
  return base;
}

let accountConfig = null;
let runtime = null;
let enabledState = null;
let initialized = false;
let tickBusy = false;
let sendBusy = false;
let groupFetchPromise = null;
let groupCollector = null;

function defaultRuntime() { return { schema: 3, states: {}, logs: [], totalRuns: 0, updatedAt: Date.now() }; }
function parseRuntimeLogText(text) {
  const entries = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { const item = JSON.parse(line); if (item && typeof item === 'object') entries.push(item); } catch (_) {}
  }
  return entries;
}
function loadRuntimeLogsFromDisk() {
  let all = [];
  for (const file of [accountRuntimeLogFile(SELF_KEY) + '.1', accountRuntimeLogFile(SELF_KEY)]) {
    try { if (fs.existsSync(file)) all = all.concat(parseRuntimeLogText(fs.readFileSync(file, 'utf8'))); } catch (_) {}
  }
  return all.slice(-MAX_LOG_ENTRIES);
}
function appendRuntimeLogFile(entry) {
  const file = accountRuntimeLogFile(SELF_KEY); const line = JSON.stringify(entry) + '\n';
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    let size = 0; try { size = fs.statSync(file).size; } catch (_) {}
    if (size > 0 && size + Buffer.byteLength(line) > RUNTIME_LOG_MAX_BYTES) {
      const rotated = file + '.1'; try { fs.rmSync(rotated, { force: true }); } catch (_) {}
      fs.renameSync(file, rotated); size = 0;
    }
    if (size === 0 && !fs.existsSync(file)) fs.writeFileSync(file, '');
    fs.appendFileSync(file, line, 'utf8');
  } catch (e) { log('append runtime log failed: ' + e.message); }
}
function clearRuntimeLogs() {
  runtime.logs = [];
  for (const file of [accountRuntimeLogFile(SELF_KEY), accountRuntimeLogFile(SELF_KEY) + '.1']) {
    try { fs.rmSync(file, { force: true }); } catch (_) {}
  }
}
function migrateLegacyRuntimeIfNeeded() {
  if (fs.existsSync(accountRuntimeFile(SELF_KEY))) return;
  const legacyFile = path.join(LEGACY_V6_DIR, 'accounts', SELF_KEY, 'runtime.json');
  const legacy = readJson(legacyFile, null);
  if (!legacy || typeof legacy !== 'object') return;
  const stateOnly = { ...legacy, schema: 3, updatedAt: legacy.updatedAt || Date.now() }; delete stateOnly.logs;
  writeJsonAtomic(accountRuntimeFile(SELF_KEY), stateOnly);
  if (Array.isArray(legacy.logs) && legacy.logs.length) {
    try { fs.mkdirSync(accountDir(SELF_KEY), { recursive: true }); fs.writeFileSync(accountRuntimeLogFile(SELF_KEY), legacy.logs.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8'); } catch (_) {}
  }
}
function loadRuntime() {
  const raw = readJson(accountRuntimeFile(SELF_KEY), null);
  const base = defaultRuntime();
  let logs = loadRuntimeLogsFromDisk();
  if (raw && typeof raw === 'object' && Array.isArray(raw.logs) && raw.logs.length) {
    if (!logs.length) { logs = raw.logs.slice(-MAX_LOG_ENTRIES); for (const entry of logs) appendRuntimeLogFile(entry); }
  }
  const state = raw && typeof raw === 'object' ? raw : {};
  return { ...base, ...state, schema: 3, states: state.states && typeof state.states === 'object' ? state.states : {}, logs: logs.slice(-MAX_LOG_ENTRIES) };
}
function saveConfig() { try { writeJsonAtomic(accountConfigFile(SELF_KEY), accountConfig); } catch (e) { log('save config failed: ' + e.message); } }
function saveRuntime() {
  try {
    runtime.logs = (runtime.logs || []).slice(-MAX_LOG_ENTRIES); runtime.updatedAt = Date.now();
    const { logs: omittedLogs, ...stateOnly } = runtime; // State changes rewrite a small JSON; log history is append-only elsewhere.
    writeJsonAtomic(accountRuntimeFile(SELF_KEY), { ...stateOnly, schema: 3 });
  } catch (e) { log('save runtime failed: ' + e.message); }
}
function addLog(entry) { const record = { at: Date.now(), ...entry }; runtime.logs.push(record); runtime.logs = runtime.logs.slice(-MAX_LOG_ENTRIES); appendRuntimeLogFile(record); }
function reloadEnabled() { enabledState = loadEnabledState(); return enabledState; }
function selfIsEnabled() { return !!SELF_UIN && reloadEnabled().enabledUins.includes(SELF_UIN); }
function publicEnabled() {
  const e = reloadEnabled(); const uins = e.enabledUins.slice();
  return { isActive: uins.includes(SELF_UIN), enabledUins: uins, enabledCount: uins.length };
}

/* ─────────────────────────── QQ 内核调用和事件收集 ─────────────────────────── */

const pendingNT = new Map();
const hookedWindows = new WeakSet();
let outgoingTapInstalled = false;
function isAlive(wc) { try { return !!wc && !wc.isDestroyed(); } catch (_) { return false; } }
function isSettingUrl(url) { return typeof url === 'string' && url.includes('#/setting'); }
function isQqPage(url) { return typeof url === 'string' && url.startsWith('app://') && !/hiddenWindow\.html/i.test(url); }
function getInvokeWc() {
  let wcs = [];
  try { wcs = BrowserWindow.getAllWindows().map(w => w.webContents).filter(isAlive); } catch (_) {}
  return wcs.find(wc => isQqPage(wc.getURL()) && /#\/main(\/|$)|\/main\/message/.test(wc.getURL())) || wcs.find(wc => isSettingUrl(wc.getURL())) || wcs.find(wc => isQqPage(wc.getURL())) || wcs[0] || null;
}
function getWcById(id) { try { return BrowserWindow.getAllWindows().map(w => w.webContents).filter(isAlive).find(wc => wc.id === Number(id)) || null; } catch (_) { return null; } }
function invokeNT(cmdName, args, timeoutMs = 15000) {
  return new Promise(resolve => {
    const wc = getInvokeWc();
    if (!wc) return resolve({ __error: '没有可用的 QQ 窗口' });
    const callbackId = crypto.randomUUID();
    let settled = false;
    const finish = value => { if (settled) return; settled = true; clearTimeout(timer); pendingNT.delete(callbackId); resolve(value); };
    const timer = setTimeout(() => finish({ __timeout: true }), timeoutMs);
    pendingNT.set(callbackId, finish);
    const fakeEvent = { sender: { id: wc.id, isDestroyed: () => false, send: (_c, meta, result) => { if (meta && meta.callbackId === callbackId) finish(result); } } };
    try {
      ipcMain.emit('RM_IPCFROM_RENDERER' + wc.id, fakeEvent,
        { type: 'request', callbackId, eventName: 'ntApi', peerId: wc.id },
        { cmdName, cmdType: 'invoke', payload: args });
    } catch (e) { finish({ __error: (e && e.message) || String(e) }); }
  });
}

function installOutgoingTap() {
  if (outgoingTapInstalled) return;
  outgoingTapInstalled = true;
  const original = ipcMain.emit.bind(ipcMain);
  ipcMain.emit = function (channel, ...args) {
    try {
      if (typeof channel === 'string' && channel.startsWith('RM_IPCFROM_RENDERER')) {
        const req = args.find(a => a && typeof a === 'object' && typeof a.cmdName === 'string');
        if (req && req.cmdName === 'nodeIKernelMsgService/getMsgsByMsgId' && Array.isArray(req.payload)) {
          const request = req.payload[0]; const group = request && request.peer && request.peer.chatType === 2 ? String(request.peer.peerUid || '') : '';
          if (/^\d{5,12}$/.test(group) && Array.isArray(request.msgIds)) rememberMsgIds(group, request.msgIds);
        }
        if (DEBUG && req) log('outgoing ' + req.cmdName + ' pid=' + process.pid);
      }
    } catch (_) {}
    return original(channel, ...args);
  };
}
function installSendIntercept(wc) {
  const flag = '__tiiSendIntercept_' + BUILD;
  if (!isAlive(wc) || wc[flag]) return;
  wc[flag] = true;
  const originalSend = wc.send;
  wc.send = function (channel, ...args) {
    try {
      if (typeof channel === 'string' && channel.includes('RM_IPCFROM_')) {
        const meta = args[0];
        if (meta && meta.callbackId && pendingNT.has(meta.callbackId)) {
          const done = pendingNT.get(meta.callbackId); pendingNT.delete(meta.callbackId); done(args[1]); return;
        }
        handleIncomingEvent(args);
      }
    } catch (e) { log('send intercept error: ' + e.message); }
    return originalSend.apply(this, [channel, ...args]);
  };
}

function handleIncomingEvent(args) {
  try {
    const req = args && args[1];
    const cmd = req && req.cmdName;
    if (!cmd || !groupCollector) return;
    if (cmd.includes('onGroupListUpdate')) {
      const list = req.payload && Array.isArray(req.payload.groupList) ? req.payload.groupList : [];
      for (const g of list) {
        const code = String(g.groupCode || g.groupUin || '');
        if (!/^\d{5,12}$/.test(code)) continue;
        const old = groupCollector.map.get(code) || {};
        groupCollector.map.set(code, {
          ...old, groupCode: code, groupUin: String(g.groupUin || code), groupName: String(g.groupName || old.groupName || code),
          memberCount: Number(g.memberCount || old.memberCount || 0), isTop: g.isTop === true || old.isTop === true, isConf: g.isConf === true || old.isConf === true,
          memberRole: Number.isFinite(Number(g.memberRole)) ? Number(g.memberRole) : (old.memberRole || 0),
        });
      }
      if (list.length) groupCollector.onData();
    }
  } catch (e) { log('event parse error: ' + e.message); }
}

const KNOWN_IDS_FILE = path.join(DATA_DIR, 'known-msgids.json');
let knownMsgIds = readJson(KNOWN_IDS_FILE, {});
if (!knownMsgIds || typeof knownMsgIds !== 'object' || Array.isArray(knownMsgIds)) knownMsgIds = {};
function rememberMsgIds(group, ids) {
  try {
    const normalized = ids.map(String).filter(id => /^\d{5,32}$/.test(id)); if (!normalized.length) return;
    const before = Array.isArray(knownMsgIds[group]) ? knownMsgIds[group] : [];
    const merged = [...normalized, ...before.filter(id => !normalized.includes(id))].slice(0, 160);
    if (JSON.stringify(merged) === JSON.stringify(before)) return;
    knownMsgIds[group] = merged; writeJsonAtomic(KNOWN_IDS_FILE, knownMsgIds);
  } catch (_) {}
}

/* ─────────────────────────── 头像、资料和群聊列表 ─────────────────────────── */

const avatarMem = new Map();
async function fetchAvatarData(url) {
  if (!url) return '';
  if (avatarMem.has(url)) return avatarMem.get(url);
  const hash = crypto.createHash('md5').update(url).digest('hex');
  const cacheFile = path.join(AVATAR_CACHE, hash + '.json');
  let dataUrl = '';
  try { const hit = readJson(cacheFile, null); if (hit && hit.url === url && typeof hit.dataUrl === 'string') { avatarMem.set(url, hit.dataUrl); return hit.dataUrl; } } catch (_) {}
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0 && buf.length <= 3 * 1024 * 1024) {
        const mime = String(res.headers.get('content-type') || 'image/jpeg').split(';')[0] || 'image/jpeg';
        dataUrl = 'data:' + mime + ';base64,' + buf.toString('base64');
        try { writeJsonAtomic(cacheFile, { url, dataUrl, at: Date.now() }); } catch (_) {}
      }
    }
  } catch (e) { log('avatar fetch failed: ' + e.message); }
  if (dataUrl) avatarMem.set(url, dataUrl);
  return dataUrl;
}

let profileLoaded = false;
async function refreshProfile() {
  if (profileLoaded) return accountConfig.profile;
  profileLoaded = true;
  let nickname = '';
  try {
    const wc = getInvokeWc();
    if (wc) {
      nickname = await wc.executeJavaScript(`(() => {
        try {
          const primary = document.querySelector('.user-profile-card, .profile-card, .sidebar__profile') || document.body;
          const lines = String((primary && primary.innerText) || '').split(/\\n+/).map(s => s.trim()).filter(Boolean);
          const first = lines[0] || '';
          if (first && first.length <= 40 && !/编辑个性签名|登录|消息|联系人/.test(first)) return first;
          return '';
        } catch (_) { return ''; }
      })()`, true);
    }
  } catch (_) {}
  if (!nickname || typeof nickname !== 'string') nickname = accountConfig.profile.nickname || ('QQ ' + SELF_UIN);
  if (nickname !== accountConfig.profile.nickname) { accountConfig.profile.nickname = nickname; saveConfig(); }
  return accountConfig.profile;
}

function normalizeGroup(raw) {
  return {
    groupCode: raw.groupCode, groupUin: raw.groupUin || raw.groupCode, groupName: raw.groupName || raw.groupCode,
    memberCount: raw.memberCount || 0, isTop: raw.isTop === true, isConf: raw.isConf === true, memberRole: raw.memberRole || 0,
    avatarUrl: avatarUrlForGroup(raw.groupCode), avatarDataUrl: '',
  };
}

async function fetchGroupsFresh() {
  const map = new Map();
  await new Promise(resolve => {
    let finished = false; let quietTimer = null; let maxTimer = null;
    const done = () => { if (finished) return; finished = true; clearTimeout(quietTimer); clearTimeout(maxTimer); groupCollector = null; resolve(); };
    groupCollector = { map, onData: () => { clearTimeout(quietTimer); quietTimer = setTimeout(done, 700); } };
    maxTimer = setTimeout(done, 5000);
    invokeNT('nodeIKernelGroupService/getGroupList', [true, null], 8000).then(res => {
      if (res && (res.__timeout || res.__error || (res.result && res.result !== 0))) { log('getGroupList failed: ' + JSON.stringify(toPlain(res)).slice(0, 400)); done(); }
    }).catch(done);
  });
  let groups = [...map.values()].map(normalizeGroup);
  groups.sort((a, b) => (Number(b.isTop) - Number(a.isTop)) || (b.memberCount - a.memberCount) || a.groupName.localeCompare(b.groupName, 'zh-CN'));
  // qlogo avatars: fetch a bounded amount concurrently and cache them as data URLs.
  let cursor = 0;
  const worker = async () => { while (cursor < groups.length) { const g = groups[cursor++]; try { g.avatarDataUrl = await fetchAvatarData(g.avatarUrl); } catch (_) {} } };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  return groups;
}

async function fetchGroups() {
  if (groupFetchPromise) return groupFetchPromise;
  groupFetchPromise = (async () => {
    let groups = [];
    try { groups = await fetchGroupsFresh(); } catch (e) { log('fetch groups error: ' + ((e && e.stack) || e)); }
    if (groups.length) {
      try { writeJsonAtomic(accountGroupsCacheFile(SELF_KEY), { at: Date.now(), groups }); } catch (_) {}
    } else {
      const cached = readJson(accountGroupsCacheFile(SELF_KEY), null);
      if (cached && Array.isArray(cached.groups)) groups = cached.groups;
    }
    log('groups loaded uin=' + SELF_UIN + ' count=' + groups.length);
    return groups;
  })();
  try { return await groupFetchPromise; } finally { groupFetchPromise = null; }
}

/* ─────────────────────────── 公开状态 ─────────────────────────── */

function deepClone(value) { return JSON.parse(JSON.stringify(value)); }
const thumbnailDataUrlCache = new Map();
const thumbnailUnavailable = new Set();
function mimeForExtension(ext) { return ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : 'image/png'; }
function ensureThumbnail(image) {
  if (!image || !nativeImage) return null;
  const abs = path.resolve(DATA_DIR, image.file); const ext = path.extname(abs).slice(1).toLowerCase();
  if (!IMG_EXT.has(ext) || !fs.existsSync(abs)) return null;
  let md5 = /^[a-f0-9]{32}$/i.test(String(image.md5 || '')) ? String(image.md5).toLowerCase() : '';
  if (!md5) { try { md5 = crypto.createHash('md5').update(fs.readFileSync(abs)).digest('hex'); } catch (_) { return null; } }
  const outExt = ext === 'jpg' || ext === 'jpeg' ? 'jpg' : 'png';
  const out = path.join(THUMB_DIR, md5 + '-' + THUMBNAIL_MAX_PX + '.' + outExt);
  if (!fs.existsSync(out)) {
    try {
      fs.mkdirSync(THUMB_DIR, { recursive: true });
      const source = nativeImage.createFromPath(abs); const size = source.getSize();
      if (!size || !size.width || !size.height) throw new Error('nativeImage returned empty image');
      const scale = Math.min(1, THUMBNAIL_MAX_PX / Math.max(size.width, size.height));
      const resized = scale < 1 ? source.resize({ width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)), quality: 'good' }) : source;
      const buffer = outExt === 'jpg' ? resized.toJPEG(82) : resized.toPNG();
      if (!buffer || !buffer.length) throw new Error('thumbnail encode returned empty buffer');
      const tmp = out + '.' + process.pid + '.' + crypto.randomBytes(3).toString('hex') + '.tmp';
      fs.writeFileSync(tmp, buffer);
      try { if (!fs.existsSync(out)) fs.renameSync(tmp, out); else fs.rmSync(tmp, { force: true }); } catch (e) { try { fs.rmSync(tmp, { force: true }); } catch (_) {} if (!fs.existsSync(out)) throw e; }
    } catch (e) {
      if (!thumbnailUnavailable.has(abs)) { thumbnailUnavailable.add(abs); log('thumbnail unavailable ' + path.basename(abs) + ': ' + e.message); }
      return null;
    }
  }
  try { const st = fs.statSync(out); return { file: out, mime: mimeForExtension(outExt), mtimeMs: st.mtimeMs, size: st.size }; } catch (_) { return null; }
}
function thumbnailDataUrl(thumb) {
  const key = thumb.file + '|' + thumb.mtimeMs + '|' + thumb.size; let cached = thumbnailDataUrlCache.get(key);
  if (!cached) {
    const buf = fs.readFileSync(thumb.file); cached = 'data:' + thumb.mime + ';base64,' + buf.toString('base64');
    if (thumbnailDataUrlCache.size >= 120) { const first = thumbnailDataUrlCache.keys().next().value; thumbnailDataUrlCache.delete(first); }
    thumbnailDataUrlCache.set(key, cached);
  }
  return cached;
}
function publicImage(image) {
  if (!image) return null;
  let previewUrl = ''; let previewKind = 'none';
  const thumb = ensureThumbnail(image);
  if (thumb) { try { previewUrl = thumbnailDataUrl(thumb); previewKind = 'thumbnail'; } catch (_) {} }
  if (!previewUrl) {
    // Rare fallback for formats nativeImage cannot decode: keep preview functional, but never inline originals in the normal path.
    try {
      const abs = path.resolve(DATA_DIR, image.file); const stat = fs.statSync(abs);
      if (stat.size <= 15 * 1024 * 1024) {
        const ext = path.extname(abs).slice(1).toLowerCase();
        previewUrl = 'data:' + mimeForExtension(ext) + ';base64,' + fs.readFileSync(abs).toString('base64'); previewKind = 'original-fallback';
      }
    } catch (_) {}
  }
  return { ...image, previewUrl, previewKind, previewMaxPx: THUMBNAIL_MAX_PX };
}

async function publicState() {
  reloadEnabled();
  const profile = await refreshProfile();
  const avatarDataUrl = await fetchAvatarData(avatarUrlForUser(SELF_UIN));
  const selected = [];
  for (const g of accountConfig.selectedGroups) selected.push({ ...g, avatarUrl: avatarUrlForGroup(g.groupCode), avatarDataUrl: await fetchAvatarData(avatarUrlForGroup(g.groupCode)) });
  const templates = accountConfig.templates.map(t => ({ id: t.id, text: t.text || '', images: (Array.isArray(t.images) ? t.images : []).map(publicImage) }));
  return {
    ok: true, version: PLUGIN_VERSION,
    self: { uin: SELF_UIN, nickname: profile.nickname, avatarUrl: avatarUrlForUser(SELF_UIN), avatarDataUrl },
    global: publicEnabled(),
    config: { selectedGroups: selected, templates, scheduleGroups: deepClone(accountConfig.scheduleGroups) },
    runtime: deepClone(runtime), revision: accountConfig.revision || 1, now: Date.now(),
  };
}

async function statusState() {
  reloadEnabled();
  const diskRuntime = readJson(accountRuntimeFile(SELF_KEY), null);
  // Prefer disk runtime: the active process writes it on every state change, and getStatus is a read-only poll.
  const rt = diskRuntime && typeof diskRuntime === 'object' ? diskRuntime : runtime;
  let rev = accountConfig.revision || 1;
  const diskCfg = readJson(accountConfigFile(SELF_KEY), null); if (diskCfg && Number(diskCfg.revision)) rev = Number(diskCfg.revision);
  const publicRuntime = deepClone(rt); publicRuntime.logs = deepClone((runtime && runtime.logs) || []);
  return { ok: true, global: publicEnabled(), runtime: publicRuntime, revision: rev, now: Date.now() };
}

/* ─────────────────────────── 模板图片上传 ─────────────────────────── */

function magicExtension(buffer) {
  if (!buffer || buffer.length < 12) return '';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) return 'png';
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return 'jpg';
  const six = buffer.slice(0, 6).toString('ascii'); if (six === 'GIF87a' || six === 'GIF89a') return 'gif';
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return '';
}
function imageDimensions(buffer, ext, fallback = {}) {
  try {
    if (ext === 'png' && buffer.length >= 24) return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
    if (ext === 'gif' && buffer.length >= 10) return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
    if ((ext === 'jpg' || ext === 'jpeg') && buffer.length > 4) {
      let i = 2; while (i + 9 < buffer.length) {
        if (buffer[i] !== 0xFF) { i++; continue; }
        const marker = buffer[i + 1]; if (marker === 0xD8 || marker === 0xD9) { i += 2; continue; }
        const length = buffer.readUInt16BE(i + 2);
        if ([0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF].includes(marker)) return { width: buffer.readUInt16BE(i + 7), height: buffer.readUInt16BE(i + 5) };
        i += 2 + Math.max(2, length);
      }
    }
  } catch (_) {}
  return { width: Math.max(1, Number(fallback.width) || 200), height: Math.max(1, Number(fallback.height) || 200) };
}
function imageTooLargeMessage() { return '图片超过 10MB，请换一张压缩后的图片'; }

async function importImageFromBase64(input) {
  const raw = String((input && input.dataBase64) || ''); const base64 = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
  let buffer; try { buffer = Buffer.from(base64, 'base64'); } catch (_) { return { ok: false, error: '图片数据无法读取' }; }
  if (!buffer.length) return { ok: false, error: '图片为空' };
  if (buffer.length > MAX_UPLOAD_BYTES) return { ok: false, error: imageTooLargeMessage() };
  const ext = magicExtension(buffer); if (!ext || !IMG_EXT.has(ext)) return { ok: false, error: '仅支持 PNG、JPG、GIF、WebP 图片' };
  const fileName = 'tpl-' + SELF_KEY + '-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex') + '.' + ext;
  const absolute = path.join(UPLOAD_DIR, fileName); fs.writeFileSync(absolute, buffer);
  const dims = imageDimensions(buffer, ext, {}); const md5 = crypto.createHash('md5').update(buffer).digest('hex');
  const image = { file: path.relative(DATA_DIR, absolute).replace(/\\/g, '/'), width: dims.width, height: dims.height, md5, picSubType: 0, picType: ext === 'gif' ? 2000 : 1001, name: String((input && input.fileName) || fileName).slice(0, 120) };
  log('image imported uin=' + SELF_UIN + ' ' + fileName + ' bytes=' + buffer.length + ' dim=' + dims.width + 'x' + dims.height);
  return { ok: true, image: publicImage(image) };
}

/* ─────────────────────────── 保存账号配置 ─────────────────────────── */

function validateDraft(input) {
  if (!input || typeof input !== 'object') return { error: '设置数据无效' };
  const allowedCodes = new Set((input.selectedGroups || []).map(g => String(g.groupCode)));
  if (!Array.isArray(input.selectedGroups)) return { error: '群聊选择无效' };
  for (const g of input.selectedGroups) if (!/^\d{5,12}$/.test(String(g.groupCode || ''))) return { error: '包含无效群号' };
  if (!Array.isArray(input.templates) || !input.templates.length) return { error: '至少需要保留模板1' };
  if (input.templates.length > 30) return { error: '模板数量最多 30 条' };
  for (let i = 0; i < input.templates.length; i++) {
    const t = input.templates[i] || {};
    if (typeof t.text !== 'string' || t.text.length > 12000) return { error: '模板' + (i + 1) + '的文字过长或格式错误' };
    if (t.text.length && !t.text.trim()) return { error: '模板' + (i + 1) + '不能只包含空白文字，请输入文字或移除图片/文本' };
    if (t.images !== undefined && !Array.isArray(t.images)) return { error: '模板' + (i + 1) + '的图片列表格式错误' };
    const rawImages = Array.isArray(t.images) ? t.images : (t.image ? [t.image] : []);
    if (rawImages.length > MAX_IMAGES_PER_TEMPLATE) return { error: '模板' + (i + 1) + '：多余9张可能会提高风控概率；每条模板最多只能添加 ' + MAX_IMAGES_PER_TEMPLATE + ' 张图片' };
    for (let k = 0; k < rawImages.length; k++) {
      if (!normalizeImage(rawImages[k])) return { error: '模板' + (i + 1) + '的第 ' + (k + 1) + ' 张图片不存在或已失效，请重新选择本地图片' };
    }
    const hasText = !!t.text.trim(); const hasImage = rawImages.length > 0;
    if (!hasText && !hasImage) return { error: '模板' + (i + 1) + '还没有内容：请填写文字或添加图片（至少填一项）' };
  }
  if (!Array.isArray(input.scheduleGroups) || !input.scheduleGroups.length) return { error: '至少需要一个发送组' };
  if (input.scheduleGroups.length > 30) return { error: '发送组最多 30 个' };
  const used = new Map(); const now = Date.now();
  for (let i = 0; i < input.scheduleGroups.length; i++) {
    const sg = input.scheduleGroups[i] || {}; const label = '发送组' + (i + 1);
    if (typeof sg.name !== 'string' || !sg.name.trim()) return { error: label + '的名称不能为空' };
    if (sg.name.trim().length > 30) return { error: label + '的名称太长（最多30字）' };
    if (!Array.isArray(sg.groupCodes)) return { error: label + '的目标群无效' };
    for (const code of sg.groupCodes) {
      if (!allowedCodes.has(String(code))) return { error: label + '包含未在第2步选中的群号 ' + code + '，请重新选择群聊' };
      if (used.has(String(code))) return { error: '群 ' + code + ' 同时被分配到了「' + used.get(String(code)) + '」和「' + sg.name.trim() + '」，请只保留一处' };
      used.set(String(code), sg.name.trim());
    }
    const rawSchedule = sg.schedule || {};
    if (rawSchedule.mode === 'weekly' && Array.isArray(rawSchedule.weekdays) && rawSchedule.weekdays.length === 0) return { error: label + '：每周模式至少需要选择一天' };
    const sc = scheduler.normalizeSchedule(sg.schedule || {});
    if (sc.enabled && !sg.groupCodes.length) return { error: label + '已启用定时，但还没有指定任何目标群聊' };
    if (sc.enabled) {
      const v = scheduler.validateSchedule(sc, now, { requireFuture: sc.mode === 'once' });
      if (v) return { error: label + '：' + v };
    }
  }
  return { error: '' };
}

function scheduleSignature(sg) { return JSON.stringify({ schedule: sg.schedule || {}, targets: sg.groupCodes || [] }); }
function computeNextFor(sg, state, now = Date.now(), resetAnchor = false) {
  if (!sg.schedule || !sg.schedule.enabled) return 0;
  if (sg.schedule.mode === 'interval') {
    if (resetAnchor || !state.intervalAnchorAt) state.intervalAnchorAt = now;
    return scheduler.nextOccurrence(sg.schedule, now, state);
  }
  return scheduler.nextOccurrence(sg.schedule, now, state);
}

function sanitizeTemplates(templates) {
  return templates.map(t => ({
    id: /^tpl-[A-Za-z0-9-]+$/.test(String(t.id || '')) ? String(t.id) : newId('tpl'),
    text: String(t.text || '').slice(0, 12000),
    images: (Array.isArray(t.images) ? t.images : (t.image ? [t.image] : [])).map(normalizeImage).filter(Boolean).slice(0, MAX_IMAGES_PER_TEMPLATE),
  }));
}
function sanitizeSelected(groups) {
  return groups.map(g => ({ groupCode: String(g.groupCode), groupName: String(g.groupName || g.groupCode).slice(0, 120), avatarUrl: avatarUrlForGroup(g.groupCode), memberCount: Number(g.memberCount) || 0 }));
}
function sanitizeScheduleGroups(groups) {
  return groups.map(g => ({ id: /^sg-[A-Za-z0-9-]+$/.test(String(g.id || '')) ? String(g.id) : newId('sg'), name: String(g.name || '发送组').trim().slice(0, 30), groupCodes: [...new Set(g.groupCodes.map(String))], schedule: scheduler.normalizeSchedule(g.schedule) }));
}

async function saveSettings(input) {
  const draft = { selectedGroups: input.selectedGroups, templates: input.templates, scheduleGroups: input.scheduleGroups };
  const check = validateDraft(draft); if (check.error) return { ok: false, error: check.error };
  const oldSigs = new Map(accountConfig.scheduleGroups.map(g => [g.id, scheduleSignature(g)]));
  const next = deepClone(accountConfig);
  next.selectedGroups = sanitizeSelected(draft.selectedGroups);
  next.templates = sanitizeTemplates(draft.templates);
  next.scheduleGroups = sanitizeScheduleGroups(draft.scheduleGroups);
  next.revision = (accountConfig.revision || 1) + 1; next.updatedAt = Date.now();
  accountConfig = normalizeImportedConfig(next, SELF_UIN);
  // normalizeImportedConfig keeps revision, but UUID-like ids survive because generated ids match tpl-/sg- pattern.
  accountConfig.revision = next.revision;
  saveConfig();
  const enabled = reloadEnabled();
  for (const sg of accountConfig.scheduleGroups) {
    const st = runtime.states[sg.id] || (runtime.states[sg.id] = {});
    const changed = oldSigs.get(sg.id) !== scheduleSignature(sg);
    if (!enabled.enabledUins.includes(SELF_UIN) || !sg.schedule.enabled) { st.nextRunAt = 0; continue; }
    if (changed || !st.nextRunAt) { st.intervalAnchorAt = 0; st.lastHandledKey = ''; st.nextRunAt = computeNextFor(sg, st, Date.now(), true); }
  }
  addLog({ kind: 'info', title: '设置已保存', detail: '模板 ' + accountConfig.templates.length + ' 条 · 已选群 ' + accountConfig.selectedGroups.length + ' 个 · 发送组 ' + accountConfig.scheduleGroups.length + ' 个' });
  saveRuntime();
  return { ok: true, state: await publicState() };
}

/* ─────────────────────────── 发送 ─────────────────────────── */

function makeTextElement(content) {
  return { elementType: 1, elementId: '', textElement: { content: String(content), atType: 0, atUid: '', atTinyId: '', atNtUid: '', subtype: 0, resourceId: '' } };
}
const preparedPictureCache = new Map();
function normalizeImageExtension(ext) { const e = String(ext || '').toLowerCase(); return e === 'jpeg' ? 'jpg' : e; }
async function preparePictureSource(image) {
  const absolute = path.resolve(DATA_DIR, image.file); const stat = await fs.promises.stat(absolute);
  const key = [absolute, stat.size, stat.mtimeMs, String(image.md5 || ''), String(image.width || ''), String(image.height || '')].join('|');
  const existing = preparedPictureCache.get(key); if (existing) return await existing;
  const job = (async () => {
    let ext = normalizeImageExtension(path.extname(absolute).slice(1)); let md5 = /^[a-f0-9]{32}$/i.test(String(image.md5 || '')) ? String(image.md5).toLowerCase() : '';
    let buffer = null;
    if (!md5 || !IMG_EXT.has(ext) || !Number(image.width) || !Number(image.height)) {
      buffer = await fs.promises.readFile(absolute);
      if (!md5) md5 = crypto.createHash('md5').update(buffer).digest('hex');
      const magic = normalizeImageExtension(magicExtension(buffer)); if (magic) ext = magic;
      if (!IMG_EXT.has(ext)) throw new Error('模板图片格式不受支持: ' + ext);
    }
    const dim = image.width && image.height ? { width: Number(image.width), height: Number(image.height) } : imageDimensions(buffer || await fs.promises.readFile(absolute), ext, {});
    return { absolute, ext, md5, fileName: md5 + '.' + ext, fileSize: stat.size, width: dim.width, height: dim.height };
  })();
  if (preparedPictureCache.size >= 256) preparedPictureCache.delete(preparedPictureCache.keys().next().value);
  preparedPictureCache.set(key, job);
  try { return await job; } catch (e) { if (preparedPictureCache.get(key) === job) preparedPictureCache.delete(key); throw e; }
}
async function ensurePreparedSendFile(source, dst, fileSize) {
  await fs.promises.mkdir(path.dirname(dst), { recursive: true });
  try { const st = await fs.promises.stat(dst); if (st.size === fileSize) return; } catch (_) {}
  if (path.resolve(dst) === source) return;
  await fs.promises.copyFile(source, dst);
}
async function makePicElement(image) {
  // Format, size and MD5 are cached by path/mtime; only the QQ rich-media path lookup + cache placement remain per send.
  const prep = await preparePictureSource(image); const { absolute, ext, md5, fileName, fileSize } = prep;
  let dst = '';
  try {
    const result = await invokeNT('nodeIKernelMsgService/getRichMediaFilePathForGuild', [{ path_info: { md5HexStr: md5, fileName, elementType: 2, elementSubType: 0, thumbSize: 0, needCreate: true, downloadType: 1, file_uuid: '' } }, null]);
    if (typeof result === 'string' && result) dst = result;
    else if (result && typeof result === 'object') dst = result.path || result.filePath || (result.result && (result.result.path || result.result.filePath)) || '';
  } catch (_) {}
  if (!dst) dst = path.join(SEND_CACHE, fileName);
  await ensurePreparedSendFile(absolute, dst, fileSize);
  let subType = Number.isFinite(Number(image.picSubType)) ? Number(image.picSubType) : 0; if (![0, 1].includes(subType)) subType = 0;
  let picType = Number.isFinite(Number(image.picType)) && Number(image.picType) > 0 ? Number(image.picType) : (ext === 'gif' ? 2000 : 1001);
  return { elementType: 2, elementId: '', picElement: { fileName, fileSize: String(fileSize), fileSubId: '', fileUuid: '', md5HexStr: md5, original: true, picWidth: prep.width, picHeight: prep.height, picSubType: subType, picType, sourcePath: dst, summary: '', thumbFileSize: 0 } };
}
function rawResultLooksOk(result) {
  if (result == null) return false; if (result.__timeout || result.__error) return false;
  if (Array.isArray(result)) return result.every(rawResultLooksOk);
  if (typeof result === 'object') {
    if (result.result === 0 || result.result === '0' || result.retCode === 0 || result.retcode === 0) return true;
    if (result.result && typeof result.result === 'object' && (result.result.result === 0 || result.result.retCode === 0)) return true;
    if (typeof result.result === 'string' && result.result && !/fail|error/i.test(result.result)) return true;
    if (result.msgId || (result.msgRecord && result.msgRecord.msgId)) return true;
  }
  if (typeof result === 'string') return result.length > 0 && !/fail|error/i.test(result);
  return !result.errMsg && !result.errorMsg && !result.__timeout;
}
function resultError(result) { if (!result || typeof result !== 'object') return ''; return String(result.errMsg || result.result?.errMsg || result.errorMsg || result.message || result.error || (result.__timeout ? '发送超时' : '')); }

async function sendTemplatesToGroup(groupCode) {
  const result = { group: groupCode, ok: false, messages: [], error: '' };
  for (let i = 0; i < accountConfig.templates.length; i++) {
    const tpl = accountConfig.templates[i]; const text = String(tpl.text || ''); const hasText = !!text.trim();
    const images = Array.isArray(tpl.images) ? tpl.images : (tpl.image ? [tpl.image] : []); const hasImage = images.length > 0;
    if (!hasText && !hasImage) { result.error = '模板' + (i + 1) + '没有文字或图片'; break; }
    if (hasText && !text.trim()) { result.error = '模板' + (i + 1) + '只有空白文字'; break; }
    const msgElements = []; if (hasText) msgElements.push(makeTextElement(text));
    for (const image of images) msgElements.push(await makePicElement(image));
    const raw = await invokeNT('nodeIKernelMsgService/sendMsg', [{ msgId: '0', peer: { chatType: 2, peerUid: String(groupCode), guildId: '' }, msgElements, msgAttributeInfos: new Map() }, null], 30000);
    const ok = rawResultLooksOk(raw); result.messages.push({ template: i + 1, ok, raw: toPlain(raw) });
    log('sendMsg group=' + groupCode + ' template=' + (i + 1) + '/' + accountConfig.templates.length + ' elements=' + msgElements.length + ' ok=' + ok + ' result=' + JSON.stringify(toPlain(raw)).slice(0, 700));
    if (!ok) { result.error = resultError(raw) || 'QQ 内核未接受发送请求'; break; }
    if (i < accountConfig.templates.length - 1) await new Promise(r => setTimeout(r, 650));
  }
  result.ok = !result.error && result.messages.length === accountConfig.templates.length && result.messages.every(m => m.ok);
  return result;
}

async function sendScheduleGroup(sgId, trigger) {
  if (sendBusy) return { ok: false, error: '正在发送中，请稍候' };
  const sg = accountConfig.scheduleGroups.find(g => g.id === sgId); if (!sg) return { ok: false, error: '找不到这个发送组' };
  if (!sg.groupCodes.length) return { ok: false, error: '「' + sg.name + '」还没有指定目标群' };
  const bad = accountConfig.templates.findIndex(t => (!String(t.text || '').trim() && !(Array.isArray(t.images) ? t.images.length : t.image)) || (String(t.text || '').length && !String(t.text).trim()));
  if (bad >= 0) return { ok: false, error: '模板' + (bad + 1) + '还没有有效内容，请先到模板编辑页填写文字或添加图片后保存' };
  sendBusy = true; const started = Date.now();
  const st = runtime.states[sg.id] || (runtime.states[sg.id] = {});
  const prevNext = Number(st.nextRunAt) || 0;
  st.lastStatus = 'sending'; st.lastRunAt = Date.now(); st.lastTrigger = trigger; saveRuntime();
  const results = [];
  try {
    for (let i = 0; i < sg.groupCodes.length; i++) {
      try { results.push(await sendTemplatesToGroup(sg.groupCodes[i])); } catch (e) { results.push({ group: sg.groupCodes[i], ok: false, error: (e && e.message) || String(e) }); }
      if (i < sg.groupCodes.length - 1) await new Promise(r => setTimeout(r, 1100 + Math.floor(Math.random() * 400)));
    }
    const ok = results.every(r => r.ok); st.lastStatus = ok ? 'success' : 'failed'; st.lastRunAt = Date.now(); st.lastDurationMs = Date.now() - started;
    st.lastRunMessage = ok ? '已向 ' + sg.groupCodes.map(c => '群 ' + c).join('、') + ' 发送 ' + accountConfig.templates.length + ' 条模板' : '发送失败：' + (results.find(r => !r.ok)?.error || '未知错误');
    st.lastRunDetail = JSON.stringify(results).slice(0, 2000); st.runCount = (st.runCount || 0) + 1; runtime.totalRuns = (runtime.totalRuns || 0) + 1;
    if (trigger !== 'manual') st.nextRunAt = prevNext; // scheduled caller has already advanced it
    addLog({ kind: ok ? 'success' : 'error', title: (trigger === 'manual' ? '测试发送' : '定时发送') + (ok ? '成功' : '失败') + ' · ' + sg.name, detail: st.lastRunMessage, groupId: sg.id, groups: sg.groupCodes.slice() });
    saveRuntime(); return { ok, results, state: await publicState() };
  } finally { sendBusy = false; }
}

async function setAccountEnabled(enabled) {
  const flags = reloadEnabled(); const wasEnabled = flags.enabledUins.includes(SELF_UIN);
  if (enabled) {
    // Validate this account only. Its switch never changes another QQ's enabled flag.
    for (const sg of accountConfig.scheduleGroups) {
      if (!sg.schedule.enabled) continue;
      if (!sg.groupCodes.length) return { ok: false, error: '「' + sg.name + '」已启用定时但未指定目标群，请先保存修正' };
      const v = scheduler.validateSchedule(sg.schedule, Date.now(), { requireFuture: sg.schedule.mode === 'once' });
      if (v) return { ok: false, error: '「' + sg.name + '」：' + v };
    }
    const badTpl = accountConfig.templates.findIndex(t => !String(t.text || '').trim() && !(Array.isArray(t.images) ? t.images.length : t.image));
    const anyEnabled = accountConfig.scheduleGroups.some(sg => sg.schedule.enabled && sg.groupCodes.length);
    if (badTpl >= 0 && anyEnabled) return { ok: false, error: '模板' + (badTpl + 1) + '还是空的，请先到模板编辑页填写并保存，再开启本账号插件' };
    if (!wasEnabled) {
      flags.enabledUins = [...new Set([...flags.enabledUins, SELF_UIN])]; flags.updatedAt = Date.now(); enabledState = flags;
      writeJsonAtomic(ENABLED_FILE, flags);
    }
    const now = Date.now();
    for (const sg of accountConfig.scheduleGroups) {
      const st = runtime.states[sg.id] || (runtime.states[sg.id] = {}); st.intervalAnchorAt = 0; st.lastHandledKey = '';
      st.nextRunAt = sg.schedule.enabled && sg.groupCodes.length ? computeNextFor(sg, st, now, true) : 0;
    }
    if (!wasEnabled) {
      addLog({ kind: 'info', title: '本账号插件已开启', detail: 'QQ ' + SELF_UIN + ' 独立启用；其他 QQ 的开关不受影响' });
      log('account enabled uin=' + SELF_UIN + ' enabled=' + flags.enabledUins.join(','));
    }
    saveRuntime();
    return { ok: true, state: await publicState() };
  }
  if (wasEnabled) {
    flags.enabledUins = flags.enabledUins.filter(v => v !== SELF_UIN); flags.updatedAt = Date.now(); enabledState = flags;
    writeJsonAtomic(ENABLED_FILE, flags);
    for (const st of Object.values(runtime.states)) { st.nextRunAt = 0; }
    addLog({ kind: 'info', title: '本账号插件已关闭', detail: 'QQ ' + SELF_UIN + ' 停止执行自身定时；其他 QQ 的开关不受影响' });
    saveRuntime(); log('account disabled uin=' + SELF_UIN + ' enabled=' + flags.enabledUins.join(','));
  }
  return { ok: true, state: await publicState() };
}

/* ─────────────────────────── 定时循环 ─────────────────────────── */

function occurrenceKey(schedule, dueAt) { return schedule.mode === 'once' ? 'once:' + schedule.onceAt : schedule.mode + ':' + dueAt; }

async function tick() {
  if (tickBusy || sendBusy) return;
  let flags = null; try { flags = readJson(ENABLED_FILE, null); } catch (_) {}
  if (!flags || !Array.isArray(flags.enabledUins) || !flags.enabledUins.includes(SELF_UIN) || !SELF_UIN) return;
  // Reload from disk so saved settings from the settings process are always authoritative.
  const diskCfg = readJson(accountConfigFile(SELF_KEY), null); if (diskCfg && diskCfg.schema === 2) accountConfig = normalizeImportedConfig(diskCfg, SELF_UIN);
  const diskRt = readJson(accountRuntimeFile(SELF_KEY), null); if (diskRt && typeof diskRt === 'object') runtime = { ...defaultRuntime(), ...diskRt, logs: (runtime && runtime.logs) || [] };
  tickBusy = true;
  try {
    const now = Date.now();
    for (const sg of accountConfig.scheduleGroups) {
      if (!sg.schedule.enabled) continue;
      const st = runtime.states[sg.id] || (runtime.states[sg.id] = {});
      if (!st.nextRunAt) { st.nextRunAt = computeNextFor(sg, st, now, true); saveRuntime(); continue; }
      if (now < st.nextRunAt) continue;
      const due = Number(st.nextRunAt); const key = occurrenceKey(sg.schedule, due); const grace = scheduler.graceFor(sg.schedule);
      if (st.lastHandledKey === key) { st.nextRunAt = scheduler.nextOccurrence(sg.schedule, now, st); saveRuntime(); continue; }
      if (now - due > grace) {
        st.lastHandledKey = key; st.lastStatus = 'missed'; st.lastRunAt = now; st.lastTrigger = 'scheduled'; st.lastRunMessage = '计划时间 ' + new Date(due).toLocaleString() + ' 已错过（QQ 未运行或本账号插件未启用），未补发';
        addLog({ kind: 'missed', title: '定时已错过 · ' + sg.name, detail: st.lastRunMessage, groupId: sg.id });
        if (sg.schedule.mode === 'once') { sg.schedule.enabled = false; accountConfig.updatedAt = now; accountConfig.revision = (accountConfig.revision || 1) + 1; saveConfig(); st.nextRunAt = 0; }
        else st.nextRunAt = scheduler.nextOccurrence(sg.schedule, now, st);
        saveRuntime(); continue;
      }
      st.lastHandledKey = key;
      if (sg.schedule.mode === 'once') { sg.schedule.enabled = false; accountConfig.updatedAt = now; accountConfig.revision = (accountConfig.revision || 1) + 1; saveConfig(); st.nextRunAt = 0; }
      else st.nextRunAt = scheduler.nextOccurrence(sg.schedule, Math.max(now, due + 1), st);
      saveRuntime();
      await sendScheduleGroup(sg.id, 'scheduled');
      break; // configuration/runtime may have changed; re-evaluate all groups on next tick
    }
  } catch (e) {
    log('tick error: ' + ((e && e.stack) || e));
    addLog({ kind: 'error', title: '调度异常', detail: (e && e.message) || String(e) }); saveRuntime();
  } finally { tickBusy = false; }
}

/* ─────────────────────────── 设置页桥接 ─────────────────────────── */

const methods = {
  async getState() { return await publicState(); },
  async getStatus() { return await statusState(); },
  async listGroups() { const groups = await fetchGroups(); return { ok: true, groups }; },
  async importImage([payload]) { return await importImageFromBase64(payload || {}); },
  async saveSettings([payload]) { return await saveSettings(payload || {}); },
  async setGlobalEnabled([enabled]) { return await setAccountEnabled(enabled === true); },
  async testScheduleGroup([id]) {
    if (!id) return { ok: false, error: '缺少发送组' };
    // Use disk config as source so the test sends exactly what was saved.
    const diskCfg = readJson(accountConfigFile(SELF_KEY), null); if (diskCfg && diskCfg.schema === 2) accountConfig = normalizeImportedConfig(diskCfg, SELF_UIN);
    const rtDisk = readJson(accountRuntimeFile(SELF_KEY), null); if (rtDisk && typeof rtDisk === 'object') runtime = { ...defaultRuntime(), ...rtDisk, logs: (runtime && runtime.logs) || [] };
    return await sendScheduleGroup(String(id), 'manual');
  },
  async clearLogs() { clearRuntimeLogs(); saveRuntime(); return { ok: true, state: await publicState() }; },
  async openDataDir() { try { await require('electron').shell.openPath(DATA_DIR); } catch (_) {} return { ok: true }; },
};

function bridgeBootstrap() {
  const methodsList = ['getState', 'getStatus', 'listGroups', 'importImage', 'saveSettings', 'setGlobalEnabled', 'testScheduleGroup', 'clearLogs', 'openDataDir'];
  return `(() => {
  const TOKEN = ${JSON.stringify(TOKEN)};
  const pending = new Map(); let seq = 0;
  function request(method, args) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('定时信息ING 主进程响应超时：' + method)); }, method === 'listGroups' || method === 'importImage' ? 90000 : 30000);
      pending.set(id, { resolve, reject, timer });
      console.debug(TOKEN + JSON.stringify({ id, method, args: args || [] }));
    });
  }
  window.__tiiBridge_${BUILD} = {
    resolve(id, payload) { const task = pending.get(id); if (!task) return; pending.delete(id); clearTimeout(task.timer); if (payload && payload.error) task.reject(new Error(payload.error)); else task.resolve(payload ? payload.result : undefined); }
  };
  const apiV3 = {
    ${methodsList.map(m => m + ': ' + (m === 'setGlobalEnabled' ? '(enabled) => request("setGlobalEnabled", [enabled])' : m === 'testScheduleGroup' ? '(id) => request("testScheduleGroup", [id])' : m === 'importImage' ? '(payload) => request("importImage", [payload])' : m === 'saveSettings' ? '(payload) => request("saveSettings", [payload])' : '() => request("' + m + '")')).join(',\n    ')}
  };
  // Stable handle: old development runtimes only know window.timedInfoIng; they may overwrite it later.
  window.timedInfoIngStable = apiV3;
  window.timedInfoIngV3 = apiV3;
  window.timedInfoIngV5 = apiV3;
  window.timedInfoIngV6 = apiV3;
  window.timedInfoIngV1p1 = apiV3;
  window.timedInfoIng = apiV3;
})();`;
}

function reply(wc, id, result, error) {
  if (!isAlive(wc)) return;
  const payload = JSON.stringify({ result, error: error || null });
  const bridge = 'window.__tiiBridge_' + BUILD;
  wc.executeJavaScript(bridge + ' && ' + bridge + '.resolve(' + Number(id) + ',' + payload + ')').catch(() => {});
}
function injectSettings(wc) {
  if (!isAlive(wc) || !isSettingUrl(wc.getURL())) return;
  let source = ''; try { source = fs.readFileSync(RENDERER_FILE, 'utf8'); } catch (e) { log('renderer missing: ' + e.message); return; }
  const wrapped = 'if (!window.__tiiSettingsUi_' + BUILD + ') { window.__tiiSettingsUi_' + BUILD + ' = true;\n' + source + '\n}';
  wc.executeJavaScript(bridgeBootstrap()).then(() => wc.executeJavaScript(wrapped)).then(() => log('settings renderer injected wc=' + wc.id + ' build=' + BUILD)).catch(e => log('settings inject failed: ' + ((e && e.message) || e)));
}
function hookWindow(win) {
  try {
    const wc = win && win.webContents; if (!isAlive(wc)) return;
    installSendIntercept(wc);
    if (hookedWindows.has(wc)) { if (!wc.isLoading()) injectSettings(wc); return; }
    hookedWindows.add(wc);
    wc.on('console-message', details => {
      try {
        const message = details && details.message; if (typeof message !== 'string' || !message.startsWith(TOKEN)) return;
        if (details.frame && details.frame !== wc.mainFrame) return;
        if (message.length > MAX_BRIDGE_REQUEST) { log('bridge request too large: ' + message.length); return; }
        const req = JSON.parse(message.slice(TOKEN.length));
        if (!Number.isSafeInteger(req.id) || !req.id || !Object.hasOwn(methods, req.method)) return;
        const args = Array.isArray(req.args) ? req.args : [];
        Promise.resolve().then(() => methods[req.method](args, wc)).then(result => reply(wc, req.id, result)).catch(e => reply(wc, req.id, null, (e && e.message) || String(e)));
      } catch (e) { log('bridge parse error: ' + ((e && e.message) || e)); }
    });
    for (const ev of ['did-finish-load', 'dom-ready', 'did-navigate-in-page']) wc.on(ev, () => injectSettings(wc));
    if (!wc.isLoading()) injectSettings(wc);
  } catch (e) { log('hook window failed: ' + ((e && e.stack) || e)); }
}

/* ─────────────────────────── 开发调试（最终版默认不运行） ─────────────────────────── */

async function debugAction(cmd) {
  if (!cmd || typeof cmd !== 'object') throw new Error('bad debug command');
  if (cmd.action === 'invoke') return inspectNative(await invokeNT(cmd.cmdName, Array.isArray(cmd.args) ? cmd.args : [], Number(cmd.timeoutMs) || 10000));
  if (cmd.action === 'invokePlain') return toPlain(await invokeNT(cmd.cmdName, Array.isArray(cmd.args) ? cmd.args : [], Number(cmd.timeoutMs) || 10000));
  if (cmd.action === 'exec') { const wc = cmd.wcId ? getWcById(cmd.wcId) : getInvokeWc(); if (!wc) throw new Error('no webContents'); return await wc.executeJavaScript(String(cmd.code || ''), true); }
  if (cmd.action === 'capture') { const wc = cmd.wcId ? getWcById(cmd.wcId) : getInvokeWc(); if (!wc) throw new Error('no webContents'); const image = await wc.capturePage(); const out = path.join(DATA_DIR, String(cmd.file || ('capture-' + wc.id + '.png')).replace(/[\\/:]/g, '_')); fs.writeFileSync(out, image.toPNG()); return { file: out, size: fs.statSync(out).size, dimensions: image.getSize() }; }
  if (cmd.action === 'windows') return BrowserWindow.getAllWindows().map(w => { const wc = w.webContents; return { id: wc.id, url: wc.getURL(), title: w.getTitle(), visible: w.isVisible(), bounds: w.getBounds() }; });
  if (cmd.action === 'state') return toPlain(await publicState());
  if (cmd.action === 'groups') return toPlain(await fetchGroups());
  if (cmd.action === 'importImage') return await importImageFromBase64(cmd.payload || {});
  if (cmd.action === 'prepareImage') return toPlain(await makePicElement(cmd.image || {}));
  throw new Error('unknown debug action: ' + cmd.action);
}
async function debugPoll() {
  const file = path.join(DATA_DIR, 'v2debug-command-' + process.pid + '.json');
  let raw; try { raw = fs.readFileSync(file, 'utf8'); } catch (_) { return; }
  try { fs.unlinkSync(file); } catch (_) {}
  let cmd; try { cmd = JSON.parse(raw); } catch (e) { return; }
  let result; let error = '';
  try { result = await debugAction(cmd); } catch (e) { error = (e && e.stack) || String(e); }
  try { writeJsonAtomic(path.join(DATA_DIR, 'v2debug-result-' + process.pid + '-' + String(cmd.id || Date.now()) + '.json'), { at: nowIso(), pid: process.pid, id: cmd.id || null, action: cmd.action || '', result: result === undefined ? null : toPlain(result), error }); } catch (_) {}
}

/* ─────────────────────────── 初始化 ─────────────────────────── */

async function init() {
  if (initialized) return; initialized = true;
  if (!SELF_UIN) {
    // Normal login-screen launches have no --from-multiple-login argument. Wait for the logged-in main window and map its profile nickname to our saved account list.
    for (let attempt = 0; attempt < 600 && !SELF_UIN; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 500));
      const detected = await detectSelfUinFromLoggedInWindow();
      if (detected) { SELF_UIN = detected; SELF_KEY = detected; log('account detected after login pid=' + process.pid + ' uin=' + detected); break; }
    }
    if (!SELF_UIN) {
      initialized = false; log('init deferred: waiting for QQ login pid=' + process.pid);
      setTimeout(() => { init().catch(e => log('init retry error: ' + ((e && e.stack) || e))); }, 5000).unref?.(); return;
    }
  }
  try { fs.mkdirSync(accountDir(SELF_KEY), { recursive: true }); } catch (_) {}
  accountConfig = migrateV1IfNeeded(); accountConfig = normalizeImportedConfig(accountConfig, SELF_UIN);
  migrateLegacyRuntimeIfNeeded(); runtime = loadRuntime(); enabledState = loadEnabledState();
  log('init build=' + BUILD + ' version=' + PLUGIN_VERSION + ' pid=' + process.pid + ' selfUin=' + SELF_UIN + ' data=' + DATA_DIR + ' enabled=' + enabledState.enabledUins.join(','));
  installOutgoingTap();
  app.on('browser-window-created', (_event, win) => hookWindow(win));
  for (const win of BrowserWindow.getAllWindows()) hookWindow(win);
  setInterval(() => { tick().catch(e => log('tick unhandled: ' + ((e && e.stack) || e))); }, 1000).unref?.();
  if (DEBUG) setInterval(() => { debugPoll().catch(e => log('debug poll error: ' + ((e && e.stack) || e))); }, 500).unref?.();
}

if (!globalThis['__timedInfoIngRuntime_' + BUILD]) globalThis['__timedInfoIngRuntime_' + BUILD] = { ready: init() };
await globalThis['__timedInfoIngRuntime_' + BUILD].ready;
