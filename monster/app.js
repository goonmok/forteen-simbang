'use strict';

/* ============================================================
   PC Masters — single player prototype (v2 juice upgrade)
   localStorage save only (no server, no sync)
   ============================================================ */

/* ---------------- helpers ---------------- */
function qs(sel, root) { return (root || document).querySelector(sel); }
function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
function fmt(n) { return Number(n || 0).toLocaleString('ko-KR'); }
function clampInt(v, lo, hi) { v = Math.round(Number(v) || 0); return Math.max(lo, Math.min(hi, v)); }
function randInt(n) { return Math.floor(Math.random() * n); }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

/* ---------------- saved state ---------------- */
const SAVE_KEY = 'polteen_mons_save_v1';
const BACKUP_KEY = 'polteen_mons_save_backup_v1';
let S = null;
const UI = { view: 'onboarding', stageId: null, uid: null, tab: 'home' };
let pickedStarter = null;

function newState() {
  return {
    version: 1,
    createdAt: Date.now(),
    gold: START_GOLD,
    stones: START_STONES,
    starter: null,
    uidSeq: 1,
    collection: [],
    party: [],
    progress: {},
    dex: {},
    summonCount: 0,
    settings: { auto: false, speed: 1, muted: false }
  };
}

function validateSave(o) {
  return !!(o && typeof o === 'object' && o.version === 1 && Array.isArray(o.collection) && Array.isArray(o.party) && typeof o.gold === 'number');
}

function parseSave(raw) {
  if (!raw) return null;
  try { const o = JSON.parse(raw); return validateSave(o) ? o : null; } catch (e) { return null; }
}

function normalizeState(st) {
  const ns = Object.assign(newState(), st);
  ns.collection = (Array.isArray(st.collection) ? st.collection : [])
    .filter(function (m) { return m && MONSTERS[m.id] && MONSTERS[m.id].ready; })
    .map(function (m) {
      return {
        uid: String(m.uid || ('m' + (ns.uidSeq++))),
        id: m.id,
        level: clampInt(m.level, 1, LEVEL_CAP),
        exp: Math.max(0, Number(m.exp) || 0),
        caughtAt: m.caughtAt || Date.now()
      };
    });
  const uids = ns.collection.map(function (m) { return m.uid; });
  ns.party = (Array.isArray(st.party) ? st.party : [])
    .filter(function (u, i, a) { return uids.indexOf(u) >= 0 && a.indexOf(u) === i; })
    .slice(0, PARTY_MAX);
  ns.progress = (st.progress && typeof st.progress === 'object') ? st.progress : {};
  ns.dex = (st.dex && typeof st.dex === 'object') ? st.dex : {};
  ns.settings = Object.assign({ auto: false, speed: 1, muted: false }, st.settings || {});
  ns.settings.speed = clampInt(ns.settings.speed, 1, 3);
  ns.settings.muted = !!ns.settings.muted;
  ns.gold = Math.max(0, Number(st.gold) || 0);
  ns.stones = Math.max(0, Number(st.stones) || 0);
  ns.summonCount = Math.max(0, Number(st.summonCount) || 0);
  ns.uidSeq = Math.max(Number(st.uidSeq) || 1, 1);
  return ns;
}

function loadState() {
  let st = parseSave(localStorage.getItem(SAVE_KEY));
  if (!st) {
    st = parseSave(localStorage.getItem(BACKUP_KEY));
    if (st) toast('자동 세이브를 복구했어요');
  }
  if (!st) return null;
  const ns = normalizeState(st);
  if (!ns.collection.length) return null;
  if (!ns.party.length) ns.party = [ns.collection[0].uid];
  return ns;
}

function saveState() {
  if (!S) return;
  try {
    const prev = localStorage.getItem(SAVE_KEY);
    if (prev && validateSave(JSON.parse(prev))) localStorage.setItem(BACKUP_KEY, prev);
  } catch (e) { /* ignore */ }
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
  } catch (e) {
    toast('저장 공간이 부족해 저장하지 못했어요');
  }
}

/* ============================================================
   SOUND — Web Audio synthesized SFX (no audio files)
   ============================================================ */
const Sound = {
  ctx: null,
  master: null,
  get muted() { return !!(S && S.settings && S.settings.muted); },
  ensure: function () {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
    return this.ctx;
  },
  unlock: function () {
    const c = this.ensure();
    if (c && c.state === 'suspended') { try { c.resume(); } catch (e) { /* ignore */ } }
  },
  ok: function () { return !this.muted && this.ctx && this.ctx.state === 'running'; },
  tone: function (freq, dur, o) {
    if (!this.ok()) return;
    o = o || {};
    try {
      const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
      const vol = o.vol == null ? 0.12 : o.vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(this.master);
      osc.start(t0); osc.stop(t0 + dur + 0.04);
    } catch (e) { /* ignore */ }
  },
  noise: function (dur, o) {
    if (!this.ok()) return;
    o = o || {};
    try {
      const c = this.ctx, t0 = c.currentTime + (o.delay || 0);
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = o.filter || 'lowpass';
      f.frequency.setValueAtTime(o.freq || 800, t0);
      if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(o.vol == null ? 0.15 : o.vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  },
  tap: function () { this.tone(760, 0.05, { type: 'triangle', vol: 0.06, to: 520 }); },
  cutin: function (ult) {
    this.noise(0.16, { filter: 'bandpass', freq: 700, to: 2800, vol: 0.1 });
    this.tone(ult ? 330 : 440, 0.16, { type: 'sawtooth', vol: 0.04, to: ult ? 1040 : 760 });
  },
  whoosh: function () { this.noise(0.15, { filter: 'bandpass', freq: 1600, to: 420, vol: 0.12 }); },
  hit: function (level) {
    this.tone(level >= 2 ? 150 : 190, 0.14, { type: 'triangle', vol: 0.16, to: 58 });
    this.noise(0.09, { filter: 'lowpass', freq: 1500, vol: 0.15 });
  },
  crit: function () {
    this.hit(2);
    this.tone(920, 0.18, { type: 'square', vol: 0.05, to: 230 });
    this.tone(110, 0.26, { type: 'sine', vol: 0.2, to: 44 });
    this.noise(0.18, { filter: 'bandpass', freq: 2400, to: 300, vol: 0.16 });
  },
  ko: function () {
    this.tone(430, 0.3, { type: 'sawtooth', vol: 0.09, to: 68 });
    this.noise(0.2, { filter: 'lowpass', freq: 750, to: 100, vol: 0.15 });
  },
  heal: function () { [523, 659, 784, 1047].forEach(function (f, i) { Sound.tone(f, 0.22, { type: 'sine', vol: 0.08, delay: i * 0.06 }); }); },
  buff: function () { this.tone(392, 0.12, { type: 'triangle', vol: 0.08 }); this.tone(587, 0.16, { type: 'triangle', vol: 0.08, delay: 0.09 }); },
  cast: function () { this.tone(300, 0.2, { type: 'sine', vol: 0.07, to: 900 }); },
  evo: function () {
    [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { Sound.tone(f, 0.3, { type: 'triangle', vol: 0.11, delay: i * 0.085 }); });
    this.noise(0.55, { filter: 'highpass', freq: 3000, vol: 0.05, delay: 0.12 });
  },
  win: function () {
    [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.56], [1047, 0.68], [1319, 0.84]].forEach(function (n) {
      Sound.tone(n[0], 0.32, { type: 'triangle', vol: 0.11, delay: n[1] });
    });
  },
  lose: function () {
    [[392, 0], [330, 0.2], [262, 0.4], [196, 0.62]].forEach(function (n) {
      Sound.tone(n[0], 0.34, { type: 'sine', vol: 0.11, delay: n[1], to: n[0] * 0.92 });
    });
  },
  summon: function () { [784, 988, 1175].forEach(function (f, i) { Sound.tone(f, 0.16, { type: 'triangle', vol: 0.07, delay: i * 0.05 }); }); },
  reveal: function (rarity) {
    const map = { common: [659], rare: [659, 880], epic: [659, 880, 1047, 1319], legend: [523, 659, 784, 1047, 1319, 1568, 2093] };
    const notes = map[rarity] || map.common;
    notes.forEach(function (f, i) { this.tone(f, 0.34, { type: 'triangle', vol: 0.12, delay: i * 0.07 }); }, this);
    if (rarity === 'legend' || rarity === 'epic') this.noise(0.6, { filter: 'highpass', freq: 2600, vol: 0.06, delay: 0.1 });
  }
};

/* ---------------- monster helpers ---------------- */
function mdef(id) { return MONSTERS[id]; }
function getInst(uid) { return S.collection.find(function (m) { return m.uid === uid; }) || null; }
function expNeed(lv) { return 40 + (lv - 1) * 25; }

function statsAt(id, lv) {
  const b = MONSTERS[id].stats;
  const k = Math.max(0, lv - 1);
  return {
    hp: Math.round(b.hp * (1 + 0.10 * k)),
    atk: Math.round(b.atk * (1 + 0.085 * k)),
    def: Math.round(b.def * (1 + 0.085 * k)),
    spd: Math.round(b.spd * (1 + 0.02 * k))
  };
}

function addExp(inst, amount) {
  let ups = 0;
  inst.exp += amount;
  while (inst.level < LEVEL_CAP && inst.exp >= expNeed(inst.level)) {
    inst.exp -= expNeed(inst.level);
    inst.level++;
    ups++;
  }
  if (inst.level >= LEVEL_CAP) { inst.level = LEVEL_CAP; inst.exp = 0; }
  return ups;
}

function dexEntry(id) { return S.dex[id] || { seen: 0, caught: false }; }
function markSeen(id) {
  if (!S.dex[id]) S.dex[id] = { seen: 0, caught: false };
  S.dex[id].seen++;
}

function isChapterUnlocked(ch) {
  const idx = CHAPTERS.indexOf(ch);
  if (idx <= 0) return true;
  const prev = CHAPTERS[idx - 1];
  return S.progress[prev.stages[prev.stages.length - 1].id] > 0;
}
function isStageUnlocked(ch, i) {
  if (!isChapterUnlocked(ch)) return false;
  if (i === 0) return true;
  return S.progress[ch.stages[i - 1].id] > 0;
}
function nextStage() {
  for (let c = 0; c < CHAPTERS.length; c++) {
    const ch = CHAPTERS[c];
    if (!isChapterUnlocked(ch)) break;
    for (let i = 0; i < ch.stages.length; i++) {
      const st = ch.stages[i];
      if (!(S.progress[st.id] > 0)) return isStageUnlocked(ch, i) ? st : null;
    }
  }
  return null;
}
function clearedCount() { return STAGES.filter(function (s) { return S.progress[s.id] > 0; }).length; }

/* ---------------- toast & modal ---------------- */
let toastTimer = 0;
function toast(msg) {
  const root = qs('#toast-root');
  if (!root) return;
  root.innerHTML = '<div class="toast">' + esc(msg) + '</div>';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { root.innerHTML = ''; }, 2200);
}

function openModal(html, onMount) {
  const root = qs('#modal-root');
  root.innerHTML = '<div class="modal-back" data-modal-back><div class="modal-card">' + html + '</div></div>';
  const back = qs('[data-modal-back]', root);
  back.addEventListener('click', function (ev) { if (ev.target === back) root.innerHTML = ''; });
  if (onMount) onMount(root);
}
function closeModal() { qs('#modal-root').innerHTML = ''; }

/* ---------------- icons ---------------- */
const ICON_SOUND_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4v5.2h3.6L12.4 18V6L7.6 9.4z"/><path d="M15.6 9.2a3.9 3.9 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>';
const ICON_SOUND_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.4v5.2h3.6L12.4 18V6L7.6 9.4z"/><path d="M16 9.6l5 4.8M21 9.6l-5 4.8"/></svg>';
const ICON_LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.4" width="14" height="9.6" rx="2.2"/><path d="M8.2 10.4V7.6a3.8 3.8 0 0 1 7.6 0v2.8"/></svg>';

/* ---------------- shared small renderers ---------------- */
function tagHTML(text, soft, color) {
  return '<span class="tag" style="background:' + soft + ';color:' + color + '">' + esc(text) + '</span>';
}
function elemTag(elId) {
  const el = ELEMENTS[elId];
  return tagHTML(el.name, el.soft, el.color);
}
function rarityTag(rId) {
  const r = RARITIES[rId];
  return tagHTML(r.name, r.soft, r.color);
}
function skillRow(id, isBasic) {
  const sk = SKILLS[id];
  const kind = sk.ult ? '궁극기' : (sk.type === 'heal' ? '회복' : sk.type === 'buff' ? '강화' : (sk.target === 'allEnemies' ? '전체 공격' : '단일 공격'));
  const cdTxt = isBasic ? '기본 공격' : (sk.cd ? '쿨타임 ' + sk.cd + '턴' : '쿨타임 없음');
  return '<div class="skill-row' + (sk.ult ? ' ult' : '') + '">' +
    '<div class="skill-top"><span class="skill-name">' + esc(sk.name) + '</span>' + elemTag(sk.element) +
    (sk.ult ? '<span class="tag ult-tag">ULT</span>' : '') +
    '<span class="skill-meta">' + kind + ' · ' + cdTxt + '</span></div>' +
    '<p class="skill-desc">' + esc(sk.desc) + '</p></div>';
}
function passiveRow(p) {
  return '<div class="skill-row passive"><div class="skill-top"><span class="skill-name">' + esc(p.name) + '</span>' +
    '<span class="tag gold">패시브</span></div><p class="skill-desc">' + esc(p.desc) + '</p></div>';
}
function reqChip(text, ok) {
  return '<span class="req-chip ' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓ ' : '✕ ') + esc(text) + '</span>';
}
function reqItem(text, ok) {
  return '<div class="req-item ' + (ok ? 'ok' : 'no') + '"><span class="req-mark">' + (ok ? '✓' : '✕') + '</span>' + esc(text) + '</div>';
}

