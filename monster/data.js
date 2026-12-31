'use strict';

/* ============================================================
   PC Masters — game data (monsters / skills / stages)
   Add a monster: add an entry to MONSTERS + drop its image in img/
   ============================================================ */

const ELEMENTS = {
  fire:  { id: 'fire',  name: '불',   color: '#E8432B', soft: '#FFE7E1', rare: false },
  water: { id: 'water', name: '물',   color: '#2477E0', soft: '#E3F0FF', rare: false },
  earth: { id: 'earth', name: '땅',   color: '#238C46', soft: '#DFF4E4', rare: false },
  light: { id: 'light', name: '빛',   color: '#B67A00', soft: '#FFF3CE', rare: true },
  dark:  { id: 'dark',  name: '어둠', color: '#6138E8', soft: '#ECE6FF', rare: true }
};

/* attacker element -> defender element : damage multiplier */
const AFFINITY = {
  fire:  { earth: 1.5 },
  earth: { water: 1.5 },
  water: { fire: 1.5 },
  light: { dark: 1.5 },
  dark:  { light: 1.5 }
};

const RARITIES = {
  common: { id: 'common', name: '커먼', color: '#667085', soft: '#EEF0F4', skills: 2, branches: 1 },
  rare:   { id: 'rare',   name: '레어', color: '#2477E0', soft: '#E3F0FF', skills: 3, branches: 2 },
  epic:   { id: 'epic',   name: '에픽', color: '#7A2BD0', soft: '#F1E5FF', skills: 3, branches: 2, passive: true },
  legend: { id: 'legend', name: '레전드', color: '#B67A00', soft: '#FFF1C2', skills: 4, branches: 3, passive: true, ultimate: true }
};

const EVO_STAGES = {
  baby:    { id: 'baby',    name: '아기',   order: 0 },
  child:   { id: 'child',   name: '성장기', order: 1 },
  mature:  { id: 'mature',  name: '성숙기', order: 2 },
  perfect: { id: 'perfect', name: '완전체', order: 3 }
};

const CAPTURE_RATE = { common: 0.55, rare: 0.30, epic: 0.12, legend: 0.02 };
const LEVEL_CAP = 20;
const PARTY_MAX = 3;
const STONE_NAME = '진화의 돌';

/* Each monster's skill list: skills[0] is the basic attack (no cooldown),
   the rest are active skills. Skill counts per rarity are in RARITIES. */

