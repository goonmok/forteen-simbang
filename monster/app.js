'use strict';

/* ============================================================
   PC Masters — single player prototype
   localStorage save only (no server, no sync)
   ============================================================ */

/* ---------------- helpers ---------------- */
function qs(sel, root) { return (root || document).querySelector(sel); }
function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function fmt(n) { return Number(n || 0).toLocaleString('ko-KR'); }
function clampInt(v, lo, hi) { v = Math.round(Number(v) || 0); return Math.max(lo, Math.min(hi, v)); }
function randInt(n) { return Math.floor(Math.random() * n); }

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
    gold: 0,
    stones: 0,
    starter: null,
    uidSeq: 1,
    collection: [],
    party: [],
    progress: {},
    dex: {},
    settings: { auto: false, speed: 1 }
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
  ns.settings = Object.assign({ auto: false, speed: 1 }, st.settings || {});
  ns.gold = Math.max(0, Number(st.gold) || 0);
  ns.stones = Math.max(0, Number(st.stones) || 0);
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
  const el = ELEMENTS[sk.element];
  const kind = sk.type === 'heal' ? '회복' : sk.type === 'buff' ? '강화' : (sk.target === 'allEnemies' ? '전체 공격' : '단일 공격');
  const cdTxt = isBasic ? '기본 공격' : (sk.cd ? '쿨타임 ' + sk.cd + '턴' : '쿨타임 없음');
  return '<div class="skill-row">' +
    '<div class="skill-top"><span class="skill-name">' + esc(sk.name) + '</span>' + elemTag(sk.element) +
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
  { id: 'collection', label: '몬스터', icon: 'M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8Zm-3.2 6.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm6.4 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6ZM8.6 14.7c.9.9 2.1 1.3 3.4 1.3s2.5-.4 3.4-1.3' },
  { id: 'dex', label: '도감', icon: 'M5 4.2h10a2.4 2.4 0 0 1 2.4 2.4v13.2H7.4A2.4 2.4 0 0 1 5 17.4zM7.4 16.4h10M5 16.4a1 1 0 0 1 1-1h11.4' }
];