/* ---------------- app shell ---------------- */
const TABS = [
  { id: 'home', label: '홈', icon: 'M12 3.2 3 10.4V21h6.6v-6.2h4.8V21H21V10.4z' },
  { id: 'adventure', label: '모험', icon: 'M5 4.6h9.4v15H5zM14.4 6.6 19 5v13.4l-4.6-1.6zM8 8h3.6M8 11.4h3.6M8 14.8h2.4' },
  { id: 'summon', label: '소환', icon: 'M12 3.4c3.7 2.6 5.6 5.6 5.6 9.1a5.6 5.6 0 0 1-11.2 0c0-3.5 1.9-6.5 5.6-9.1ZM9.2 13.2c.5 1.6 1.6 2.5 3.1 2.7' },
  { id: 'collection', label: '몬스터', icon: 'M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8Zm-3.2 6.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm6.4 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6ZM8.6 14.7c.9.9 2.1 1.3 3.4 1.3s2.5-.4 3.4-1.3' },
  { id: 'dex', label: '도감', icon: 'M5 4.2h10a2.4 2.4 0 0 1 2.4 2.4v13.2H7.4A2.4 2.4 0 0 1 5 17.4zM7.4 16.4h10M5 16.4a1 1 0 0 1 1-1h11.4' }
];

function currentTab() {
  if (UI.view === 'adventure' || UI.view === 'stage') return 'adventure';
  if (UI.view === 'collection' || UI.view === 'monster' || UI.view === 'evolve') return 'collection';
  if (UI.view === 'dex') return 'dex';
  if (UI.view === 'summon') return 'summon';
  return 'home';
}

function updateMuteUI() {
  const btn = qs('#topbar-mute');
  if (btn) btn.innerHTML = S && S.settings.muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
  const bbtn = qs('#bt-mute');
  if (bbtn) {
    bbtn.innerHTML = S && S.settings.muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
    bbtn.classList.toggle('off', !!(S && S.settings.muted));
  }
}

function toggleMute() {
  if (!S) return;
  S.settings.muted = !S.settings.muted;
  saveState();
  updateMuteUI();
  if (!S.settings.muted) { Sound.unlock(); Sound.tap(); }
  toast(S.settings.muted ? '소리를 껐어요' : '소리를 켰어요');
}

function renderShell() {
  const app = qs('#app');
  const onboarding = !S;
  app.classList.toggle('is-onboarding', onboarding);
  const tb = qs('#topbar');
  const tabbar = qs('#tabbar');
  if (onboarding) {
    tb.hidden = true; tb.innerHTML = '';
    tabbar.hidden = true; tabbar.innerHTML = '';
    return;
  }
  tb.hidden = false; tabbar.hidden = false;
  tb.innerHTML =
    '<div class="brand" data-action="tab" data-tab="home"><span class="brand-dot"></span><span class="brand-name">PC 마스터즈</span></div>' +
    '<div class="wallet">' +
      '<span class="chip chip-gold" title="골드"><b>G</b>' + fmt(S.gold) + '</span>' +
      '<span class="chip chip-stone" title="' + STONE_NAME + '"><b>◆</b>' + fmt(S.stones) + '</span>' +
      '<button class="icon-btn" id="topbar-mute" data-action="mute-toggle" aria-label="소리 켜기/끄기">' + (S.settings.muted ? ICON_SOUND_OFF : ICON_SOUND_ON) + '</button>' +
    '</div>';
  const cur = currentTab();
  tabbar.innerHTML = TABS.map(function (t) {
    const on = t.id === cur;
    return '<button class="tab-btn' + (on ? ' is-active' : '') + '" data-action="tab" data-tab="' + t.id + '" aria-label="' + t.label + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + t.icon + '"/></svg><span>' + t.label + '</span></button>';
  }).join('');
}

function render() {
  renderShell();
  const view = qs('#view');
  if (!S) { view.innerHTML = viewOnboarding(); return; }
  let html = '';
  switch (UI.view) {
    case 'home': html = viewHome(); break;
    case 'adventure': html = viewAdventure(); break;
    case 'stage': html = viewStage(); break;
    case 'summon': html = viewSummon(); break;
    case 'collection': html = viewCollection(); break;
    case 'monster': html = viewMonster(); break;
    case 'evolve': html = viewEvolve(); break;
    case 'dex': html = viewDex(); break;
    default: UI.view = 'home'; html = viewHome();
  }
  view.innerHTML = html;
}

/* ---------------- onboarding ---------------- */
function viewOnboarding() {
  const ids = ['lion', 'seal', 'rhino'];
  const cards = ids.map(function (id) {
    const m = MONSTERS[id];
    const el = ELEMENTS[m.element];
    const sel = pickedStarter === id;
    const skills = m.skills.slice(1).map(function (sid) { return SKILLS[sid].name; }).join(' · ');
    return '<button class="starter-card' + (sel ? ' selected' : '') + '" data-action="pick-starter" data-id="' + id + '" style="--ec:' + el.glow + ';--ecs:' + el.soft + '">' +
      '<span class="starter-art"><span class="starter-glow"></span><img src="' + m.img + '" alt=""></span>' +
      '<span class="starter-body">' +
        '<span class="starter-name">' + esc(m.name) + '</span>' +
        '<span class="starter-tags">' + elemTag(m.element) + rarityTag(m.rarity) + tagHTML(EVO_STAGES[m.stage].name, '#EEF0F4', '#667085') + '</span>' +
        '<span class="starter-blurb">' + esc(m.blurb) + '</span>' +
        '<span class="starter-skills">스킬: ' + esc(skills) + '</span>' +
      '</span>' +
      '<span class="starter-check">' + (sel ? '✓' : '') + '</span>' +
    '</button>';
  }).join('');
  return '<section class="onboarding" id="onboarding">' +
    '<div class="onboard-hero">' +
      '<div class="logo-mark">◆</div>' +
      '<h1>PC 마스터즈</h1>' +
      '<p>몬스터를 모으고 키워 <b>3대3 턴제 배틀</b>을 즐겨요.<br>함께 시작할 첫 파트너를 골라 주세요.</p>' +
    '</div>' +
    '<div class="starter-list">' + cards + '</div>' +
    '<div class="onboard-foot">' +
      '<button class="btn primary big full" id="start-btn" data-action="start-game" ' + (pickedStarter ? '' : 'disabled') + '>' +
        (pickedStarter ? MONSTERS[pickedStarter].name + '와(과) 시작하기' : '파트너를 선택해 주세요') +
      '</button>' +
    '</div>' +
  '</section>';
}

/* ---------------- home ---------------- */
function viewHome() {
  const slots = [0, 1, 2].map(function (i) {
    const uid = S.party[i];
    const inst = uid ? getInst(uid) : null;
    if (!inst) return '<button class="party-slot empty" data-action="tab" data-tab="collection"><span class="slot-plus">+</span><span class="slot-empty-txt">빈 자리</span></button>';
    const md = MONSTERS[inst.id];
    return '<button class="party-slot" data-action="open-monster" data-uid="' + inst.uid + '">' +
      '<span class="slot-img"><img src="' + md.img + '" alt=""></span>' +
      '<span class="slot-name">' + esc(md.name) + '</span>' +
      '<span class="slot-lv">Lv ' + inst.level + '</span>' +
    '</button>';
  }).join('');

  const ns = nextStage();
  const nextHtml = ns
    ? '<button class="next-stage" data-action="open-stage" data-stage="' + ns.id + '">' +
        '<span class="ns-info"><small>다음 모험</small><b>' + esc(ns.chapterName) + ' · ' + esc(ns.name) + '</b></span><span class="ns-go">도전 ›</span></button>'
    : '<div class="next-stage done"><span class="ns-info"><b>모든 스테이지를 클리어했어요!</b><small>파티를 더 키워 보세요</small></span></div>';

  const total = STAGES.length;
  const done = clearedCount();
  const totalOwned = S.collection.length;
  return '<section class="page home" id="home-view">' +
    '<div class="hero">' +
      '<div class="hero-kicker">PC 마스터즈</div>' +
      '<h1 class="hero-title">오늘은 누구와 싸울까?</h1>' +
      '<p class="hero-sub">보유 몬스터 ' + totalOwned + '마리 · 클리어 ' + done + ' / ' + total + '</p>' +
      '<div class="hero-orb"></div>' +
    '</div>' +
    '<div class="card party-card">' +
      '<div class="card-head"><h2>내 파티</h2><span class="muted">' + S.party.length + ' / ' + PARTY_MAX + '</span></div>' +
      '<div class="party-row">' + slots + '</div>' +
    '</div>' +
    nextHtml +
    '<button class="btn primary big full" data-action="tab" data-tab="adventure">모험 떠나기</button>' +
    '<div class="quick-grid three">' +
      '<button class="quick-card" data-action="tab" data-tab="collection"><b>몬스터</b><span>육성 · 진화</span></button>' +
      '<button class="quick-card" data-action="tab" data-tab="summon"><b>소환</b><span>알 가챠</span></button>' +
      '<button class="quick-card" data-action="tab" data-tab="dex"><b>도감</b><span>' + totalOwned + ' / ' + MONSTER_ORDER.length + '</span></button>' +
    '</div>' +
    '<div class="home-foot"><button class="link danger" data-action="reset-save">저장 데이터 초기화</button></div>' +
  '</section>';
}

/* ---------------- adventure ---------------- */
function viewAdventure() {
  let html = '<section class="page adventure">' +
    '<div class="page-head"><h1>모험</h1><p class="sub">장을 고르고 스테이지에 도전해요</p></div>';
  CHAPTERS.forEach(function (ch) {
    const unlocked = isChapterUnlocked(ch);
    const el = ELEMENTS[ch.element];
    const cleared = ch.stages.filter(function (s) { return S.progress[s.id] > 0; }).length;
    html += '<div class="chapter theme-' + ch.theme + (unlocked ? '' : ' locked') + '" data-chapter="' + ch.id + '">' +
      '<div class="chapter-head">' +
        '<span class="elem-badge" style="background:' + el.soft + ';color:' + el.color + '">' + el.name + '</span>' +
        '<div class="chapter-title"><b>' + ch.no + '장 · ' + esc(ch.name) + '</b><span>' + esc(ch.desc) + '</span></div>' +
        '<span class="chapter-prog">' + cleared + '/' + ch.stages.length + '</span>' +
      '</div>';
    if (!unlocked) {
      html += '<div class="chapter-lock">' + ICON_LOCK + '<span>이전 장의 마지막 스테이지를 클리어하면 열려요</span></div>';
    } else {
      html += '<div class="stage-list">';
      ch.stages.forEach(function (st, i) {
        const done = S.progress[st.id] > 0;
        const open = isStageUnlocked(ch, i);
        const foes = st.enemies.map(function (e) { return '<img src="' + MONSTERS[e.id].img + '" alt="">'; }).join('');
        html += '<button class="stage-row' + (done ? ' done' : '') + (open ? '' : ' locked') + '" ' +
          (open ? 'data-action="open-stage" data-stage="' + st.id + '"' : 'disabled') + '>' +
          '<span class="stage-mark">' + (done ? '✓' : (open ? (st.boss ? '★' : '›') : ICON_LOCK)) + '</span>' +
          '<span class="stage-name">' + esc(st.name) + (st.boss ? ' <em class="boss-tag">BOSS</em>' : '') + '</span>' +
          '<span class="stage-foes">' + foes + '</span>' +
        '</button>';
      });
      html += '</div>';
    }
    html += '</div>';
  });
  html += '</section>';
  return html;
}

function viewStage() {
  const st = STAGES.find(function (s) { return s.id === UI.stageId; });
  if (!st) return viewAdventure();
  const ch = CHAPTERS.find(function (c) { return c.id === st.chapter; });
  const foes = st.enemies.map(function (e) {
    const md = MONSTERS[e.id];
    const el = ELEMENTS[md.element];
    return '<div class="foe-card" style="--ec:' + el.glow + '">' +
      '<span class="foe-img"><img src="' + md.img + '" alt=""></span>' +
      '<span class="foe-name">' + esc(md.name) + '</span>' +
      '<span class="foe-lv">Lv ' + e.lv + '</span>' +
      elemTag(md.element) +
    '</div>';
  }).join('');

  const partySlots = [0, 1, 2].map(function (i) {
    const uid = S.party[i];
    const inst = uid ? getInst(uid) : null;
    if (!inst) return '<div class="party-slot empty"><span class="slot-plus">+</span><span class="slot-empty-txt">빈 자리</span></div>';
    const md = MONSTERS[inst.id];
    return '<button class="party-slot" data-action="toggle-party" data-uid="' + inst.uid + '">' +
      '<span class="slot-img"><img src="' + md.img + '" alt=""></span>' +
      '<span class="slot-name">' + esc(md.name) + '</span><span class="slot-lv">Lv ' + inst.level + '</span>' +
      '<span class="slot-x">×</span></button>';
  }).join('');

  const pickList = S.collection.map(function (inst) {
    const md = MONSTERS[inst.id];
    const inParty = S.party.indexOf(inst.uid) >= 0;
    return '<button class="pick-card' + (inParty ? ' selected' : '') + '" data-action="toggle-party" data-uid="' + inst.uid + '">' +
      '<img src="' + md.img + '" alt="">' +
      '<span class="pick-name">' + esc(md.name) + '</span>' +
      '<span class="pick-lv">Lv ' + inst.level + '</span>' +
      (inParty ? '<span class="pick-check">✓</span>' : '') +
    '</button>';
  }).join('');

  const canStart = S.party.length > 0;
  return '<section class="page stage-view" data-stage-view="' + st.id + '">' +
    '<button class="back-btn" data-action="tab" data-tab="adventure">‹ 모험</button>' +
    '<div class="page-head"><h1>' + esc(st.name) + (st.boss ? ' <em class="boss-tag">BOSS</em>' : '') + '</h1>' +
    '<p class="sub">' + esc(st.chapterName) + ' · ' + esc(ELEMENTS[ch.element].name) + ' 속성 구역</p></div>' +
    '<div class="card stage-foe-card theme-' + ch.theme + '">' +
      '<div class="card-head"><h2>출현 몬스터</h2><span class="muted">' + st.enemies.length + '대 · 랜덤 조우</span></div>' +
      '<div class="foe-row">' + foes + '</div>' +
      '<div class="reward-line">' +
        '<span class="reward-chip gold">골드 +' + fmt(st.gold) + '</span>' +
        '<span class="reward-chip exp">경험치 +' + fmt(st.exp) + '</span>' +
        (st.stones ? '<span class="reward-chip stone">' + STONE_NAME + ' +' + st.stones + '</span>' : '') +
      '</div>' +
    '</div>' +
    '<h2 class="section-title">출전 파티 <small>' + S.party.length + ' / ' + PARTY_MAX + '</small></h2>' +
    '<div class="party-row three">' + partySlots + '</div>' +
    '<h2 class="section-title">보유 몬스터 <small>눌러서 파티에 넣거나 빼요</small></h2>' +
    '<div class="pick-grid">' + pickList + '</div>' +
    '<div class="stage-foot">' +
      '<button class="btn primary big full" id="battle-start" data-action="start-battle" data-stage="' + st.id + '" ' + (canStart ? '' : 'disabled') + '>' +
        (canStart ? '전투 시작' : '파티를 편성해 주세요') +
      '</button>' +
    '</div>' +
  '</section>';
}