const SKILLS = {

  /* dino (common, earth, child) */
  dino_basic:   { id: 'dino_basic',   name: '잎날 할퀴기', element: 'earth', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '잎처럼 날카로운 발톱으로 적 하나를 할퀸다.' },
  dino_s1:      { id: 'dino_s1',      name: '가시덩굴',   element: 'earth', type: 'damage', target: 'single',     power: 1.45, cd: 2, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '가시덩굴로 적 하나를 묶어 공격하고, 방어력을 20% 낮춘다 (2턴).' },
  dino_s2:      { id: 'dino_s2',      name: '잎사귀 폭풍', element: 'earth', type: 'damage', target: 'allEnemies', power: 0.78, cd: 3, desc: '잎사귀 칼날이 적 전체를 휩쓴다.' },

  /* mech (rare, water, child) */
  mech_basic:   { id: 'mech_basic',   name: '톱니 펀치',   element: 'water', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '강철 주먹으로 적 하나를 내리친다.' },
  mech_s1:      { id: 'mech_s1',      name: '증기 캐논',   element: 'water', type: 'damage', target: 'single',     power: 1.50, cd: 2, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '뜨거운 증기를 뿜어 공격하고 적의 방어력을 20% 낮춘다 (2턴).' },
  mech_s2:      { id: 'mech_s2',      name: '회전 톱니',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.82, cd: 3, desc: '몸을 돌리며 톱니로 적 전체를 벤다.' },
  mech_s3:      { id: 'mech_s3',      name: '강철 방벽',   element: 'water', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.25, turns: 2 }, desc: '아군 전체의 방어력을 25% 올린다 (2턴).' },

  /* angel (epic, light, child) */
  angel_basic:  { id: 'angel_basic',  name: '빛의 지팡이', element: 'light', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '빛이 감긴 지팡이로 적 하나를 친다.' },
  angel_s1:     { id: 'angel_s1',     name: '섬광 베기',   element: 'light', type: 'damage', target: 'single',     power: 1.60, cd: 2, desc: '눈부신 섬광을 담아 적 하나를 벤다.' },
  angel_s2:     { id: 'angel_s2',     name: '치유의 빛',   element: 'light', type: 'heal',   target: 'lowestAlly', power: 1.90, cd: 2, desc: '체력이 가장 낮은 아군 하나를 회복시킨다.' },
  angel_s3:     { id: 'angel_s3',     name: '성광 폭발',   element: 'light', type: 'damage', target: 'allEnemies', power: 0.85, cd: 4, desc: '성스러운 빛이 터져 적 전체를 공격한다.' },

  /* dino_A (common, earth, mature) */
  dinoA_basic:  { id: 'dinoA_basic',  name: '풍검 베기',   element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '바람을 두른 검으로 적 하나를 벤다.' },
  dinoA_s1:     { id: 'dinoA_s1',     name: '검풍 일섬',   element: 'earth', type: 'damage', target: 'single',     power: 1.85, cd: 2, desc: '한 번의 검풍으로 적 하나를 깊게 베어낸다.' },
  dinoA_s2:     { id: 'dinoA_s2',     name: '칼날 폭풍',   element: 'earth', type: 'damage', target: 'allEnemies', power: 0.90, cd: 3, desc: '휘몰아치는 칼날 바람이 적 전체를 덮친다.' },

  /* dino_B (common, earth, mature) */
  dinoB_basic:  { id: 'dinoB_basic',  name: '갑옷 박치기', element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '나무 갑옷을 두른 머리로 적 하나를 들이받는다.' },
  dinoB_s1:     { id: 'dinoB_s1',     name: '대지 방벽',   element: 'earth', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.35, turns: 2 }, desc: '아군 전체의 방어력을 35% 올린다 (2턴).' },
  dinoB_s2:     { id: 'dinoB_s2',     name: '덩굴 채찍',   element: 'earth', type: 'damage', target: 'single',     power: 1.45, cd: 2, effect: { stat: 'def', pct: -0.15, turns: 2 }, desc: '덩굴 채찍으로 적 하나를 때리고 방어력을 15% 낮춘다 (2턴).' },

  /* mech_A (rare, water, mature) */
  mechA_basic:  { id: 'mechA_basic',  name: '포격 주먹',   element: 'water', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '화력이 실린 주먹으로 적 하나를 친다.' },
  mechA_s1:     { id: 'mechA_s1',     name: '융단 포격',   element: 'water', type: 'damage', target: 'single',     power: 1.70, cd: 2, desc: '포문을 몰아 쏘아 적 하나를 집중 포격한다.' },
  mechA_s2:     { id: 'mechA_s2',     name: '포화 세례',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, desc: '쏟아지는 포탄이 적 전체를 때린다.' },
  mechA_s3:     { id: 'mechA_s3',     name: '조준 사격',   element: 'water', type: 'damage', target: 'single',     power: 1.30, cd: 2, effect: { stat: 'atk', pct: -0.15, turns: 2 }, desc: '급소를 노려 공격하고 적의 공격력을 15% 낮춘다 (2턴).' },

  /* mech_B (rare, water, mature) */
  mechB_basic:  { id: 'mechB_basic',  name: '강철 방패격', element: 'water', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '거대한 방패로 적 하나를 밀쳐낸다.' },
  mechB_s1:     { id: 'mechB_s1',     name: '철벽 방패',   element: 'water', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.35, turns: 2 }, desc: '아군 전체의 방어력을 35% 올린다 (2턴).' },
  mechB_s2:     { id: 'mechB_s2',     name: '충격 방패격', element: 'water', type: 'damage', target: 'single',     power: 1.40, cd: 2, effect: { stat: 'atk', pct: -0.20, turns: 2 }, desc: '방패로 찍어 누르며 적의 공격력을 20% 낮춘다 (2턴).' },
  mechB_s3:     { id: 'mechB_s3',     name: '냉각 분사',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.80, cd: 3, effect: { stat: 'atk', pct: -0.10, turns: 1 }, desc: '차가운 물을 뿌려 적 전체를 공격하고 공격력을 10% 낮춘다 (1턴).' },

  /* angel_A (epic, light, mature) */
  angelA_basic: { id: 'angelA_basic', name: '광검 베기',   element: 'light', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '빛의 검으로 적 하나를 벤다.' },
  angelA_s1:    { id: 'angelA_s1',    name: '섬광 일격',   element: 'light', type: 'damage', target: 'single',     power: 1.80, cd: 2, desc: '번쩍이는 검광으로 적 하나를 내리친다.' },
  angelA_s2:    { id: 'angelA_s2',    name: '광속 베기',   element: 'light', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, desc: '빛의 속도로 지나가며 적 전체를 벤다.' },
  angelA_s3:    { id: 'angelA_s3',    name: '성검 해방',   element: 'light', type: 'damage', target: 'single',     power: 2.40, cd: 4, desc: '성검의 힘을 모두 풀어 적 하나에게 강력한 일격을 가한다.' },

  /* angel_B (epic, light, mature) */
  angelB_basic: { id: 'angelB_basic', name: '치유의 지팡이', element: 'light', type: 'damage', target: 'single',   power: 1.05, cd: 0, desc: '지팡이로 적 하나를 툭 친다.' },
  angelB_s1:    { id: 'angelB_s1',    name: '치유의 성가', element: 'light', type: 'heal',   target: 'allAllies',  power: 0.90, cd: 3, desc: '성가를 불러 아군 전체를 회복시킨다.' },
  angelB_s2:    { id: 'angelB_s2',    name: '빛의 흐름',   element: 'light', type: 'heal',   target: 'lowestAlly', power: 2.20, cd: 2, desc: '체력이 가장 낮은 아군 하나를 크게 회복시킨다.' },
  angelB_s3:    { id: 'angelB_s3',    name: '정화의 빛',   element: 'light', type: 'damage', target: 'single',     power: 1.35, cd: 2, desc: '정화의 빛으로 적 하나를 내리친다.' }
};