function currentTab() {
  if (UI.view === 'adventure' || UI.view === 'stage') return 'adventure';
  if (UI.view === 'collection' || UI.view === 'monster' || UI.view === 'evolve') return 'collection';
  if (UI.view === 'dex') return 'dex';
  return 'home';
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
  const ids = ['dino', 'mech', 'angel'];
  const cards = ids.map(function (id) {
    const m = MONSTERS[id];
    const sel = pickedStarter === id;
    const skills = m.skills.slice(1).map(function (sid) { return SKILLS[sid].name; }).join(' · ');
    return '<button class="starter-card' + (sel ? ' selected' : '') + '" data-action="pick-starter" data-id="' + id + '">' +
      '<span class="starter-art"><img src="' + m.img + '" alt=""></span>' +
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
  return '<section class="page home" id="home-view">' +
    '<div class="hero">' +
      '<div class="hero-kicker">PC 마스터즈</div>' +
      '<h1 class="hero-title">오늘은 누구와 싸울까?</h1>' +
      '<p class="hero-sub">보유 몬스터 ' + S.collection.length + '마리 · 클리어 ' + done + ' / ' + total + '</p>' +
    '</div>' +
    '<div class="card party-card">' +
      '<div class="card-head"><h2>내 파티</h2><span class="muted">' + S.party.length + ' / ' + PARTY_MAX + '</span></div>' +
      '<div class="party-row">' + slots + '</div>' +
    '</div>' +
    nextHtml +
    '<button class="btn primary big full" data-action="tab" data-tab="adventure">모험 떠나기</button>' +
    '<div class="quick-grid">' +
      '<button class="quick-card" data-action="tab" data-tab="collection"><b>몬스터</b><span>육성 · 진화</span></button>' +
      '<button class="quick-card" data-action="tab" data-tab="dex"><b>도감</b><span>모은 몬스터</span></button>' +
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
    html += '<div class="chapter' + (unlocked ? '' : ' locked') + '" data-chapter="' + ch.id + '">' +
      '<div class="chapter-head">' +
        '<span class="elem-badge" style="background:' + el.soft + ';color:' + el.color + '">' + el.name + '</span>' +
        '<div class="chapter-title"><b>' + ch.no + '장 · ' + esc(ch.name) + '</b><span>' + esc(ch.desc) + '</span></div>' +
        '<span class="chapter-prog">' + cleared + '/' + ch.stages.length + '</span>' +
      '</div>';
    if (!unlocked) {
      html += '<div class="chapter-lock">이전 장의 마지막 스테이지를 클리어하면 열려요</div>';
    } else {
      html += '<div class="stage-list">';
      ch.stages.forEach(function (st, i) {
        const done = S.progress[st.id] > 0;
        const open = isStageUnlocked(ch, i);
        const foes = st.enemies.map(function (e) { return '<img src="' + MONSTERS[e.id].img + '" alt="">'; }).join('');
        html += '<button class="stage-row' + (done ? ' done' : '') + (open ? '' : ' locked') + '" ' +
          (open ? 'data-action="open-stage" data-stage="' + st.id + '"' : 'disabled') + '>' +
          '<span class="stage-mark">' + (done ? '✓' : (open ? (st.boss ? '★' : '›') : '🔒')) + '</span>' +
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
    return '<div class="foe-card">' +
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
    '<div class="card">' +
      '<div class="card-head"><h2>출현 몬스터</h2><span class="muted">' + st.enemies.length + '대' + (st.enemies.length === 1 ? '' : '') + ' · 랜덤 조우</span></div>' +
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
    return '<button class="mon-card" data-action="open-monster" data-uid="' + inst.uid + '">' +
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
  const rar = RARITIES[md.rarity];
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
    '<div class="md-hero">' +
      '<div class="md-art"><img src="' + md.img + '" alt=""></div>' +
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
    '<button class="btn primary full" id="evolve-open-btn" data-action="evolve-open" data-uid="' + inst.uid + '">진화 화면 보기</button>';
}

function viewEvolve() {
  const inst = getInst(UI.uid);
  if (!inst) { UI.view = 'collection'; return viewCollection(); }
  const md = MONSTERS[inst.id];
  const cur = statsAt(inst.id, inst.level);
  let branches = '';
  if (!md.evo || !md.evo.length) {
    branches = '<p class="muted">진화 루트가 없어요.</p>';
  } else {
    branches = md.evo.map(function (opt) {
      const t = MONSTERS[opt.to];
      const ready = t && t.ready;
      const okLv = inst.level >= opt.lv, okG = S.gold >= opt.gold, okS = S.stones >= opt.stones;
      const can = ready && okLv && okG && okS;
      const reqs = '<div class="branch-reqs">' + reqItem('Lv ' + opt.lv + ' 이상', okLv) + reqItem(fmt(opt.gold) + ' 골드', okG) + reqItem(opt.stones + ' ' + STONE_NAME, okS) + '</div>';
      if (!ready) {
        return '<div class="branch-card locked" data-to="' + opt.to + '">' +
          '<div class="branch-art placeholder"><span class="silhouette-q">?</span></div>' +
          '<div class="branch-name">??? <small>(준비 중)</small></div>' +
          '<div class="branch-role">' + esc(opt.role) + ' · ' + EVO_STAGES.perfect.name + ' · ' + ELEMENTS[t ? t.element : md.element].name + '</div>' +
          '<p class="branch-desc">완전체 아트가 아직 준비 중이에요. 그림이 추가되면 여기에 바로 나타나요.</p>' +
          reqs +
          '<button class="btn ghost full" disabled>준비 중</button>' +
        '</div>';
      }
      const nxt = statsAt(opt.to, inst.level);
      const statLine = function (label, key) {
        const d = nxt[key] - cur[key];
        const diff = d > 0 ? '<b class="up">+' + d + '</b>' : (d < 0 ? '<b class="down">' + d + '</b>' : '<b class="same">±0</b>');
        return '<div class="stat-diff"><span>' + label + '</span><b>' + nxt[key] + '</b>' + diff + '</div>';
      };
      return '<div class="branch-card' + (can ? ' ready' : '') + '" data-to="' + opt.to + '">' +
        '<div class="branch-art"><img src="' + t.img + '" alt=""></div>' +
        '<div class="branch-name">' + esc(t.name) + '</div>' +
        '<div class="branch-role">' + esc(opt.role) + ' · ' + EVO_STAGES[t.stage].name + ' · ' + ELEMENTS[t.element].name + '</div>' +
        '<p class="branch-desc">' + esc(t.blurb) + '</p>' +
        '<div class="branch-stats">' + statLine('체력', 'hp') + statLine('공격', 'atk') + statLine('방어', 'def') + statLine('속도', 'spd') + '</div>' +
        '<div class="branch-skills"><b>새 스킬</b> ' + t.skills.slice(1).map(function (sid) { return esc(SKILLS[sid].name); }).join(', ') + (t.passive ? ' · 패시브 ' + esc(t.passive.name) : '') + '</div>' +
        reqs +
        '<button class="btn ' + (can ? 'primary' : 'ghost') + ' full evolve-go" data-action="evolve-go" data-uid="' + inst.uid + '" data-to="' + opt.to + '"' + (can ? '' : ' disabled') + '>' + (can ? '이 갈래로 진화' : '조건을 채워 주세요') + '</button>' +
      '</div>';
    }).join('');
  }
  return '<section class="page evolve-view" data-uid="' + inst.uid + '">' +
    '<button class="back-btn" data-action="open-monster" data-uid="' + inst.uid + '">‹ ' + esc(md.name) + '</button>' +
    '<div class="page-head"><h1>진화</h1><p class="sub">' + esc(md.name) + ' (Lv ' + inst.level + ')의 진화 갈래를 골라요</p></div>' +
    '<div class="branch-grid">' + branches + '</div>' +
  '</section>';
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
  openModal(
    '<div class="evolve-celebrate">' +
      '<div class="celebrate-kicker">진화 성공!</div>' +
      '<div class="celebrate-img"><img src="' + target.img + '" alt=""></div>' +
      '<div class="celebrate-name"><small>' + esc(oldName) + '</small> → <b>' + esc(target.name) + '</b></div>' +
      '<p class="celebrate-role">' + esc(opt.role) + ' · ' + esc(EVO_STAGES[target.stage].name) + '</p>' +
      '<button class="btn primary full" data-action="close-modal">확인</button>' +
    '</div>'
  );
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
    return '<div class="dex-card ' + state + '">' +
      '<div class="dex-img">' + (showName ? '<img src="' + md.img + '" alt="">' : '<span class="dex-q">?</span>') + '</div>' +
      '<div class="dex-name">' + (showName ? esc(md.name) : '???') + '</div>' +
      '<div class="dex-sub">' + (d.caught ? elemTag(md.element) : (d.seen ? '<span class="muted">목격</span>' : '<span class="muted">미발견</span>')) + '</div>' +
    '</div>';
  }).join('');
  const slots = MONSTER_ORDER.filter(function (id) { return !MONSTERS[id].ready; }).map(function (id) {
    const md = MONSTERS[id];
    return '<div class="dex-card locked"><div class="dex-img"><span class="silhouette-q">?</span></div><div class="dex-name">???</div>' +
      '<div class="dex-sub"><span class="muted">' + EVO_STAGES.perfect.name + ' · 준비 중</span></div></div>';
  }).join('');
  return '<section class="page dex" id="dex-view">' +
    '<div class="page-head"><h1>도감</h1><p class="sub" id="dex-count">' + caughtCount + ' / ' + ready.length + ' 포획</p></div>' +
    '<div class="dex-grid">' + cards + '</div>' +
    '<h2 class="section-title">완전체 <small>준비 중</small></h2>' +
    '<div class="dex-grid locked-grid">' + slots + '</div>' +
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
   BATTLE ENGINE (ATB, Summoners-War style)
   ============================================================ */
const B = {
  on: false, done: false, busy: false, waiting: false,
  units: [], stage: null, actor: null, pendingSkill: null,
  auto: false, speed: 1, raf: 0, last: 0
};

function otherSide(side) { return side === 'player' ? 'enemy' : 'player'; }
function aliveUnits(side) { return B.units.filter(function (u) { return u.side === side && u.hp > 0; }); }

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
    maxHp: hp, hp: hp, atk: atk, def: def, spd: st.spd,
    gauge: 0, cds: {}, statuses: [], passiveMod: { atk: 0, def: 0 }, el: null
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

function calcDamage(att, def, skill, aff) {
  const atk = effStat(att, 'atk');
  const dfn = effStat(def, 'def');
  const rnd = 0.92 + Math.random() * 0.16;
  const dmg = atk * skill.power * (100 / (100 + dfn)) * aff * rnd;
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
  B.auto = !!S.settings.auto;
  B.speed = S.settings.speed === 2 ? 2 : 1;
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
  B.on = false; B.done = true; B.busy = false; B.waiting = false;
  if (B.raf) cancelAnimationFrame(B.raf);
  B.units = []; B.actor = null; B.pendingSkill = null;
  qs('#battle-root').innerHTML = '';
}

function unitCardHTML(u) {
  const el = ELEMENTS[u.element];
  return '<div class="unit side-' + u.side + '" data-key="' + u.key + '">' +
    '<div class="atb"><i class="atb-fill"></i></div>' +
    '<div class="unit-sprite"><img src="' + u.img + '" alt="" draggable="false"></div>' +
    '<div class="unit-meta">' +
      '<div class="unit-line"><span class="unit-name">' + esc(u.name) + '</span><span class="unit-lv">Lv' + u.level + '</span></div>' +
      '<div class="hpbar"><i class="hp-fill"></i><span class="hp-text"></span></div>' +
      '<div class="unit-status"></div>' +
    '</div>' +
    '<span class="unit-elem" style="background:' + el.soft + ';color:' + el.color + '">' + el.name + '</span>' +
  '</div>';
}

function renderBattle() {
  const root = qs('#battle-root');
  const st = B.stage;
  const enemies = B.units.filter(function (u) { return u.side === 'enemy'; });
  const players = B.units.filter(function (u) { return u.side === 'player'; });
  root.innerHTML =
    '<div class="battle" id="battle">' +
      '<div class="bt-top">' +
        '<button class="bt-exit" id="bt-exit">나가기</button>' +
        '<div class="bt-title"><b>' + esc(st.chapterName) + '</b><span>' + esc(st.name) + (st.boss ? ' · BOSS' : '') + '</span></div>' +
        '<div class="bt-toggles">' +
          '<button class="bt-toggle" id="bt-auto">자동 ' + (B.auto ? 'ON' : 'OFF') + '</button>' +
          '<button class="bt-toggle" id="bt-speed">x' + B.speed + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="bt-order" id="bt-order"></div>' +
      '<div class="bt-field" id="bt-field">' +
        '<div class="bt-vs" aria-hidden="true">VS</div>' +
        '<div class="bt-team enemy" id="bt-enemy">' + enemies.map(unitCardHTML).join('') + '</div>' +
        '<div class="bt-banner" id="bt-banner"><span id="bt-banner-text"></span></div>' +
        '<div class="bt-team player" id="bt-player">' + players.map(unitCardHTML).join('') + '</div>' +
        '<div class="bt-floats" id="bt-floats"></div>' +
      '</div>' +
      '<div class="bt-bottom">' +
        '<div class="bt-actor"><span class="bt-prompt" id="bt-prompt"></span></div>' +
        '<div class="bt-skills" id="bt-skills"></div>' +
      '</div>' +
    '</div>';

  B.units.forEach(function (u) {
    const el = qs('.unit[data-key="' + u.key + '"]', root);
    u.el = {
      root: el,
      hpFill: qs('.hp-fill', el),
      hpText: qs('.hp-text', el),
      atbFill: qs('.atb-fill', el),
      status: qs('.unit-status', el)
    };
  });

  qs('#bt-exit', root).addEventListener('click', askQuitBattle);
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
    B.speed = B.speed === 1 ? 2 : 1;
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
      doSkill(B.actor, sk, u);
    }
  });
  updateAllUnitCards();
  renderSkillBar();
  renderOrder();
}

function updateUnitCard(u) {
  if (!u.el) return;
  const max = u.maxHp;
  const pct = Math.max(0, u.hp / max) * 100;
  u.el.hpFill.style.width = pct + '%';
  u.el.hpText.textContent = Math.max(0, Math.round(u.hp)) + '/' + max;
  u.el.hpFill.classList.toggle('low', u.hp / max < 0.3);
  u.el.root.classList.toggle('is-dead', u.hp <= 0);
  u.el.root.classList.toggle('is-active', B.actor === u);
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

function updateHpOnly() { B.units.forEach(updateUnitCard); }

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

let bannerTimer = 0;
function showBanner(text, side) {
  const el = qs('#bt-banner');
  const t = qs('#bt-banner-text');
  if (!el || !t) return;
  t.textContent = text;
  el.className = 'bt-banner show ' + (side || '');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { el.className = 'bt-banner ' + (side || ''); }, 1100);
}

function popFloat(unit, text, cls) {
  const layer = qs('#bt-floats');
  const field = qs('#bt-field');
  if (!layer || !field || !unit.el) return;
  const fr = field.getBoundingClientRect();
  const r = unit.el.root.getBoundingClientRect();
  const span = document.createElement('span');
  span.className = 'float ' + (cls || '');
  span.textContent = text;
  span.style.left = (r.left - fr.left + r.width / 2 + (randInt(31) - 15)) + 'px';
  span.style.top = (r.top - fr.top + r.height * 0.32 + (randInt(15) - 7)) + 'px';
  layer.appendChild(span);
  setTimeout(function () { if (span.parentNode) span.parentNode.removeChild(span); }, 950);
}

function battleLoop(ts) {
  if (!B.on) return;
  const dt = Math.min(0.05, (ts - B.last) / 1000);
  B.last = ts;
  if (!B.busy && !B.waiting && !B.done) {
    const step = dt * B.speed * 8.5;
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
  showBanner(u.name + '의 차례', u.side);
  if (u.side === 'player' && !B.auto) {
    B.waiting = true; B.busy = false;
    renderSkillBar();
    return;
  }
  renderSkillBar();
  await sleep(320 / B.speed);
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
  const md = MONSTERS[actor.id];
  prompt.textContent = B.pendingSkill ? '대상을 선택하세요' : actor.name + '의 차례! 스킬을 고르세요';
  box.innerHTML = md.skills.map(function (id, idx) {
    const sk = SKILLS[id];
    const cd = actor.cds[id] || 0;
    const el = ELEMENTS[sk.element || actor.element];
    const kind = idx === 0 ? '기본' : (sk.type === 'heal' ? '회복' : sk.type === 'buff' ? '강화' : (sk.target === 'allEnemies' ? '전체' : '단일'));
    const dis = cd > 0;
    const sub = dis ? ('쿨타임 ' + cd + '턴') : (sk.type === 'damage' ? ('위력 ' + sk.power) : (sk.type === 'heal' ? '아군 회복' : '아군 강화'));
    return '<button class="skill-btn' + (dis ? ' disabled' : '') + (B.pendingSkill && B.pendingSkill.id === id ? ' armed' : '') + '" data-skill="' + id + '"' + (dis ? ' disabled' : '') + ' style="--ec:' + el.color + '">' +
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

async function doSkill(actor, skill, target) {
  if (B.done || !actor) return;
  B.waiting = false; B.busy = true; B.pendingSkill = null;
  renderSkillBar(); updateAllUnitCards();
  if (skill.cd > 0) actor.cds[skill.id] = skill.cd;
  showBanner(actor.name + ' — ' + skill.name + '!', actor.side);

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

  if (actor.el) actor.el.root.classList.add('is-casting');
  await sleep(170 / B.speed);
  if (B.done) return;
  for (let i = 0; i < targets.length; i++) {
    if (B.done) return;
    const t = targets[i];
    if (!t || t.hp <= 0) continue;
    applySkillTo(actor, skill, t);
    await sleep((targets.length > 1 ? 140 : 250) / B.speed);
  }
  if (B.done) return;
  if (actor.el) actor.el.root.classList.remove('is-casting');
  await sleep(160 / B.speed);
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

function applySkillTo(actor, skill, target) {
  if (skill.type === 'damage') {
    const aff = affinityOf(skill.element || actor.element, target.element);
    const dmg = calcDamage(actor, target, skill, aff);
    target.hp = Math.max(0, target.hp - dmg);
    popFloat(target, '-' + dmg, aff > 1 ? 'dmg strong' : 'dmg');
    if (aff > 1) popFloat(target, '유리!', 'aff');
    if (skill.effect && target.hp > 0) applyStatus(target, skill.effect);
    if (target.el) {
      target.el.root.classList.remove('is-hit');
      void target.el.root.offsetWidth;
      target.el.root.classList.add('is-hit');
    }
    if (target.hp <= 0) popFloat(target, '쓰러짐', 'down');
  } else if (skill.type === 'heal') {
    const amt = Math.round(effStat(actor, 'atk') * skill.power + target.maxHp * 0.05);
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amt);
    popFloat(target, '+' + (target.hp - before), 'heal');
  } else if (skill.type === 'buff') {
    if (skill.effect) applyStatus(target, skill.effect);
    popFloat(target, statusLabel(skill.effect), 'buff');
  }
  updateUnitCard(target);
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
  const pick = aiChoose(actor);
  doSkill(actor, pick.skill, pick.target);
}

function finishBattle(result) {
  if (B.done) return;
  B.done = true; B.on = false; B.busy = false; B.waiting = false;
  if (B.raf) cancelAnimationFrame(B.raf);
  let rewards = null;
  if (result === 'win') {
    rewards = applyVictory(B.stage);
    saveState();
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
        closeBattle();
        UI.view = 'stage';
        UI.stageId = B.stage ? B.stage.id : UI.stageId;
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

function init() {
  document.addEventListener('click', onActionClick);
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