/* ---------------- collection & monster ---------------- */
function sortedCollection() {
  return S.collection.slice().sort(function (a, b) {
    const pa = S.party.indexOf(a.uid) >= 0 ? 0 : 1;
    const pb = S.party.indexOf(b.uid) >= 0 ? 0 : 1;
    if (pa !== pb) return pa - pb;
    if (b.level !== a.level) return b.level - a.level;
    return a.caughtAt - b.caughtAt;
  });
}

function viewCollection() {
  const cards = sortedCollection().map(function (inst) {
    const md = MONSTERS[inst.id];
    const inParty = S.party.indexOf(inst.uid) >= 0;
    const el = ELEMENTS[md.element];
    return '<button class="mon-card" data-action="open-monster" data-uid="' + inst.uid + '" style="--ec:' + el.glow + '">' +
      '<span class="mon-art"><img src="' + md.img + '" alt=""></span>' +
      '<span class="mon-name">' + esc(md.name) + '</span>' +
      '<span class="mon-tags">' + elemTag(md.element) + rarityTag(md.rarity) + '</span>' +
      '<span class="mon-lv">Lv ' + inst.level + '</span>' +
      (inParty ? '<span class="mon-party">파티</span>' : '') +
    '</button>';
  }).join('');
  const evoReady = S.collection.filter(function (inst) {
    const md = MONSTERS[inst.id];
    return (md.evo || []).some(function (o) {
      const t = MONSTERS[o.to];
      return t && t.ready && inst.level >= o.lv && S.gold >= o.gold && S.stones >= o.stones;
    });
  }).length;
  return '<section class="page collection" id="collection-view">' +
    '<div class="page-head"><h1>내 몬스터</h1><p class="sub">' + S.collection.length + '마리 보유' + (evoReady ? ' · 진화 가능 ' + evoReady + '마리' : '') + '</p></div>' +
    '<div class="mon-grid">' + cards + '</div>' +
  '</section>';
}

function viewMonster() {
  const inst = getInst(UI.uid);
  if (!inst) { UI.view = 'collection'; return viewCollection(); }
  const md = MONSTERS[inst.id];
  const el = ELEMENTS[md.element];
  const st = statsAt(inst.id, inst.level);
  const need = expNeed(inst.level);
  const pct = inst.level >= LEVEL_CAP ? 100 : Math.min(100, Math.round(inst.exp / need * 100));
  const inParty = S.party.indexOf(inst.uid) >= 0;
  const skillsHtml = md.skills.map(function (id, i) { return skillRow(id, i === 0); }).join('') + (md.passive ? passiveRow(md.passive) : '');
  const statBox = function (label, val) {
    return '<div class="stat-box"><span class="stat-label">' + label + '</span><b class="stat-val">' + fmt(val) + '</b></div>';
  };
  return '<section class="page monster-detail" data-uid="' + inst.uid + '">' +
    '<button class="back-btn" data-action="tab" data-tab="collection">‹ 내 몬스터</button>' +
    '<div class="md-hero" style="--ec:' + el.glow + ';--ecs:' + el.soft + '">' +
      '<div class="md-art"><span class="md-art-glow"></span><img src="' + md.img + '" alt=""></div>' +
      '<div class="md-meta">' +
        '<div class="md-tags">' + elemTag(md.element) + rarityTag(md.rarity) + tagHTML(EVO_STAGES[md.stage].name, '#EEF0F4', '#667085') + tagHTML(md.role, '#EEF0F4', '#667085') + '</div>' +
        '<h1 id="monster-name">' + esc(md.name) + '</h1>' +
        '<div class="md-lv">Lv ' + inst.level + (inst.level >= LEVEL_CAP ? ' <small>최고 레벨</small>' : '') + '</div>' +
        '<div class="expbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="exp-text">' + (inst.level >= LEVEL_CAP ? '최고 레벨에 도달했어요' : 'EXP ' + inst.exp + ' / ' + need) + '</div>' +
      '</div>' +
    '</div>' +
    '<p class="md-blurb">' + esc(md.blurb) + '</p>' +
    '<button class="btn ' + (inParty ? 'ghost' : 'primary') + ' full" data-action="toggle-party" data-uid="' + inst.uid + '">' + (inParty ? '파티에서 빼기' : '파티에 넣기') + '</button>' +
    '<div class="stat-grid">' + statBox('체력', st.hp) + statBox('공격', st.atk) + statBox('방어', st.def) + statBox('속도', st.spd) + '</div>' +
    '<h2 class="section-title">스킬</h2>' +
    '<div class="skill-list">' + skillsHtml + '</div>' +
    '<h2 class="section-title">진화</h2>' +
    evoSummary(inst) +
  '</section>';
}