const MONSTERS = {
  /* starters (child stage) */
  dino: {
    id: 'dino', name: '잎새수룡', element: 'earth', rarity: 'common', stage: 'child', role: '균형형',
    img: 'img/dino.png', ready: true,
    stats: { hp: 250, atk: 50, def: 30, spd: 100 },
    skills: ['dino_basic', 'dino_s1', 'dino_s2'],
    passive: null,
    blurb: '머리에 돋은 잎새와 단단한 발톱의 도마뱀 몬스터. 검을 쓰는 길과 갑옷을 두르는 길로 나뉘어 자란다.',
    evo: [
      { to: 'dino_A', role: '공격형', lv: 8, gold: 150, stones: 2 },
      { to: 'dino_B', role: '수호형', lv: 8, gold: 150, stones: 2 }
    ]
  },
  mech: {
    id: 'mech', name: '톱니그라', element: 'water', rarity: 'rare', stage: 'child', role: '균형형',
    img: 'img/mech.png', ready: true,
    stats: { hp: 280, atk: 46, def: 38, spd: 90 },
    skills: ['mech_basic', 'mech_s1', 'mech_s2', 'mech_s3'],
    passive: null,
    blurb: '몸의 절반이 톱니와 강철로 된 기계 곰. 포격에 눈을 뜨는 길과 철벽에 눈을 뜨는 길로 갈라진다.',
    evo: [
      { to: 'mech_A', role: '공격형', lv: 8, gold: 150, stones: 2 },
      { to: 'mech_B', role: '수호형', lv: 8, gold: 150, stones: 2 }
    ]
  },
  angel: {
    id: 'angel', name: '성광천사', element: 'light', rarity: 'epic', stage: 'child', role: '지원형',
    img: 'img/angel.png', ready: true,
    stats: { hp: 240, atk: 44, def: 28, spd: 108 },
    skills: ['angel_basic', 'angel_s1', 'angel_s2', 'angel_s3'],
    passive: { name: '천사의 가호', desc: '아군 전체의 방어력이 12% 올라간다.', stat: 'def', pct: 0.12, scope: 'team' },
    blurb: '머리 위에 빛의 고리를 띤 아기 천사. 빛을 검으로 쓰는 길과 빛을 치유로 쓰는 길로 나뉜다.',
    evo: [
      { to: 'angel_A', role: '공격형', lv: 8, gold: 150, stones: 2 },
      { to: 'angel_B', role: '회복형', lv: 8, gold: 150, stones: 2 }
    ]
  },

  /* mature stage */
  dino_A: {
    id: 'dino_A', name: '검풍룡', element: 'earth', rarity: 'common', stage: 'mature', role: '공격형',
    img: 'img/dino_A.png', ready: true,
    stats: { hp: 340, atk: 76, def: 42, spd: 110 },
    skills: ['dinoA_basic', 'dinoA_s1', 'dinoA_s2'],
    passive: null,
    blurb: '날개처럼 자란 칼날과 풍검을 다루는 잎새수룡의 공격형 갈래.',
    evo: [
      { to: 'dino_A_ult', role: '공격형', lv: 14, gold: 400, stones: 5 }
    ]
  },
  dino_B: {
    id: 'dino_B', name: '초목갑룡', element: 'earth', rarity: 'common', stage: 'mature', role: '수호형',
    img: 'img/dino_B.png', ready: true,
    stats: { hp: 470, atk: 60, def: 74, spd: 88 },
    skills: ['dinoB_basic', 'dinoB_s1', 'dinoB_s2'],
    passive: null,
    blurb: '나무와 잎사귀를 갑옷처럼 두른 잎새수룡의 수호형 갈래.',
    evo: [
      { to: 'dino_B_ult', role: '수호형', lv: 14, gold: 400, stones: 5 }
    ]
  },
  mech_A: {
    id: 'mech_A', name: '포격톱니', element: 'water', rarity: 'rare', stage: 'mature', role: '공격형',
    img: 'img/mech_A.png', ready: true,
    stats: { hp: 370, atk: 78, def: 46, spd: 100 },
    skills: ['mechA_basic', 'mechA_s1', 'mechA_s2', 'mechA_s3'],
    passive: null,
    blurb: '어깨에 대포를 올리고 화력을 높인 톱니그라의 공격형 갈래.',
    evo: [
      { to: 'mech_A_ult', role: '공격형', lv: 14, gold: 400, stones: 5 }
    ]
  },
  mech_B: {
    id: 'mech_B', name: '철벽톱니', element: 'water', rarity: 'rare', stage: 'mature', role: '수호형',
    img: 'img/mech_B.png', ready: true,
    stats: { hp: 500, atk: 58, def: 84, spd: 86 },
    skills: ['mechB_basic', 'mechB_s1', 'mechB_s2', 'mechB_s3'],
    passive: null,
    blurb: '커다란 강철 방패를 든 톱니그라의 수호형 갈래.',
    evo: [
      { to: 'mech_B_ult', role: '수호형', lv: 14, gold: 400, stones: 5 }
    ]
  },
  angel_A: {
    id: 'angel_A', name: '섬광천사', element: 'light', rarity: 'epic', stage: 'mature', role: '공격형',
    img: 'img/angel_A.png', ready: true,
    stats: { hp: 330, atk: 78, def: 40, spd: 118 },
    skills: ['angelA_basic', 'angelA_s1', 'angelA_s2', 'angelA_s3'],
    passive: { name: '광휘', desc: '아군 전체의 공격력이 10% 올라간다.', stat: 'atk', pct: 0.10, scope: 'team' },
    blurb: '빛을 검으로 바꿔 싸우는 성광천사의 공격형 갈래.',
    evo: [
      { to: 'angel_A_ult', role: '공격형', lv: 14, gold: 400, stones: 5 }
    ]
  },
  angel_B: {
    id: 'angel_B', name: '치유천사', element: 'light', rarity: 'epic', stage: 'mature', role: '회복형',
    img: 'img/angel_B.png', ready: true,
    stats: { hp: 380, atk: 62, def: 50, spd: 108 },
    skills: ['angelB_basic', 'angelB_s1', 'angelB_s2', 'angelB_s3'],
    passive: { name: '자애', desc: '아군 전체의 방어력이 15% 올라간다.', stat: 'def', pct: 0.15, scope: 'team' },
    blurb: '빛으로 아군을 치유하는 성광천사의 회복형 갈래.',
    evo: [
      { to: 'angel_B_ult', role: '회복형', lv: 14, gold: 400, stones: 5 }
    ]
  },

  /* perfect stage slots (art not ready yet) */
  dino_A_ult:  { id: 'dino_A_ult',  name: '???', element: 'earth', rarity: 'common', stage: 'perfect', role: '공격형', img: null, ready: false, stats: null, skills: [], passive: null, blurb: '완전체 — 준비 중', evo: [] },
  dino_B_ult:  { id: 'dino_B_ult',  name: '???', element: 'earth', rarity: 'common', stage: 'perfect', role: '수호형', img: null, ready: false, stats: null, skills: [], passive: null, blurb: '완전체 — 준비 중', evo: [] },
  mech_A_ult:  { id: 'mech_A_ult',  name: '???', element: 'water', rarity: 'rare',   stage: 'perfect', role: '공격형', img: null, ready: false, stats: null, skills: [], passive: null, blurb: '완전체 — 준비 중', evo: [] },
  mech_B_ult:  { id: 'mech_B_ult',  name: '???', element: 'water', rarity: 'rare',   stage: 'perfect', role: '수호형', img: null, ready: false, stats: null, skills: [], passive: null, blurb: '완전체 — 준비 중', evo: [] },
  angel_A_ult: { id: 'angel_A_ult', name: '???', element: 'light', rarity: 'epic',   stage: 'perfect', role: '공격형', img: null, ready: false, stats: null, skills: [], passive: null, blurb: '완전체 — 준비 중', evo: [] },
  angel_B_ult: { id: 'angel_B_ult', name: '???', element: 'light', rarity: 'epic',   stage: 'perfect', role: '회복형', img: null, ready: false, stats: null, skills: [], passive: null, blurb: '완전체 — 준비 중', evo: [] }
};

