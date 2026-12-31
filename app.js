/* ============================================================
   폴틴(For teen) — 염광교회 중등부 심방노트
   바닐라 JS · IndexedDB · 외부 의존성 0 · 오프라인 PWA
   ============================================================ */
(function () {
  'use strict';

  /* ============================================================
     1. 상수 · 상태
     ============================================================ */
  var DB_NAME = 'forteen-simbang-db';
  var DB_VERSION = 2;
  var APP_VERSION = '1.1.0';

  var DAY_KO = ['월', '화', '수', '목', '금', '토', '일'];
  var GRADES = ['중1', '중2', '중3', '신입생'];
  var EVENT_CATEGORIES = ['예배', '수련회', '행사', '회의', '기타'];
  var CAL_FILTERS = [
    { key: 'ministry', label: '사역', dot: 'dot-ministry' },
    { key: 'visit', label: '심방', dot: 'dot-visit' },
    { key: 'birthday', label: '생일', dot: 'dot-birthday' },
    { key: 'exam', label: '시험', dot: 'dot-exam' }
  ];
  var GRADE_FILTERS = ['전체', '중1', '중2', '중3', '신입생'];
  var ACADEMY_COLORS = ['#5b4bce', '#2a8577', '#c0567b', '#b7791f', '#3b6fc9'];

  var REMINDERS = [
    { value: 'none', label: '알림 없음', minutes: 0 },
    { value: '10', label: '10분 전', minutes: 10 },
    { value: '30', label: '30분 전', minutes: 30 },
    { value: '60', label: '1시간 전', minutes: 60 },
    { value: '1440', label: '하루 전', minutes: 1440 }
  ];

  var nowDate = new Date();

  var state = {
    tab: 'home',
    students: [],
    visits: [],
    events: [],
    meta: {},
    studentQuery: '',
    studentFilter: '전체',
    visitFilter: 'planned',
    swReady: false,
    cal: {
      year: nowDate.getFullYear(),
      month: nowDate.getMonth(),
      view: 'month',
      selectedDate: todayStr(),
      filters: { ministry: true, visit: true, birthday: true, exam: true }
    }
  };

  var studentDraft = null;
  var visitDraft = null;
  var eventDraft = null;
  var modalState = { dismissable: true, onClose: null };

  /* ============================================================
     2. 아이콘 (인라인 SVG)
     ============================================================ */
  var ICONS = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5a1 1 0 0 1 2 0v6h6a1 1 0 1 1 0 2h-6v6a1 1 0 1 1-2 0v-6H5a1 1 0 1 1 0-2h6z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 1 0 4.6 13.4l4.2 4.3a1 1 0 0 0 1.4-1.4l-4.2-4.3A7.5 7.5 0 0 0 10.5 3Zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.4 5a1 1 0 0 0-1.4 1.4L10.6 12l-5.6 5.6A1 1 0 0 0 6.4 19l5.6-5.6 5.6 5.6a1 1 0 0 0 1.4-1.4L13.4 12l5.6-5.6A1 1 0 0 0 17.6 5L12 10.6z"/></svg>',
    chevron: '<svg class="chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.3 5.3a1 1 0 0 0-1.4 1.4L13.2 12l-5.3 5.3a1 1 0 0 0 1.4 1.4l6-6a1 1 0 0 0 0-1.4z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c-4 0-7 3-7 6.8 0 5 7 12.2 7 12.2s7-7.2 7-12.2c0-3.8-3-6.8-7-6.8Zm0 9.4a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4Zm0 2a7.2 7.2 0 1 1 0 14.4 7.2 7.2 0 0 1 0-14.4ZM11 7.4a1 1 0 0 1 2 0v4.2l2.8 1.7a1 1 0 1 1-1 1.7l-3.3-2a1 1 0 0 1-.5-.9Z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2a1 1 0 0 1 1 1v.8a5.7 5.7 0 0 1 4.7 5.6v3.2l1.6 2.7a1 1 0 0 1-.9 1.5H5.6a1 1 0 0 1-.9-1.5l1.6-2.7v-3.2A5.7 5.7 0 0 1 11 4v-.8a1 1 0 0 1 1-1Zm0 18.6a2.6 2.6 0 0 0 2.5-1.8h-5a2.6 2.6 0 0 0 2.5 1.8Z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2.5a1 1 0 0 1 1 1v.7h8v-.7a1 1 0 1 1 2 0v.7h1a2.5 2.5 0 0 1 2.5 2.5v11.3A2.5 2.5 0 0 1 19 20.5H5a2.5 2.5 0 0 1-2.5-2.5V6.7A2.5 2.5 0 0 1 5 4.2h1v-.7a1 1 0 0 1 1-1ZM4.5 9.2v8.8c0 .6.4 1 1 1h13c.6 0 1-.4 1-1V9.2Z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4c-.4 0-.8-.2-1.1-.5C7 16.2 3.5 13 3.5 8.9 3.5 6 5.8 3.8 8.6 3.8c1.5 0 2.7.7 3.4 1.7.7-1 1.9-1.7 3.4-1.7 2.8 0 5.1 2.2 5.1 5.1 0 4.1-3.5 7.3-7.4 11-.3.3-.7.5-1.1.5Z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17.3V20a1 1 0 0 0 1 1h2.7a1 1 0 0 0 .7-.3l9.9-9.9-3.4-3.4-9.9 9.9a1 1 0 0 0-.3.7Zm16.7-11.9a1 1 0 0 0 0-1.4l-1.7-1.7a1 1 0 0 0-1.4 0L16 3.9 19.4 7.3Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1h3.5a1 1 0 1 1 0 2h-1l-.8 13.1A2 2 0 0 1 14.7 21H9.3a2 2 0 0 1-2-1.9L6.5 6h-1a1 1 0 1 1 0-2H9Zm-1 3 .8 13h6.4l.8-13Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.3 5.8a1 1 0 0 1 .1 1.4l-10 11a1 1 0 0 1-1.5 0L4 13.6a1 1 0 1 1 1.4-1.4l4.2 4.2 9.3-10.2a1 1 0 0 1 1.4-.1Z"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a1 1 0 0 1 1 1v9.6l3-3a1 1 0 1 1 1.4 1.4l-4.7 4.7a1 1 0 0 1-1.4 0L6.6 12a1 1 0 1 1 1.4-1.4l3 3V4a1 1 0 0 1 1-1ZM4 18a1 1 0 0 1 1 1v1h14v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a1 1 0 0 1-1-1V4.4l-3 3A1 1 0 1 1 6.6 6l4.7-4.7a1 1 0 0 1 1.4 0L17.4 6A1 1 0 1 1 16 7.4l-3-3V14a1 1 0 0 1-1 1ZM4 18a1 1 0 0 1 1 1v1h14v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 4.5a1 1 0 0 1 .9-.5h3.8a1 1 0 0 1 .9.5l1 1.6H19a2.5 2.5 0 0 1 2.5 2.5v9.3A2.5 2.5 0 0 1 19 20.9H5a2.5 2.5 0 0 1-2.5-2.5V8.6A2.5 2.5 0 0 1 5 6.1h3.2ZM12 9.3a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4Zm0 2a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 4.5 5.4v6c0 4.4 3 8.2 7.5 9.7 4.5-1.5 7.5-5.3 7.5-9.7v-6Zm0 2.1 5.5 2.1v4.6c0 3.3-2.1 6.2-5.5 7.5-3.4-1.3-5.5-4.2-5.5-7.5V6.8Z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5a7.5 7.5 0 0 1 6.6 3.8l1.2-1.2A1 1 0 0 1 21.5 8v4.2a1 1 0 0 1-1 1h-4.2a1 1 0 1 1 0-2h1.6a5.5 5.5 0 1 0 .8 5.7 1 1 0 1 1 1.9.7A7.5 7.5 0 1 1 12 4.5Z"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.4 4.8 2.2 6.6 7 7-4.8.4-6.6 2.2-7 7-.4-4.8-2.2-6.6-7-7 4.8-.4 6.6-2.2 7-7ZM19 15c.2 2.2 1 3 3.2 3.2-2.2.2-3 1-3.2 3.2-.2-2.2-1-3-3.2-3.2 2.2-.2 3-1 3.2-3.2Z"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12A2.5 2.5 0 0 1 20.5 6v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5Zm2 4.5a1 1 0 0 0 0 2h8a1 1 0 1 0 0-2Zm0 4a1 1 0 1 0 0 2h8a1 1 0 1 0 0-2Zm0 4a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2Z"/></svg>',
    alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8a1 1 0 0 1 .9.5l9 15.6a1 1 0 0 1-.9 1.5H3a1 1 0 0 1-.9-1.5l9-15.6a1 1 0 0 1 .9-.5Zm-1 5.7v5a1 1 0 1 0 2 0v-5a1 1 0 1 0-2 0Zm1 8.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z"/></svg>'
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  /* ============================================================
     3. 기본 유틸
     ============================================================ */
  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function dateStrFromDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function todayStr() {
    return dateStrFromDate(new Date());
  }

  function validDateStr(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  }

  function validTimeStr(s) {
    return typeof s === 'string' && /^\d{2}:\d{2}$/.test(s);
  }

  function parseYMD(s) {
    if (!validDateStr(s)) return null;
    var p = s.split('-');
    return { y: parseInt(p[0], 10), m: parseInt(p[1], 10), d: parseInt(p[2], 10) };
  }

  // 로컬 자정 기준 Date
  function dateAtMidnight(s) {
    var p = parseYMD(s);
    if (!p) return new Date();
    return new Date(p.y, p.m - 1, p.d, 0, 0, 0, 0);
  }

  function addDays(dateStr, n) {
    var d = dateAtMidnight(dateStr);
    return dateStrFromDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  }

  // 오늘(자정) 기준 dateStr 까지 남은 일수 (0=오늘, 1=내일, -1=어제)
  function ddayNum(dateStr) {
    var today = dateAtMidnight(todayStr());
    var target = dateAtMidnight(dateStr);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function ddayText(n) {
    if (n === 0) return 'D-DAY';
    return n > 0 ? 'D-' + n : 'D+' + (-n);
  }

  function ddayClass(n) {
    if (n === 0) return 'is-today';
    if (n < 0) return 'is-past';
    if (n <= 3) return 'is-soon';
    return '';
  }

  // 월=0 ... 일=6
  function weekdayIdx(dateStr) {
    return (dateAtMidnight(dateStr).getDay() + 6) % 7;
  }

  function fmtDateShort(dateStr) {
    var p = parseYMD(dateStr);
    if (!p) return '';
    var d = new Date(p.y, p.m - 1, p.d);
    return (p.m) + '월 ' + p.d + '일 (' + DAY_KO[(d.getDay() + 6) % 7] + ')';
  }

  function fmtDateLong(dateStr) {
    var p = parseYMD(dateStr);
    if (!p) return '';
    var d = new Date(p.y, p.m - 1, p.d);
    return p.y + '년 ' + p.m + '월 ' + p.d + '일 (' + DAY_KO[(d.getDay() + 6) % 7] + ')';
  }

  function fmtDateRange(start, end) {
    if (!start && !end) return '';
    if (!end || start === end) return fmtDateShort(start || end);
    return fmtDateShort(start) + ' ~ ' + fmtDateShort(end);
  }

  function fmtTime(t) {
    if (!validTimeStr(t)) return '';
    var p = t.split(':');
    var h = parseInt(p[0], 10);
    var m = p[1];
    var ap = h < 12 ? '오전' : '오후';
    var hh = h % 12;
    if (hh === 0) hh = 12;
    return ap + ' ' + hh + ':' + m;
  }

  function hmToMin(t) {
    if (!validTimeStr(t)) return 0;
    var p = t.split(':');
    return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
  }

  function minToHm(min) {
    min = Math.max(0, Math.min(24 * 60, Math.round(min)));
    return pad2(Math.floor(min / 60)) + ':' + pad2(min % 60);
  }

  function formatBytes(n) {
    if (!n || n < 1024) return (n || 0) + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function toast(msg, duration) {
    var root = $('#toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    var ms = duration || 2600;
    setTimeout(function () {
      el.classList.add('is-out');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 280);
    }, ms);
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { a.remove(); } catch (e) {}
      URL.revokeObjectURL(url);
    }, 4000);
  }

  /* ============================================================
     4. IndexedDB
     ============================================================ */
  var dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB not supported'));
        return;
      }
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('students')) db.createObjectStore('students', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('visits')) db.createObjectStore('visits', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('events')) db.createObjectStore('events', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('IndexedDB open failed')); };
      req.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    });
    return dbPromise;
  }

  function dbReq(mode, storeName, fn) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(storeName, mode);
        var store = tx.objectStore(storeName);
        var result;
        var req = fn(store);
        if (req) {
          req.onsuccess = function () { result = req.result; };
        }
        tx.oncomplete = function () { resolve(result); };
        tx.onerror = function () { reject(tx.error || new Error('IndexedDB tx error')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB tx abort')); };
      });
    });
  }

  function dbGetAll(storeName) {
    return dbReq('readonly', storeName, function (s) { return s.getAll(); });
  }

  function dbPut(storeName, value) {
    return dbReq('readwrite', storeName, function (s) { return s.put(value); });
  }

  function dbDelete(storeName, key) {
    return dbReq('readwrite', storeName, function (s) { return s.delete(key); });
  }

  function dbClear(storeName) {
    return dbReq('readwrite', storeName, function (s) { return s.clear(); });
  }

  function dbReplaceAll(students, visits, events) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(['students', 'visits', 'events'], 'readwrite');
        var ss = tx.objectStore('students');
        var vs = tx.objectStore('visits');
        var es = tx.objectStore('events');
        ss.clear();
        vs.clear();
        es.clear();
        students.forEach(function (s) { ss.put(s); });
        visits.forEach(function (v) { vs.put(v); });
        (events || []).forEach(function (ev) { es.put(ev); });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error || new Error('IndexedDB tx error')); };
        tx.onabort = function () { reject(tx.error || new Error('IndexedDB tx abort')); };
      });
    });
  }

  /* ============================================================
     5. 데이터 정규화 · 상태 반영
     ============================================================ */
  function normalizeStudent(s) {
    s = s || {};
    var acads = Array.isArray(s.academies) ? s.academies : [];
    var exams = Array.isArray(s.exams) ? s.exams : [];
    return {
      id: s.id || uid('st'),
      name: String(s.name || '이름 없음'),
      grade: GRADES.indexOf(s.grade) !== -1 ? s.grade : '',
      className: String(s.className || ''),
      birthDate: validDateStr(s.birthDate) ? s.birthDate : '',
      school: String(s.school || ''),
      address: String(s.address || ''),
      academies: acads.map(function (a) {
        return {
          id: a.id || uid('ac'),
          name: String(a.name || ''),
          days: Array.isArray(a.days) ? a.days.filter(function (d) { return d >= 0 && d <= 6 && typeof d === 'number'; }) : [],
          start: validTimeStr(a.start) ? a.start : '',
          end: validTimeStr(a.end) ? a.end : ''
        };
      }),
      exams: exams.map(function (ex) {
        return {
          id: ex.id || uid('ex'),
          name: String(ex.name || ''),
          start: validDateStr(ex.start) ? ex.start : '',
          end: validDateStr(ex.end) ? ex.end : ''
        };
      }),
      memo: String(s.memo || ''),
      photo: typeof s.photo === 'string' && s.photo.indexOf('data:image') === 0 ? s.photo : '',
      sample: !!s.sample,
      createdAt: s.createdAt || new Date().toISOString(),
      updatedAt: s.updatedAt || new Date().toISOString()
    };
  }

  function normalizeVisit(v) {
    v = v || {};
    var status = ['planned', 'done', 'canceled'].indexOf(v.status) !== -1 ? v.status : 'planned';
    var reminder = String(v.reminder == null ? '30' : v.reminder);
    if (!REMINDERS.some(function (r) { return r.value === reminder; })) reminder = '30';
    return {
      id: v.id || uid('v'),
      studentId: String(v.studentId || ''),
      date: validDateStr(v.date) ? v.date : todayStr(),
      time: validTimeStr(v.time) ? v.time : '10:00',
      place: String(v.place || ''),
      memo: String(v.memo || ''),
      reminder: reminder,
      status: status,
      outcome: String(v.outcome || ''),
      completedAt: v.completedAt || null,
      createdAt: v.createdAt || new Date().toISOString(),
      updatedAt: v.updatedAt || new Date().toISOString()
    };
  }

  function normalizeEvent(ev) {
    ev = ev || {};
    var start = validDateStr(ev.start) ? ev.start : todayStr();
    var end = validDateStr(ev.end) && ev.end >= start ? ev.end : start;
    var category = EVENT_CATEGORIES.indexOf(ev.category) !== -1 ? ev.category : '기타';
    var reminder = String(ev.reminder == null ? '30' : ev.reminder);
    if (!REMINDERS.some(function (r) { return r.value === reminder; })) reminder = '30';
    var allDay = ev.allDay !== false;
    return {
      id: ev.id || uid('ev'),
      title: String(ev.title || '제목 없음'),
      start: start,
      end: end,
      allDay: allDay,
      startTime: !allDay && validTimeStr(ev.startTime) ? ev.startTime : '',
      endTime: !allDay && validTimeStr(ev.endTime) ? ev.endTime : '',
      category: category,
      place: String(ev.place || ''),
      memo: String(ev.memo || ''),
      reminder: reminder,
      sample: !!ev.sample,
      createdAt: ev.createdAt || new Date().toISOString(),
      updatedAt: ev.updatedAt || new Date().toISOString()
    };
  }

  async function loadAll() {
    var res = await Promise.all([dbGetAll('students'), dbGetAll('visits'), dbGetAll('events'), dbGetAll('meta')]);
    state.students = (res[0] || []).map(normalizeStudent);
    state.visits = (res[1] || []).map(normalizeVisit);
    state.events = (res[2] || []).map(normalizeEvent);
    state.meta = {};
    (res[3] || []).forEach(function (m) {
      if (m && m.key) state.meta[m.key] = m.value;
    });
  }

  function saveMeta(key, value) {
    state.meta[key] = value;
    return dbPut('meta', { key: key, value: value })['catch'](function () {});
  }

  function upsertState(storeName, item) {
    var list = state[storeName];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === item.id) {
        list[i] = item;
        return;
      }
    }
    list.push(item);
  }

  function getStudent(id) {
    for (var i = 0; i < state.students.length; i++) {
      if (state.students[i].id === id) return state.students[i];
    }
    return null;
  }

  function getVisit(id) {
    for (var i = 0; i < state.visits.length; i++) {
      if (state.visits[i].id === id) return state.visits[i];
    }
    return null;
  }

  /* ============================================================
     6. 계산 도우미 (D-Day · 학원 시간표)
     ============================================================ */
  function visitTimestamp(v) {
    var d = dateAtMidnight(v.date);
    var p = validTimeStr(v.time) ? v.time.split(':') : ['0', '0'];
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), parseInt(p[0], 10), parseInt(p[1], 10), 0, 0).getTime();
  }

  function nextBirthdayInfo(birthDate) {
    var p = parseYMD(birthDate);
    if (!p) return null;
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var next = new Date(today.getFullYear(), p.m - 1, p.d);
    if (next.getTime() < today.getTime()) next = new Date(today.getFullYear() + 1, p.m - 1, p.d);
    var days = Math.round((next.getTime() - today.getTime()) / 86400000);
    return {
      days: days,
      dateStr: dateStrFromDate(next),
      age: next.getFullYear() - p.y,
      month: p.m,
      day: p.d
    };
  }

  function upcomingBirthdays(maxDays) {
    var list = [];
    state.students.forEach(function (s) {
      var b = nextBirthdayInfo(s.birthDate);
      if (b && b.days <= maxDays) list.push({ student: s, info: b });
    });
    list.sort(function (a, b) { return a.info.days - b.info.days; });
    return list;
  }

  function examStatus(exam) {
    var start = exam.start || exam.end;
    var end = exam.end || exam.start;
    if (!start && !end) return null;
    if (!start) start = end;
    if (!end) end = start;
    var dStart = ddayNum(start);
    var dEnd = ddayNum(end);
    if (dEnd < 0) {
      return { past: true, start: start, end: end, dStart: dStart, dEnd: dEnd, text: '종료', cls: 'is-past' };
    }
    var text, cls;
    if (dStart > 0) {
      text = 'D-' + dStart;
      cls = dStart <= 3 ? 'is-soon' : '';
    } else if (dStart === 0) {
      text = 'D-DAY';
      cls = 'is-today';
    } else {
      text = '진행 중';
      cls = 'is-today';
    }
    return { past: false, start: start, end: end, dStart: dStart, dEnd: dEnd, text: text, cls: cls };
  }

  function upcomingExamsForStudent(s) {
    var list = [];
    (s.exams || []).forEach(function (ex) {
      var st = examStatus(ex);
      if (st && !st.past) list.push({ student: s, exam: ex, status: st });
    });
    list.sort(function (a, b) { return a.status.start < b.status.start ? -1 : a.status.start > b.status.start ? 1 : 0; });
    return list;
  }

  function upcomingExams() {
    var list = [];
    state.students.forEach(function (s) {
      upcomingExamsForStudent(s).forEach(function (item) { list.push(item); });
    });
    list.sort(function (a, b) {
      if (a.status.start < b.status.start) return -1;
      if (a.status.start > b.status.start) return 1;
      return 0;
    });
    return list;
  }

  function plannedVisits() {
    return state.visits.filter(function (v) { return v.status === 'planned'; });
  }

  /* ---------------- 사역 일정 도우미 ---------------- */

  function getEvent(id) {
    for (var i = 0; i < state.events.length; i++) {
      if (state.events[i].id === id) return state.events[i];
    }
    return null;
  }

  function sortEvents(a, b) {
    if (a.start !== b.start) return a.start < b.start ? -1 : 1;
    if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
    var at = validTimeStr(a.startTime) ? a.startTime : '99:99';
    var bt = validTimeStr(b.startTime) ? b.startTime : '99:99';
    if (at !== bt) return at < bt ? -1 : 1;
    return String(a.title).localeCompare(String(b.title), 'ko');
  }

  function upcomingEvents(limit) {
    var today = todayStr();
    var list = state.events.filter(function (ev) { return ev.end >= today; }).sort(sortEvents);
    return limit ? list.slice(0, limit) : list;
  }

  function eventsForDate(dateStr) {
    return state.events.filter(function (ev) {
      return dateStr >= ev.start && dateStr <= ev.end;
    }).sort(sortEvents);
  }

  function eventDateText(ev) {
    if (ev.start === ev.end) return fmtDateShort(ev.start);
    return fmtDateShort(ev.start) + ' ~ ' + fmtDateShort(ev.end);
  }

  function eventTimeText(ev) {
    if (ev.allDay) return '종일';
    if (validTimeStr(ev.startTime) && validTimeStr(ev.endTime)) return fmtTime(ev.startTime) + ' ~ ' + fmtTime(ev.endTime);
    if (validTimeStr(ev.startTime)) return fmtTime(ev.startTime);
    return '시간 미정';
  }

  function calFiltersAllOn() {
    var f = state.cal.filters;
    return f.ministry && f.visit && f.birthday && f.exam;
  }

  // 날짜 하나에 걸린 모든 일정(사역·심방·생일·시험)
  function calDayItems(dateStr) {
    var out = { events: [], visits: [], birthdays: [], exams: [] };
    out.events = eventsForDate(dateStr);
    out.visits = state.visits.filter(function (v) { return v.date === dateStr; })
      .sort(function (a, b) { return visitTimestamp(a) - visitTimestamp(b); });
    var md = dateStr.slice(5, 10);
    out.birthdays = state.students.filter(function (s) {
      return validDateStr(s.birthDate) && s.birthDate.slice(5, 10) === md;
    });
    state.students.forEach(function (s) {
      (s.exams || []).forEach(function (ex) {
        var st = examStatus(ex);
        if (!st || st.past) return;
        if (dateStr >= st.start && dateStr <= st.end) out.exams.push({ student: s, exam: ex, status: st });
      });
    });
    return out;
  }

  function monthStr(year, month) {
    return year + '-' + pad2(month + 1);
  }

  // 특정 날짜의 학원 일정과 비는 시간
  function computeDaySchedule(academies, dateStr) {
    var idx = weekdayIdx(dateStr);
    var list = [];
    (academies || []).forEach(function (a, originalIndex) {
      if ((a.days || []).indexOf(idx) === -1) return;
      if (!validTimeStr(a.start) || !validTimeStr(a.end)) return;
      list.push({
        name: a.name,
        start: a.start,
        end: a.end,
        colorIndex: originalIndex % ACADEMY_COLORS.length
      });
    });
    list.sort(function (x, y) { return hmToMin(x.start) - hmToMin(y.start); });

    var winStart = 9 * 60;
    var winEnd = 22 * 60;
    list.forEach(function (item) {
      var st = hmToMin(item.start);
      var en = hmToMin(item.end);
      if (st < winStart) winStart = Math.floor(st / 60) * 60;
      if (en > winEnd) winEnd = Math.ceil(en / 60) * 60;
    });

    var merged = [];
    list.forEach(function (item) {
      var st = hmToMin(item.start);
      var en = hmToMin(item.end);
      if (merged.length && st <= merged[merged.length - 1][1]) {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], en);
      } else {
        merged.push([st, en]);
      }
    });

    var free = [];
    var cursor = winStart;
    merged.forEach(function (seg) {
      if (seg[0] > cursor) free.push([cursor, seg[0]]);
      cursor = Math.max(cursor, seg[1]);
    });
    if (cursor < winEnd) free.push([cursor, winEnd]);

    return { idx: idx, list: list, free: free, winStart: winStart, winEnd: winEnd };
  }

  function freeTimeText(free) {
    if (!free || !free.length) return '없음';
    return free.map(function (f) { return minToHm(f[0]) + '~' + minToHm(f[1]); }).join(', ');
  }

  function daysText(days) {
    var sorted = (days || []).slice().sort(function (a, b) { return a - b; });
    return sorted.map(function (d) { return DAY_KO[d]; }).join('/');
  }

  function gradeText(s) {
    return [s.grade, s.className].filter(Boolean).join(' ');
  }

  function avatarHtml(student, extraClass) {
    var cls = 'avatar' + (extraClass ? ' ' + extraClass : '');
    if (student && student.photo) {
      return '<span class="' + cls + '"><img src="' + esc(student.photo) + '" alt="' + esc(student.name) + ' 사진"></span>';
    }
    var ch = student && student.name ? student.name.trim().charAt(0) : '?';
    return '<span class="' + cls + '" aria-hidden="true">' + esc(ch) + '</span>';
  }

  function gradeTagHtml(s) {
    var t = gradeText(s);
    return t ? '<span class="tag">' + esc(t) + '</span>' : '';
  }

  function reminderInfo(value) {
    for (var i = 0; i < REMINDERS.length; i++) {
      if (REMINDERS[i].value === String(value)) return REMINDERS[i];
    }
    return REMINDERS[0];
  }

  /* ============================================================
     7. 모달 · 토스트 · 확인창
     ============================================================ */
  function openModal(html, opts) {
    opts = opts || {};
    var root = $('#modal-root');
    modalState = {
      dismissable: opts.dismissable !== false,
      onClose: opts.onClose || null
    };
    root.innerHTML =
      '<div class="modal-backdrop" data-act="modal-backdrop"></div>' +
      '<div class="modal-sheet" role="dialog" aria-modal="true" tabindex="-1">' +
      '<div class="modal-grab" aria-hidden="true"></div>' + html + '</div>';
    root.classList.add('is-open');
    document.body.classList.add('modal-open');
    var sheet = root.querySelector('.modal-sheet');
    if (sheet) {
      sheet.scrollTop = 0;
      try { sheet.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function closeModalInternal(runOnClose) {
    var root = $('#modal-root');
    if (!root.classList.contains('is-open')) return;
    var cb = modalState.onClose;
    root.classList.remove('is-open');
    root.innerHTML = '';
    document.body.classList.remove('modal-open');
    modalState = { dismissable: true, onClose: null };
    if (runOnClose && typeof cb === 'function') cb();
  }

  function closeModal() {
    closeModalInternal(true);
  }

  function closeModalSilent() {
    closeModalInternal(false);
  }

  function openConfirm(opts) {
    openModal(
      '<div class="confirm-icon' + (opts.point ? ' is-point' : '') + '">' + (opts.icon || '!') + '</div>' +
      '<h2 class="modal-title">' + opts.title + '</h2>' +
      '<p class="modal-sub" style="font-size:14px;color:var(--text-2);margin-top:8px;line-height:1.6">' + (opts.message || '') + '</p>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" id="confirm-cancel">' + esc(opts.cancelLabel || '취소') + '</button>' +
      '<button type="button" class="btn ' + (opts.danger ? 'btn-danger-solid' : 'btn-primary') + '" id="confirm-ok">' + esc(opts.confirmLabel || '확인') + '</button>' +
      '</div>',
      { dismissable: true, onClose: opts.onCancel || null }
    );
    var cancelBtn = $('#confirm-cancel');
    var okBtn = $('#confirm-ok');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { closeModal(); });
    if (okBtn) okBtn.addEventListener('click', function () {
      var fn = opts.onConfirm;
      closeModalSilent();
      if (typeof fn === 'function') fn();
    });
  }

  /* ============================================================
     8. 렌더링 — 라우터
     ============================================================ */
  function render() {
    var view = $('#view');
    $$('.tab-btn').forEach(function (b) {
      var on = b.dataset.tab === state.tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-current', on ? 'page' : 'false');
    });

    var showWelcome = !state.meta.welcomed && state.students.length === 0 && state.visits.length === 0 && state.events.length === 0;
    if (showWelcome) {
      view.innerHTML = renderWelcome();
      window.scrollTo(0, 0);
      return;
    }

    var html = '';
    if (state.tab === 'home') html = renderHome();
    else if (state.tab === 'calendar') html = renderCalendar();
    else if (state.tab === 'students') html = renderStudents();
    else if (state.tab === 'visits') html = renderVisits();
    else html = renderSettings();

    view.innerHTML = html;
    window.scrollTo(0, 0);

    if (state.tab === 'settings') updateSettingsAsync();
  }

  function switchTab(tab) {
    if (!state.meta.welcomed && state.students.length === 0 && state.visits.length === 0 && state.events.length === 0) {
      markWelcomed();
    }
    state.tab = tab;
    render();
  }

  function markWelcomed() {
    if (state.meta.welcomed) return;
    saveMeta('welcomed', true);
  }

  /* ============================================================
     9. 환영 화면 (최초 실행)
     ============================================================ */
  function renderWelcome() {
    return (
      '<section class="welcome">' +
      '<img class="welcome-logo" src="./icons/icon-192.png" alt="폴틴 앱 아이콘" width="96" height="96">' +
      '<h1>폴틴</h1>' +
      '<p class="welcome-sub">For teen · 중등부 심방노트</p>' +
      '<p>우리 중등부 학생들의 이야기와 만남을<br>한 곳에 차곡차곡 쌓아 두는 심방 노트예요.</p>' +
      '<ul class="welcome-features">' +
      '<li><span class="feat-icon">🗓️</span>1년 사역 캘린더 · 사역·심방·생일·시험을 한눈에</li>' +
      '<li><span class="feat-icon">🧑‍🎓</span>학생 정보 · 사진 · 학원 시간표 · 시험 일정</li>' +
      '<li><span class="feat-icon">🔔</span>아이폰 캘린더 알림 추가(.ics)와 심방 기록</li>' +
      '<li><span class="feat-icon">💾</span>기기에 안전하게 저장 · JSON 백업/복원</li>' +
      '</ul>' +
      '<div class="welcome-actions">' +
      '<button class="btn btn-primary btn-block" type="button" data-act="welcome-add">' + icon('plus') + '첫 학생 추가</button>' +
      '<button class="btn btn-soft btn-block" type="button" data-act="welcome-sample">샘플로 먼저 보기</button>' +
      '</div>' +
      '<p class="welcome-note">Safari 공유 버튼 → <b>홈 화면에 추가</b>를 하면<br>아이폰에서 앱처럼 열 수 있어요.</p>' +
      '</section>'
    );
  }

  /* ============================================================
     10. 홈 화면
     ============================================================ */
  function renderHome() {
    var now = Date.now();
    var today = todayStr();
    var t = parseYMD(today);
    var todayIdx = weekdayIdx(today);

    var planned = plannedVisits().sort(function (a, b) { return visitTimestamp(a) - visitTimestamp(b); });
    var overdue = planned.filter(function (v) { return visitTimestamp(v) < now - 15 * 60 * 1000; }).reverse();
    var future = planned.filter(function (v) { return visitTimestamp(v) >= now - 15 * 60 * 1000; });
    var shownVisits = overdue.concat(future);

    var birthdays = upcomingBirthdays(14);
    var exams = upcomingExams();

    var futureCount = future.length;
    var examsCount = exams.length;

    var html = '';
    html +=
      '<header class="page-head">' +
      '<div>' +
      '<p class="eyebrow">염광교회 중등부</p>' +
      '<h1 class="page-title"><span class="brand-mark">' + icon('heart') + '</span>폴틴<small>For teen · 중등부 심방노트</small></h1>' +
      '</div>' +
      '<div class="date-chip"><b>' + (t.m) + '.' + (t.d) + '</b><span>' + DAY_KO[todayIdx] + '요일</span></div>' +
      '</header>';

    html +=
      '<div class="stat-row">' +
      '<button type="button" class="stat-card" data-act="go-tab" data-tab="visits"><b>' + futureCount + '</b><span>예정된 심방</span></button>' +
      '<button type="button" class="stat-card" data-act="go-tab" data-tab="students"><b>' + birthdays.length + '</b><span>2주 내 생일</span></button>' +
      '<button type="button" class="stat-card" data-act="go-tab" data-tab="students"><b>' + examsCount + '</b><span>다가오는 시험</span></button>' +
      '</div>';

    // ---- 다가오는 심방
    html += '<section class="section">';
    html += '<div class="section-head"><h2 class="section-title"><span class="dot"></span>다가오는 심방</h2>' +
      (shownVisits.length ? '<button type="button" class="section-link" data-act="go-tab" data-tab="visits">전체 보기</button>' : '') +
      '</div>';
    if (!shownVisits.length) {
      html +=
        '<div class="empty"><span class="empty-emoji">🤍</span><b>예정된 심방이 없어요</b>' +
        '<span>학생과 만날 시간을 잡아 보세요.</span>' +
        '<button type="button" class="btn btn-soft btn-sm" data-act="add-visit">' + icon('plus') + '심방 잡기</button></div>';
    } else {
      shownVisits.slice(0, 4).forEach(function (v) { html += visitCardHtml(v); });
      if (shownVisits.length > 4) {
        html += '<button type="button" class="btn btn-ghost btn-block btn-sm" data-act="go-tab" data-tab="visits">심방 ' + (shownVisits.length - 4) + '개 더 보기</button>';
      }
    }
    html += '</section>';

    // ---- 다가오는 사역
    var upEvents = upcomingEvents(3);
    html += '<section class="section">';
    html += '<div class="section-head"><h2 class="section-title"><span class="dot dot-ministry"></span>다가오는 사역</h2>' +
      '<button type="button" class="section-link" data-act="go-tab" data-tab="calendar">캘린더 보기</button></div>';
    if (!upEvents.length) {
      html += '<p class="section-note">다가오는 사역 일정이 없어요. 캘린더 탭에서 1년 사역 일정을 추가해 보세요.</p>';
    } else {
      html += '<div class="exam-list">';
      upEvents.forEach(function (ev) {
        var dn = ddayNum(ev.start);
        var dd = ev.start > today ? ddayText(dn) : '진행 중';
        html += '<button type="button" class="exam-item" data-act="edit-event" data-id="' + ev.id + '">' +
          '<span class="dot dot-ministry"></span>' +
          '<span class="exam-info"><span class="exam-name">' + esc(ev.title) + '</span>' +
          '<span class="exam-date">' + esc(eventDateText(ev) + ' · ' + eventTimeText(ev) + (ev.place ? ' · ' + ev.place : '')) + '</span></span>' +
          '<span class="dday ' + (ev.start > today ? ddayClass(dn) : 'is-today') + '">' + dd + '</span>' +
          '</button>';
      });
      html += '</div>';
    }
    html += '</section>';

    // ---- 2주 내 생일
    html += '<section class="section">';
    html += '<div class="section-head"><h2 class="section-title"><span class="dot"></span>2주 안에 생일</h2>' +
      (birthdays.length ? '<span class="section-sub">' + birthdays.length + '명</span>' : '') + '</div>';
    if (!birthdays.length) {
      html += '<p class="section-note">2주 안에 생일이 있는 학생이 없어요. 학생 정보에 생년월일을 넣어 두면 여기에 D-Day가 떠요.</p>';
    } else {
      html += '<div class="exam-list">';
      birthdays.forEach(function (item) {
        var s = item.student;
        var b = item.info;
        html +=
          '<div class="exam-item">' +
          avatarHtml(s, 'avatar-sm') +
          '<div class="exam-info">' +
          '<span class="exam-name">' + esc(s.name) + gradeTagHtml(s) + '</span>' +
          '<span class="exam-date">' + fmtDateShort(b.dateStr) + ' · 만 ' + b.age + '세</span>' +
          '</div>' +
          '<span class="dday ' + ddayClass(b.days) + '">' + ddayText(b.days) + '</span>' +
          '</div>';
      });
      html += '</div>';
    }
    html += '</section>';

    // ---- 다가오는 시험
    html += '<section class="section">';
    html += '<div class="section-head"><h2 class="section-title"><span class="dot"></span>다가오는 시험</h2>' +
      (exams.length > 4 ? '<span class="section-sub">총 ' + exams.length + '개</span>' : '') + '</div>';
    if (!exams.length) {
      html += '<p class="section-note">예정된 시험이 없어요. 학생 정보의 “시험 일정”에 추가하면 여기에 D-Day가 떠요.</p>';
    } else {
      html += '<div class="exam-list">';
      exams.slice(0, 4).forEach(function (item) {
        var s = item.student;
        var ex = item.exam;
        var st = item.status;
        html +=
          '<div class="exam-item">' +
          avatarHtml(s, 'avatar-sm') +
          '<div class="exam-info">' +
          '<span class="exam-name">' + esc(s.name) + ' · ' + esc(ex.name) + '</span>' +
          '<span class="exam-date">' + fmtDateRange(ex.start, ex.end) + '</span>' +
          '</div>' +
          '<span class="dday ' + st.cls + '">' + st.text + '</span>' +
          '</div>';
      });
      html += '</div>';
      if (exams.length > 4) html += '<p class="hint" style="margin:8px 2px 0">+ ' + (exams.length - 4) + '개 더 있어요</p>';
    }
    html += '</section>';

    // ---- 앱 알림 안내 (권한이 아직 없을 때만)
    if ('Notification' in window && Notification.permission === 'default') {
      html +=
        '<section class="card mt-16">' +
        '<h2 class="card-title">' + icon('bell') + '알림 도우미</h2>' +
        '<p class="card-desc">앱을 열었을 때 오늘·내일 심방 일정을 알림으로 알려드려요. 정확한 시간 알림은 심방 카드의 <b>캘린더 추가(.ics)</b>로 아이폰 캘린더에 넣으면 확실해요.</p>' +
        '<button type="button" class="btn btn-soft btn-sm" data-act="request-notify">' + icon('bell') + '앱 알림 허용하기</button>' +
        '</section>';
    }

    return html;
  }

  function visitCardHtml(v) {
    var s = getStudent(v.studentId);
    var ts = visitTimestamp(v);
    var now = Date.now();
    var n = ddayNum(v.date);
    var overdue = v.status === 'planned' && ts < now - 15 * 60 * 1000;

    var badge = '';
    if (v.status === 'planned') {
      badge = overdue ? '<span class="dday is-warn">지난 일정</span>' : '<span class="dday ' + ddayClass(n) + '">' + ddayText(n) + '</span>';
    }
    var statusPill = '';
    if (v.status === 'done') statusPill = '<span class="pill pill-done">완료</span>';
    else if (v.status === 'canceled') statusPill = '<span class="pill pill-canceled">취소</span>';
    else statusPill = '<span class="pill pill-planned">예정</span>';

    var rem = reminderInfo(v.reminder);
    var html = '<article class="visit-card visit-item' + (overdue ? ' is-overdue' : '') + '">';
    html += '<div class="visit-top">' + badge +
      '<span class="visit-when">' + fmtDateShort(v.date) + ' ' + fmtTime(v.time) + '</span>' + statusPill + '</div>';

    if (s) {
      html += '<button class="visit-student" type="button" data-act="open-student" data-id="' + s.id + '">' +
        avatarHtml(s, 'avatar-sm') + '<span>' + esc(s.name) + '</span>' + gradeTagHtml(s) + '</button>';
    } else {
      html += '<div class="visit-student">' + esc('학생 정보 없음') + '</div>';
    }

    if (v.place) {
      html += '<p class="visit-meta">' + icon('pin') + '<span>' + esc(v.place) + '</span></p>';
    }
    if (v.memo) {
      html += '<p class="visit-memo">' + esc(v.memo) + '</p>';
    }
    if (rem.minutes > 0) {
      html += '<p class="reminder-line">' + icon('bell') + '알림 · ' + rem.label + '</p>';
    }
    if (v.status === 'done' && v.outcome) {
      html += '<div class="outcome-box">' + esc(v.outcome) + '</div>';
    }

    html += '<div class="visit-actions">';
    if (v.status === 'planned') {
      html += '<button type="button" class="btn btn-primary btn-sm" data-act="complete-visit" data-id="' + v.id + '">' + icon('check') + '심방 완료</button>';
    }
    if (v.status !== 'canceled') {
      html += '<button type="button" class="btn btn-soft btn-sm" data-act="ics-visit" data-id="' + v.id + '">' + icon('calendar') + '캘린더 추가</button>';
    }
    html += '<button type="button" class="btn btn-ghost btn-sm" data-act="edit-visit" data-id="' + v.id + '">' + icon('edit') + '수정</button>';
    html += '</div></article>';
    return html;
  }

  /* ============================================================
     11. 학생 탭
     ============================================================ */
  function gradeCount(filter) {
    if (filter === '전체') return state.students.length;
    return state.students.filter(function (s) { return s.grade === filter; }).length;
  }

  function sortStudents(a, b) {
    function rank(s) {
      var i = GRADES.indexOf(s.grade);
      return i === -1 ? 99 : i;
    }
    var ra = rank(a);
    var rb = rank(b);
    if (ra !== rb) return ra - rb;
    return String(a.name).localeCompare(String(b.name), 'ko');
  }

  function filteredStudents() {
    var q = state.studentQuery.trim().toLowerCase();
    var f = state.studentFilter;
    return state.students.filter(function (s) {
      if (f !== '전체' && s.grade !== f) return false;
      if (!q) return true;
      var acadNames = (s.academies || []).map(function (a) { return a.name; }).join(' ');
      var hay = [s.name, s.school, s.className, s.grade, acadNames, s.address].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    }).sort(sortStudents);
  }

  function studentListHtml() {
    var list = filteredStudents();
    if (!state.students.length) {
      return (
        '<div class="empty">' +
        '<span class="empty-emoji">🌱</span>' +
        '<b>아직 등록한 학생이 없어요</b>' +
        '<span>첫 학생을 추가하거나 샘플로 먼저 둘러보세요.</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-act="add-student">' + icon('plus') + '첫 학생 추가</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="add-sample">샘플로 먼저 보기</button>' +
        '</div>'
      );
    }
    if (!list.length) {
      return (
        '<div class="empty">' +
        '<span class="empty-emoji">🔎</span>' +
        '<b>조건에 맞는 학생이 없어요</b>' +
        '<span>다른 검색어를 입력하거나 필터를 바꿔 보세요.</span>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="reset-student-filter">검색·필터 초기화</button>' +
        '</div>'
      );
    }
    return list.map(studentCardHtml).join('');
  }

  function studentCardHtml(s) {
    var badges = [];
    var info = nextBirthdayInfo(s.birthDate);
    if (info && info.days <= 14) {
      badges.push('<span class="dday ' + ddayClass(info.days) + '">🎂 생일 ' + ddayText(info.days) + '</span>');
    }
    var exams = upcomingExamsForStudent(s);
    if (exams.length) {
      var st = exams[0].status;
      badges.push('<span class="dday ' + st.cls + '">' + esc(exams[0].exam.name) + ' ' + st.text + '</span>');
    }

    var acads = s.academies || [];
    var todayAc = computeDaySchedule(acads, todayStr()).list;
    var acadLine = '';
    if (acads.length) {
      if (todayAc.length) {
        acadLine = '오늘 학원 · ' + todayAc.map(function (a) { return a.name + ' ' + a.start + '~' + a.end; }).join(', ');
      } else {
        acadLine = '오늘은 학원이 없어요';
      }
    }

    return (
      '<button class="student-card" type="button" data-act="open-student" data-id="' + s.id + '">' +
      avatarHtml(s) +
      '<span class="student-info">' +
      '<span class="student-name">' + esc(s.name) + gradeTagHtml(s) + (s.sample ? '<span class="sample-flag">샘플</span>' : '') + '</span>' +
      '<span class="student-sub">' + esc(s.school || '학교 미입력') + '</span>' +
      (acadLine ? '<span class="student-sub">' + esc(acadLine) + '</span>' : '') +
      (badges.length ? '<span class="student-badges">' + badges.join('') + '</span>' : '') +
      '</span>' +
      icon('chevron') +
      '</button>'
    );
  }

  function renderStudents() {
    var total = state.students.length;
    var html = '';
    html +=
      '<header class="page-head">' +
      '<div><p class="eyebrow">우리 중등부 친구들</p>' +
      '<h1 class="page-title">학생 <small>총 ' + total + '명</small></h1></div>' +
      '<div class="head-actions"><button type="button" class="btn btn-primary btn-sm" data-act="add-student">' + icon('plus') + '학생 추가</button></div>' +
      '</header>';

    html +=
      '<div class="search-wrap">' +
      icon('search') +
      '<input id="student-search" class="search-input" type="search" placeholder="이름 · 학교 · 학원으로 검색" value="' + esc(state.studentQuery) + '" autocomplete="off" enterkeyhint="search" aria-label="학생 검색">' +
      '<button id="search-clear" class="search-clear' + (state.studentQuery ? '' : ' hidden') + '" type="button" data-act="clear-search" aria-label="검색어 지우기">✕</button>' +
      '</div>';

    html += '<div class="chip-row" role="tablist" aria-label="학년 필터">';
    GRADE_FILTERS.forEach(function (f) {
      html += '<button type="button" class="chip' + (state.studentFilter === f ? ' is-on' : '') + '" data-act="filter-grade" data-grade="' + esc(f) + '">' +
        esc(f) + '<span class="cnt">' + gradeCount(f) + '</span></button>';
    });
    html += '</div>';

    html += '<div id="student-list" class="student-list">' + studentListHtml() + '</div>';
    return html;
  }

  function renderStudentListOnly() {
    var box = $('#student-list');
    if (box) box.innerHTML = studentListHtml();
    var clr = $('#search-clear');
    if (clr) clr.classList.toggle('hidden', !state.studentQuery);
  }

  /* ============================================================
     12. 학생 상세
     ============================================================ */
  function openStudentDetail(id) {
    var s = getStudent(id);
    if (!s) {
      toast('학생 정보를 찾을 수 없어요');
      return;
    }
    openModal(renderStudentDetail(s), { dismissable: true });
  }

  function mapUrlKakao(address) {
    return 'https://map.kakao.com/link/search/' + encodeURIComponent(address);
  }

  function mapUrlNaver(address) {
    return 'https://map.naver.com/p/search/' + encodeURIComponent(address);
  }

  function todayScheduleHtml(academies) {
    var dateStr = todayStr();
    var dayName = DAY_KO[weekdayIdx(dateStr)];
    var sched = computeDaySchedule(academies, dateStr);
    var html = '<div class="today-schedule">';
    html += '<span class="today-schedule-title">오늘 (' + dayName + ') 일정</span>';
    if (!sched.list.length) {
      html += '<span class="today-schedule-line">오늘은 학원이 없어요 🎉</span>';
    } else {
      html += '<span class="today-schedule-line">학원 · ' + sched.list.map(function (a) {
        return '<b>' + esc(a.name) + '</b> ' + a.start + '~' + a.end;
      }).join(', ') + '</span>';
    }
    html += '<span class="today-schedule-line">비는 시간 · <b>' + freeTimeText(sched.free) + '</b></span>';
    html += '</div>';
    return html;
  }

  function timetableHtml(academies) {
    var minH = 9;
    var maxH = 22;
    var hasAny = false;
    (academies || []).forEach(function (a) {
      if (!validTimeStr(a.start) || !validTimeStr(a.end)) return;
      hasAny = true;
      var sh = Math.floor(hmToMin(a.start) / 60);
      var eh = Math.ceil(hmToMin(a.end) / 60);
      if (sh < minH) minH = sh;
      if (eh > maxH) maxH = eh;
    });
    if (!hasAny) {
      minH = 9;
      maxH = 18;
    }
    if (maxH <= minH) maxH = minH + 1;
    var hourH = 24;
    var totalH = (maxH - minH) * hourH;
    var todayIdx = weekdayIdx(todayStr());
    var step = (maxH - minH) > 11 ? 2 : 1;

    var html = '<div class="timetable" style="--hour-h:' + hourH + 'px">';
    html += '<div class="tt-day-head"></div>';
    for (var d = 0; d < 7; d++) {
      html += '<div class="tt-day-head' + (d === todayIdx ? ' is-today' : '') + '">' + DAY_KO[d] + '</div>';
    }
    html += '<div class="tt-axis" style="height:' + totalH + 'px">';
    for (var h = minH; h <= maxH; h++) {
      if ((h - minH) % step !== 0) continue;
      var topPct = ((h - minH) / (maxH - minH)) * 100;
      html += '<span style="top:' + topPct + '%">' + h + '</span>';
    }
    html += '</div>';

    for (var day = 0; day < 7; day++) {
      html += '<div class="tt-col' + (day === todayIdx ? ' is-today' : '') + '" style="height:' + totalH + 'px">';
      (academies || []).forEach(function (a, idx) {
        if ((a.days || []).indexOf(day) === -1) return;
        if (!validTimeStr(a.start) || !validTimeStr(a.end)) return;
        var st = hmToMin(a.start);
        var en = hmToMin(a.end);
        if (en <= st) return;
        var top = ((st - minH * 60) / ((maxH - minH) * 60)) * 100;
        var hgt = ((en - st) / ((maxH - minH) * 60)) * 100;
        html += '<div class="tt-block tt-c' + (idx % 5) + '" style="top:' + top.toFixed(2) + '%;height:' + hgt.toFixed(2) + '%" title="' +
          esc(a.name + ' ' + a.start + '~' + a.end) + '">' + esc(a.name) + '</div>';
      });
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function scheduleSectionHtml(academies) {
    academies = academies || [];
    if (!academies.length) {
      return '<div class="section-note">등록된 학원이 없어요. <b>수정</b>을 눌러 학원 이름·요일·시간을 추가하면 주간 시간표와 오늘 비는 시간이 여기에 표시돼요.</div>';
    }
    var html = '<div class="schedule-card">';
    html += todayScheduleHtml(academies);
    html += timetableHtml(academies);
    html += '<div class="academy-chips">';
    academies.forEach(function (a, i) {
      var dText = daysText(a.days);
      var timeText = validTimeStr(a.start) && validTimeStr(a.end) ? a.start + '~' + a.end : '시간 미입력';
      var right = (dText ? dText + ' ' : '') + timeText;
      html += '<div class="academy-chip">' +
        '<span class="academy-color" style="background:' + ACADEMY_COLORS[i % 5] + '"></span>' +
        '<b>' + esc(a.name) + '</b><span>' + esc(right) + '</span></div>';
    });
    html += '</div></div>';
    return html;
  }

  function examListHtml(s) {
    var exams = (s.exams || []).slice().map(function (ex) {
      return { exam: ex, status: examStatus(ex) };
    }).filter(function (x) { return !!x.status; });
    if (!exams.length) {
      return '<div class="section-note">등록된 시험 일정이 없어요. <b>수정</b>에서 추가할 수 있어요.</div>';
    }
    exams.sort(function (a, b) {
      if (a.status.past !== b.status.past) return a.status.past ? 1 : -1;
      return a.status.start < b.status.start ? -1 : a.status.start > b.status.start ? 1 : 0;
    });
    var html = '<div class="exam-list">';
    exams.forEach(function (item) {
      var ex = item.exam;
      var st = item.status;
      html += '<div class="exam-item">' +
        '<div class="exam-info"><span class="exam-name">' + esc(ex.name) + '</span>' +
        '<span class="exam-date">' + fmtDateRange(ex.start, ex.end) + '</span></div>' +
        '<span class="dday ' + st.cls + '">' + st.text + '</span></div>';
    });
    html += '</div>';
    return html;
  }

  function visitTimelineHtml(visits) {
    if (!visits.length) {
      return '<div class="section-note">아직 심방 기록이 없어요. 상단의 <b>심방 잡기</b>로 첫 만남을 등록해 보세요.</div>';
    }
    var html = '<ul class="timeline">';
    visits.forEach(function (v) {
      var cls = v.status === 'done' ? ' is-done' : v.status === 'canceled' ? ' is-canceled' : '';
      var pill = v.status === 'done' ? '<span class="pill pill-done">완료</span>' :
        v.status === 'canceled' ? '<span class="pill pill-canceled">취소</span>' : '<span class="pill pill-planned">예정</span>';
      var n = ddayNum(v.date);
      html += '<li class="timeline-item' + cls + '">';
      html += '<div class="timeline-head"><span>' + fmtDateLong(v.date) + ' ' + fmtTime(v.time) + '</span>' + pill;
      if (v.status === 'planned') {
        html += '<span class="dday ' + ddayClass(n) + '">' + ddayText(n) + '</span>';
      }
      html += '</div>';
      if (v.place) html += '<div class="timeline-place">' + icon('pin') + ' ' + esc(v.place) + '</div>';
      if (v.memo) html += '<p class="timeline-body">' + esc(v.memo) + '</p>';
      if (v.status === 'done' && v.outcome) html += '<p class="timeline-body"><b>심방 기록</b> · ' + esc(v.outcome) + '</p>';
      html += '</li>';
    });
    html += '</ul>';
    return html;
  }

  function renderStudentDetail(s) {
    var info = nextBirthdayInfo(s.birthDate);
    var grade = gradeText(s);
    var subParts = [];
    if (grade) subParts.push(grade);
    if (s.school) subParts.push(s.school);

    var badges = '';
    if (info && info.days <= 30) {
      badges += '<span class="dday ' + ddayClass(info.days) + '">🎂 생일 ' + ddayText(info.days) + '</span>';
    }
    var upExams = upcomingExamsForStudent(s);
    if (upExams.length) {
      var st = upExams[0].status;
      badges += '<span class="dday ' + st.cls + '">' + esc(upExams[0].exam.name) + ' ' + st.text + '</span>';
    }
    if (s.sample) badges += '<span class="sample-flag">샘플</span>';

    var visits = state.visits.filter(function (v) { return v.studentId === s.id; })
      .sort(function (a, b) { return visitTimestamp(b) - visitTimestamp(a); });

    var birthText = '미입력';
    if (s.birthDate) {
      var p = parseYMD(s.birthDate);
      birthText = p.y + '년 ' + p.m + '월 ' + p.d + '일';
      if (info) birthText += ' · 생일 ' + ddayText(info.days) + ' (만 ' + info.age + '세 되는 해)';
    }

    var html = '';
    html += '<div class="modal-head">' +
      '<div class="detail-hero">' + avatarHtml(s, 'avatar-lg') +
      '<div><h2 class="detail-name">' + esc(s.name) + '</h2>' +
      '<p class="detail-sub">' + esc(subParts.join(' · ') || '학년·학교 미입력') + '</p>' +
      '<div class="detail-badges">' + badges + '</div></div></div>' +
      '<button class="icon-btn" type="button" data-act="close-modal" aria-label="닫기">' + icon('close') + '</button>' +
      '</div>';

    html += '<div class="detail-action-row">' +
      '<button type="button" class="btn btn-primary" data-act="add-visit" data-student="' + s.id + '">' + icon('heart') + '심방 잡기</button>' +
      '<button type="button" class="btn btn-soft" data-act="edit-student" data-id="' + s.id + '">' + icon('edit') + '수정</button>' +
      '<button type="button" class="btn btn-ghost" data-act="confirm-delete-student" data-id="' + s.id + '">' + icon('trash') + '삭제</button>' +
      '</div>';

    html += '<div class="detail-section"><h3 class="detail-section-title">기본 정보</h3><div class="info-list">';
    html += '<div class="info-row"><span class="info-key">생년월일</span><div class="info-val' + (s.birthDate ? '' : ' is-empty') + '">' + esc(birthText) + '</div></div>';
    html += '<div class="info-row"><span class="info-key">학교</span><div class="info-val' + (s.school ? '' : ' is-empty') + '">' + esc(s.school || '미입력') + '</div></div>';
    html += '<div class="info-row"><span class="info-key">주소</span><div class="info-val' + (s.address ? '' : ' is-empty') + '">';
    if (s.address) {
      html += esc(s.address) +
        '<div class="map-links">' +
        '<a class="map-link" href="' + esc(mapUrlKakao(s.address)) + '" target="_blank" rel="noopener noreferrer">' + icon('pin') + '카카오맵</a>' +
        '<a class="map-link" href="' + esc(mapUrlNaver(s.address)) + '" target="_blank" rel="noopener noreferrer">' + icon('pin') + '네이버지도</a>' +
        '</div>';
    } else {
      html += '미입력';
    }
    html += '</div></div>';
    html += '<div class="info-row"><span class="info-key">특이사항</span><div class="info-val' + (s.memo ? '' : ' is-empty') + '">' + (s.memo ? esc(s.memo) : '미입력') + '</div></div>';
    html += '</div></div>';

    html += '<div class="detail-section"><h3 class="detail-section-title">학원 시간표' +
      ((s.academies || []).length ? ' <span class="cnt">' + s.academies.length + '개</span>' : '') + '</h3>' +
      scheduleSectionHtml(s.academies) + '</div>';

    html += '<div class="detail-section"><h3 class="detail-section-title">시험 일정' +
      ((s.exams || []).length ? ' <span class="cnt">' + s.exams.length + '개</span>' : '') + '</h3>' +
      examListHtml(s) + '</div>';

    html += '<div class="detail-section"><h3 class="detail-section-title">심방 기록 <span class="cnt">' + visits.length + '건</span></h3>' +
      visitTimelineHtml(visits) + '</div>';

    return html;
  }

  /* ============================================================
     13. 학생 추가 · 수정 폼
     ============================================================ */
  function openStudentForm(id) {
    var existing = id ? getStudent(id) : null;
    studentDraft = {
      id: existing ? existing.id : null,
      photo: existing ? existing.photo || '' : '',
      academies: existing ? (existing.academies || []).map(function (a) {
        return { id: a.id, name: a.name || '', days: (a.days || []).slice(), start: a.start || '', end: a.end || '' };
      }) : [],
      exams: existing ? (existing.exams || []).map(function (ex) {
        return { id: ex.id, name: ex.name || '', start: ex.start || '', end: ex.end || '' };
      }) : [],
      isSample: existing ? !!existing.sample : false,
      createdAt: existing ? existing.createdAt : null
    };

    var gradeOptions = '<option value="">선택 안 함</option>' + GRADES.map(function (g) {
      return '<option value="' + g + '"' + (existing && existing.grade === g ? ' selected' : '') + '>' + g + '</option>';
    }).join('');

    var html = '';
    html += '<div class="modal-head"><div>' +
      '<h2 class="modal-title">' + (existing ? '학생 정보 수정' : '학생 추가') + '</h2>' +
      '<p class="modal-sub">' + (existing ? esc(existing.name) : '이름만 적어도 바로 저장할 수 있어요') + '</p></div>' +
      '<button class="icon-btn" type="button" data-act="close-modal" aria-label="닫기">' + icon('close') + '</button></div>';

    html += '<form id="student-form" novalidate autocomplete="off">';
    html += '<div class="photo-picker">' +
      '<div class="photo-preview" id="photo-preview">' + photoPreviewContent() + '</div>' +
      '<div class="photo-picker-actions">' +
      '<input type="file" id="sf-photo" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true">' +
      '<button type="button" class="btn btn-soft btn-sm" data-act="pick-photo">' + icon('camera') + (studentDraft.photo ? '사진 바꾸기' : '사진 선택') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-xs' + (studentDraft.photo ? '' : ' hidden') + '" id="photo-remove-btn" data-act="remove-photo">사진 지우기</button>' +
      '<p class="hint">600×600으로 자동 저장돼요</p>' +
      '</div></div>';

    html += '<div class="field"><label for="sf-name">이름<span class="req">*</span></label>' +
      '<input id="sf-name" class="input" type="text" value="' + esc(existing ? existing.name : '') + '" placeholder="예) 김하은" maxlength="30" autocomplete="off"></div>';

    html += '<div class="form-grid">' +
      '<div class="field"><label for="sf-grade">학년</label><select id="sf-grade" class="select">' + gradeOptions + '</select></div>' +
      '<div class="field"><label for="sf-class">반 <span class="opt">선택</span></label>' +
      '<input id="sf-class" class="input" type="text" value="' + esc(existing ? existing.className : '') + '" placeholder="예) 2반" maxlength="12"></div>' +
      '</div>';

    html += '<div class="field"><label for="sf-birth">생년월일 <span class="opt">선택</span></label>' +
      '<input id="sf-birth" class="input" type="date" value="' + esc(existing ? existing.birthDate : '') + '">' +
      '<p class="hint">생일이 다가오면 홈과 학생 카드에 D-Day 배지가 떠요.</p></div>';

    html += '<div class="field"><label for="sf-school">학교 <span class="opt">선택</span></label>' +
      '<input id="sf-school" class="input" type="text" value="' + esc(existing ? existing.school : '') + '" placeholder="예) 염광중학교" maxlength="40"></div>';

    html += '<div class="field"><label for="sf-address">주소 <span class="opt">선택</span></label>' +
      '<input id="sf-address" class="input" type="text" value="' + esc(existing ? existing.address : '') + '" placeholder="예) 서울 노원구 중계로 123">' +
      '<p class="hint">저장 후 주소를 누르면 카카오맵·네이버지도 검색으로 열려요.</p></div>';

    html += '<div class="field"><span class="field-label">학원 <span class="opt">여러 개 추가 가능 · 요일 복수 선택</span></span>' +
      '<div id="academy-list" class="sub-list">' + academyListFormHtml() + '</div>' +
      '<button type="button" class="add-line-btn" data-act="add-academy">' + icon('plus') + '학원 추가</button></div>';

    html += '<div class="field"><span class="field-label">시험 일정 <span class="opt">여러 개 추가 가능</span></span>' +
      '<div id="exam-list" class="sub-list">' + examListFormHtml() + '</div>' +
      '<button type="button" class="add-line-btn" data-act="add-exam">' + icon('plus') + '시험 일정 추가</button></div>';

    html += '<div class="field"><label for="sf-memo">기타 특이사항 <span class="opt">선택</span></label>' +
      '<textarea id="sf-memo" class="textarea" placeholder="성향, 좋아하는 것, 기도제목, 가정 상황 등 자유롭게">' + esc(existing ? existing.memo : '') + '</textarea></div>';

    html += '<p id="student-form-error" class="form-error" role="alert"></p>';

    html += '<div class="sticky-actions modal-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="close-modal">취소</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? '수정 저장' : '저장') + '</button></div>';
    html += '</form>';

    openModal(html, { dismissable: false });
  }

  function photoPreviewContent() {
    if (studentDraft && studentDraft.photo) {
      return '<img src="' + esc(studentDraft.photo) + '" alt="학생 사진 미리보기">';
    }
    return '📷';
  }

  function academyListFormHtml() {
    if (!studentDraft.academies.length) {
      return '<p class="hint" style="margin:0">아직 등록한 학원이 없어요. 아래 버튼으로 추가해 보세요.</p>';
    }
    return studentDraft.academies.map(function (a, i) {
      var dayBtns = DAY_KO.map(function (d, di) {
        var on = (a.days || []).indexOf(di) !== -1;
        return '<button type="button" class="day-btn' + (on ? ' is-on' : '') + '" data-act="toggle-day" data-index="' + i + '" data-day="' + di + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + d + '</button>';
      }).join('');
      return '<div class="sub-card">' +
        '<div class="sub-card-head"><span class="sub-card-index">학원 ' + (i + 1) + '</span>' +
        '<button type="button" class="link-btn" data-act="remove-academy" data-index="' + i + '">' + icon('trash') + '삭제</button></div>' +
        '<div class="field"><input class="input" type="text" placeholder="학원 이름 (예: 수학학원)" value="' + esc(a.name || '') + '" data-draft="acad" data-field="name" data-index="' + i + '" maxlength="30" aria-label="학원 이름"></div>' +
        '<div class="field"><div class="day-picker">' + dayBtns + '</div></div>' +
        '<div class="field"><div class="field-inline">' +
        '<input class="input" type="time" value="' + esc(a.start || '') + '" data-draft="acad" data-field="start" data-index="' + i + '" aria-label="학원 시작 시간">' +
        '<input class="input" type="time" value="' + esc(a.end || '') + '" data-draft="acad" data-field="end" data-index="' + i + '" aria-label="학원 종료 시간">' +
        '</div></div></div>';
    }).join('');
  }

  function examListFormHtml() {
    if (!studentDraft.exams.length) {
      return '<p class="hint" style="margin:0">아직 등록한 시험 일정이 없어요.</p>';
    }
    return studentDraft.exams.map(function (ex, i) {
      return '<div class="sub-card">' +
        '<div class="sub-card-head"><span class="sub-card-index">시험 ' + (i + 1) + '</span>' +
        '<button type="button" class="link-btn" data-act="remove-exam" data-index="' + i + '">' + icon('trash') + '삭제</button></div>' +
        '<div class="field"><input class="input" type="text" placeholder="시험명 (예: 1학기 중간고사)" value="' + esc(ex.name || '') + '" data-draft="exam" data-field="name" data-index="' + i + '" maxlength="40" aria-label="시험명"></div>' +
        '<div class="field"><div class="field-inline">' +
        '<input class="input" type="date" value="' + esc(ex.start || '') + '" data-draft="exam" data-field="start" data-index="' + i + '" aria-label="시험 시작일">' +
        '<input class="input" type="date" value="' + esc(ex.end || '') + '" data-draft="exam" data-field="end" data-index="' + i + '" aria-label="시험 종료일">' +
        '</div></div></div>';
    }).join('');
  }

  function redrawAcademyList() {
    var box = $('#academy-list');
    if (box) box.innerHTML = academyListFormHtml();
  }

  function redrawExamList() {
    var box = $('#exam-list');
    if (box) box.innerHTML = examListFormHtml();
  }

  function showFormError(el, msg) {
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('read failed')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('image decode failed')); };
        img.onload = function () {
          try {
            var size = 600;
            var canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#f0edfb';
            ctx.fillRect(0, 0, size, size);
            var sw = img.naturalWidth || img.width;
            var sh = img.naturalHeight || img.height;
            var scale = Math.max(size / sw, size / sh);
            var w = sw * scale;
            var h = sh * scale;
            ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
          } catch (e) {
            reject(e);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function handlePhotoPick(input) {
    var file = input.files && input.files[0];
    try { input.value = ''; } catch (e) {}
    if (!file || !studentDraft) return;
    compressImage(file).then(function (dataUrl) {
      if (!studentDraft) return;
      studentDraft.photo = dataUrl;
      var prev = $('#photo-preview');
      if (prev) prev.innerHTML = '<img src="' + dataUrl + '" alt="학생 사진 미리보기">';
      var rm = $('#photo-remove-btn');
      if (rm) rm.classList.remove('hidden');
      var pickBtn = document.querySelector('[data-act="pick-photo"]');
      if (pickBtn) pickBtn.innerHTML = icon('camera') + '사진 바꾸기';
      toast('사진을 준비했어요. 저장을 눌러야 반영돼요.', 1800);
    })['catch'](function () {
      toast('사진을 불러오지 못했어요. 다른 사진을 선택해 주세요.');
    });
  }

  function submitStudentForm() {
    var errEl = $('#student-form-error');
    if (errEl) errEl.classList.remove('is-on');
    var nameEl = $('#sf-name');
    var name = (nameEl.value || '').trim();
    if (!name) {
      showFormError(errEl, '이름을 입력해 주세요.');
      nameEl.focus();
      return;
    }

    var acads = [];
    for (var i = 0; i < studentDraft.academies.length; i++) {
      var a = studentDraft.academies[i];
      var nm = (a.name || '').trim();
      var hasAny = nm || (a.days && a.days.length) || a.start || a.end;
      if (!hasAny) continue;
      if (!nm) { showFormError(errEl, '학원 ' + (i + 1) + '의 이름을 입력해 주세요.'); return; }
      var days = (a.days || []).slice().sort(function (x, y) { return x - y; });
      if (!days.length) { showFormError(errEl, '학원 “' + nm + '”의 요일을 하나 이상 선택해 주세요.'); return; }
      if (!validTimeStr(a.start) || !validTimeStr(a.end)) { showFormError(errEl, '학원 “' + nm + '”의 시작·종료 시간을 입력해 주세요.'); return; }
      if (hmToMin(a.start) >= hmToMin(a.end)) { showFormError(errEl, '학원 “' + nm + '”의 종료 시간이 시작 시간보다 늦어야 해요.'); return; }
      acads.push({ id: a.id || uid('ac'), name: nm, days: days, start: a.start, end: a.end });
    }

    var exams = [];
    for (var j = 0; j < studentDraft.exams.length; j++) {
      var ex = studentDraft.exams[j];
      var exNm = (ex.name || '').trim();
      var exStart = validDateStr(ex.start) ? ex.start : '';
      var exEnd = validDateStr(ex.end) ? ex.end : '';
      if (!exNm && !exStart && !exEnd) continue;
      if (!exNm) { showFormError(errEl, '시험 ' + (j + 1) + '의 이름을 입력해 주세요.'); return; }
      if (!exStart || !exEnd) { showFormError(errEl, '시험 “' + exNm + '”의 시작일과 종료일을 모두 입력해 주세요.'); return; }
      if (exStart > exEnd) { showFormError(errEl, '시험 “' + exNm + '”의 종료일은 시작일과 같거나 늦어야 해요.'); return; }
      exams.push({ id: ex.id || uid('ex'), name: exNm, start: exStart, end: exEnd });
    }

    var isEdit = !!studentDraft.id;
    var student = {
      id: studentDraft.id || uid('st'),
      name: name,
      grade: $('#sf-grade').value || '',
      className: ($('#sf-class').value || '').trim(),
      birthDate: validDateStr($('#sf-birth').value) ? $('#sf-birth').value : '',
      school: ($('#sf-school').value || '').trim(),
      address: ($('#sf-address').value || '').trim(),
      academies: acads,
      exams: exams,
      memo: ($('#sf-memo').value || '').trim(),
      photo: studentDraft.photo || '',
      sample: studentDraft.isSample || false,
      createdAt: studentDraft.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    dbPut('students', student).then(function () {
      upsertState('students', student);
      var savedId = student.id;
      studentDraft = null;
      closeModalSilent();
      if (isEdit) {
        state.tab = state.tab;
        render();
        openStudentDetail(savedId);
        toast('학생 정보를 저장했어요');
      } else {
        state.tab = 'students';
        render();
        toast(student.name + ' 학생을 추가했어요');
      }
    })['catch'](function () {
      showFormError(errEl, '저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
    });
  }

  /* ============================================================
     14. 심방 등록 · 수정 폼
     ============================================================ */
  function nextDefaultTime() {
    var now = new Date();
    var h = now.getHours() + 1;
    if (h < 9) h = 9;
    if (h > 21) h = 21;
    return pad2(h) + ':00';
  }

  function openVisitForm(visitId, presetStudentId, presetDate) {
    if (!state.students.length) {
      openModal(
        '<div class="confirm-icon is-point">🧑‍🎓</div>' +
        '<h2 class="modal-title">먼저 학생을 등록해 주세요</h2>' +
        '<p class="modal-sub" style="font-size:14px;color:var(--text-2);margin-top:8px;line-height:1.6">심방 일정은 학생을 선택해서 등록해요. 학생을 먼저 추가해 주세요.</p>' +
        '<div class="modal-actions">' +
        '<button type="button" class="btn btn-ghost" data-act="close-modal">닫기</button>' +
        '<button type="button" class="btn btn-primary" data-act="add-student-from-visit">' + icon('plus') + '학생 추가</button>' +
        '</div>',
        { dismissable: true }
      );
      return;
    }

    var existing = visitId ? getVisit(visitId) : null;
    visitDraft = existing ? Object.assign({}, existing) : null;

    var studentsSorted = state.students.slice().sort(sortStudents);
    var studentId = existing ? existing.studentId : (presetStudentId || studentsSorted[0].id);
    if (!getStudent(studentId)) studentId = studentsSorted[0].id;

    var dateVal = existing ? existing.date : (validDateStr(presetDate) ? presetDate : todayStr());
    var timeVal = existing ? existing.time : nextDefaultTime();
    var reminderVal = existing ? existing.reminder : '30';
    var statusVal = existing ? existing.status : 'planned';

    var studentOptions = studentsSorted.map(function (s) {
      var g = gradeText(s);
      return '<option value="' + s.id + '"' + (s.id === studentId ? ' selected' : '') + '>' + esc(s.name + (g ? ' · ' + g : '')) + '</option>';
    }).join('');

    var html = '';
    html += '<div class="modal-head"><div>' +
      '<h2 class="modal-title">' + (existing ? '심방 일정 수정' : '심방 일정 등록') + '</h2>' +
      '<p class="modal-sub">' + (existing ? '일정과 기록을 고쳐서 저장할 수 있어요' : '날짜와 시간을 정하고 알림도 함께 챙겨요') + '</p></div>' +
      '<button class="icon-btn" type="button" data-act="close-modal" aria-label="닫기">' + icon('close') + '</button></div>';

    html += '<form id="visit-form" novalidate autocomplete="off">';
    html += '<div class="field"><label for="vf-student">학생<span class="req">*</span></label>' +
      '<select id="vf-student" class="select">' + studentOptions + '</select></div>';
    html += '<div id="vf-schedule-hint" class="section-note" style="margin-bottom:12px"></div>';

    html += '<div class="form-grid">' +
      '<div class="field"><label for="vf-date">날짜<span class="req">*</span></label>' +
      '<input id="vf-date" class="input" type="date" value="' + esc(dateVal) + '"></div>' +
      '<div class="field"><label for="vf-time">시간<span class="req">*</span></label>' +
      '<input id="vf-time" class="input" type="time" value="' + esc(timeVal) + '"></div>' +
      '</div>';

    html += '<div class="field"><label for="vf-place">장소 <span class="opt">선택</span></label>' +
      '<input id="vf-place" class="input" type="text" list="place-suggestions" value="' + esc(existing ? existing.place : '') + '" placeholder="예) 교회 접견실" maxlength="60">' +
      '<datalist id="place-suggestions">' +
      '<option value="교회 접견실"></option><option value="가정 방문"></option><option value="카페"></option><option value="학교 앞"></option><option value="교회 카페"></option>' +
      '</datalist></div>';

    html += '<div class="field"><label for="vf-memo">메모 · 준비물 <span class="opt">선택</span></label>' +
      '<textarea id="vf-memo" class="textarea" placeholder="나눌 이야기, 준비물, 기도제목 등">' + esc(existing ? existing.memo : '') + '</textarea></div>';

    html += '<div class="form-grid">' +
      '<div class="field"><label for="vf-reminder">알림</label><select id="vf-reminder" class="select">' +
      REMINDERS.map(function (r) {
        return '<option value="' + r.value + '"' + (reminderVal === r.value ? ' selected' : '') + '>' + r.label + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="field"><label for="vf-status">상태</label><select id="vf-status" class="select">' +
      '<option value="planned"' + (statusVal === 'planned' ? ' selected' : '') + '>예정</option>' +
      '<option value="done"' + (statusVal === 'done' ? ' selected' : '') + '>완료</option>' +
      '<option value="canceled"' + (statusVal === 'canceled' ? ' selected' : '') + '>취소</option>' +
      '</select></div>' +
      '</div>';

    html += '<div class="field' + (statusVal === 'done' ? '' : ' hidden') + '" id="vf-outcome-field">' +
      '<label for="vf-outcome">심방 기록 <span class="opt">완료 시</span></label>' +
      '<textarea id="vf-outcome" class="textarea" placeholder="나눈 이야기, 기도제목, 인상 깊었던 점">' + esc(existing ? existing.outcome : '') + '</textarea></div>';

    html += '<p id="visit-form-error" class="form-error" role="alert"></p>';

    html += '<div class="sticky-actions modal-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="close-modal">취소</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? '수정 저장' : '일정 저장') + '</button></div>';

    if (existing) {
      html += '<div style="text-align:center;margin-top:4px">' +
        '<button type="button" class="link-btn" data-act="confirm-delete-visit" data-id="' + existing.id + '">' + icon('trash') + '이 일정 삭제</button></div>';
    }

    html += '</form>';
    openModal(html, { dismissable: false });
    updateVisitScheduleHint();
  }

  function updateVisitScheduleHint() {
    var box = $('#vf-schedule-hint');
    if (!box) return;
    var sidEl = $('#vf-student');
    var dateEl = $('#vf-date');
    var s = getStudent(sidEl ? sidEl.value : '');
    if (!s) {
      box.style.display = 'none';
      return;
    }
    box.style.display = '';
    var acads = s.academies || [];
    if (!acads.length) {
      box.innerHTML = '<b>' + esc(s.name) + '</b> · 등록된 학원 일정이 없어요.';
      return;
    }
    var dateStr = dateEl && validDateStr(dateEl.value) ? dateEl.value : todayStr();
    var sched = computeDaySchedule(acads, dateStr);
    var dayName = DAY_KO[sched.idx];
    if (!sched.list.length) {
      box.innerHTML = '<b>' + esc(s.name) + '</b> · ' + fmtDateShort(dateStr) + '은 학원이 없어요. 하루 종일 시간이 비어 있어요.';
      return;
    }
    var acadText = sched.list.map(function (a) { return esc(a.name) + ' ' + a.start + '~' + a.end; }).join(', ');
    box.innerHTML = '<b>' + esc(s.name) + '</b> · ' + fmtDateShort(dateStr) + ' 학원: ' + acadText +
      '<br>비는 시간: <b>' + freeTimeEsc(sched.free) + '</b>';
  }

  function freeTimeEsc(free) {
    if (!free || !free.length) return '없음';
    return free.map(function (f) { return minToHm(f[0]) + '~' + minToHm(f[1]); }).join(', ');
  }

  function submitVisitForm() {
    var errEl = $('#visit-form-error');
    if (errEl) errEl.classList.remove('is-on');
    var studentId = $('#vf-student').value;
    var date = $('#vf-date').value;
    var time = $('#vf-time').value;
    if (!getStudent(studentId)) { showFormError(errEl, '학생을 선택해 주세요.'); return; }
    if (!validDateStr(date)) { showFormError(errEl, '날짜를 선택해 주세요.'); return; }
    if (!validTimeStr(time)) { showFormError(errEl, '시간을 선택해 주세요.'); return; }

    var status = $('#vf-status').value;
    if (['planned', 'done', 'canceled'].indexOf(status) === -1) status = 'planned';
    var outcome = status === 'done' ? ($('#vf-outcome').value || '').trim() : '';
    var isEdit = !!visitDraft;

    var visit = {
      id: visitDraft ? visitDraft.id : uid('v'),
      studentId: studentId,
      date: date,
      time: time,
      place: ($('#vf-place').value || '').trim(),
      memo: ($('#vf-memo').value || '').trim(),
      reminder: $('#vf-reminder').value || '30',
      status: status,
      outcome: outcome,
      completedAt: status === 'done' ? (visitDraft && visitDraft.completedAt) || new Date().toISOString() : (visitDraft ? visitDraft.completedAt || null : null),
      createdAt: visitDraft ? visitDraft.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    dbPut('visits', visit).then(function () {
      upsertState('visits', visit);
      visitDraft = null;
      closeModalSilent();
      render();
      if (!isEdit && status === 'planned') {
        openSaveSuccessModal(visit);
      } else {
        toast(isEdit ? '심방 일정을 수정했어요' : '심방 일정을 저장했어요');
      }
    })['catch'](function () {
      showFormError(errEl, '저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
    });
  }

  function openSaveSuccessModal(visit) {
    var s = getStudent(visit.studentId);
    var rem = reminderInfo(visit.reminder);
    openModal(
      '<div class="modal-head"><div>' +
      '<h2 class="modal-title">일정을 저장했어요</h2>' +
      '<p class="modal-sub">' + esc(s ? s.name : '학생') + ' · ' + fmtDateShort(visit.date) + ' ' + fmtTime(visit.time) + '</p></div>' +
      '<button class="icon-btn" type="button" data-act="close-modal" aria-label="닫기">' + icon('close') + '</button></div>' +
      '<div class="card" style="box-shadow:none;background:var(--card-2)">' +
      '<p class="card-desc" style="margin-bottom:6px">아이폰 캘린더에 알림을 함께 넣으면 정확한 시간에 알려줘요. 아래 버튼 한 번으로 <b>.ics</b> 파일이 만들어져요.' +
      (rem.minutes > 0 ? ' (' + rem.label + ' 알림 포함)' : '') + '</p>' +
      '<p class="hint">저장된 .ics 파일을 탭하면 캘린더에 추가 화면이 열려요.</p>' +
      '</div>' +
      '<div class="mt-12">' +
      '<button class="btn btn-primary btn-block" type="button" data-act="ics-visit" data-id="' + visit.id + '">' + icon('calendar') + '아이폰 캘린더에 추가 (.ics)</button>' +
      '</div>' +
      '<div class="modal-actions">' +
      '<button class="btn btn-ghost" type="button" data-act="close-modal">나중에</button>' +
      '</div>',
      { dismissable: true }
    );
  }

  function openCompleteModal(id) {
    var v = getVisit(id);
    if (!v) return;
    var s = getStudent(v.studentId);
    openModal(
      '<div class="modal-head"><div>' +
      '<h2 class="modal-title">심방 완료 기록</h2>' +
      '<p class="modal-sub">' + esc(s ? s.name : '학생') + ' · ' + fmtDateShort(v.date) + ' ' + fmtTime(v.time) + (v.place ? ' · ' + esc(v.place) : '') + '</p></div>' +
      '<button class="icon-btn" type="button" data-act="close-modal" aria-label="닫기">' + icon('close') + '</button></div>' +
      '<form id="complete-form" novalidate>' +
      '<div class="field"><label for="cf-outcome">오늘 나눈 이야기 <span class="opt">선택</span></label>' +
      '<textarea id="cf-outcome" class="textarea" placeholder="나눈 이야기, 기도제목, 인상 깊었던 점을 적어 두면 학생 상세 타임라인에 남아요.">' + esc(v.outcome || '') + '</textarea></div>' +
      '<div class="modal-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="close-modal">취소</button>' +
      '<button type="submit" class="btn btn-primary">' + icon('check') + '완료로 기록</button>' +
      '</div></form>',
      { dismissable: true }
    );
  }

  function submitCompleteForm() {
    var outcomeEl = $('#cf-outcome');
    var idEl = document.querySelector('#complete-form');
    if (!idEl) return;
    var v = state.visits.filter(function (x) { return x.status === 'planned'; });
    // 현재 완료 처리 중인 심방은 모달을 연 시점의 planned 심방과 매칭할 수 없으므로 dataset으로 찾는다.
    var vid = activeCompleteId;
    var visit = getVisit(vid);
    if (!visit) { closeModal(); return; }
    var updated = normalizeVisit(Object.assign({}, visit, {
      status: 'done',
      outcome: (outcomeEl.value || '').trim(),
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }));
    dbPut('visits', updated).then(function () {
      upsertState('visits', updated);
      activeCompleteId = null;
      closeModalSilent();
      render();
      toast('심방 기록을 남겼어요');
    })['catch'](function () {
      toast('저장에 실패했어요. 다시 시도해 주세요.');
    });
  }

  var activeCompleteId = null;

  /* ============================================================
     15. 심방 목록 탭
     ============================================================ */
  function renderVisits() {
    var counts = {
      planned: state.visits.filter(function (v) { return v.status === 'planned'; }).length,
      done: state.visits.filter(function (v) { return v.status === 'done'; }).length,
      canceled: state.visits.filter(function (v) { return v.status === 'canceled'; }).length,
      all: state.visits.length
    };
    var filters = [
      { k: 'planned', label: '예정' },
      { k: 'done', label: '완료' },
      { k: 'canceled', label: '취소' },
      { k: 'all', label: '전체' }
    ];
    var filter = state.visitFilter;
    var list = state.visits.slice();
    var now = Date.now();

    if (filter === 'planned') {
      list = list.filter(function (v) { return v.status === 'planned'; });
      var over = list.filter(function (v) { return visitTimestamp(v) < now - 15 * 60 * 1000; })
        .sort(function (a, b) { return visitTimestamp(b) - visitTimestamp(a); });
      var fut = list.filter(function (v) { return visitTimestamp(v) >= now - 15 * 60 * 1000; })
        .sort(function (a, b) { return visitTimestamp(a) - visitTimestamp(b); });
      list = over.concat(fut);
    } else if (filter === 'done') {
      list = list.filter(function (v) { return v.status === 'done'; })
        .sort(function (a, b) { return visitTimestamp(b) - visitTimestamp(a); });
    } else if (filter === 'canceled') {
      list = list.filter(function (v) { return v.status === 'canceled'; })
        .sort(function (a, b) { return visitTimestamp(b) - visitTimestamp(a); });
    } else {
      list = list.sort(function (a, b) { return visitTimestamp(b) - visitTimestamp(a); });
    }

    var html = '';
    html += '<header class="page-head">' +
      '<div><p class="eyebrow">만남의 시간</p>' +
      '<h1 class="page-title">심방 <small>예정 ' + counts.planned + ' · 완료 ' + counts.done + '</small></h1></div>' +
      '<div class="head-actions"><button type="button" class="btn btn-primary btn-sm" data-act="add-visit">' + icon('plus') + '심방 등록</button></div>' +
      '</header>';

    html += '<div class="chip-row" role="tablist" aria-label="심방 상태 필터">';
    filters.forEach(function (f) {
      html += '<button type="button" class="chip' + (filter === f.k ? ' is-on' : '') + '" data-act="filter-visit" data-filter="' + f.k + '">' +
        f.label + '<span class="cnt">' + counts[f.k] + '</span></button>';
    });
    html += '</div>';

    html += '<div class="visit-list">';
    if (!list.length) {
      var msg = state.visits.length === 0 ?
        '<b>아직 등록된 심방 일정이 없어요</b><span>학생과 만날 시간을 등록해 보세요.</span>' :
        '<b>표시할 심방 일정이 없어요</b><span>다른 상태 필터를 눌러 보세요.</span>';
      html += '<div class="empty"><span class="empty-emoji">🗓️</span>' + msg +
        '<button type="button" class="btn btn-soft btn-sm" data-act="add-visit">' + icon('plus') + '심방 등록</button></div>';
    } else {
      list.forEach(function (v) { html += visitCardHtml(v); });
    }
    html += '</div>';
    return html;
  }

  /* ============================================================
     15.5 캘린더 탭 (사역 · 심방 · 생일 · 시험)
     ============================================================ */
  function eventCardHtml(ev) {
    var rem = reminderInfo(ev.reminder);
    var html = '<article class="visit-card event-card">';
    html += '<div class="visit-top">' +
      '<span class="cat-pill"><span class="dot dot-ministry"></span>' + esc(ev.category) + '</span>' +
      (ev.sample ? '<span class="sample-flag">샘플</span>' : '') +
      '<span class="visit-when">' + esc(eventDateText(ev)) + '</span>' +
      '</div>';
    html += '<h3 class="event-title">' + esc(ev.title) + '</h3>';
    html += '<p class="visit-meta">' + icon('clock') + '<span>' + esc(eventTimeText(ev)) + '</span></p>';
    if (ev.place) html += '<p class="visit-meta">' + icon('pin') + '<span>' + esc(ev.place) + '</span></p>';
    if (ev.memo) html += '<p class="visit-memo">' + esc(ev.memo) + '</p>';
    if (rem.minutes > 0) html += '<p class="reminder-line">' + icon('bell') + '알림 · ' + rem.label + '</p>';
    html += '<div class="visit-actions">' +
      '<button type="button" class="btn btn-soft btn-sm" data-act="ics-event" data-id="' + ev.id + '">' + icon('calendar') + '캘린더 추가</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="edit-event" data-id="' + ev.id + '">' + icon('edit') + '수정</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="confirm-delete-event" data-id="' + ev.id + '">' + icon('trash') + '삭제</button>' +
      '</div></article>';
    return html;
  }

  function calMonthCells(year, month) {
    var first = new Date(year, month, 1);
    var offset = (first.getDay() + 6) % 7; // 월요일 시작
    var cells = [];
    for (var i = 0; i < 42; i++) {
      var d = new Date(year, month, 1 - offset + i);
      cells.push({
        dateStr: dateStrFromDate(d),
        day: d.getDate(),
        inMonth: d.getMonth() === month
      });
    }
    return cells;
  }

  function calCellDotsHtml(dateStr) {
    var f = state.cal.filters;
    var dots = '';
    if (f.ministry && eventsForDate(dateStr).length) dots += '<span class="dot dot-ministry"></span>';
    if (f.visit && state.visits.some(function (v) { return v.date === dateStr; })) dots += '<span class="dot dot-visit"></span>';
    if (f.birthday) {
      var md = dateStr.slice(5, 10);
      if (state.students.some(function (s) { return validDateStr(s.birthDate) && s.birthDate.slice(5, 10) === md; })) {
        dots += '<span class="dot dot-birthday"></span>';
      }
    }
    if (f.exam) {
      var hasExam = state.students.some(function (s) {
        return (s.exams || []).some(function (ex) {
          var st = examStatus(ex);
          return st && !st.past && dateStr >= st.start && dateStr <= st.end;
        });
      });
      if (hasExam) dots += '<span class="dot dot-exam"></span>';
    }
    return '<div class="cal-dots">' + dots + '</div>';
  }

  function renderCalDayPanel() {
    var dateStr = state.cal.selectedDate;
    if (!dateStr) {
      return '<div class="day-empty">날짜를 탭하면 그날의 사역·심방·생일·시험 일정이 여기에 보여요.</div>';
    }
    var f = state.cal.filters;
    var items = calDayItems(dateStr);
    var n = ddayNum(dateStr);
    var html = '';
    html += '<div class="day-panel-head">' +
      '<h2 class="day-panel-title">' + fmtDateShort(dateStr) + ' <span class="dday ' + ddayClass(n) + '">' + ddayText(n) + '</span></h2>' +
      '</div>';
    html += '<div class="day-quick-add">' +
      '<button type="button" class="btn btn-soft btn-sm" data-act="add-event" data-date="' + dateStr + '">' + icon('plus') + '사역 일정</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-act="add-visit" data-date="' + dateStr + '">' + icon('plus') + '심방 일정</button>' +
      '</div>';

    var any = false;

    if (f.ministry && items.events.length) {
      any = true;
      html += '<div class="day-group-label"><span class="dot dot-ministry"></span>사역 · ' + items.events.length + '개</div>';
      items.events.forEach(function (ev) { html += eventCardHtml(ev); });
    }

    if (f.visit && items.visits.length) {
      any = true;
      html += '<div class="day-group-label"><span class="dot dot-visit"></span>심방 · ' + items.visits.length + '건</div>';
      items.visits.forEach(function (v) { html += visitCardHtml(v); });
    }

    if (f.birthday && items.birthdays.length) {
      any = true;
      html += '<div class="day-group-label"><span class="dot dot-birthday"></span>생일 · ' + items.birthdays.length + '명</div>';
      html += '<div class="exam-list">';
      items.birthdays.forEach(function (s) {
        var info = nextBirthdayInfo(s.birthDate);
        html += '<button type="button" class="exam-item" data-act="open-student" data-id="' + s.id + '">' +
          avatarHtml(s, 'avatar-sm') +
          '<span class="exam-info"><span class="exam-name">' + esc(s.name) + gradeTagHtml(s) + '</span>' +
          '<span class="exam-date">생일' + (info ? ' · 만 ' + info.age + '세' : '') + '</span></span>' +
          '<span class="dday is-today">🎂 생일</span>' +
          '</button>';
      });
      html += '</div>';
    }

    if (f.exam && items.exams.length) {
      any = true;
      html += '<div class="day-group-label"><span class="dot dot-exam"></span>시험 · ' + items.exams.length + '개</div>';
      html += '<div class="exam-list">';
      items.exams.forEach(function (item) {
        html += '<button type="button" class="exam-item" data-act="open-student" data-id="' + item.student.id + '">' +
          avatarHtml(item.student, 'avatar-sm') +
          '<span class="exam-info"><span class="exam-name">' + esc(item.student.name) + ' · ' + esc(item.exam.name) + '</span>' +
          '<span class="exam-date">' + fmtDateRange(item.exam.start, item.exam.end) + '</span></span>' +
          '<span class="dday ' + item.status.cls + '">' + item.status.text + '</span>' +
          '</button>';
      });
      html += '</div>';
    }

    if (!any) {
      html += '<div class="day-empty">이 날은 등록된 일정이 없어요. 위 버튼으로 바로 추가할 수 있어요.</div>';
    }

    return html;
  }

  function renderCalMonthView() {
    var year = state.cal.year;
    var month = state.cal.month;
    var today = todayStr();
    var first = new Date(year, month, 1);
    var offset = (first.getDay() + 6) % 7;
    var cells = calMonthCells(year, month);

    var html = '';
    html += '<div class="cal-month-nav">' +
      '<button type="button" class="cal-nav-btn" data-act="cal-prev-month" aria-label="이전 달">‹</button>' +
      '<h2 class="cal-month-label">' + year + '년 ' + (month + 1) + '월</h2>' +
      '<button type="button" class="cal-nav-btn" data-act="cal-next-month" aria-label="다음 달">›</button>' +
      '</div>';

    html += '<div class="cal-grid">';
    for (var d = 0; d < 7; d++) {
      html += '<div class="cal-dow' + (d === 6 ? ' is-sun' : '') + '">' + DAY_KO[d] + '</div>';
    }
    cells.forEach(function (cell) {
      var cls = 'cal-cell';
      if (!cell.inMonth) cls += ' is-other';
      if (cell.dateStr === today) cls += ' is-today';
      if (cell.dateStr === state.cal.selectedDate) cls += ' is-selected';
      html += '<button type="button" class="' + cls + '" data-act="cal-select-date" data-date="' + cell.dateStr + '" aria-label="' + cell.dateStr + '">' +
        '<span class="cal-day-num">' + cell.day + '</span>' +
        calCellDotsHtml(cell.dateStr) +
        '</button>';
    });
    html += '</div>';

    html += '<div class="day-panel">' + renderCalDayPanel() + '</div>';
    return html;
  }

  function renderCalYearView() {
    var year = state.cal.year;
    var f = state.cal.filters;
    var today = todayStr();
    var html = '';
    html += '<div class="cal-month-nav">' +
      '<button type="button" class="cal-nav-btn" data-act="cal-prev-year" aria-label="이전 해">‹</button>' +
      '<h2 class="cal-month-label">' + year + '년 <small>1~12월</small></h2>' +
      '<button type="button" class="cal-nav-btn" data-act="cal-next-year" aria-label="다음 해">›</button>' +
      '</div>';

    for (var m = 0; m < 12; m++) {
      var mStr = monthStr(year, m);
      var evs = state.events.filter(function (ev) {
        return ev.start.slice(0, 7) <= mStr && ev.end.slice(0, 7) >= mStr;
      }).sort(sortEvents);
      var visits = state.visits.filter(function (v) { return v.date.slice(0, 7) === mStr; });
      var bdays = state.students.filter(function (s) { return validDateStr(s.birthDate) && s.birthDate.slice(5, 7) === pad2(m + 1); });
      var exams = [];
      state.students.forEach(function (s) {
        (s.exams || []).forEach(function (ex) {
          var st = examStatus(ex);
          if (st && (st.start.slice(0, 7) === mStr || st.end.slice(0, 7) === mStr || (st.start.slice(0, 7) < mStr && st.end.slice(0, 7) > mStr))) exams.push(ex);
        });
      });
      var currentMonth = (year === nowDateForCal().getFullYear() && m === nowDateForCal().getMonth());

      html += '<section class="year-block">';
      html += '<div class="year-head">' +
        '<h3>' + (m + 1) + '월' + (currentMonth ? ' <span>이번 달</span>' : '') + '</h3>' +
        '<button type="button" class="year-month-btn" data-act="cal-open-month" data-month="' + m + '">월간 보기 ›</button>' +
        '</div>';

      var rowCount = 0;
      if (f.ministry && evs.length) {
        evs.forEach(function (ev) {
          rowCount++;
          var dd = ev.start < today ? (ev.end < today ? '지난 일정' : '진행 중') : ddayText(ddayNum(ev.start));
          html += '<button type="button" class="year-row" data-act="edit-event" data-id="' + ev.id + '">' +
            '<span class="year-row-date">' + (ev.start.slice(0, 7) === mStr ? parseInt(ev.start.slice(8, 10), 10) + '일' : parseInt(ev.end.slice(8, 10), 10) + '일까지') + '</span>' +
            '<span class="year-row-main">' +
            '<span class="year-row-title">' + esc(ev.title) + '</span>' +
            '<span class="year-row-sub">' + esc(ev.category + ' · ' + eventTimeText(ev) + (ev.place ? ' · ' + ev.place : '')) + '</span>' +
            '</span>' +
            '<span class="dday ' + (ev.start < today ? 'is-past' : ddayClass(ddayNum(ev.start))) + '">' + dd + '</span>' +
            '</button>';
        });
      }
      if (!rowCount) {
        html += '<div class="year-none">' + (f.ministry ? '등록된 사역 일정이 없어요.' : '사역 표시가 꺼져 있어요.') + '</div>';
      }

      var counts = [];
      if (f.visit && visits.length) counts.push('심방 ' + visits.length + '건');
      if (f.birthday && bdays.length) counts.push('생일 ' + bdays.length + '명');
      if (f.exam && exams.length) counts.push('시험 ' + exams.length + '개');
      if (counts.length) {
        html += '<div class="year-other-counts">' + counts.map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</div>';
      }
      html += '</section>';
    }
    return html;
  }

  function nowDateForCal() {
    return new Date();
  }

  function renderCalendar() {
    var view = state.cal.view;
    var html = '';
    html += '<header class="page-head">' +
      '<div><p class="eyebrow">중등부 1년 사역</p>' +
      '<h1 class="page-title">캘린더 <small>사역 · 심방 · 생일 · 시험을 한눈에</small></h1></div>' +
      '<div class="head-actions"><button type="button" class="btn btn-primary btn-sm" data-act="add-event">' + icon('plus') + '사역 추가</button></div>' +
      '</header>';

    html += '<div class="cal-topbar">' +
      '<div class="seg" role="tablist" aria-label="캘린더 보기 방식">' +
      '<button type="button" class="seg-btn' + (view === 'month' ? ' is-on' : '') + '" data-act="cal-view-month">월간</button>' +
      '<button type="button" class="seg-btn' + (view === 'year' ? ' is-on' : '') + '" data-act="cal-view-year">연간</button>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm cal-today-btn" data-act="cal-today">오늘</button>' +
      '</div>';

    // 카테고리 필터 칩
    html += '<div class="chip-row" role="group" aria-label="캘린더 카테고리 필터">';
    html += '<button type="button" class="chip' + (calFiltersAllOn() ? ' is-on' : '') + '" data-act="cal-filter-all">전체</button>';
    CAL_FILTERS.forEach(function (c) {
      var on = !!state.cal.filters[c.key];
      html += '<button type="button" class="chip ' + (on ? 'is-on' : 'is-off') + '" data-act="cal-filter" data-cat="' + c.key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="dot ' + c.dot + '"></span>' + c.label + '</button>';
    });
    html += '</div>';

    if (view === 'year') html += renderCalYearView();
    else html += renderCalMonthView();

    // 이번 달에 사역이 없고 다가오는 사역이 있으면 바로가기 버튼
    if (view === 'month') {
      var curPrefix = monthStr(state.cal.year, state.cal.month);
      var hasMinistryThisMonth = state.events.some(function (ev) {
        return ev.start.slice(0, 7) <= curPrefix && ev.end.slice(0, 7) >= curPrefix;
      });
      var nextEv = upcomingEvents(1)[0];
      if (!hasMinistryThisMonth && nextEv) {
        var np = parseYMD(nextEv.start);
        html += '<button type="button" class="btn btn-soft btn-block btn-sm mt-12" data-act="cal-jump-event" data-date="' + nextEv.start + '">' +
          '다가오는 사역 보기 · ' + np.m + '월 ' + np.d + '일 ' + esc(nextEv.title) + '</button>';
      }
    }

    // 빈 상태 도움말 (사역이 하나도 없을 때)
    if (!state.events.length) {
      html += '<div class="section mt-16">' +
        '<div class="empty"><span class="empty-emoji">🗓️</span><b>아직 등록된 사역 일정이 없어요</b>' +
        '<span>2027년 LOGIN 중등부 오리엔테이션과 연합 수련회 샘플을 불러와 바로 수정해 볼 수 있어요.</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-act="add-event">' + icon('plus') + '사역 추가</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="add-sample-events">사역 샘플 불러오기</button>' +
        '</div></div>';
    }

    return html;
  }

  /* ---------------- 사역 일정 추가 · 수정 폼 ---------------- */
  function openEventForm(id, presetDate) {
    var existing = id ? getEvent(id) : null;
    eventDraft = existing ? Object.assign({}, existing) : null;
    var baseDate = existing ? existing.start : (presetDate || state.cal.selectedDate || todayStr());
    var endDate = existing ? existing.end : baseDate;
    var allDay = existing ? !!existing.allDay : false;
    var startTime = existing ? existing.startTime : '14:00';
    var endTime = existing ? existing.endTime : '16:00';
    if (!validTimeStr(startTime)) startTime = '14:00';
    if (!validTimeStr(endTime)) endTime = '16:00';
    var reminderVal = existing ? existing.reminder : '30';

    var catOptions = EVENT_CATEGORIES.map(function (c) {
      return '<option value="' + c + '"' + ((existing && existing.category === c) ? ' selected' : '') + '>' + c + '</option>';
    }).join('');

    var html = '';
    html += '<div class="modal-head"><div>' +
      '<h2 class="modal-title">' + (existing ? '사역 일정 수정' : '사역 일정 추가') + '</h2>' +
      '<p class="modal-sub">' + (existing ? esc(existing.title) : '예배 · 수련회 · 행사 등 중등부 사역 일정을 적어 두세요') + '</p></div>' +
      '<button class="icon-btn" type="button" data-act="close-modal" aria-label="닫기">' + icon('close') + '</button></div>';

    html += '<form id="event-form" novalidate autocomplete="off">';
    html += '<div class="field"><label for="ef-title">제목<span class="req">*</span></label>' +
      '<input id="ef-title" class="input" type="text" value="' + esc(existing ? existing.title : '') + '" placeholder="예) LOGIN 중등부 신입생 오리엔테이션" maxlength="60"></div>';

    html += '<div class="form-grid">' +
      '<div class="field"><label for="ef-category">카테고리</label><select id="ef-category" class="select">' + catOptions + '</select></div>' +
      '<div class="field"><label for="ef-reminder">알림</label><select id="ef-reminder" class="select">' +
      REMINDERS.map(function (r) {
        return '<option value="' + r.value + '"' + (reminderVal === r.value ? ' selected' : '') + '>' + r.label + '</option>';
      }).join('') +
      '</select></div>' +
      '</div>';

    html += '<div class="form-grid">' +
      '<div class="field"><label for="ef-start">시작일<span class="req">*</span></label>' +
      '<input id="ef-start" class="input" type="date" value="' + esc(baseDate) + '"></div>' +
      '<div class="field"><label for="ef-end">종료일 <span class="opt">여러 날</span></label>' +
      '<input id="ef-end" class="input" type="date" value="' + esc(endDate) + '"></div>' +
      '</div>';

    html += '<div class="field">' +
      '<label class="check-row"><input type="checkbox" id="ef-allday"' + (allDay ? ' checked' : '') + '> 종일 일정 (시간 없이 하루·여러 날 종일)</label>' +
      '</div>';

    html += '<div class="form-grid' + (allDay ? ' hidden' : '') + '" id="ef-time-row">' +
      '<div class="field"><label for="ef-start-time">시작 시간</label>' +
      '<input id="ef-start-time" class="input" type="time" value="' + esc(startTime) + '"></div>' +
      '<div class="field"><label for="ef-end-time">종료 시간</label>' +
      '<input id="ef-end-time" class="input" type="time" value="' + esc(endTime) + '"></div>' +
      '</div>';

    html += '<div class="field"><label for="ef-place">장소 <span class="opt">선택</span></label>' +
      '<input id="ef-place" class="input" type="text" value="' + esc(existing ? existing.place : '') + '" placeholder="예) 초등2부실" maxlength="60"></div>';

    html += '<div class="field"><label for="ef-memo">메모 · 준비물 <span class="opt">선택</span></label>' +
      '<textarea id="ef-memo" class="textarea" placeholder="준비물, 담당자, 안내 사항 등">' + esc(existing ? existing.memo : '') + '</textarea></div>';

    html += '<p id="event-form-error" class="form-error" role="alert"></p>';

    if (existing) {
      html += '<div class="mt-8"><button type="button" class="btn btn-soft btn-block" data-act="ics-event" data-id="' + existing.id + '">' + icon('calendar') + '아이폰 캘린더에 추가 (.ics)</button></div>';
    }

    html += '<div class="sticky-actions modal-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="close-modal">취소</button>' +
      '<button type="submit" class="btn btn-primary">' + (existing ? '수정 저장' : '일정 저장') + '</button></div>';

    if (existing) {
      html += '<div style="text-align:center;margin-top:4px">' +
        '<button type="button" class="link-btn" data-act="confirm-delete-event" data-id="' + existing.id + '">' + icon('trash') + '이 사역 일정 삭제</button></div>';
    }

    html += '</form>';
    openModal(html, { dismissable: false });
  }

  function submitEventForm() {
    var errEl = $('#event-form-error');
    if (errEl) errEl.classList.remove('is-on');
    var titleEl = $('#ef-title');
    var title = (titleEl.value || '').trim();
    if (!title) {
      showFormError(errEl, '제목을 입력해 주세요.');
      titleEl.focus();
      return;
    }
    var start = $('#ef-start').value;
    var end = $('#ef-end').value || start;
    if (!validDateStr(start)) { showFormError(errEl, '시작일을 선택해 주세요.'); return; }
    if (!validDateStr(end)) end = start;
    if (end < start) { showFormError(errEl, '종료일은 시작일과 같거나 늦어야 해요.'); return; }

    var allDay = !!$('#ef-allday').checked;
    var startTime = allDay ? '' : $('#ef-start-time').value;
    var endTime = allDay ? '' : $('#ef-end-time').value;
    if (!allDay) {
      if (!validTimeStr(startTime) || !validTimeStr(endTime)) {
        showFormError(errEl, '시작 시간과 종료 시간을 입력하거나, “종일 일정”을 체크해 주세요.');
        return;
      }
      if (start === end && hmToMin(endTime) <= hmToMin(startTime)) {
        showFormError(errEl, '종료 시간은 시작 시간보다 늦어야 해요.');
        return;
      }
    }

    var isEdit = !!(eventDraft && eventDraft.id);
    var ev = normalizeEvent({
      id: eventDraft && eventDraft.id ? eventDraft.id : uid('ev'),
      title: title,
      category: $('#ef-category').value || '기타',
      start: start,
      end: end,
      allDay: allDay,
      startTime: startTime,
      endTime: endTime,
      place: ($('#ef-place').value || '').trim(),
      memo: ($('#ef-memo').value || '').trim(),
      reminder: $('#ef-reminder').value || '30',
      sample: eventDraft ? !!eventDraft.sample : false,
      createdAt: eventDraft && eventDraft.createdAt ? eventDraft.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    dbPut('events', ev).then(function () {
      upsertState('events', ev);
      eventDraft = null;
      // 저장한 일정이 보이도록 해당 월 · 날짜로 이동
      var sp = parseYMD(ev.start);
      state.cal.year = sp.y;
      state.cal.month = sp.m - 1;
      state.cal.selectedDate = ev.start;
      closeModalSilent();
      if (state.tab !== 'calendar') state.tab = 'calendar';
      render();
      toast(isEdit ? '사역 일정을 수정했어요' : '사역 일정을 추가했어요');
    })['catch'](function () {
      showFormError(errEl, '저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
    });
  }

  function confirmDeleteEvent(id) {
    var ev = getEvent(id);
    if (!ev) return;
    openConfirm({
      icon: '🗑',
      title: '이 사역 일정을 삭제할까요?',
      message: '“' + esc(ev.title) + '” · ' + esc(eventDateText(ev)) + '<br>삭제한 일정은 되돌릴 수 없어요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
      onConfirm: function () { performDeleteEvent(id); }
    });
  }

  function performDeleteEvent(id) {
    dbDelete('events', id).then(function () {
      state.events = state.events.filter(function (x) { return x.id !== id; });
      closeModalSilent();
      render();
      toast('사역 일정을 삭제했어요');
    })['catch'](function () {
      toast('삭제에 실패했어요. 다시 시도해 주세요.');
    });
  }

  function sampleEventDefs() {
    return [
      {
        id: uid('ev'),
        sample: true,
        title: 'LOGIN 중등부 신입생 오리엔테이션',
        category: '행사',
        start: '2027-01-09',
        end: '2027-01-09',
        allDay: false,
        startTime: '14:00',
        endTime: '16:00',
        place: '초등2부실',
        memo: '신입생 오리엔테이션 · 준비물: 이름표, 간식, 환영 카드',
        reminder: '60'
      },
      {
        id: uid('ev'),
        sample: true,
        title: '연합 수련회',
        category: '수련회',
        start: '2027-01-11',
        end: '2027-01-15',
        allDay: true,
        startTime: '',
        endTime: '',
        place: '',
        memo: '1월 11일(월) ~ 15일(금) · 5일간',
        reminder: '1440'
      }
    ].map(normalizeEvent);
  }

  function hasSampleEvents() {
    return state.events.some(function (ev) { return !!ev.sample; });
  }

  function addSampleEventsOnly() {
    if (hasSampleEvents()) {
      toast('사역 샘플이 이미 있어요');
      return;
    }
    var evs = sampleEventDefs();
    Promise.all(evs.map(function (ev) { return dbPut('events', ev); })).then(function () {
      evs.forEach(function (ev) { state.events.push(ev); });
      var sp = parseYMD(evs[0].start);
      state.cal.year = sp.y;
      state.cal.month = sp.m - 1;
      state.cal.selectedDate = evs[0].start;
      state.cal.view = 'month';
      if (state.tab !== 'calendar') state.tab = 'calendar';
      markWelcomed();
      render();
      toast('사역 샘플 2개를 불러왔어요. 수정하거나 삭제할 수 있어요');
    })['catch'](function () {
      toast('샘플을 불러오지 못했어요. 다시 시도해 주세요.');
    });
  }

  /* ============================================================
     16. 설정 탭
     ============================================================ */
  function renderSettings() {
    var studentCount = state.students.length;
    var visitCount = state.visits.length;
    var eventCount = state.events.length;
    var photoCount = state.students.filter(function (s) { return !!s.photo; }).length;
    var sampleStudentIds = state.students.filter(function (s) { return !!s.sample; }).map(function (s) { return s.id; });
    var sampleCount = sampleStudentIds.length +
      state.events.filter(function (ev) { return !!ev.sample; }).length +
      state.visits.filter(function (v) { return sampleStudentIds.indexOf(v.studentId) !== -1; }).length;

    var notifSupported = 'Notification' in window;
    var perm = notifSupported ? Notification.permission : 'unsupported';

    var html = '';
    html += '<header class="page-head"><div><p class="eyebrow">폴틴 관리</p><h1 class="page-title">설정</h1></div></header>';

    // 백업
    html += '<section class="card">' +
      '<h2 class="card-title">' + icon('download') + '데이터 백업</h2>' +
      '<p class="card-desc">학생 ' + studentCount + '명 · 사진 ' + photoCount + '장 · 심방 ' + visitCount + '건 · 사역 ' + eventCount + '개가 이 기기에 저장돼 있어요. JSON 파일로 내보내 두면 기기를 바꾸거나 실수로 지웠을 때 되살릴 수 있어요.</p>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn btn-primary" data-act="export-json">' + icon('download') + 'JSON 내보내기</button>' +
      '<button type="button" class="btn btn-soft" data-act="import-json">' + icon('upload') + '백업 복원</button>' +
      '</div></section>';

    // 샘플
    html += '<section class="card">' +
      '<h2 class="card-title">' + icon('sparkle') + '샘플 데이터</h2>' +
      '<p class="card-desc">' + (sampleCount ?
        '샘플 데이터 ' + sampleCount + '개가 들어 있어요. 이름 옆에 <b>샘플</b> 표시가 붙고, 아래 버튼으로 한 번에 지울 수 있어요.' :
        '처음 써 볼 때 샘플 학생 2명 · 심방 일정 2건 · 사역 일정 2개(LOGIN 중등부 오리엔테이션, 연합 수련회)를 넣어 볼 수 있어요. 이름 옆에 “샘플” 표시가 붙고, 언제든 한 번에 지울 수 있어요.') +
      '</p>' +
      '<div class="btn-row">' +
      (sampleCount ?
        '<button type="button" class="btn btn-ghost" data-act="remove-sample">' + icon('trash') + '샘플 데이터 삭제</button>' :
        '<button type="button" class="btn btn-soft" data-act="add-sample">' + icon('plus') + '샘플 데이터 추가</button>') +
      '</div></section>';

    // 알림
    html += '<section class="card">' +
      '<h2 class="card-title">' + icon('bell') + '심방 알림</h2>';
    if (!notifSupported) {
      html += '<p class="card-desc">이 브라우저는 앱 안 알림을 지원하지 않아요. 심방 카드의 <b>캘린더 추가(.ics)</b>를 쓰면 아이폰 캘린더가 정확한 시간에 알려줘요.</p>';
    } else if (perm === 'granted') {
      html += '<p class="card-desc">앱 알림이 <b>허용</b>돼 있어요. 폴틴을 열면 오늘·내일 심방 일정을 알림으로 알려드려요. 아이폰에서는 앱을 닫아 두면 알림이 오지 않으니, 정확한 알림은 <b>캘린더 추가(.ics)</b>를 함께 써 주세요.</p>' +
        '<div class="setting-row"><span class="setting-key">앱 알림 권한</span><span class="setting-val ok">허용됨 ✓</span></div>' +
        '<button type="button" class="btn btn-soft btn-sm mt-8" data-act="notify-test">' + icon('bell') + '테스트 알림 보내기</button>';
    } else if (perm === 'denied') {
      html += '<p class="card-desc">알림이 꺼져 있어요. 아이폰 <b>설정 → 알림 → 폴틴</b>에서 알림을 켤 수 있어요. 또는 심방 카드의 <b>캘린더 추가(.ics)</b>로 아이폰 캘린더에 알림을 넣어도 돼요.</p>' +
        '<div class="setting-row"><span class="setting-key">앱 알림 권한</span><span class="setting-val">꺼짐</span></div>';
    } else {
      html += '<p class="card-desc">앱을 열었을 때 오늘·내일 심방 일정을 알림으로 알려드려요. 아이폰에서는 홈 화면에 추가한 앱과 Safari에서만 알림을 받을 수 있어요.</p>' +
        '<button type="button" class="btn btn-soft btn-sm" data-act="request-notify">' + icon('bell') + '앱 알림 허용하기</button>';
    }
    html += '<p class="hint mt-8">정확한 시간 알림은 심방 카드의 <b>캘린더 추가(.ics)</b>가 가장 확실해요. 아이폰 캘린더에 알림이 등록돼요.</p>';
    html += '</section>';

    // 홈 화면 추가
    html += '<section class="card">' +
      '<h2 class="card-title">' + icon('note') + '아이폰 홈 화면에 추가</h2>' +
      '<ol class="steps">' +
      '<li><b>사파리(Safari)</b>로 이 페이지를 열어요. 카카오톡·인스타그램 안에서 열지 말고요.</li>' +
      '<li>하단 가운데의 <b>공유 버튼(□↑)</b>을 눌러요.</li>' +
      '<li>목록을 내려 <b>“홈 화면에 추가”</b>를 눌러요.</li>' +
      '<li>오른쪽 위 <b>“추가”</b>를 누르면 끝! 아이콘 아래 이름은 <b>폴틴</b>이에요.</li>' +
      '</ol>' +
      '<p class="hint">한 번 추가하면 인터넷이 없어도 열리고, 전체 화면 앱처럼 동작해요.</p>' +
      '</section>';

    // 앱 정보
    html += '<section class="card">' +
      '<h2 class="card-title">' + icon('shield') + '앱 정보</h2>' +
      '<div class="setting-row"><span class="setting-key">앱 이름</span><span class="setting-val">폴틴(For teen) v' + APP_VERSION + '</span></div>' +
      '<div class="setting-row"><span class="setting-key">오프라인 저장</span><span class="setting-val' + (state.swReady ? ' ok' : '') + '" id="offline-status">' +
      (state.swReady ? '오프라인 준비 완료' : ('serviceWorker' in navigator ? '준비 중…' : '지원 안 함')) + '</span></div>' +
      '<div class="setting-row"><span class="setting-key">기기 저장공간 사용</span><span class="setting-val" id="storage-usage">계산 중…</span></div>' +
      '<div class="setting-row"><span class="setting-key">데이터 위치</span><span class="setting-val">이 기기 안에만 저장</span></div>' +
      '<p class="hint mt-8">모든 데이터는 서버로 보내지 않고 이 아이폰 브라우저(IndexedDB) 안에만 저장돼요. 기기를 바꿀 때는 백업 파일로 옮겨 주세요.</p>' +
      '</section>';

    // 전체 초기화
    html += '<section class="card card-danger">' +
      '<h2 class="card-title">' + icon('alert') + '전체 초기화</h2>' +
      '<p class="card-desc">학생·사진·학원·시험·심방 기록·사역 일정을 모두 지워요. 되돌릴 수 없으니 먼저 백업을 해 두세요.</p>' +
      '<button type="button" class="btn btn-danger btn-block" data-act="reset-all">' + icon('trash') + '모든 데이터 지우기</button>' +
      '</section>';

    return html;
  }

  function updateSettingsAsync() {
    var swEl = $('#offline-status');
    if (swEl) {
      swEl.textContent = state.swReady ? '오프라인 준비 완료' : ('serviceWorker' in navigator ? '준비 중…' : '지원 안 함');
      swEl.classList.toggle('ok', state.swReady);
    }
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(function (est) {
        var el = $('#storage-usage');
        if (el) el.textContent = formatBytes(est.usage || 0);
      })['catch'](function () {});
    } else {
      var el2 = $('#storage-usage');
      if (el2) el2.textContent = '지원 안 함';
    }
  }

  /* ============================================================
     17. 데이터 동작 (삭제 · 샘플 · 백업 · 초기화 · 알림)
     ============================================================ */
  function confirmDeleteStudent(id) {
    var s = getStudent(id);
    if (!s) return;
    var cnt = state.visits.filter(function (v) { return v.studentId === id; }).length;
    openConfirm({
      icon: '🗑',
      title: '“' + esc(s.name) + '” 학생을 삭제할까요?',
      message: '학생 정보' + (s.photo ? '와 사진' : '') + '이 삭제돼요.' + (cnt ? '<br>등록된 심방 일정 ' + cnt + '건도 함께 삭제돼요.' : '') + '<br>되돌릴 수 없어요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
      onCancel: function () { openStudentDetail(id); },
      onConfirm: function () { performDeleteStudent(id); }
    });
  }

  function performDeleteStudent(id) {
    var s = getStudent(id);
    var visitIds = state.visits.filter(function (v) { return v.studentId === id; }).map(function (v) { return v.id; });
    Promise.all([dbDelete('students', id)].concat(visitIds.map(function (vid) { return dbDelete('visits', vid); }))).then(function () {
      state.students = state.students.filter(function (x) { return x.id !== id; });
      state.visits = state.visits.filter(function (x) { return x.studentId !== id; });
      closeModalSilent();
      render();
      toast((s ? s.name + ' 학생' : '학생') + '을 삭제했어요');
    })['catch'](function () {
      toast('삭제에 실패했어요. 다시 시도해 주세요.');
    });
  }

  function confirmDeleteVisit(id) {
    var v = getVisit(id);
    if (!v) return;
    var s = getStudent(v.studentId);
    openConfirm({
      icon: '🗑',
      title: '이 심방 일정을 삭제할까요?',
      message: esc((s ? s.name : '학생') + ' · ' + fmtDateShort(v.date) + ' ' + fmtTime(v.time)) + '<br>심방 기록도 함께 사라지고 되돌릴 수 없어요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
      onConfirm: function () { performDeleteVisit(id); }
    });
  }

  function performDeleteVisit(id) {
    dbDelete('visits', id).then(function () {
      state.visits = state.visits.filter(function (x) { return x.id !== id; });
      closeModalSilent();
      render();
      toast('심방 일정을 삭제했어요');
    })['catch'](function () {
      toast('삭제에 실패했어요. 다시 시도해 주세요.');
    });
  }

  function addSampleData() {
    var hasSample = state.students.some(function (s) { return !!s.sample; }) || hasSampleEvents();
    if (hasSample) {
      toast('샘플 데이터가 이미 있어요');
      return;
    }
    var today = todayStr();
    var plus = function (n) { return addDays(today, n); };
    var mmdd = function (n) { return plus(n).slice(5); };

    var s1 = normalizeStudent({
      id: uid('st'),
      sample: true,
      name: '김하은',
      grade: '중1',
      className: '2반',
      birthDate: '2013-' + mmdd(5),
      school: '염광중학교',
      address: '서울 노원구 중계로 123 (예시 주소)',
      academies: [
        { id: uid('ac'), name: '수학학원', days: [0, 2, 4], start: '17:00', end: '19:00' },
        { id: uid('ac'), name: '영어학원', days: [1, 3], start: '17:30', end: '19:00' }
      ],
      exams: [
        { id: uid('ex'), name: '1학기 중간고사', start: plus(12), end: plus(13) }
      ],
      memo: '찬양팀 기타를 좋아해요. 기도제목: 새 학기 친구들과 사이좋게 지내기.'
    });

    var s2 = normalizeStudent({
      id: uid('st'),
      sample: true,
      name: '박지후',
      grade: '중3',
      className: '1반',
      birthDate: '2011-' + mmdd(10),
      school: '염광중학교',
      address: '서울 노원구 상계로 45 (예시 주소)',
      academies: [
        { id: uid('ac'), name: '수학학원', days: [1, 3, 5], start: '18:00', end: '21:00' },
        { id: uid('ac'), name: '농구 교실', days: [2], start: '16:00', end: '18:00' }
      ],
      exams: [
        { id: uid('ex'), name: '2학기 기말고사', start: plus(7), end: plus(8) }
      ],
      memo: '농구를 좋아해요. 고등학교 진학 고민이 있어요.'
    });

    var v1 = normalizeVisit({
      id: uid('v'),
      studentId: s1.id,
      date: plus(2),
      time: '17:00',
      place: '교회 접견실',
      memo: '간식 준비 (떡볶이). 새 학기 이야기 나누기',
      reminder: '30',
      status: 'planned'
    });

    var v2 = normalizeVisit({
      id: uid('v'),
      studentId: s2.id,
      date: plus(-7),
      time: '16:00',
      place: '교회 카페',
      memo: '진학 고민 이야기 나누기',
      reminder: '30',
      status: 'done',
      outcome: '고등학교 진학 고민을 나눴어요. 기도제목: 마음의 평안과 좋은 선택.',
      completedAt: new Date().toISOString()
    });

    var sampleEvents = sampleEventDefs();
    var jobs = [dbPut('students', s1), dbPut('students', s2), dbPut('visits', v1), dbPut('visits', v2)]
      .concat(sampleEvents.map(function (ev) { return dbPut('events', ev); }));
    Promise.all(jobs).then(function () {
      state.students.push(s1, s2);
      state.visits.push(v1, v2);
      sampleEvents.forEach(function (ev) { state.events.push(ev); });
      markWelcomed();
      state.tab = 'home';
      render();
      toast('샘플 학생 2명 · 심방 2건 · 사역 2개를 추가했어요', 3000);
    })['catch'](function () {
      toast('샘플 데이터를 넣지 못했어요. 다시 시도해 주세요.');
    });
  }

  function confirmRemoveSample() {
    var sampleIds = state.students.filter(function (s) { return s.sample; }).map(function (s) { return s.id; });
    var sampleEventIds = state.events.filter(function (ev) { return ev.sample; }).map(function (ev) { return ev.id; });
    if (!sampleIds.length && !sampleEventIds.length) {
      toast('삭제할 샘플 데이터가 없어요');
      return;
    }
    var vCnt = state.visits.filter(function (v) { return sampleIds.indexOf(v.studentId) !== -1; }).length;
    var parts = [];
    if (sampleIds.length) parts.push('샘플 학생 ' + sampleIds.length + '명');
    if (vCnt) parts.push('샘플 심방 ' + vCnt + '건');
    if (sampleEventIds.length) parts.push('샘플 사역 ' + sampleEventIds.length + '개');
    openConfirm({
      icon: '🗑',
      title: '샘플 데이터를 삭제할까요?',
      message: parts.join(' · ') + '이 삭제돼요.<br>직접 등록한 학생·심방·사역은 그대로 남아요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
      onConfirm: function () { performRemoveSample(sampleIds, sampleEventIds); }
    });
  }

  function performRemoveSample(sampleIds, sampleEventIds) {
    var visitIds = state.visits.filter(function (v) { return sampleIds.indexOf(v.studentId) !== -1; }).map(function (v) { return v.id; });
    var jobs = sampleIds.map(function (id) { return dbDelete('students', id); })
      .concat(visitIds.map(function (id) { return dbDelete('visits', id); }))
      .concat((sampleEventIds || []).map(function (id) { return dbDelete('events', id); }));
    Promise.all(jobs).then(function () {
      state.students = state.students.filter(function (s) { return sampleIds.indexOf(s.id) === -1; });
      state.visits = state.visits.filter(function (v) { return visitIds.indexOf(v.id) === -1; });
      state.events = state.events.filter(function (ev) { return (sampleEventIds || []).indexOf(ev.id) === -1; });
      render();
      toast('샘플 데이터를 삭제했어요');
    })['catch'](function () {
      toast('삭제에 실패했어요. 다시 시도해 주세요.');
    });
  }

  function exportJson() {
    var data = {
      app: 'forteen-simbang-note',
      appName: '폴틴(For teen)',
      version: 2,
      exportedAt: new Date().toISOString(),
      students: state.students,
      visits: state.visits,
      events: state.events
    };
    var json = JSON.stringify(data, null, 2);
    downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8' }), '폴틴_심방노트_백업_' + todayStr() + '.json');
    toast('백업 파일을 내보냈어요 (학생 ' + state.students.length + '명 · 심방 ' + state.visits.length + '건 · 사역 ' + state.events.length + '개)', 3400);
  }

  function handleBackupFile(input) {
    var file = input.files && input.files[0];
    try { input.value = ''; } catch (e) {}
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { toast('파일을 읽지 못했어요'); };
    reader.onload = function () {
      var data;
      try {
        data = JSON.parse(String(reader.result));
      } catch (e) {
        toast('백업 파일을 읽을 수 없어요 (JSON 형식이 아니에요)');
        return;
      }
      if (!data || !Array.isArray(data.students) || !Array.isArray(data.visits)) {
        toast('폴틴 백업 파일이 아니에요');
        return;
      }
      if (!Array.isArray(data.events)) data.events = [];
      openRestoreConfirm(data);
    };
    reader.readAsText(file);
  }

  function openRestoreConfirm(data) {
    var students = data.students.map(normalizeStudent);
    var visits = data.visits.map(normalizeVisit);
    var events = (data.events || []).map(normalizeEvent);
    var photoCnt = students.filter(function (s) { return !!s.photo; }).length;
    openConfirm({
      icon: '📥',
      point: true,
      title: '백업을 복원할까요?',
      message: '백업 파일: 학생 <b>' + students.length + '명</b> · 사진 ' + photoCnt + '장 · 심방 <b>' + visits.length + '건</b> · 사역 <b>' + events.length + '개</b><br><br>' +
        '지금 기기에 있는 학생 ' + state.students.length + '명 · 심방 ' + state.visits.length + '건 · 사역 ' + state.events.length + '개는 이 백업 내용으로 바뀌어요.',
      confirmLabel: '복원하기',
      cancelLabel: '취소',
      onConfirm: function () { performRestore(students, visits, events); }
    });
  }

  function performRestore(students, visits, events) {
    dbReplaceAll(students, visits, events).then(function () {
      state.students = students;
      state.visits = visits;
      state.events = events;
      if (!state.meta.welcomed) saveMeta('welcomed', true);
      closeModalSilent();
      render();
      toast('백업에서 복원했어요 (학생 ' + students.length + '명 · 심방 ' + visits.length + '건 · 사역 ' + events.length + '개)', 3400);
    })['catch'](function () {
      toast('복원에 실패했어요. 파일을 확인하고 다시 시도해 주세요.');
    });
  }

  function openResetConfirm() {
    openConfirm({
      icon: '⚠',
      title: '모든 데이터를 지울까요?',
      message: '학생 ' + state.students.length + '명 · 심방 ' + state.visits.length + '건 · 사역 ' + state.events.length + '개 · 사진이 모두 삭제돼요.<br>삭제한 데이터는 되돌릴 수 없어요.',
      confirmLabel: '계속',
      cancelLabel: '취소',
      danger: true,
      onConfirm: openResetConfirmStep2
    });
  }

  function openResetConfirmStep2() {
    openConfirm({
      icon: '🗑',
      title: '정말 모두 지울까요?',
      message: '마지막 확인이에요. 지금 이 기기에 저장된 폴틴의 학생·사진·학원·시험·심방 기록·사역 일정이 전부 사라집니다.<br>백업 파일이 있다면 나중에 복원할 수 있어요.',
      confirmLabel: '네, 모두 지우기',
      cancelLabel: '취소',
      danger: true,
      onConfirm: performResetAll
    });
  }

  function performResetAll() {
    Promise.all([dbClear('students'), dbClear('visits'), dbClear('events'), dbPut('meta', { key: 'notified', value: {} })]).then(function () {
      state.students = [];
      state.visits = [];
      state.events = [];
      state.meta.welcomed = false;
      state.meta.notified = {};
      state.studentQuery = '';
      state.studentFilter = '전체';
      state.visitFilter = 'planned';
      var rn = new Date();
      state.cal.year = rn.getFullYear();
      state.cal.month = rn.getMonth();
      state.cal.view = 'month';
      state.cal.selectedDate = todayStr();
      state.cal.filters = { ministry: true, visit: true, birthday: true, exam: true };
      state.tab = 'home';
      closeModalSilent();
      render();
      toast('모든 데이터를 지웠어요');
    })['catch'](function () {
      toast('초기화에 실패했어요. 다시 시도해 주세요.');
    });
  }

  /* ---------------- 알림 ---------------- */

  function showNotification(title, options) {
    return new Promise(function (resolve) {
      if (!('Notification' in window) || Notification.permission !== 'granted') {
        resolve(false);
        return;
      }
      var fallback = function () {
        try {
          new Notification(title, options);
          resolve(true);
        } catch (e) {
          resolve(false);
        }
      };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) {
          return reg.showNotification(title, options);
        }).then(function () { resolve(true); })['catch'](fallback);
      } else {
        fallback();
      }
    });
  }

  function requestNotifyPermission() {
    if (!('Notification' in window)) {
      toast('이 브라우저는 앱 알림을 지원하지 않아요');
      return;
    }
    try {
      var p = Notification.requestPermission(function (result) {
        afterNotifyPermission(result);
      });
      if (p && typeof p.then === 'function') {
        p.then(afterNotifyPermission)['catch'](function () {});
      }
    } catch (e) {
      toast('알림 권한을 요청하지 못했어요');
    }
  }

  function afterNotifyPermission(result) {
    if (state.tab === 'settings' || state.tab === 'home') render();
    if (result === 'granted') {
      toast('알림을 허용했어요');
      checkNotifications();
    } else if (result === 'denied') {
      toast('알림이 꺼져 있어요. 아이폰 설정에서 바꿀 수 있어요');
    }
  }

  function checkNotifications() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var now = Date.now();
    var notified = (state.meta.notified && typeof state.meta.notified === 'object') ? state.meta.notified : {};
    var changed = false;
    var today = todayStr();

    plannedVisits().forEach(function (v) {
      var ts = visitTimestamp(v);
      var diff = ts - now;
      if (diff <= 0 || diff > 24 * 3600 * 1000) return;
      var key = v.id + '@' + today;
      if (notified[key]) return;
      notified[key] = true;
      changed = true;
      var s = getStudent(v.studentId);
      var n = ddayNum(v.date);
      var dayLabel = n === 0 ? '오늘' : n === 1 ? '내일' : fmtDateShort(v.date);
      showNotification('폴틴 심방 알림', {
        body: dayLabel + ' ' + fmtTime(v.time) + ' · ' + (s ? s.name : '학생') + (v.place ? ' · ' + v.place : ''),
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
        tag: 'visit-' + v.id
      });
    });

    if (changed) saveMeta('notified', notified);
  }

  function sendTestNotification() {
    showNotification('폴틴 알림 테스트', {
      body: '이렇게 알림이 도착해요. 심방 일정을 등록하면 알려드릴게요!',
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      tag: 'forteen-test-' + Date.now()
    }).then(function (ok) {
      if (ok) toast('테스트 알림을 보냈어요');
      else toast('알림을 보내지 못했어요. 권한을 확인해 주세요');
    });
  }

  /* ============================================================
     18. 캘린더(.ics) 내보내기
     ============================================================ */
  function icsEscape(text) {
    return String(text == null ? '' : text)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  // RFC 5545: 75 octet(UTF-8 바이트) 기준 줄바꿈, 이어지는 줄은 공백으로 시작
  function icsFold(line) {
    if (!window.TextEncoder) return line;
    var enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    var out = [];
    var cur = '';
    var curBytes = 0;
    var chars = Array.from(line);
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i];
      var b = enc.encode(ch).length;
      if (curBytes + b > 75) {
        out.push(cur);
        cur = ' ' + ch;
        curBytes = 1 + b;
      } else {
        cur += ch;
        curBytes += b;
      }
    }
    if (cur) out.push(cur);
    return out.join('\r\n');
  }

  function buildIcs(visit) {
    var s = getStudent(visit.studentId);
    var name = s ? s.name : '학생';
    var start = dateAtMidnight(visit.date);
    var tp = (visit.time || '10:00').split(':');
    start.setHours(parseInt(tp[0], 10), parseInt(tp[1], 10), 0, 0);
    var end = new Date(start.getTime() + 60 * 60 * 1000);

    var fmtLocal = function (d) {
      return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + 'T' +
        pad2(d.getHours()) + pad2(d.getMinutes()) + '00';
    };
    var now = new Date();
    var stamp = now.getUTCFullYear() + pad2(now.getUTCMonth() + 1) + pad2(now.getUTCDate()) + 'T' +
      pad2(now.getUTCHours()) + pad2(now.getUTCMinutes()) + pad2(now.getUTCSeconds()) + 'Z';

    var desc = [];
    if (s) {
      var g = [s.grade, s.className].filter(Boolean).join(' ');
      desc.push('학생: ' + s.name + (g ? ' (' + g + ')' : '') + (s.school ? ' / ' + s.school : ''));
      if (s.address) desc.push('주소: ' + s.address);
    }
    if (visit.place) desc.push('장소: ' + visit.place);
    if (visit.memo) desc.push('메모: ' + visit.memo);

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Forteen Simbang Note//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Seoul',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0900',
      'TZOFFSETTO:+0900',
      'TZNAME:KST',
      'END:STANDARD',
      'END:VTIMEZONE',
      'BEGIN:VEVENT',
      'UID:' + visit.id + '@forteen-simbang.local',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=Asia/Seoul:' + fmtLocal(start),
      'DTEND;TZID=Asia/Seoul:' + fmtLocal(end),
      'SUMMARY:' + icsEscape('심방 · ' + name),
      'LOCATION:' + icsEscape(visit.place || ''),
      'DESCRIPTION:' + icsEscape(desc.join('\n')),
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEscape('심방 알림 · ' + name + ' (' + reminderInfo(visit.reminder).label + ')'),
      'TRIGGER:' + icsTrigger(visit.reminder),
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }

  function icsTrigger(reminderValue) {
    var m = reminderInfo(reminderValue).minutes;
    if (!m) return '-PT10M'; // 알림 없음이어도 캘린더 기본 알림(10분 전)은 남겨 둔다
    if (m === 1440) return '-P1D';
    if (m % 60 === 0) return '-PT' + (m / 60) + 'H';
    return '-PT' + m + 'M';
  }

  function addToCalendar(id) {
    var v = getVisit(id);
    if (!v) {
      toast('심방 일정을 찾을 수 없어요');
      return;
    }
    var s = getStudent(v.studentId);
    var ics = buildIcs(v);
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var filename = '심방_' + (s ? String(s.name).replace(/\s+/g, '') : '학생') + '_' + v.date.replace(/-/g, '') + '.ics';
    downloadBlob(blob, filename);
    toast('.ics 파일을 저장했어요. 파일을 탭하면 아이폰 캘린더에 추가돼요.', 3400);
  }

  function buildIcsEvent(ev) {
    var fmtLocal = function (d) {
      return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + 'T' +
        pad2(d.getHours()) + pad2(d.getMinutes()) + '00';
    };
    var now = new Date();
    var stamp = now.getUTCFullYear() + pad2(now.getUTCMonth() + 1) + pad2(now.getUTCDate()) + 'T' +
      pad2(now.getUTCHours()) + pad2(now.getUTCMinutes()) + pad2(now.getUTCSeconds()) + 'Z';

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Forteen Simbang Note//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Seoul',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0900',
      'TZOFFSETTO:+0900',
      'TZNAME:KST',
      'END:STANDARD',
      'END:VTIMEZONE',
      'BEGIN:VEVENT',
      'UID:' + ev.id + '@forteen-simbang.local',
      'DTSTAMP:' + stamp
    ];

    if (ev.allDay) {
      var endDate = dateAtMidnight(ev.end);
      var endExclusive = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() + 1);
      lines.push('DTSTART;VALUE=DATE:' + ev.start.replace(/-/g, ''));
      lines.push('DTEND;VALUE=DATE:' + dateStrFromDate(endExclusive).replace(/-/g, ''));
    } else {
      var sd = dateAtMidnight(ev.start);
      var ed = dateAtMidnight(ev.end);
      var stp = (ev.startTime || '09:00').split(':');
      sd.setHours(parseInt(stp[0], 10), parseInt(stp[1], 10), 0, 0);
      if (validTimeStr(ev.endTime)) {
        var etp = ev.endTime.split(':');
        ed.setHours(parseInt(etp[0], 10), parseInt(etp[1], 10), 0, 0);
      } else {
        ed = new Date(sd.getTime() + 60 * 60 * 1000);
      }
      if (ed.getTime() <= sd.getTime()) ed = new Date(sd.getTime() + 60 * 60 * 1000);
      lines.push('DTSTART;TZID=Asia/Seoul:' + fmtLocal(sd));
      lines.push('DTEND;TZID=Asia/Seoul:' + fmtLocal(ed));
    }

    var desc = [];
    desc.push('카테고리: ' + ev.category);
    if (!ev.allDay) desc.push('시간: ' + eventTimeText(ev));
    if (ev.place) desc.push('장소: ' + ev.place);
    if (ev.memo) desc.push('메모: ' + ev.memo);

    lines.push('SUMMARY:' + icsEscape(ev.title));
    lines.push('CATEGORIES:' + icsEscape(ev.category));
    lines.push('LOCATION:' + icsEscape(ev.place || ''));
    lines.push('DESCRIPTION:' + icsEscape(desc.join('\n')));
    lines.push('STATUS:CONFIRMED');
    lines.push('BEGIN:VALARM');
    lines.push('ACTION:DISPLAY');
    lines.push('DESCRIPTION:' + icsEscape(ev.title + ' (' + reminderInfo(ev.reminder).label + ')'));
    lines.push('TRIGGER:' + icsTrigger(ev.reminder));
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
    lines.push('END:VCALENDAR');
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }

  function addEventToCalendar(id) {
    var ev = getEvent(id);
    if (!ev) {
      toast('사역 일정을 찾을 수 없어요');
      return;
    }
    var ics = buildIcsEvent(ev);
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var filename = '사역_' + String(ev.title).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 24) + '_' + ev.start.replace(/-/g, '') + '.ics';
    downloadBlob(blob, filename);
    toast('.ics 파일을 저장했어요. 파일을 탭하면 아이폰 캘린더에 추가돼요.', 3400);
  }

  /* ============================================================
     19. 전역 이벤트
     ============================================================ */
  function handleAction(act, el) {
    var id = el.dataset.id || '';
    if (act === 'modal-backdrop') {
      if (modalState.dismissable) closeModal();
      return;
    }
    if (act === 'close-modal') { closeModal(); return; }
    if (act === 'go-tab') {
      closeModal();
      switchTab(el.dataset.tab);
      return;
    }

    // ---- 학생
    if (act === 'add-student') {
      markWelcomed();
      openStudentForm(null);
      return;
    }
    if (act === 'add-student-from-visit') {
      markWelcomed();
      openStudentForm(null);
      return;
    }
    if (act === 'open-student') { openStudentDetail(id); return; }
    if (act === 'edit-student') { openStudentForm(id); return; }
    if (act === 'confirm-delete-student') { confirmDeleteStudent(id); return; }
    if (act === 'pick-photo') {
      var inp = $('#sf-photo');
      if (inp) inp.click();
      return;
    }
    if (act === 'remove-photo') {
      if (!studentDraft) return;
      studentDraft.photo = '';
      var prev = $('#photo-preview');
      if (prev) prev.innerHTML = '📷';
      var rm = $('#photo-remove-btn');
      if (rm) rm.classList.add('hidden');
      return;
    }
    if (act === 'add-academy') {
      if (!studentDraft) return;
      studentDraft.academies.push({ id: null, name: '', days: [], start: '', end: '' });
      redrawAcademyList();
      var listEl = $('#academy-list');
      if (listEl) {
        var inputs = listEl.querySelectorAll('input[type="text"]');
        if (inputs.length) inputs[inputs.length - 1].focus();
      }
      return;
    }
    if (act === 'remove-academy') {
      if (!studentDraft) return;
      var ai = parseInt(el.dataset.index, 10);
      if (isNaN(ai)) return;
      studentDraft.academies.splice(ai, 1);
      redrawAcademyList();
      return;
    }
    if (act === 'toggle-day') {
      if (!studentDraft) return;
      var di = parseInt(el.dataset.index, 10);
      var day = parseInt(el.dataset.day, 10);
      var a = studentDraft.academies[di];
      if (!a) return;
      if (!a.days) a.days = [];
      var pos = a.days.indexOf(day);
      if (pos === -1) a.days.push(day);
      else a.days.splice(pos, 1);
      el.classList.toggle('is-on', a.days.indexOf(day) !== -1);
      el.setAttribute('aria-pressed', a.days.indexOf(day) !== -1 ? 'true' : 'false');
      return;
    }
    if (act === 'add-exam') {
      if (!studentDraft) return;
      studentDraft.exams.push({ id: null, name: '', start: '', end: '' });
      redrawExamList();
      return;
    }
    if (act === 'remove-exam') {
      if (!studentDraft) return;
      var ei = parseInt(el.dataset.index, 10);
      if (isNaN(ei)) return;
      studentDraft.exams.splice(ei, 1);
      redrawExamList();
      return;
    }
    if (act === 'clear-search') {
      state.studentQuery = '';
      var searchEl = $('#student-search');
      if (searchEl) { searchEl.value = ''; searchEl.focus(); }
      renderStudentListOnly();
      return;
    }
    if (act === 'filter-grade') {
      state.studentFilter = el.dataset.grade || '전체';
      render();
      return;
    }
    if (act === 'reset-student-filter') {
      state.studentQuery = '';
      state.studentFilter = '전체';
      render();
      return;
    }

    // ---- 심방
    if (act === 'add-visit') { openVisitForm(null, el.dataset.student || null, el.dataset.date || null); return; }
    if (act === 'edit-visit') { openVisitForm(id, null); return; }
    if (act === 'complete-visit') {
      activeCompleteId = id;
      openCompleteModal(id);
      return;
    }
    if (act === 'confirm-delete-visit') { confirmDeleteVisit(id); return; }
    if (act === 'ics-visit') { addToCalendar(id); return; }
    if (act === 'filter-visit') {
      state.visitFilter = el.dataset.filter || 'planned';
      render();
      return;
    }

    // ---- 캘린더 · 사역
    if (act === 'cal-prev-month') {
      var pm = state.cal.month - 1;
      var py = state.cal.year;
      if (pm < 0) { pm = 11; py -= 1; }
      state.cal.month = pm;
      state.cal.year = py;
      state.cal.selectedDate = null;
      render();
      return;
    }
    if (act === 'cal-next-month') {
      var nm = state.cal.month + 1;
      var ny = state.cal.year;
      if (nm > 11) { nm = 0; ny += 1; }
      state.cal.month = nm;
      state.cal.year = ny;
      state.cal.selectedDate = null;
      render();
      return;
    }
    if (act === 'cal-prev-year') {
      state.cal.year -= 1;
      render();
      return;
    }
    if (act === 'cal-next-year') {
      state.cal.year += 1;
      render();
      return;
    }
    if (act === 'cal-today') {
      var tn = new Date();
      state.cal.year = tn.getFullYear();
      state.cal.month = tn.getMonth();
      state.cal.selectedDate = todayStr();
      render();
      return;
    }
    if (act === 'cal-view-month') {
      state.cal.view = 'month';
      if (!state.cal.selectedDate) state.cal.selectedDate = todayStr();
      render();
      return;
    }
    if (act === 'cal-view-year') {
      state.cal.view = 'year';
      render();
      return;
    }
    if (act === 'cal-open-month') {
      var mo = parseInt(el.dataset.month, 10);
      if (!isNaN(mo)) state.cal.month = mo;
      state.cal.view = 'month';
      state.cal.selectedDate = null;
      render();
      return;
    }
    if (act === 'cal-filter-all') {
      state.cal.filters = { ministry: true, visit: true, birthday: true, exam: true };
      render();
      return;
    }
    if (act === 'cal-filter') {
      var cat = el.dataset.cat;
      if (cat && Object.prototype.hasOwnProperty.call(state.cal.filters, cat)) {
        state.cal.filters[cat] = !state.cal.filters[cat];
      }
      render();
      return;
    }
    if (act === 'cal-select-date') {
      state.cal.selectedDate = el.dataset.date || null;
      render();
      return;
    }
    if (act === 'cal-jump-event') {
      var jp = parseYMD(el.dataset.date || todayStr());
      if (jp) {
        state.cal.year = jp.y;
        state.cal.month = jp.m - 1;
        state.cal.selectedDate = el.dataset.date;
        state.cal.view = 'month';
        render();
      }
      return;
    }
    if (act === 'add-event') {
      openEventForm(null, el.dataset.date || state.cal.selectedDate || null);
      return;
    }
    if (act === 'edit-event') { openEventForm(id, null); return; }
    if (act === 'confirm-delete-event') { confirmDeleteEvent(id); return; }
    if (act === 'ics-event') { addEventToCalendar(id); return; }
    if (act === 'add-sample-events') { addSampleEventsOnly(); return; }

    // ---- 설정
    if (act === 'export-json') { exportJson(); return; }
    if (act === 'import-json') {
      var bi = $('#backup-input');
      if (bi) bi.click();
      return;
    }
    if (act === 'add-sample') { addSampleData(); return; }
    if (act === 'remove-sample') { confirmRemoveSample(); return; }
    if (act === 'reset-all') { openResetConfirm(); return; }
    if (act === 'request-notify') { requestNotifyPermission(); return; }
    if (act === 'notify-test') { sendTestNotification(); return; }

    // ---- 환영 화면
    if (act === 'welcome-add') {
      markWelcomed();
      state.tab = 'students';
      render();
      openStudentForm(null);
      return;
    }
    if (act === 'welcome-sample') {
      addSampleData();
      return;
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var tabBtn = e.target.closest ? e.target.closest('.tab-btn') : null;
      if (tabBtn) {
        switchTab(tabBtn.dataset.tab);
        return;
      }
      var el = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el) return;
      handleAction(el.dataset.act, el, e);
    });

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'student-search') {
        state.studentQuery = t.value || '';
        renderStudentListOnly();
        return;
      }
      if (t.dataset && t.dataset.draft && studentDraft) {
        applyDraftInput(t);
        return;
      }
      if (t.id === 'vf-date' || t.id === 'vf-student') updateVisitScheduleHint();
    });

    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'sf-photo') { handlePhotoPick(t); return; }
      if (t.id === 'backup-input') { handleBackupFile(t); return; }
      if (t.dataset && t.dataset.draft && studentDraft) { applyDraftInput(t); return; }
      if (t.id === 'vf-status') {
        var field = $('#vf-outcome-field');
        if (field) field.classList.toggle('hidden', t.value !== 'done');
        return;
      }
      if (t.id === 'vf-date' || t.id === 'vf-student') updateVisitScheduleHint();
      if (t.id === 'ef-allday') {
        var timeRow = $('#ef-time-row');
        if (timeRow) timeRow.classList.toggle('hidden', !!t.checked);
        return;
      }
      if (t.id === 'ef-start') {
        var endEl = $('#ef-end');
        if (endEl && (!endEl.value || endEl.value < t.value)) endEl.value = t.value;
        return;
      }
    });

    document.addEventListener('submit', function (e) {
      var form = e.target;
      if (!form || !form.id) return;
      if (form.id === 'student-form') { e.preventDefault(); submitStudentForm(); }
      else if (form.id === 'visit-form') { e.preventDefault(); submitVisitForm(); }
      else if (form.id === 'complete-form') { e.preventDefault(); submitCompleteForm(); }
      else if (form.id === 'event-form') { e.preventDefault(); submitEventForm(); }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('#modal-root').classList.contains('is-open') && modalState.dismissable) {
        closeModal();
      }
    });
  }

  function applyDraftInput(t) {
    if (!studentDraft) return;
    var idx = parseInt(t.dataset.index, 10);
    var field = t.dataset.field;
    if (isNaN(idx) || !field) return;
    var list = t.dataset.draft === 'acad' ? studentDraft.academies : t.dataset.draft === 'exam' ? studentDraft.exams : null;
    if (!list || !list[idx]) return;
    list[idx][field] = t.value;
  }

  /* ============================================================
     20. Service Worker · 부팅
     ============================================================ */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var doReg = function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).then(function (reg) {
        state.swReady = true;
        var swEl = $('#offline-status');
        if (swEl) {
          swEl.textContent = '오프라인 준비 완료';
          swEl.classList.add('ok');
        }
        if (reg && reg.addEventListener) {
          reg.addEventListener('updatefound', function () {});
        }
      })['catch'](function (err) {
        if (window.console && console.warn) console.warn('Service worker registration failed:', err);
      });
    };
    if (document.readyState === 'complete') doReg();
    else window.addEventListener('load', doReg);
  }

  function showFatal(err) {
    var view = $('#view');
    if (!view) return;
    view.innerHTML =
      '<section class="welcome">' +
      '<img class="welcome-logo" src="./icons/icon-192.png" alt="" width="96" height="96">' +
      '<h1>폴틴</h1>' +
      '<p class="welcome-sub">For teen · 중등부 심방노트</p>' +
      '<p>앱을 여는 중 문제가 생겼어요.<br>사파리나 크롬에서 다시 열어 주세요.</p>' +
      (err ? '<p class="welcome-note">' + esc(err.message || String(err)) + '</p>' : '') +
      '</section>';
  }

  async function init() {
    bindEvents();
    try {
      await loadAll();
    } catch (err) {
      showFatal(err);
      return;
    }
    render();
    registerSW();
    setTimeout(checkNotifications, 800);
    setInterval(checkNotifications, 60000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