function evoSummary(inst) {
  const md = MONSTERS[inst.id];
  if (!md.evo || !md.evo.length) return '<p class="muted">더 진화할 수 없는 최종 단계예요.</p>';
  const rows = md.evo.map(function (opt) {
    const t = MONSTERS[opt.to];
    const ready = t && t.ready;
    const okLv = inst.level >= opt.lv, okG = S.gold >= opt.gold, okS = S.stones >= opt.stones;
    return '<div class="evo-row' + (ready ? '' : ' locked') + '">' +
      '<div class="evo-thumb">' + (ready ? '<img src="' + t.img + '" alt="">' : '<span class="silhouette-q">?</span>') + '</div>' +
      '<div class="evo-row-info"><b>' + (ready ? esc(t.name) : '??? (준비 중)') + '</b> <span class="muted">' + esc(opt.role || '') + '</span>' +
        '<div class="evo-reqs-inline">' + (ready ? reqChip('Lv ' + opt.lv, okLv) + reqChip(fmt(opt.gold) + ' 골드', okG) + reqChip(opt.stones + ' ' + STONE_NAME, okS) : '<span class="muted">아직 이미지가 없어요</span>') + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
  return '<div class="evo-list">' + rows + '</div>' +
    '<button class="btn primary full" id="evolve-open-btn" data-action="evolve-open" data-uid="' + inst.uid + '">진화 트리 보기</button>';
}

/* ---------------- evolve (3-stage branching tree) ---------------- */
function statDiffHTML(cur, nxt) {
  const row = function (label, key) {
    const d = nxt[key] - cur[key];
    const diff = d > 0 ? '<b class="up">+' + d + '</b>' : (d < 0 ? '<b class="down">' + d + '</b>' : '<b class="same">±0</b>');
    return '<div class="stat-diff"><span>' + label + '</span><b>' + nxt[key] + '</b>' + diff + '</div>';
  };
  return '<div class="branch-stats">' + row('체력', 'hp') + row('공격', 'atk') + row('방어', 'def') + row('속도', 'spd') + '</div>';
}

function branchCardHTML(inst, md, opt, target, cur, label, wide) {
  const okLv = inst.level >= opt.lv, okG = S.gold >= opt.gold, okS = S.stones >= opt.stones;
  const can = target && target.ready && okLv && okG && okS;
  const reqs = '<div class="branch-reqs">' + reqItem('Lv ' + opt.lv, okLv) + reqItem(fmt(opt.gold) + ' G', okG) + reqItem(opt.stones + ' ◆', okS) + '</div>';
  const skills = target.skills.slice(1).map(function (sid) { return esc(SKILLS[sid].name); }).join(', ') + (target.passive ? ' · ' + esc(target.passive.name) : '');
  return '<div class="branch-card' + (wide ? ' wide' : ' compact') + (can ? ' ready' : '') + '" data-to="' + opt.to + '">' +
    '<div class="branch-tag">' + esc(label) + '</div>' +
    '<div class="branch-art"><img src="' + target.img + '" alt=""></div>' +
    '<div class="branch-name">' + esc(target.name) + '</div>' +
    '<div class="branch-role">' + esc(opt.role) + ' · ' + EVO_STAGES[target.stage].name + ' · ' + ELEMENTS[target.element].name + '</div>' +
    '<p class="branch-desc">' + esc(target.blurb) + '</p>' +
    statDiffHTML(cur, statsAt(target.id, inst.level)) +
    '<div class="branch-skills"><b>새 스킬</b> ' + skills + '</div>' +
    reqs +
    '<button class="btn ' + (can ? 'primary' : 'ghost') + ' full evolve-go" data-action="evolve-go" data-uid="' + inst.uid + '" data-to="' + opt.to + '"' + (can ? '' : ' disabled') + '>' + (can ? '이 갈래로 진화' : (okLv ? '재료가 부족해요' : 'Lv ' + opt.lv + ' 필요')) + '</button>' +
  '</div>';
}

function ultPreviewHTML(ownerId, opt, target) {
  const ultSkill = SKILLS[target.skills[target.skills.length - 1]];
  return '<div class="ult-card" data-to="' + opt.to + '">' +
    '<div class="branch-tag ult">' + EVO_STAGES[target.stage].name + '</div>' +
    '<div class="branch-art"><img src="' + target.img + '" alt=""></div>' +
    '<div class="branch-name">' + esc(target.name) + '</div>' +
    '<div class="branch-role">' + esc(opt.role) + ' · ' + ELEMENTS[target.element].name + '</div>' +
    '<div class="branch-skills ult-skills"><b>궁극기</b> ' + esc(ultSkill.name) + '</div>' +
    '<div class="ult-req">' + esc(MONSTERS[ownerId].name) + ' Lv ' + opt.lv + ' · G ' + fmt(opt.gold) + ' · ◆' + opt.stones + '</div>' +
  '</div>';
}

function viewEvolve() {
  const inst = getInst(UI.uid);
  if (!inst) { UI.view = 'collection'; return viewCollection(); }
  const md = MONSTERS[inst.id];
  const cur = statsAt(inst.id, inst.level);
  const el = ELEMENTS[md.element];

  const startCard =
    '<div class="evo-start" style="--ec:' + el.glow + ';--ecs:' + el.soft + '">' +
      '<div class="evo-start-art"><img src="' + md.img + '" alt=""></div>' +
      '<div class="evo-start-info">' +
        '<span class="evo-stage-tag">' + EVO_STAGES[md.stage].name + ' · Lv ' + inst.level + '</span>' +
        '<b>' + esc(md.name) + '</b>' +
        '<span class="muted">' + esc(md.role) + '</span>' +
      '</div>' +
      '<div class="evo-start-stats">' + ['hp', 'atk', 'def', 'spd'].map(function (k) {
        const names = { hp: '체', atk: '공', def: '방', spd: '속' };
        return '<span><small>' + names[k] + '</small>' + cur[k] + '</span>';
      }).join('') + '</div>' +
    '</div>';

  let tree = '';
  if (!md.evo || !md.evo.length) {
    tree = '<div class="evo-final"><b>◆ 최종 진화 단계</b><span>이 몬스터는 더 이상 진화하지 않아요.</span></div>';
  } else if (md.stage === 'child' && md.evo.length > 1) {
    tree = '<div class="evo-tree">' +
      startCard +
      '<div class="evo-tree-arrow"><span class="tri-down"></span><em>성숙기로 진화</em></div>' +
      '<div class="evo-columns">' + md.evo.map(function (opt, i) {
        const t = MONSTERS[opt.to];
        let chain = branchCardHTML(inst, md, opt, t, cur, i === 0 ? 'A 갈래' : 'B 갈래', false);
        if (t.evo && t.evo.length) {
          const uopt = t.evo[0];
          chain += '<div class="evo-arrow-down"><span class="tri-down small"></span></div>' + ultPreviewHTML(t.id, uopt, MONSTERS[uopt.to]);
        } else {
          chain += '<div class="evo-end-tag">최종 성숙기</div>';
        }
        return '<div class="evo-col">' + chain + '</div>';
      }).join('') + '</div>' +
    '</div>';
  } else {
    tree = '<div class="evo-tree">' +
      startCard +
      '<div class="evo-tree-arrow"><span class="tri-down"></span><em>' + (EVO_STAGES[md.evo[0] ? MONSTERS[md.evo[0].to].stage : 'perfect'] ? EVO_STAGES[MONSTERS[md.evo[0].to].stage].name : '진화') + '로 진화</em></div>' +
      '<div class="evo-chain">' + md.evo.map(function (opt) {
        const t = MONSTERS[opt.to];
        return branchCardHTML(inst, md, opt, t, cur, opt.role, true);
      }).join('') + '</div>' +
    '</div>';
  }

  return '<section class="page evolve-view" data-uid="' + inst.uid + '">' +
    '<button class="back-btn" data-action="open-monster" data-uid="' + inst.uid + '">‹ ' + esc(md.name) + '</button>' +
    '<div class="page-head"><h1>진화 트리</h1><p class="sub">' + esc(md.name) + ' (Lv ' + inst.level + ')이 자랄 수 있는 갈래를 골라요</p></div>' +
    tree +
  '</section>';
}

function playEvoFlash(elementId) {
  const el = ELEMENTS[elementId] || ELEMENTS.fire;
  const root = qs('#modal-root');
  if (!root) return;
  const flash = document.createElement('div');
  flash.className = 'evo-flash';
  flash.style.setProperty('--ec', el.glow);
  flash.innerHTML = '<span class="evo-flash-ring"></span><span class="evo-flash-ring r2"></span><span class="evo-flash-core"></span>';
  root.appendChild(flash);
  setTimeout(function () { if (flash.parentNode) flash.parentNode.removeChild(flash); }, 1150);
}

function doEvolve(uid, to) {
  const inst = getInst(uid);
  if (!inst) return;
  const md = MONSTERS[inst.id];
  const opt = (md.evo || []).find(function (o) { return o.to === to; });
  if (!opt) return;
  const target = MONSTERS[to];
  if (!target || !target.ready) { toast('아직 준비 중인 진화예요'); return; }
  if (inst.level < opt.lv) { toast('레벨이 부족해요 (Lv ' + opt.lv + ' 필요)'); return; }
  if (S.gold < opt.gold) { toast('골드가 부족해요'); return; }
  if (S.stones < opt.stones) { toast(STONE_NAME + '가 부족해요'); return; }
  S.gold -= opt.gold;
  S.stones -= opt.stones;
  const oldName = md.name;
  inst.id = to;
  if (!S.dex[to]) S.dex[to] = { seen: 0, caught: false };
  S.dex[to].seen++;
  S.dex[to].caught = true;
  saveState();
  UI.view = 'monster'; UI.uid = uid;
  render();
  window.scrollTo(0, 0);
  const el = ELEMENTS[target.element];
  openModal(
    '<div class="evolve-celebrate" style="--ec:' + el.glow + '">' +
      '<div class="celebrate-rays"></div>' +
      '<div class="celebrate-kicker">진화 성공!</div>' +
      '<div class="celebrate-img"><span class="celebrate-ring"></span><img src="' + target.img + '" alt=""></div>' +
      '<div class="celebrate-name"><small>' + esc(oldName) + '</small> → <b>' + esc(target.name) + '</b></div>' +
      '<p class="celebrate-role">' + esc(opt.role) + ' · ' + esc(EVO_STAGES[target.stage].name) + ' · ' + esc(ELEMENTS[target.element].name) + ' 속성</p>' +
      '<div class="celebrate-skills"><b>새 스킬</b> ' + target.skills.slice(1).map(function (sid) {
        const sk = SKILLS[sid];
        return '<span class="celebrate-skill' + (sk.ult ? ' ult' : '') + '">' + esc(sk.name) + '</span>';
      }).join('') + '</div>' +
      '<button class="btn primary full" data-action="close-modal">확인</button>' +
    '</div>'
  );
  playEvoFlash(target.element);
  Sound.evo();
}

/* ---------------- summon (egg gacha) ---------------- */
function poolRowHTML(pool) {
  const total = pool.entries.reduce(function (a, e) { return a + e.w; }, 0);
  return pool.entries.map(function (e) {
    const md = MONSTERS[e.id];
    const pct = Math.round(e.w / total * 1000) / 10;
    return '<div class="pool-item r-' + md.rarity + '">' +
      '<img src="' + md.img + '" alt="">' +
      '<span class="pool-name">' + esc(md.name) + '</span>' +
      '<span class="pool-pct">' + pct + '%</span>' +
    '</div>';
  }).join('');
}

function viewSummon() {
  const n = SUMMON_POOLS.normal, sp = SUMMON_POOLS.special;
  const canNormal = S.gold >= n.costGold;
  const canSpStone = S.stones >= sp.costStones;
  const canSpGold = S.gold >= sp.costGold;
  return '<section class="page summon" id="summon-view">' +
    '<div class="page-head"><h1>소환</h1><p class="sub">알을 깨서 새로운 몬스터를 맞이해요</p></div>' +
    '<div class="egg-card normal">' +
      '<div class="egg-card-top">' +
        '<div class="egg egg-normal"><span class="egg-spot s1"></span><span class="egg-spot s2"></span><span class="egg-spot s3"></span><span class="egg-shine"></span></div>' +
        '<div class="egg-info"><h2>' + n.name + '</h2><p>' + n.desc + '</p><span class="egg-cost gold">G ' + n.costGold + '</span></div>' +
      '</div>' +
      '<div class="pool-grid">' + poolRowHTML(n) + '</div>' +
      '<button class="btn primary full" id="summon-normal-btn" data-action="summon-normal"' + (canNormal ? '' : ' disabled') + '>' +
        (canNormal ? '일반 알 소환 (G ' + n.costGold + ')' : '골드가 부족해요') + '</button>' +
    '</div>' +
    '<div class="egg-card special">' +
      '<div class="egg-card-top">' +
        '<div class="egg egg-special"><span class="egg-spot s1"></span><span class="egg-spot s2"></span><span class="egg-spot s3"></span><span class="egg-shine"></span></div>' +
        '<div class="egg-info"><h2>' + sp.name + '</h2><p>' + sp.desc + '</p><span class="egg-cost stone">◆ ' + sp.costStones + ' 또는 G ' + sp.costGold + '</span></div>' +
      '</div>' +
      '<div class="pool-grid">' + poolRowHTML(sp) + '</div>' +
      '<div class="egg-actions">' +
        '<button class="btn primary" id="summon-special-btn" data-action="summon-special"' + (canSpStone ? '' : ' disabled') + '>' +
          (canSpStone ? '◆ ' + sp.costStones + ' 소환' : '◆ ' + STONE_NAME + ' 부족') + '</button>' +
        '<button class="btn ghost" id="summon-special-gold-btn" data-action="summon-special-gold"' + (canSpGold ? '' : ' disabled') + '>' +
          (canSpGold ? 'G ' + sp.costGold + ' 소환' : '골드 부족') + '</button>' +
      '</div>' +
    '</div>' +
    '<p class="summon-note">파티에 빈 자리가 있으면 소환한 몬스터가 바로 합류해요. 같은 몬스터가 또 나오면 새로운 개체로 합류!</p>' +
  '</section>';
}

let summonBusy = false;

function rollSummon(pool) {
  const total = pool.entries.reduce(function (a, e) { return a + e.w; }, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.entries.length; i++) {
    r -= pool.entries[i].w;
    if (r < 0) return pool.entries[i].id;
  }
  return pool.entries[0].id;
}

function playSummonOverlay(id, firstTime, joined) {
  return new Promise(function (resolve) {
    const md = MONSTERS[id];
    const rar = RARITIES[md.rarity];
    const el = ELEMENTS[md.element];
    const root = qs('#modal-root');
    const eggCls = (md.rarity === 'common') ? 'egg-normal' : 'egg-special';
    root.innerHTML =
      '<div class="summon-back r-' + md.rarity + '" id="summon-back">' +
        '<div class="summon-stage">' +
          '<div class="summon-rays"></div>' +
          '<div class="summon-egg-wrap"><div class="egg ' + eggCls + ' summon-egg"><span class="egg-spot s1"></span><span class="egg-spot s2"></span><span class="egg-spot s3"></span><span class="egg-shine"></span></div></div>' +
          '<div class="summon-reveal">' +
            '<div class="summon-rarity" style="color:' + rar.color + ';background:' + rar.soft + '">' + rar.name + '</div>' +
            '<div class="summon-art" style="--glow:' + el.glow + '"><img src="' + md.img + '" alt=""></div>' +
            '<div class="summon-name">' + esc(md.name) + '</div>' +
            '<div class="summon-tags">' + elemTag(md.element) + rarityTag(md.rarity) + tagHTML(EVO_STAGES[md.stage].name, '#EEF0F4', '#667085') + '</div>' +
            '<div class="summon-line">' + (firstTime ? '<b class="new-badge">NEW</b> 도감에 처음 등록!' : '새로운 친구로 합류!') + (joined ? ' · 파티 합류' : '') + '</div>' +
            '<p class="summon-blurb">' + esc(md.blurb) + '</p>' +
            '<div class="summon-actions">' +
              '<button class="btn ghost" id="summon-again">한 번 더</button>' +
              '<button class="btn primary" id="summon-close">확인</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    const back = qs('#summon-back');
    Sound.summon();
    requestAnimationFrame(function () { back.classList.add('shake'); });
    const t1 = setTimeout(function () {
      back.classList.remove('shake');
      back.classList.add('crack');
      Sound.reveal(md.rarity);
    }, 640);
    const t2 = setTimeout(function () { back.classList.add('reveal'); }, 940);
    let done = false;
    function finish(answer) {
      if (done) return;
      done = true;
      clearTimeout(t1); clearTimeout(t2);
      root.innerHTML = '';
      resolve(answer);
    }
    qs('#summon-close').addEventListener('click', function () { finish('close'); });
    qs('#summon-again').addEventListener('click', function () { finish('again'); });
    back.addEventListener('click', function (ev) {
      if (ev.target === back && back.classList.contains('reveal')) finish('close');
    });
  });
}

async function doSummon(poolId, pay) {
  if (summonBusy || !S) return;
  const pool = SUMMON_POOLS[poolId];
  if (!pool) return;
  const goldCost = pay === 'gold' ? pool.costGold : 0;
  const stoneCost = pay === 'stones' ? pool.costStones : 0;
  if (S.gold < goldCost) { toast('골드가 부족해요'); return; }
  if (S.stones < stoneCost) { toast(STONE_NAME + '가 부족해요'); return; }
  summonBusy = true;
  let keepGoing = true;
  while (keepGoing) {
    if (S.gold < goldCost) { toast('골드가 부족해요'); break; }
    if (S.stones < stoneCost) { toast(STONE_NAME + '가 부족해요'); break; }
    S.gold -= goldCost;
    S.stones -= stoneCost;
    const id = rollSummon(pool);
    const firstTime = !(S.dex[id] && S.dex[id].caught);
    const inst = { uid: 'm' + (S.uidSeq++), id: id, level: 1, exp: 0, caughtAt: Date.now() };
    S.collection.push(inst);
    let joined = false;
    if (S.party.length < PARTY_MAX) { S.party.push(inst.uid); joined = true; }
    if (!S.dex[id]) S.dex[id] = { seen: 0, caught: false };
    S.dex[id].seen++;
    S.dex[id].caught = true;
    S.summonCount = (S.summonCount || 0) + 1;
    saveState();
    if (UI.view === 'summon') render();
    const ans = await playSummonOverlay(id, firstTime, joined);
    keepGoing = (ans === 'again');
  }
  summonBusy = false;
  if (UI.view === 'summon' && !qs('#summon-back')) render();
}

/* ---------------- dex ---------------- */
function viewDex() {
  const ready = MONSTER_ORDER.filter(function (id) { return MONSTERS[id].ready; });
  const caughtCount = ready.filter(function (id) { return dexEntry(id).caught; }).length;
  const cards = ready.map(function (id) {
    const md = MONSTERS[id];
    const d = dexEntry(id);
    const state = d.caught ? 'caught' : (d.seen ? 'seen' : 'unknown');
    const showName = d.caught || d.seen;
    const rar = RARITIES[md.rarity];
    return '<div class="dex-card ' + state + ' r-' + md.rarity + '" data-dex="' + id + '" style="--rc:' + rar.color + ';--rs:' + rar.soft + '">' +
      '<div class="dex-img">' + (showName ? '<img src="' + md.img + '" alt="">' : '<span class="dex-q">?</span>') + '</div>' +
      '<div class="dex-name">' + (showName ? esc(md.name) : '???') + '</div>' +
      '<div class="dex-sub">' + (d.caught ? elemTag(md.element) : (d.seen ? '<span class="muted">목격</span>' : '<span class="muted">미발견</span>')) + '</div>' +
      '<div class="dex-stage">' + EVO_STAGES[md.stage].name + '</div>' +
    '</div>';
  }).join('');
  return '<section class="page dex" id="dex-view">' +
    '<div class="page-head"><h1>도감</h1><p class="sub" id="dex-count">' + caughtCount + ' / ' + ready.length + ' 포획</p></div>' +
    '<div class="dex-legend">' + ['common', 'rare', 'epic', 'legend'].map(function (r) {
      return '<span class="dex-legend-chip" style="background:' + RARITIES[r].soft + ';color:' + RARITIES[r].color + '">' + RARITIES[r].name + '</span>';
    }).join('') + '</div>' +
    '<div class="dex-grid">' + cards + '</div>' +
  '</section>';
}

/* ---------------- party ---------------- */
function toggleParty(uid) {
  const i = S.party.indexOf(uid);
  if (i >= 0) S.party.splice(i, 1);
  else {
    if (S.party.length >= PARTY_MAX) { toast('파티는 ' + PARTY_MAX + '마리까지예요'); return; }
    S.party.push(uid);
  }
  saveState();
}

function switchTab(tab) {
  UI.view = tab;
  render();
  window.scrollTo(0, 0);
}

/* ---------------- start / reset ---------------- */
function startGame(id) {
  const md = MONSTERS[id];
  if (!md || !md.ready) return;
  S = newState();
  S.starter = id;
  const inst = { uid: 'm' + (S.uidSeq++), id: id, level: 1, exp: 0, caughtAt: Date.now() };
  S.collection.push(inst);
  S.party.push(inst.uid);
  S.dex[id] = { seen: 1, caught: true };
  saveState();
  UI.view = 'home';
  render();
  window.scrollTo(0, 0);
  toast(md.name + '와(과) 모험이 시작됐어요!');
}

function askReset() {
  openModal(
    '<div class="confirm">' +
      '<h3>정말 초기화할까요?</h3>' +
      '<p>모은 몬스터, 골드, 도감이 모두 사라지고<br>파트너를 다시 골라야 해요.</p>' +
      '<div class="confirm-actions">' +
        '<button class="btn ghost" data-action="close-modal">취소</button>' +
        '<button class="btn danger" data-action="reset-confirm">초기화</button>' +
      '</div>' +
    '</div>'
  );
}

function doReset() {
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(BACKUP_KEY); } catch (e) { /* ignore */ }
  closeModal();
  S = null; UI.view = 'onboarding'; UI.uid = null; UI.stageId = null; pickedStarter = null;
  render();
  window.scrollTo(0, 0);
}

/* ============================================================
   BATTLE ENGINE (ATB, Summoners-War style) + 2D JUICE
   ============================================================ */
const B = {
  on: false, done: false, busy: false, waiting: false,
  units: [], stage: null, actor: null, pendingSkill: null,
  auto: false, speed: 1, raf: 0, last: 0, hitstop: false,
  fxCtx: null, w: 0, h: 0, dpr: 1,
  particles: [], projectiles: []
};

function otherSide(side) { return side === 'player' ? 'enemy' : 'player'; }
function aliveUnits(side) { return B.units.filter(function (u) { return u.side === side && u.hp > 0; }); }
function speedNow() { return Math.max(1, Math.min(50, B.speed || 1)); }
function waitSpeed(ms) { return sleep(ms / speedNow()); }

function makeUnit(inst, side, slot, scale) {
  const md = MONSTERS[inst.id];
  const st = statsAt(inst.id, inst.level);
  const k = (side === 'enemy' && scale) ? scale : 1;
  const hp = Math.max(1, Math.round(st.hp * k));
  const atk = Math.max(1, Math.round(st.atk * k));
  const def = Math.max(0, Math.round(st.def * k));
  return {
    key: side + slot, uid: inst.uid, side: side, slot: slot, id: inst.id,
    name: md.name, element: md.element, rarity: md.rarity, img: md.img, level: inst.level,
    atkStyle: md.atkStyle || 'melee',
    maxHp: hp, hp: hp, atk: atk, def: def, spd: st.spd,
    gauge: 0, cds: {}, statuses: [], passiveMod: { atk: 0, def: 0 }, el: null, koDone: false
  };
}

function applyPassives() {
  ['player', 'enemy'].forEach(function (side) {
    const list = B.units.filter(function (u) { return u.side === side; });
    list.forEach(function (src) {
      const md = MONSTERS[src.id];
      const p = md.passive;
      if (!p) return;
      const targets = p.scope === 'team' ? list : [src];
      targets.forEach(function (t) { t.passiveMod[p.stat] = (t.passiveMod[p.stat] || 0) + p.pct; });
    });
  });
}

function effStat(unit, stat) {
  let mult = 1 + (unit.passiveMod[stat] || 0);
  unit.statuses.forEach(function (s) { if (s.stat === stat) mult *= (1 + s.pct); });
  return Math.max(1, unit[stat] * mult);
}

function affinityOf(a, d) {
  return (AFFINITY[a] && AFFINITY[a][d]) ? AFFINITY[a][d] : 1;
}

function calcDamage(att, def, skill, aff, crit) {
  const atk = effStat(att, 'atk');
  const dfn = effStat(def, 'def');
  const rnd = 0.92 + Math.random() * 0.16;
  let dmg = atk * skill.power * (100 / (100 + dfn)) * aff * rnd;
  if (crit) dmg *= 1.5;
  return Math.max(1, Math.round(dmg));
}

function statusLabel(effect) {
  const names = { atk: '공격', def: '방어', spd: '속도' };
  return (names[effect.stat] || effect.stat) + (effect.pct > 0 ? '↑' : '↓');
}
function applyStatus(target, effect) {
  const label = statusLabel(effect);
  target.statuses = target.statuses.filter(function (s) { return s.stat !== effect.stat; });
  target.statuses.push({ stat: effect.stat, pct: effect.pct, turns: effect.turns, label: label });
}
function tickStatuses(unit) {
  unit.statuses.forEach(function (s) { s.turns--; });
  unit.statuses = unit.statuses.filter(function (s) { return s.turns > 0; });
  updateUnitCard(unit);
}

/* ---------------- FX (canvas particles + projectiles) ---------------- */
const FX_PAL = {
  fire: ['#FFD24A', '#FF8A2B', '#FF4D2E', '#FFF1B8'],
  water: ['#9BE3FF', '#4DA6FF', '#2A7BE0', '#FFFFFF'],
  earth: ['#C8A56A', '#8B6B3F', '#7FBF4A', '#E9D9A8'],
  light: ['#FFF7D6', '#FFD84A', '#FFFFFF', '#FFB84A'],
  dark: ['#9A6BFF', '#6138E8', '#281250', '#E0B6FF'],
  heal: ['#8CFFC2', '#5CF2A0', '#C8FFE0', '#22C77A']
};

function addParticle(p) {
  if (B.particles.length > 280) B.particles.shift();
  p.max = p.life;
  B.particles.push(p);
}

function fxRing(x, y, color, maxR, dur, color2) {
  addParticle({ shape: 'ring', x: x, y: y, vx: 0, vy: 0, g: 0, drag: 0, life: dur, size: maxR, color: color, color2: color2 || color, rot: 0, vr: 0 });
}

function fxBurst(x, y, element, opts) {
  opts = opts || {};
  const pal = FX_PAL[element] || FX_PAL.fire;
  const sp = speedNow();
  const count = Math.round((opts.count || 14) * (opts.crit ? 1.5 : 1));
  fxRing(x, y, opts.crit ? '#FFE066' : pal[0], (opts.crit ? 58 : 42) * sp, 0.46 / sp, pal[1]);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = rand(70, 250) * sp * (opts.power || 1);
    addParticle({
      shape: Math.random() < 0.55 ? 'glow' : 'dot',
      x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30 * sp,
      g: 190 * sp, drag: 2.2, life: rand(0.3, 0.62) / sp,
      size: rand(2, 5.5), color: pick(pal), rot: 0, vr: 0
    });
  }
  if (element === 'fire') {
    for (let i = 0; i < 8; i++) addParticle({ shape: 'glow', x: x + rand(-14, 14), y: y + rand(-6, 10), vx: rand(-25, 25) * sp, vy: rand(-160, -60) * sp, g: -40 * sp, drag: 0.8, life: rand(0.45, 0.8) / sp, size: rand(3, 6), color: pick(pal), rot: 0, vr: 0 });
  } else if (element === 'water') {
    for (let i = 0; i < 5; i++) addParticle({ shape: 'bubble', x: x + rand(-16, 16), y: y + rand(-10, 6), vx: rand(-20, 20) * sp, vy: rand(-85, -30) * sp, g: -20 * sp, drag: 1, life: rand(0.5, 0.9) / sp, size: rand(3, 7), color: pick(pal), rot: 0, vr: 0 });
  } else if (element === 'earth') {
    for (let i = 0; i < 6; i++) {
      const a = rand(-Math.PI, 0);
      addParticle({ shape: Math.random() < 0.5 ? 'rock' : 'leaf', x: x, y: y, vx: Math.cos(a) * rand(80, 220) * sp, vy: Math.sin(a) * rand(100, 260) * sp, g: 520 * sp, drag: 0.4, life: rand(0.5, 0.85) / sp, size: rand(4, 9), color: pick(pal), rot: Math.random() * 6, vr: rand(-8, 8) * sp });
    }
  } else if (element === 'light') {
    for (let i = 0; i < 8; i++) addParticle({ shape: 'star', x: x + rand(-18, 18), y: y + rand(-16, 16), vx: rand(-40, 40) * sp, vy: rand(-90, -20) * sp, g: 40 * sp, drag: 1.4, life: rand(0.4, 0.75) / sp, size: rand(4, 9), color: pick(pal), rot: rand(0, 3), vr: rand(-4, 4) * sp });
    for (let i = 0; i < 3; i++) addParticle({ shape: 'ray', x: x, y: y, vx: 0, vy: 0, g: 0, drag: 0, life: 0.32 / sp, size: rand(40, 70), color: pick(pal), rot: Math.random() * Math.PI, vr: 0 });
  } else if (element === 'dark') {
    for (let i = 0; i < 4; i++) addParticle({ shape: 'slash', x: x + rand(-16, 16), y: y + rand(-16, 16), vx: rand(-30, 30) * sp, vy: rand(-30, 30) * sp, g: 0, drag: 2, life: rand(0.28, 0.42) / sp, size: rand(24, 42), color: pick(pal), rot: rand(-1.2, 1.2), vr: 0 });
    for (let i = 0; i < 4; i++) addParticle({ shape: 'void', x: x + rand(-20, 20), y: y + rand(-20, 20), vx: rand(-20, 20) * sp, vy: rand(-40, 0) * sp, g: -30 * sp, drag: 1, life: rand(0.4, 0.7) / sp, size: rand(6, 12), color: pick(pal), rot: 0, vr: 0 });
  }
  if (opts.crit) {
    for (let i = 0; i < 8; i++) addParticle({ shape: 'spark', x: x, y: y, vx: rand(-320, 320) * sp, vy: rand(-320, 160) * sp, g: 500 * sp, drag: 0.6, life: rand(0.25, 0.45) / sp, size: rand(2, 3.5), color: '#FFE066', rot: 0, vr: 0 });
  }
}