/* ===== chapters & stages =====
   Wild encounters use common elements (earth / water) in ch1–ch2.
   ch3 is the special light area (boss / event only element). */

const CHAPTERS = [
  {
    id: 'ch1', no: 1, name: '잎새 숲', element: 'earth',
    desc: '땅의 기운이 가득한 숲. 잎새수룡 무리가 인사한다.',
    stages: [
      { id: 'ch1_1', name: '숲 입구',        enemies: [{ id: 'dino', lv: 1 }],                                    exp: 40,  gold: 35,  stones: 0, guaranteeFirstCapture: true , foeScale: 0.55 },
      { id: 'ch1_2', name: '이끼 오솔길',    enemies: [{ id: 'dino', lv: 2 }, { id: 'dino', lv: 2 }],              exp: 65,  gold: 50,  stones: 0 , foeScale: 0.62 },
      { id: 'ch1_3', name: '고목 언덕',      enemies: [{ id: 'dino', lv: 3 }, { id: 'dino', lv: 3 }, { id: 'dino', lv: 3 }], exp: 95, gold: 70, stones: 1 , foeScale: 0.68 },
      { id: 'ch1_4', name: '초목갑룡의 둥지', enemies: [{ id: 'dino', lv: 4 }, { id: 'dino_B', lv: 6 }, { id: 'dino', lv: 4 }], exp: 150, gold: 120, stones: 2, boss: true , foeScale: 0.72 },
    ]
  },
  {
    id: 'ch2', no: 2, name: '톱니 호수', element: 'water',
    desc: '물속에 톱니가 잠든 호수. 톱니그라가 물길을 지킨다.',
    stages: [
      { id: 'ch2_1', name: '잔잔한 물가',        enemies: [{ id: 'mech', lv: 4 }, { id: 'mech', lv: 4 }],                          exp: 90,  gold: 70,  stones: 0 , foeScale: 0.8 },
      { id: 'ch2_2', name: '톱니 수로',          enemies: [{ id: 'mech', lv: 5 }, { id: 'mech', lv: 5 }, { id: 'mech', lv: 5 }],        exp: 120, gold: 95,  stones: 0 , foeScale: 0.82 },
      { id: 'ch2_3', name: '수문 앞',            enemies: [{ id: 'mech', lv: 6 }, { id: 'dino_B', lv: 6 }, { id: 'mech', lv: 6 }],       exp: 150, gold: 120, stones: 1 , foeScale: 0.85 },
      { id: 'ch2_4', name: '철벽톱니의 수문',    enemies: [{ id: 'mech', lv: 7 }, { id: 'mech_B', lv: 8 }, { id: 'mech', lv: 7 }],        exp: 220, gold: 190, stones: 2, boss: true , foeScale: 0.88 },
    ]
  },
  {
    id: 'ch3', no: 3, name: '성광 성역', element: 'light',
    desc: '빛의 기운이 감도는 성역. 귀한 빛 속성 몬스터만 모습을 드러낸다.',
    stages: [
      { id: 'ch3_1', name: '성광 회랑',          enemies: [{ id: 'angel', lv: 7 }, { id: 'angel', lv: 7 }],                              exp: 180, gold: 150, stones: 0 , foeScale: 0.85 },
      { id: 'ch3_2', name: '빛의 제단',          enemies: [{ id: 'angel', lv: 8 }, { id: 'mech_B', lv: 8 }, { id: 'angel', lv: 8 }],      exp: 230, gold: 190, stones: 1 , foeScale: 0.88 },
      { id: 'ch3_3', name: '섬광천사의 성문',    enemies: [{ id: 'angel_B', lv: 9 }, { id: 'angel_A', lv: 10 }, { id: 'angel', lv: 9 }], exp: 340, gold: 300, stones: 3, boss: true , foeScale: 0.9 },
    ]
  }
];

/* flat stage list */
const STAGES = [];
CHAPTERS.forEach(function (ch) {
  ch.stages.forEach(function (st) {
    st.chapter = ch.id;
    st.chapterName = ch.no + '장 · ' + ch.name;
    STAGES.push(st);
  });
});

/* ordered roster for dex / evolution listing */
const MONSTER_ORDER = Object.keys(MONSTERS);