function fxHealBurst(x, y) {
  const sp = speedNow();
  fxRing(x, y, '#8CFFC2', 34 * sp, 0.5 / sp, '#5CF2A0');
  for (let i = 0; i < 12; i++) {
    addParticle({
      shape: Math.random() < 0.3 ? 'plus' : 'star', x: x + rand(-26, 26), y: y + rand(-8, 26),
      vx: rand(-12, 12) * sp, vy: rand(-120, -50) * sp, g: -20 * sp, drag: 0.8,
      life: rand(0.5, 0.85) / sp, size: rand(4, 8), color: pick(FX_PAL.heal), rot: 0, vr: 0
    });
  }
}

function fxBuffBurst(x, y, down) {
  const sp = speedNow();
  const cols = down ? ['#FF9AA8', '#FF5C72', '#C22544'] : ['#C7B2FF', '#8F6BFF', '#FFE066'];
  fxRing(x, y, cols[0], 30 * sp, 0.5 / sp, cols[1]);
  for (let i = 0; i < 10; i++) {
    addParticle({
      shape: 'plus', x: x + rand(-24, 24), y: y + (down ? rand(-18, 4) : rand(0, 22)),
      vx: 0, vy: (down ? rand(40, 90) : rand(-110, -50)) * sp, g: 0, drag: 0.6,
      life: rand(0.45, 0.75) / sp, size: rand(4, 7), color: pick(cols), rot: 0, vr: 0
    });
  }
}

function drawStar(ctx, r, n) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const rad = (i % 2 === 0) ? r : r * 0.42;
    const a = (Math.PI / n) * i - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function drawParticle(ctx, p) {
  const t = 1 - p.life / p.max;
  const a = Math.max(0, Math.min(1, 1 - t));
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(p.x, p.y);
  ctx.fillStyle = p.color;
  ctx.strokeStyle = p.color;
  if (p.shape === 'glow') {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 2.6);
    g.addColorStop(0, p.color);
    g.addColorStop(0.45, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, p.size * 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (p.shape === 'dot') {
    ctx.beginPath(); ctx.arc(0, 0, p.size * (1 - t * 0.4), 0, Math.PI * 2); ctx.fill();
  } else if (p.shape === 'spark') {
    ctx.lineWidth = p.size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-p.vx * 0.045, -p.vy * 0.045);
    ctx.stroke();
  } else if (p.shape === 'ring') {
    const r = p.size * (0.25 + t * 0.95);
    ctx.globalAlpha = a * 0.9;
    ctx.lineWidth = Math.max(1, 5.5 * (1 - t));
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    if (p.color2) {
      ctx.globalAlpha = a * 0.5;
      ctx.lineWidth = Math.max(1, 2.5 * (1 - t));
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (p.shape === 'rock') {
    ctx.rotate(p.rot);
    ctx.beginPath();
    ctx.moveTo(-p.size, -p.size * 0.4);
    ctx.lineTo(p.size * 0.2, -p.size);
    ctx.lineTo(p.size, 0);
    ctx.lineTo(p.size * 0.3, p.size * 0.9);
    ctx.lineTo(-p.size * 0.8, p.size * 0.6);
    ctx.closePath(); ctx.fill();
  } else if (p.shape === 'leaf') {
    ctx.rotate(p.rot);
    ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  } else if (p.shape === 'star') {
    ctx.rotate(p.rot);
    drawStar(ctx, p.size * (1 - t * 0.3), 4);
  } else if (p.shape === 'plus') {
    const s = p.size, w = p.size * 0.42;
    ctx.fillRect(-s, -w, s * 2, w * 2);
    ctx.fillRect(-w, -s, w * 2, s * 2);
  } else if (p.shape === 'ray') {
    ctx.rotate(p.rot);
    const grad = ctx.createLinearGradient(-p.size, 0, p.size, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, p.color);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-p.size, -2.5, p.size * 2, 5);
  } else if (p.shape === 'slash') {
    ctx.rotate(p.rot);
    ctx.lineWidth = 5 * (1 - t * 0.5);
    ctx.lineCap = 'round';
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(-p.size * 0.3, 0, p.size, -0.9, 0.9);
    ctx.stroke();
  } else if (p.shape === 'void') {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, p.size);
    g.addColorStop(0, '#0d0620');
    g.addColorStop(0.55, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
  } else if (p.shape === 'bubble') {
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = a * 0.9;
    ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = a * 0.5;
    ctx.beginPath(); ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.25, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawProjectile(ctx, p) {
  if (p.t < 0) return;
  const k = Math.min(1, p.t / p.dur);
  const e = 1 - Math.pow(1 - k, 2);
  const x = p.x0 + (p.x1 - p.x0) * e;
  const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(e * Math.PI) * 20;
  const pal = FX_PAL[p.el] || FX_PAL.fire;
  const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, pal[0]);
  g.addColorStop(0.6, pal[1]);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
  if (p.el === 'earth') {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(k * 8);
    ctx.fillStyle = pal[1];
    ctx.beginPath();
    ctx.moveTo(-9, -5); ctx.lineTo(3, -10); ctx.lineTo(10, 0); ctx.lineTo(4, 9); ctx.lineTo(-8, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (p.el === 'light') {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#fff';
    drawStar(ctx, 12, 4);
    ctx.restore();
  } else if (p.el === 'water') {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(k * 4);
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 1.4); ctx.stroke();
    ctx.restore();
  }
  p.lx = x; p.ly = y;
}

function fireProjectile(actor, target, elId, delay) {
  return new Promise(function (resolve) {
    const a = unitPoint(actor), b = unitPoint(target);
    const dur = Math.max(0.08, 0.17 / speedNow());
    B.projectiles.push({
      x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: -(delay || 0), dur: dur, el: elId,
      onEnd: resolve, trail: 0
    });
  });
}

function updateFx(dt) {
  const projs = B.projectiles;
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i];
    p.t += dt;
    if (p.t < 0) continue;
    p.trail += dt;
    if (p.trail > 0.024) {
      p.trail = 0;
      const k = Math.min(1, p.t / p.dur);
      const e = 1 - Math.pow(1 - k, 2);
      const x = p.x0 + (p.x1 - p.x0) * e;
      const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(e * Math.PI) * 20;
      const pal = FX_PAL[p.el] || FX_PAL.fire;
      addParticle({ shape: 'glow', x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-15, 15), vy: rand(-15, 15), g: 0, drag: 2, life: 0.22, size: rand(3, 5), color: pal[0], rot: 0, vr: 0 });
    }
    if (p.t >= p.dur) {
      projs.splice(i, 1);
      if (p.onEnd) p.onEnd();
    }
  }
  const parts = B.particles;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
    p.vy += (p.g || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += (p.vr || 0) * dt;
  }
}

function drawFx() {
  const ctx = B.fxCtx;
  if (!ctx) return;
  ctx.clearRect(0, 0, B.w, B.h);
  for (let i = 0; i < B.particles.length; i++) drawParticle(ctx, B.particles[i]);
  for (let i = 0; i < B.projectiles.length; i++) drawProjectile(ctx, B.projectiles[i]);
}

function initFx() {
  const cv = qs('#vfx-canvas');
  const field = qs('#bt-field');
  if (!cv || !field) return;
  const r = field.getBoundingClientRect();
  B.dpr = Math.min(2, window.devicePixelRatio || 1);
  B.w = Math.max(1, r.width);
  B.h = Math.max(1, r.height);
  cv.width = Math.round(B.w * B.dpr);
  cv.height = Math.round(B.h * B.dpr);
  cv.style.width = B.w + 'px';
  cv.style.height = B.h + 'px';
  B.fxCtx = cv.getContext('2d');
  if (B.fxCtx) B.fxCtx.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
  B.particles = [];
  B.projectiles = [];
}

function unitPoint(u) {
  const field = qs('#bt-field');
  if (!field || !u || !u.el) return { x: 0, y: 0 };
  const fr = field.getBoundingClientRect();
  const r = u.el.stage.getBoundingClientRect();
  return { x: r.left - fr.left + r.width / 2, y: r.top - fr.top + r.height * 0.56 };
}

/* ---------------- battle flow visuals ---------------- */
function flashUnit(u) {
  if (!u || !u.el || !u.el.flash) return;
  const f = u.el.flash;
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
}

function shakeUnit(u, amp) {
  if (!u || !u.el || !u.el.stage.animate) return;
  const el = u.el.stage;
  const a = amp;
  el.animate([
    { transform: 'translate(0,0)' },
    { transform: 'translate(' + (-a) + 'px,' + (a * 0.5) + 'px)' },
    { transform: 'translate(' + (a * 0.8) + 'px,' + (-a * 0.4) + 'px)' },
    { transform: 'translate(' + (-a * 0.45) + 'px,0)' },
    { transform: 'translate(0,0)' }
  ], { duration: Math.round(240 / speedNow()), easing: 'ease-out' });
}

function screenShake(level) {
  const el = qs('#bt-field');
  if (!el || !el.animate) return;
  const amp = level >= 3 ? 10 : (level === 2 ? 6 : 3.2);
  const frames = [];
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const decay = 1 - i / steps;
    frames.push({ transform: 'translate(' + ((Math.random() * 2 - 1) * amp * decay).toFixed(1) + 'px,' + ((Math.random() * 2 - 1) * amp * decay).toFixed(1) + 'px)' });
  }
  el.animate(frames, { duration: Math.round((level >= 3 ? 300 : 220) / Math.min(speedNow(), 2)), easing: 'ease-out' });
}

function flashScreen() {
  const el = qs('#bt-flash');
  if (!el || !el.animate) return;
  el.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.18 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
}

async function hitStop(ms) {
  B.hitstop = true;
  const bt = qs('#battle');
  if (bt) bt.classList.add('is-hitstop');
  await sleep(Math.max(30, ms / Math.min(speedNow(), 2)));
  B.hitstop = false;
  if (bt) bt.classList.remove('is-hitstop');
}

async function showCutIn(actor, skill) {
  const box = qs('#bt-cutin');
  if (!box) { await sleep(120); return; }
  const elId = skill.element || actor.element;
  const el = ELEMENTS[elId];
  box.innerHTML =
    '<div class="cutin-strip" style="--c1:' + el.color + ';--c2:' + el.glow + ';--ca:' + el.accent + '">' +
      '<div class="cutin-art"><img src="' + actor.img + '" alt=""></div>' +
      '<div class="cutin-text">' +
        '<span class="cutin-kicker">' + el.name + ' 속성' + (skill.ult ? ' · 궁극기' : '') + '</span>' +
        '<b class="cutin-name">' + esc(skill.name) + '</b>' +
      '</div>' +
    '</div>';
  const strip = qs('.cutin-strip', box);
  const sp = speedNow();
  strip.style.transitionDuration = (140 / sp) + 'ms, ' + (120 / sp) + 'ms';
  box.classList.remove('in', 'out');
  void box.offsetWidth;
  box.classList.add('in');
  Sound.cutin(!!skill.ult);
  await sleep((130 + (skill.ult ? 270 : 190)) / sp);
  if (B.done) { box.innerHTML = ''; return; }
  box.classList.remove('in');
  box.classList.add('out');
  await sleep(115 / sp);
  box.classList.remove('out');
  box.innerHTML = '';
}

async function lungeAttack(actor, target) {
  if (!actor.el || !target.el) { await waitSpeed(150); return; }
  const a = unitPoint(actor), t = unitPoint(target);
  const dx = (t.x - a.x) * 0.62, dy = (t.y - a.y) * 0.62;
  const dur = Math.round(150 / speedNow());
  actor.el.root.classList.add('is-attacking');
  actor.el.motion.style.transition = 'transform ' + dur + 'ms cubic-bezier(.2,.85,.3,1)';
  actor.el.motion.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(1.06)';
  await sleep(dur + 18 / speedNow());
}

function lungeBack(actor) {
  if (!actor || !actor.el) return;
  const dur = Math.round(200 / speedNow());
  actor.el.motion.style.transition = 'transform ' + dur + 'ms cubic-bezier(.3,.8,.4,1)';
  actor.el.motion.style.transform = 'translate(0,0) scale(1)';
  setTimeout(function () { if (actor.el) actor.el.root.classList.remove('is-attacking'); }, dur);
}

async function castPose(actor) {
  if (!actor || !actor.el) { await waitSpeed(150); return; }
  const dir = actor.side === 'player' ? 1 : -1;
  const dur = Math.round(140 / speedNow());
  actor.el.root.classList.add('is-casting');
  actor.el.motion.style.transition = 'transform ' + dur + 'ms cubic-bezier(.2,.8,.3,1)';
  actor.el.motion.style.transform = 'translateY(' + (dir * 10) + 'px) scale(1.06)';
  await sleep(dur);
}

function castPoseBack(actor) {
  if (!actor || !actor.el) return;
  const dur = Math.round(180 / speedNow());
  actor.el.motion.style.transition = 'transform ' + dur + 'ms cubic-bezier(.3,.8,.4,1)';
  actor.el.motion.style.transform = 'translate(0,0) scale(1)';
  setTimeout(function () { if (actor.el) actor.el.root.classList.remove('is-casting'); }, dur);
}

let bannerTimer = 0;
function showBanner(text, side, unit) {
  const el = qs('#bt-banner');
  const t = qs('#bt-banner-text');
  if (!el || !t) return;
  t.textContent = text;
  el.className = 'bt-banner show ' + (side || '');
  if (unit && unit.el) {
    const pt = unitPoint(unit);
    const bw = Math.max(80, el.offsetWidth || 160);
    const half = Math.min(B.w / 2, bw / 2 + 6);
    const wantY = unit.side === 'enemy' ? pt.y + 108 : pt.y - 86;
    el.style.left = Math.max(half, Math.min(B.w - half, pt.x)) + 'px';
    el.style.top = Math.max(20, Math.min(B.h - 20, wantY)) + 'px';
  } else {
    el.style.left = '50%';
    el.style.top = '40%';
  }
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { el.className = 'bt-banner ' + (side || ''); }, 900 / Math.min(speedNow(), 6));
}

function popFloat(unit, text, cls) {
  const layer = qs('#bt-floats');
  if (!layer || !unit || !unit.el) return;
  const pt = unitPoint(unit);
  const isTag = /-tag|buff|down/.test(cls || '');
  const jx = randInt(31) - 15;
  const span = document.createElement('span');
  span.className = 'float ' + (cls || '');
  span.textContent = text;
  span.style.left = (pt.x + jx) + 'px';
  span.style.top = (pt.y + (isTag ? -60 : -12)) + 'px';
  span.style.setProperty('--dx', (jx * 0.8) + 'px');
  const dur = Math.round(950 / Math.min(speedNow(), 6));
  span.style.animationDuration = dur + 'ms';
  if (/-tag/.test(cls || '')) span.style.animationDelay = '40ms';
  layer.appendChild(span);
  setTimeout(function () { if (span.parentNode) span.parentNode.removeChild(span); }, dur + 140);
}

/* ---------------- battle lifecycle ---------------- */
function startBattle(stageId) {
  const st = STAGES.find(function (s) { return s.id === stageId; });
  if (!st) return;
  if (!S.party.length) { toast('파티를 편성해 주세요'); return; }
  const party = S.party.map(getInst).filter(Boolean);
  B.units = [];
  party.forEach(function (inst, i) { B.units.push(makeUnit(inst, 'player', i)); });
  st.enemies.forEach(function (e, i) {
    B.units.push(makeUnit({ uid: 'e' + i, id: e.id, level: e.lv }, 'enemy', i, e.scale || st.foeScale || 1));
    markSeen(e.id);
  });
  applyPassives();
  B.stage = st; B.done = false; B.busy = false; B.waiting = false; B.actor = null; B.pendingSkill = null;
  B.hitstop = false;
  B.auto = !!S.settings.auto;
  B.speed = clampInt(S.settings.speed, 1, 3);
  renderBattle();
  B.on = true;
  B.last = performance.now();
  B.raf = requestAnimationFrame(battleLoop);
  updateGauges();
  if (B.auto) qs('#bt-auto').classList.add('on');
  if (B.speed !== 1) qs('#bt-speed').classList.add('on');
  saveState();
}

function closeBattle() {
  B.on = false; B.done = true; B.busy = false; B.waiting = false; B.hitstop = false;
  if (B.raf) cancelAnimationFrame(B.raf);
  B.units = []; B.actor = null; B.pendingSkill = null;
  B.particles = []; B.projectiles = [];
  const root = qs('#battle-root');
  if (root) root.innerHTML = '';
  // remove any stray overlays left from battle
  const fl = qs('#bt-flash');
  if (fl) fl.style.opacity = '0';
}

function unitCardHTML(u) {
  const el = ELEMENTS[u.element];
  const phase = (-(u.slot * 0.83 + (u.side === 'enemy' ? 0.4 : 0))).toFixed(2) + 's';
  const dur = (2.5 + ((u.slot + (u.side === 'enemy' ? 2 : 0)) % 3) * 0.35).toFixed(2) + 's';
  return '<div class="unit side-' + u.side + '" data-key="' + u.key + '" style="--ph:' + phase + ';--dur:' + dur + '">' +
    '<div class="unit-stage">' +
      '<div class="unit-ring"></div>' +
      '<div class="unit-shadow"></div>' +
      '<div class="unit-motion"><div class="unit-idle"><img class="unit-img" src="' + u.img + '" alt="" draggable="false"></div></div>' +
      '<div class="unit-flash"></div>' +
      '<span class="unit-elem" style="background:' + el.soft + ';color:' + el.color + '">' + el.name + '</span>' +
    '</div>' +
    '<div class="unit-plate">' +
      '<div class="unit-line"><span class="unit-name">' + esc(u.name) + '</span><span class="unit-lv">Lv' + u.level + '</span></div>' +
      '<div class="hpbar"><i class="hp-fill"></i><span class="hp-text"></span></div>' +
      '<div class="atb"><i class="atb-fill"></i></div>' +
      '<div class="unit-status"></div>' +
    '</div>' +
  '</div>';
}

function renderBattle() {
  const root = qs('#battle-root');
  const st = B.stage;
  const enemies = B.units.filter(function (u) { return u.side === 'enemy'; });
  const players = B.units.filter(function (u) { return u.side === 'player'; });
  let seed = 11 + st.enemies.length * 7;
  const motes = [];
  for (let i = 0; i < 14; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    seed = (seed * 9301 + 49297) % 233280;
    const r2 = seed / 233280;
    motes.push('<span style="left:' + Math.round(r1 * 100) + '%;top:' + Math.round(r2 * 56 + 4) + '%;animation-delay:-' + (r1 * 9).toFixed(1) + 's;animation-duration:' + (5 + r2 * 6).toFixed(1) + 's"></span>');
  }
  root.innerHTML =
    '<div class="battle" id="battle" data-theme="' + (st.theme || 'forest') + '">' +
      '<div class="bt-bg" aria-hidden="true">' +
        '<div class="bg-sky"></div>' +
        '<div class="bg-orb"></div>' +
        '<div class="bg-ridge r1"></div>' +
        '<div class="bg-ridge r2"></div>' +
        '<div class="bg-motes">' + motes.join('') + '</div>' +
        '<div class="bg-ground"></div>' +
        '<div class="bg-vignette"></div>' +
      '</div>' +
      '<div class="bt-top">' +
        '<button class="bt-exit" id="bt-exit">나가기</button>' +
        '<div class="bt-title"><b>' + esc(st.chapterName) + '</b><span>' + esc(st.name) + (st.boss ? ' · BOSS' : '') + '</span></div>' +
        '<div class="bt-toggles">' +
          '<button class="bt-toggle icon" id="bt-mute" aria-label="소리">' + (S.settings.muted ? ICON_SOUND_OFF : ICON_SOUND_ON) + '</button>' +
          '<button class="bt-toggle" id="bt-auto">자동 ' + (B.auto ? 'ON' : 'OFF') + '</button>' +
          '<button class="bt-toggle" id="bt-speed">x' + B.speed + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="bt-order" id="bt-order"></div>' +
      '<div class="bt-field" id="bt-field">' +
        '<canvas id="vfx-canvas" class="bt-canvas" aria-hidden="true"></canvas>' +
        '<div class="bt-vs" aria-hidden="true">VS</div>' +
        '<div class="bt-team enemy' + (enemies.length === 1 ? ' single' : '') + '" id="bt-enemy">' + enemies.map(unitCardHTML).join('') + '</div>' +
        '<div class="bt-team player' + (players.length === 1 ? ' single' : '') + '" id="bt-player">' + players.map(unitCardHTML).join('') + '</div>' +
        '<div class="bt-floats" id="bt-floats"></div>' +
        '<div class="bt-banner" id="bt-banner"><span id="bt-banner-text"></span></div>' +
        '<div class="bt-cutin" id="bt-cutin"></div>' +
        '<div class="bt-flash" id="bt-flash"></div>' +
      '</div>' +
      '<div class="bt-bottom">' +
        '<div class="bt-actor"><span class="bt-prompt" id="bt-prompt"></span></div>' +
        '<div class="bt-skills" id="bt-skills"></div>' +
      '</div>' +
    '</div>';

  B.units.forEach(function (u) {
    const el = qs('.unit[data-key="' + u.key + '"]', root);
    if (!el) return;
    u.el = {
      root: el,
      stage: qs('.unit-stage', el),
      motion: qs('.unit-motion', el),
      idle: qs('.unit-idle', el),
      flash: qs('.unit-flash', el),
      ring: qs('.unit-ring', el),
      hpFill: qs('.hp-fill', el),
      hpText: qs('.hp-text', el),
      atbFill: qs('.atb-fill', el),
      status: qs('.unit-status', el)
    };
  });

  initFx();

  qs('#bt-exit', root).addEventListener('click', askQuitBattle);
  qs('#bt-mute', root).addEventListener('click', function () {
    toggleMute();
    this.innerHTML = S.settings.muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
    this.classList.toggle('off', !!S.settings.muted);
  });
  qs('#bt-auto', root).addEventListener('click', function () {
    B.auto = !B.auto;
    S.settings.auto = B.auto;
    saveState();
    this.textContent = '자동 ' + (B.auto ? 'ON' : 'OFF');
    this.classList.toggle('on', B.auto);
    if (B.auto && B.waiting && B.actor && B.actor.side === 'player') {
      B.waiting = false; B.busy = true; B.pendingSkill = null;
      renderSkillBar(); updateAllUnitCards();
      aiAct(B.actor);
    }
  });
  qs('#bt-speed', root).addEventListener('click', function () {
    B.speed = B.speed >= 3 ? 1 : B.speed + 1;
    S.settings.speed = B.speed;
    saveState();
    this.textContent = 'x' + B.speed;
    this.classList.toggle('on', B.speed !== 1);
  });
  qs('#bt-enemy', root).addEventListener('click', function (ev) {
    const card = ev.target.closest('.unit');
    if (!card) return;
    const u = B.units.find(function (x) { return x.key === card.dataset.key; });
    if (B.pendingSkill && B.actor && u && u.side === 'enemy' && u.hp > 0) {
      const sk = B.pendingSkill;
      B.pendingSkill = null;
      Sound.tap();
      doSkill(B.actor, sk, u);
    }
  });
  updateAllUnitCards();
  renderSkillBar();
  renderOrder();
}

function updateUnitCard(u) {
  if (!u || !u.el) return;
  const max = u.maxHp;
  const pct = Math.max(0, u.hp / max) * 100;
  u.el.hpFill.style.width = pct + '%';
  u.el.hpText.textContent = Math.max(0, Math.round(u.hp)) + '/' + max;
  u.el.hpFill.classList.toggle('low', u.hp / max < 0.3);
  u.el.root.classList.toggle('is-low', u.hp > 0 && u.hp / max < 0.3);
  u.el.root.classList.toggle('is-dead', u.hp <= 0);
  u.el.root.classList.toggle('is-gone', u.hp <= 0 && !!u.koDone);
  u.el.root.classList.toggle('is-active', B.actor === u && u.hp > 0);
  u.el.root.classList.toggle('is-targetable', !!(B.pendingSkill && u.side === 'enemy' && u.hp > 0));
  u.el.status.innerHTML = u.statuses.map(function (s) {
    return '<span class="st ' + (s.pct > 0 ? 'up' : 'down') + '">' + s.label + '</span>';
  }).join('');
}
function updateAllUnitCards() { B.units.forEach(updateUnitCard); }

function updateGauges() {
  B.units.forEach(function (u) {
    if (!u.el) return;
    u.el.atbFill.style.width = Math.min(100, u.gauge / 10) + '%';
  });
  renderOrder();
}

function computeOrder(n) {
  const sim = B.units.filter(function (u) { return u.hp > 0; }).map(function (u) { return { u: u, g: u.gauge }; });
  const out = [];
  for (let i = 0; i < n; i++) {
    let best = null, bt = Infinity;
    for (let j = 0; j < sim.length; j++) {
      if (sim[j].u === B.actor) continue;
      const t = (1000 - sim[j].g) / sim[j].u.spd;
      if (t < bt) { bt = t; best = sim[j]; }
    }
    if (!best) break;
    out.push(best.u);
    for (let j = 0; j < sim.length; j++) sim[j].g = Math.min(1000, sim[j].g + sim[j].u.spd * bt);
    best.g = 0;
  }
  return out;
}

function renderOrder() {
  const box = qs('#bt-order');
  if (!box) return;
  const list = computeOrder(5);
  let html = '';
  if (B.actor) {
    html += '<span class="ord-chip acting ' + B.actor.side + '" title="' + esc(B.actor.name) + '"><img src="' + B.actor.img + '" alt=""></span><span class="ord-arrow">›</span>';
  }
  html += list.map(function (u) {
    return '<span class="ord-chip ' + u.side + '" title="' + esc(u.name) + '"><img src="' + u.img + '" alt=""></span>';
  }).join('<span class="ord-arrow">›</span>');
  box.innerHTML = '<span class="ord-label">행동 순서</span>' + html;
}

function battleLoop(ts) {
  if (!B.on) return;
  const rawDt = Math.min(0.05, Math.max(0, (ts - B.last) / 1000));
  B.last = ts;
  if (!B.busy && !B.waiting && !B.done) {
    const step = rawDt * B.speed * 8.5;
    for (let i = 0; i < B.units.length; i++) {
      const u = B.units[i];
      if (u.hp > 0) u.gauge = Math.min(1000, u.gauge + u.spd * step);
    }
    B.units.forEach(function (u) { if (u.el) u.el.atbFill.style.width = Math.min(100, u.gauge / 10) + '%'; });
    let ready = null;
    for (let i = 0; i < B.units.length; i++) {
      const u = B.units[i];
      if (u.hp > 0 && u.gauge >= 1000 && (!ready || u.gauge > ready.gauge)) ready = u;
    }
    if (ready) startTurn(ready);
  }
  if (!B.hitstop) updateFx(rawDt);
  drawFx();
  B.raf = requestAnimationFrame(battleLoop);
}

async function startTurn(u) {
  if (B.done) return;
  B.busy = true;
  B.actor = u;
  u.gauge = 0;
  Object.keys(u.cds).forEach(function (k) { if (u.cds[k] > 0) u.cds[k]--; });
  updateAllUnitCards();
  updateGauges();
  if (u.side === 'player' && !B.auto) {
    B.waiting = true; B.busy = false;
    renderSkillBar();
    showBanner(u.name + '의 차례', u.side, u);
    return;
  }
  renderSkillBar();
  showBanner(u.name + '의 차례', u.side, u);
  await waitSpeed(300);
  if (B.done) return;
  aiAct(u);
}

function renderSkillBar() {
  const box = qs('#bt-skills');
  const prompt = qs('#bt-prompt');
  if (!box || !prompt) return;
  const actor = B.actor;
  if (!actor || B.done) { box.innerHTML = ''; prompt.textContent = ''; return; }
  if (actor.side !== 'player') {
    box.innerHTML = '';
    prompt.textContent = actor.name + '의 공격…';
    return;
  }
  if (B.auto) {
    box.innerHTML = '';
    prompt.textContent = actor.name + ' 자동 행동 중…';
    return;
  }
  if (B.busy) {
    box.innerHTML = '';
    prompt.textContent = actor.name + '의 공격…';
    return;
  }
  const md = MONSTERS[actor.id];
  prompt.textContent = B.pendingSkill ? '대상을 선택하세요' : actor.name + '의 차례! 스킬을 고르세요';
  box.innerHTML = md.skills.map(function (id, idx) {
    const sk = SKILLS[id];
    const cd = actor.cds[id] || 0;
    const el = ELEMENTS[sk.element || actor.element];
    const kind = idx === 0 ? '기본' : (sk.ult ? '궁극기' : (sk.type === 'heal' ? '회복' : sk.type === 'buff' ? '강화' : (sk.target === 'allEnemies' ? '전체' : '단일')));
    const dis = cd > 0;
    const sub = dis ? ('쿨타임 ' + cd + '턴') : (sk.type === 'damage' ? ('위력 ' + sk.power) : (sk.type === 'heal' ? '아군 회복' : '아군 강화'));
    return '<button class="skill-btn' + (dis ? ' disabled' : '') + (sk.ult ? ' ult' : '') + (B.pendingSkill && B.pendingSkill.id === id ? ' armed' : '') + '" data-skill="' + id + '"' + (dis ? ' disabled' : '') + ' style="--ec:' + el.color + ';--ecg:' + el.glow + '">' +
      '<span class="skill-kind">' + kind + '</span>' +
      '<span class="skill-title">' + esc(sk.name) + '</span>' +
      '<span class="skill-sub">' + sub + '</span>' +
      (cd > 0 ? '<span class="skill-cd">' + cd + '</span>' : '') +
    '</button>';
  }).join('');
  qsa('.skill-btn', box).forEach(function (btn) {
    btn.addEventListener('click', function () { onSkillClick(btn.dataset.skill); });
  });
}

function onSkillClick(id) {
  const actor = B.actor;
  if (!actor || actor.side !== 'player' || !B.waiting || B.auto || B.done) return;
  const sk = SKILLS[id];
  if ((actor.cds[id] || 0) > 0) return;
  Sound.tap();
  if (B.pendingSkill && B.pendingSkill.id === id) {
    B.pendingSkill = null; updateAllUnitCards(); renderSkillBar();
    return;
  }
  if (sk.type === 'damage' && sk.target === 'single') {
    const foes = aliveUnits('enemy');
    if (foes.length === 1) { doSkill(actor, sk, foes[0]); return; }
    B.pendingSkill = sk; updateAllUnitCards(); renderSkillBar();
    return;
  }
  doSkill(actor, sk, null);
}

function lowestHpAlly(side) {
  const list = aliveUnits(side);
  if (!list.length) return null;
  return list.slice().sort(function (a, b) { return (a.hp / a.maxHp) - (b.hp / b.maxHp); })[0];
}

async function impactTarget(actor, skill, target, opts) {
  opts = opts || {};
  if (!target || target.hp <= 0) return;
  const elId = skill.element || actor.element;
  const pt = unitPoint(target);
  const aff = affinityOf(elId, target.element);
  const isUlt = !!skill.ult;
  const crit = Math.random() < 0.15;
  const dmg = calcDamage(actor, target, skill, aff, crit);
  target.hp = Math.max(0, target.hp - dmg);

  fxBurst(pt.x, pt.y, elId, { crit: crit, power: opts.power || Math.min(1.5, 0.8 + skill.power * 0.35), count: isUlt ? 22 : 14 });
  flashUnit(target);
  shakeUnit(target, crit || isUlt ? 9 : 5.5);
  updateUnitCard(target);

  popFloat(target, '-' + fmt(dmg), crit ? 'dmg crit' : (aff > 1 ? 'dmg strong' : 'dmg'));
  if (crit) popFloat(target, 'CRIT!', 'crit-tag');
  else if (aff > 1) popFloat(target, 'WEAK!', 'aff-tag');
  if (skill.effect && target.hp > 0) {
    applyStatus(target, skill.effect);
    popFloat(target, statusLabel(skill.effect), 'buff' + (skill.effect.pct > 0 ? '' : ' down'));
    updateUnitCard(target);
  }

  const heavy = crit || isUlt || skill.target === 'allEnemies' || (skill.power || 0) >= 1.7;
  if (!opts.quick) {
    if (crit || isUlt) { Sound.crit(); flashScreen(); }
    else Sound.hit(heavy ? 2 : 1);
    if (!opts.noShake) screenShake(crit || isUlt ? 3 : (heavy ? 2 : 1));
    if (crit || isUlt) await hitStop(80);
    else if (heavy) await hitStop(50);
  }
  if (target.hp <= 0) await knockout(target);
}

async function knockout(u) {
  if (!u || !u.el || u.koDone) return;
  u.koDone = true;
  const pt = unitPoint(u);
  fxBurst(pt.x, pt.y, u.element, { count: 18, power: 1.2 });
  Sound.ko();
  u.el.motion.style.transform = '';
  u.el.root.classList.add('is-dead');
  updateUnitCard(u);
  await waitSpeed(320);
  if (u.el) u.el.root.classList.add('is-gone');
}

async function doSkill(actor, skill, target) {
  if (B.done || !actor) return;
  B.waiting = false; B.busy = true; B.pendingSkill = null;
  renderSkillBar(); updateAllUnitCards();
  if (skill.cd > 0) actor.cds[skill.id] = skill.cd;

  const md = MONSTERS[actor.id];
  const isBasic = md.skills[0] === skill.id;
  const elId = skill.element || actor.element;

  let targets = [];
  if (skill.type === 'damage') {
    targets = skill.target === 'allEnemies' ? aliveUnits(otherSide(actor.side)) : [target];
  } else if (skill.type === 'heal') {
    if (skill.target === 'allAllies') targets = aliveUnits(actor.side);
    else if (skill.target === 'self') targets = [actor];
    else { const t = lowestHpAlly(actor.side); targets = t ? [t] : []; }
  } else if (skill.type === 'buff') {
    targets = skill.target === 'allAllies' ? aliveUnits(actor.side) : [target || actor];
  }
  targets = targets.filter(function (t) { return t && t.hp > 0; });

  if (!isBasic) {
    showBanner(actor.name + ' — ' + skill.name + '!', actor.side, actor);
    await showCutIn(actor, skill);
    if (B.done) return;
  } else {
    showBanner(actor.name + ' — ' + skill.name, actor.side, actor);
  }

  if (skill.type === 'damage') {
    const style = (skill.target === 'allEnemies') ? 'cast' : (actor.atkStyle || 'melee');
    if (style === 'melee') {
      await lungeAttack(actor, targets[0]);
      if (B.done) return;
      if (targets.length === 1) {
        await impactTarget(actor, skill, targets[0]);
        if (B.done) return;
      } else {
        screenShake(3);
        flashScreen();
        await hitStop(60);
        for (let i = 0; i < targets.length; i++) {
          if (B.done) return;
          await impactTarget(actor, skill, targets[i], { quick: true });
          await waitSpeed(110);
        }
        if (B.done) return;
        Sound.hit(2);
      }
      lungeBack(actor);
      await waitSpeed(150);
    } else if (style === 'ranged') {
      await castPose(actor);
      if (B.done) return;
      Sound.whoosh();
      if (targets.length === 1) {
        await fireProjectile(actor, targets[0], elId, 0);
        if (B.done) return;
        await impactTarget(actor, skill, targets[0]);
        if (B.done) return;
      } else {
        await Promise.all(targets.map(function (t, i) { return fireProjectile(actor, t, elId, i * 0.07); }));
        if (B.done) return;
        screenShake(3);
        flashScreen();
        await hitStop(60);
        for (let i = 0; i < targets.length; i++) {
          if (B.done) return;
          await impactTarget(actor, skill, targets[i], { quick: true });
          await waitSpeed(100);
        }
        if (B.done) return;
        Sound.hit(2);
      }
      castPoseBack(actor);
      await waitSpeed(140);
    } else {
      // 'cast' — AoE slam from range
      await castPose(actor);
      if (B.done) return;
      Sound.cast(); Sound.whoosh();
      await waitSpeed(90);
      screenShake(3);
      flashScreen();
      for (let i = 0; i < targets.length; i++) {
        if (B.done) return;
        const pt = unitPoint(targets[i]);
        fxBurst(pt.x, pt.y, elId, { count: 16, power: 1.25 });
        flashUnit(targets[i]);
        shakeUnit(targets[i], 8);
        await waitSpeed(80);
      }
      await hitStop(60);
      for (let i = 0; i < targets.length; i++) {
        if (B.done) return;
        await impactTarget(actor, skill, targets[i], { quick: true });
        await waitSpeed(100);
      }
      if (B.done) return;
      Sound.hit(2);
      castPoseBack(actor);
      await waitSpeed(140);
    }
  } else if (skill.type === 'heal') {
    await castPose(actor);
    if (B.done) return;
    Sound.heal();
    await waitSpeed(60);
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t || t.hp <= 0) continue;
      const amt = Math.round(effStat(actor, 'atk') * skill.power + t.maxHp * 0.05);
      const before = t.hp;
      t.hp = Math.min(t.maxHp, t.hp + amt);
      const pt = unitPoint(t);
      fxHealBurst(pt.x, pt.y);
      popFloat(t, '+' + fmt(t.hp - before), 'heal');
      updateUnitCard(t);
      await waitSpeed(90);
      if (B.done) return;
    }
    castPoseBack(actor);
    await waitSpeed(180);
  } else if (skill.type === 'buff') {
    await castPose(actor);
    if (B.done) return;
    Sound.buff();
    await waitSpeed(60);
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      if (!t || t.hp <= 0) continue;
      if (skill.effect) applyStatus(t, skill.effect);
      const pt = unitPoint(t);
      fxBuffBurst(pt.x, pt.y, !!(skill.effect && skill.effect.pct < 0));
      popFloat(t, statusLabel(skill.effect), 'buff' + (skill.effect.pct > 0 ? '' : ' down'));
      updateUnitCard(t);
      await waitSpeed(70);
      if (B.done) return;
    }
    castPoseBack(actor);
    await waitSpeed(180);
  }

  if (B.done) return;
  tickStatuses(actor);
  B.busy = false;
  B.actor = null;
  updateAllUnitCards();
  renderSkillBar();
  renderOrder();

  const enemiesLeft = aliveUnits('enemy').length;
  const playersLeft = aliveUnits('player').length;
  if (enemiesLeft === 0 || playersLeft === 0) finishBattle(enemiesLeft === 0 ? 'win' : 'lose');
}

function aiChoose(actor) {
  const md = MONSTERS[actor.id];
  const usableIds = md.skills.filter(function (id, i) { return i === 0 || !(actor.cds[id] > 0); });
  const usable = usableIds.map(function (id) { return SKILLS[id]; });
  const foes = aliveUnits(otherSide(actor.side));
  const allies = aliveUnits(actor.side);

  const heals = usable.filter(function (s) { return s.type === 'heal'; });
  if (heals.length && allies.some(function (a) { return a.hp / a.maxHp < 0.55; })) {
    let bestHeal = heals[0];
    for (let i = 0; i < heals.length; i++) {
      const h = heals[i];
      const low = allies.some(function (a) { return a.hp / a.maxHp < 0.4; });
      if (h.target === 'allAllies' && allies.filter(function (a) { return a.hp / a.maxHp < 0.75; }).length >= 2) bestHeal = h;
      else if (h.target === 'lowestAlly' && low) bestHeal = h;
    }
    return { skill: bestHeal, target: null };
  }
  const buffs = usable.filter(function (s) { return s.type === 'buff'; });
  for (let i = 0; i < buffs.length; i++) {
    const s = buffs[i];
    const has = allies.some(function (a) { return a.statuses.some(function (st) { return st.stat === s.effect.stat && st.pct > 0; }); });
    if (!has) return { skill: s, target: null };
  }
  const dmgSkills = usable.filter(function (s) { return s.type === 'damage'; });
  const score = function (s) {
    let m = s.target === 'allEnemies' ? Math.min(foes.length, 2.2) * 0.85 : 1;
    if (s.effect) m *= 1.12;
    return s.power * m;
  };
  dmgSkills.sort(function (a, b) { return score(b) - score(a); });
  const skill = dmgSkills[0] || SKILLS[md.skills[0]];
  if (skill.target === 'allEnemies') return { skill: skill, target: null };
  let best = foes[0], bestScore = -1e9;
  for (let i = 0; i < foes.length; i++) {
    const f = foes[i];
    const aff = affinityOf(skill.element || actor.element, f.element);
    const sc = aff * 100 - (f.hp / f.maxHp) * 35 - (f.def || 0) * 0.08;
    if (sc > bestScore) { bestScore = sc; best = f; }
  }
  return { skill: skill, target: best };
}

function aiAct(actor) {
  if (B.done || !actor) return;
  const pickSkill = aiChoose(actor);
  doSkill(actor, pickSkill.skill, pickSkill.target);
}

function finishBattle(result) {
  if (B.done) return;
  B.done = true; B.on = false; B.busy = false; B.waiting = false;
  if (B.raf) cancelAnimationFrame(B.raf);
  let rewards = null;
  if (result === 'win') {
    rewards = applyVictory(B.stage);
    saveState();
    Sound.win();
  } else {
    Sound.lose();
  }
  showResult(result, rewards);
}

function applyVictory(stage) {
  const firstClear = !(S.progress[stage.id] > 0);
  S.progress[stage.id] = (S.progress[stage.id] || 0) + 1;
  S.gold += stage.gold;
  S.stones += stage.stones || 0;

  const expResults = [];
  S.party.map(getInst).filter(Boolean).forEach(function (inst) {
    const before = inst.level;
    addExp(inst, stage.exp);
    expResults.push({ uid: inst.uid, id: inst.id, name: MONSTERS[inst.id].name, img: MONSTERS[inst.id].img, from: before, to: inst.level });
  });

  const captures = [];
  stage.enemies.forEach(function (e) {
    const md = MONSTERS[e.id];
    if (!S.dex[e.id]) S.dex[e.id] = { seen: 1, caught: false };
    let chance = CAPTURE_RATE[md.rarity] || 0.1;
    if (stage.boss) chance *= 0.6;
    if (stage.guaranteeFirstCapture && firstClear) chance = 1;
    const ok = Math.random() < chance;
    if (ok) {
      const inst = { uid: 'm' + (S.uidSeq++), id: e.id, level: Math.max(1, e.lv), exp: 0, caughtAt: Date.now() };
      S.collection.push(inst);
      S.dex[e.id].caught = true;
      if (S.party.length < PARTY_MAX) S.party.push(inst.uid);
      captures.push({ ok: true, id: e.id, name: md.name, img: md.img, level: inst.level });
    } else {
      captures.push({ ok: false, id: e.id, name: md.name, img: md.img, level: e.lv });
    }
  });

  return { firstClear: firstClear, gold: stage.gold, stones: stage.stones || 0, expEach: stage.exp, expResults: expResults, captures: captures };
}

function showResult(result, rw) {
  const root = qs('#modal-root');
  const st = B.stage;
  let html = '<div class="modal-back result-back' + (result === 'win' ? ' win' : ' lose') + '" id="result-modal">' +
    '<div class="result-card">' +
      '<div class="result-hero">' +
        '<span class="result-badge">' + (result === 'win' ? 'WIN' : 'LOSE') + '</span>' +
        '<h2>' + (result === 'win' ? '승리!' : '패배…') + '</h2>' +
        '<p>' + esc(st.chapterName) + ' · ' + esc(st.name) + '</p>' +
      '</div>';
  if (result === 'win') {
    html +=
      '<div class="result-block"><h3>보상</h3><div class="reward-line">' +
        '<span class="reward-chip gold">골드 +' + fmt(rw.gold) + '</span>' +
        '<span class="reward-chip exp">경험치 +' + fmt(rw.expEach) + '</span>' +
        (rw.stones ? '<span class="reward-chip stone">' + STONE_NAME + ' +' + rw.stones + '</span>' : '') +
      '</div></div>' +
      '<div class="result-block"><h3>경험치</h3><div class="exp-list">' +
        rw.expResults.map(function (e) {
          return '<div class="exp-row"><img src="' + e.img + '" alt=""><span class="exp-name">' + esc(e.name) + '</span>' +
            '<span class="exp-lv">Lv ' + e.from + (e.to > e.from ? ' <b class="up">→ ' + e.to + ' ▲</b>' : '') + '</span></div>';
        }).join('') +
      '</div></div>' +
      '<div class="result-block"><h3>포획</h3><div class="cap-list">' +
        rw.captures.map(function (c) {
          return '<div class="cap-row ' + (c.ok ? 'ok' : 'fail') + '"><img src="' + c.img + '" alt="">' +
            '<span class="cap-name">' + esc(c.name) + ' <small>Lv' + c.level + '</small></span>' +
            '<span class="cap-res">' + (c.ok ? '포획 성공!' : '도망갔다') + '</span></div>';
        }).join('') +
      '</div></div>';
  } else {
    html += '<div class="result-block"><p class="lose-msg">파티가 모두 쓰러졌어요.<br>몬스터를 키우거나 파티를 다시 짜서 도전해 보세요.</p></div>';
  }
  html +=
      '<div class="result-actions">' +
        '<button class="btn primary" id="result-again">' + (result === 'win' ? '한 번 더' : '다시 도전') + '</button>' +
        '<button class="btn ghost" id="result-close">돌아가기</button>' +
      '</div>' +
    '</div>' +
  '</div>';
  root.innerHTML = html;
  qs('#result-again').addEventListener('click', function () {
    root.innerHTML = '';
    startBattle(st.id);
  });
  qs('#result-close').addEventListener('click', function () {
    root.innerHTML = '';
    closeBattle();
    UI.view = 'stage';
    UI.stageId = st.id;
    render();
    window.scrollTo(0, 0);
  });
}

function askQuitBattle() {
  if (!B.on || B.done) return;
  openModal(
    '<div class="confirm">' +
      '<h3>전투를 나갈까요?</h3>' +
      '<p>지금까지의 전투 기록은 사라져요.</p>' +
      '<div class="confirm-actions">' +
        '<button class="btn ghost" id="quit-no">계속하기</button>' +
        '<button class="btn danger" id="quit-yes">나가기</button>' +
      '</div>' +
    '</div>',
    function (root) {
      qs('#quit-no', root).addEventListener('click', closeModal);
      qs('#quit-yes', root).addEventListener('click', function () {
        closeModal();
        const stId = B.stage ? B.stage.id : UI.stageId;
        closeBattle();
        UI.view = 'stage';
        UI.stageId = stId;
        render();
      });
    }
  );
}

/* ============================================================
   GLOBAL EVENTS
   ============================================================ */
function onActionClick(ev) {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action !== 'mute-toggle') Sound.tap();
  switch (action) {
    case 'tab':
      switchTab(el.dataset.tab);
      break;
    case 'pick-starter':
      pickedStarter = el.dataset.id;
      render();
      break;
    case 'start-game':
      if (pickedStarter) startGame(pickedStarter);
      break;
    case 'mute-toggle':
      toggleMute();
      break;
    case 'open-stage':
      UI.stageId = el.dataset.stage;
      UI.view = 'stage';
      render();
      window.scrollTo(0, 0);
      break;
    case 'open-monster':
      UI.uid = el.dataset.uid;
      UI.view = 'monster';
      render();
      window.scrollTo(0, 0);
      break;
    case 'evolve-open':
      UI.uid = el.dataset.uid;
      UI.view = 'evolve';
      render();
      window.scrollTo(0, 0);
      break;
    case 'evolve-go':
      doEvolve(el.dataset.uid, el.dataset.to);
      break;
    case 'toggle-party':
      toggleParty(el.dataset.uid);
      render();
      break;
    case 'start-battle':
      startBattle(el.dataset.stage);
      break;
    case 'summon-normal':
      doSummon('normal', 'gold');
      break;
    case 'summon-special':
      doSummon('special', 'stones');
      break;
    case 'summon-special-gold':
      doSummon('special', 'gold');
      break;
    case 'reset-save':
      askReset();
      break;
    case 'reset-confirm':
      doReset();
      break;
    case 'close-modal':
      closeModal();
      break;
    default:
      break;
  }
}

let resizeTimer = 0;
function onResize() {
  if (!B.on) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(function () { if (B.on) initFx(); }, 120);
}

function init() {
  document.addEventListener('click', onActionClick);
  document.addEventListener('pointerdown', function () { Sound.unlock(); }, { passive: true });
  window.addEventListener('resize', onResize);
  S = loadState();
  if (S) {
    UI.view = 'home';
  } else {
    UI.view = 'onboarding';
  }
  render();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* offline cache unavailable */ });
    });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
