'use strict';

/* ============================================================
   PC Masters — game data (monsters / skills / stages / summon)
   Add a monster: add an entry to MONSTERS + drop its image in img/
   ============================================================ */

const ELEMENTS = {
  fire:  { id: 'fire',  name: '불',   color: '#E8432B', soft: '#FFE7E1', glow: '#FF7A3C', accent: '#FFD24A' },
  water: { id: 'water', name: '물',   color: '#2477E0', soft: '#E3F0FF', glow: '#4DA6FF', accent: '#9BE3FF' },
  earth: { id: 'earth', name: '땅',   color: '#238C46', soft: '#DFF4E4', glow: '#8FD65A', accent: '#FFE08A' },
  light: { id: 'light', name: '빛',   color: '#B67A00', soft: '#FFF3CE', glow: '#FFD84A', accent: '#FFF7D6' },
  dark:  { id: 'dark',  name: '어둠', color: '#6138E8', soft: '#ECE6FF', glow: '#9A6BFF', accent: '#E0B6FF' }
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
  common: { id: 'common', name: '커먼', color: '#667085', soft: '#EEF0F4', skills: 3, branches: 2 },
  rare:   { id: 'rare',   name: '레어', color: '#2477E0', soft: '#E3F0FF', skills: 4, branches: 2 },
  epic:   { id: 'epic',   name: '에픽', color: '#7A2BD0', soft: '#F1E5FF', skills: 4, branches: 2, passive: true },
  legend: { id: 'legend', name: '레전드', color: '#B67A00', soft: '#FFF1C2', skills: 4, branches: 0, passive: true, ultimate: true }
};

const EVO_STAGES = {
  baby:    { id: 'baby',    name: '아기',   order: 0 },
  child:   { id: 'child',   name: '성장기', order: 1 },
  mature:  { id: 'mature',  name: '성숙기', order: 2 },
  perfect: { id: 'perfect', name: '완전체', order: 3 },
  legend:  { id: 'legend',  name: '전설',   order: 4 }
};

const CAPTURE_RATE = { common: 0.55, rare: 0.30, epic: 0.12, legend: 0.02 };
const LEVEL_CAP = 20;
const PARTY_MAX = 3;
const STONE_NAME = '진화의 돌';
const START_GOLD = 250;
const START_STONES = 3;

/* ============================================================
   SKILLS
   skills[0] of each monster = basic attack (no cooldown)
   animation: 'melee' (lunge) / 'ranged' (projectile) / 'cast' (AoE · heal · buff)
   ============================================================ */

const SKILLS = {

  /* ---------- lion (불 사자, starter, fire) ---------- */
  lion_basic:  { id: 'lion_basic',  name: '불꽃 할퀴기', element: 'fire', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '불꽃이 감긴 앞발로 적 하나를 할퀸다.' },
  lion_s1:     { id: 'lion_s1',     name: '화염 돌진',   element: 'fire', type: 'damage', target: 'single',     power: 1.60, cd: 2, desc: '몸을 불태우며 돌진해 적 하나를 강하게 후려친다.' },
  lion_s2:     { id: 'lion_s2',     name: '불꽃 회오리', element: 'fire', type: 'damage', target: 'allEnemies', power: 0.85, cd: 3, desc: '불꽃 회오리를 일으켜 적 전체를 공격한다.' },

  /* ---------- seal (물 물개, starter, water) ---------- */
  seal_basic:  { id: 'seal_basic',  name: '꼬리 물채찍', element: 'water', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '물기를 머금은 꼬리로 적 하나를 내리친다.' },
  seal_s1:     { id: 'seal_s1',     name: '물대포',     element: 'water', type: 'damage', target: 'single',     power: 1.50, cd: 2, effect: { stat: 'def', pct: -0.15, turns: 2 }, desc: '굵은 물줄기를 쏘아 공격하고 적의 방어력을 15% 낮춘다 (2턴).' },
  seal_s2:     { id: 'seal_s2',     name: '파도 일렁임', element: 'water', type: 'damage', target: 'allEnemies', power: 0.82, cd: 3, desc: '크게 일렁이는 파도로 적 전체를 덮친다.' },

  /* ---------- rhino (땅 코뿔소, starter, earth) ---------- */
  rhino_basic: { id: 'rhino_basic', name: '뿔 들이받기', element: 'earth', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '단단한 뿔로 적 하나를 들이받는다.' },
  rhino_s1:    { id: 'rhino_s1',    name: '대지 강타',   element: 'earth', type: 'damage', target: 'single',     power: 1.45, cd: 2, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '대지를 내리쳐 적 하나를 공격하고 방어력을 20% 낮춘다 (2턴).' },
  rhino_s2:    { id: 'rhino_s2',    name: '바위 굴리기', element: 'earth', type: 'damage', target: 'allEnemies', power: 0.80, cd: 3, desc: '큰 바위를 굴려 적 전체를 짓밟는다.' },

  /* ---------- lion_A 화염사자 (mature, fire) ---------- */
  lionA_basic: { id: 'lionA_basic', name: '화염 발톱',   element: 'fire', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '뜨겁게 타오르는 발톱으로 적 하나를 할퀸다.' },
  lionA_s1:    { id: 'lionA_s1',    name: '홍염 폭풍',   element: 'fire', type: 'damage', target: 'single',     power: 1.90, cd: 2, desc: '거대한 불기둥을 일으켜 적 하나를 태워 버린다.' },
  lionA_s2:    { id: 'lionA_s2',    name: '불꽃 폭발',   element: 'fire', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, desc: '몸에서 뿜어낸 불꽃이 터져 적 전체를 불사른다.' },

  /* ---------- lion_B 불꽃 피에로 (mature, fire) ---------- */
  lionB_basic: { id: 'lionB_basic', name: '불꽃 카드',   element: 'fire', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '불타는 카드를 던져 적 하나를 베어낸다.' },
  lionB_s1:    { id: 'lionB_s1',    name: '화염 저글링', element: 'fire', type: 'damage', target: 'single',     power: 1.60, cd: 2, effect: { stat: 'atk', pct: -0.15, turns: 2 }, desc: '불꽃을 저글링해 퍼붓고 적의 공격력을 15% 낮춘다 (2턴).' },
  lionB_s2:    { id: 'lionB_s2',    name: '불꽃 퍼레이드', element: 'fire', type: 'damage', target: 'allEnemies', power: 0.85, cd: 3, effect: { stat: 'atk', pct: -0.10, turns: 2 }, desc: '화려한 불꽃 퍼레이드로 적 전체를 공격하고 공격력을 10% 낮춘다 (2턴).' },

  /* ---------- seal_A 바다사자 (mature, water) ---------- */
  sealA_basic: { id: 'sealA_basic', name: '물결 송곳니', element: 'water', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '물결을 가르며 송곳니로 적 하나를 물어뜯는다.' },
  sealA_s1:    { id: 'sealA_s1',    name: '해일 강타',   element: 'water', type: 'damage', target: 'single',     power: 1.90, cd: 2, desc: '집채만 한 해일을 몰아 적 하나를 내리친다.' },
  sealA_s2:    { id: 'sealA_s2',    name: '파도 폭풍',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.92, cd: 3, desc: '휘몰아치는 파도가 적 전체를 집어삼킨다.' },

  /* ---------- seal_B 해파리 무희 (mature, water) ---------- */
  sealB_basic: { id: 'sealB_basic', name: '촉수 채찍',   element: 'water', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '물결치는 촉수로 적 하나를 휘감아 친다.' },
  sealB_s1:    { id: 'sealB_s1',    name: '치유의 세레나데', element: 'water', type: 'heal', target: 'allAllies', power: 0.85, cd: 3, desc: '맑은 노랫소리로 아군 전체의 체력을 회복한다.' },
  sealB_s2:    { id: 'sealB_s2',    name: '독침 물결',   element: 'water', type: 'damage', target: 'single',     power: 1.50, cd: 2, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '독을 품은 물결로 적 하나를 찌르고 방어력을 20% 낮춘다 (2턴).' },

  /* ---------- rhino_A 바위코뿔소 (mature, earth) ---------- */
  rhinoA_basic: { id: 'rhinoA_basic', name: '바위 뿔',   element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '돌처럼 단단한 뿔로 적 하나를 받아친다.' },
  rhinoA_s1:   { id: 'rhinoA_s1',    name: '대지의 벽',  element: 'earth', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.35, turns: 2 }, desc: '솟아오른 암반으로 아군 전체의 방어력을 35% 올린다 (2턴).' },
  rhinoA_s2:   { id: 'rhinoA_s2',    name: '암석 낙하',  element: 'earth', type: 'damage', target: 'single',     power: 1.60, cd: 2, desc: '하늘에서 바위를 떨어뜨려 적 하나를 짓누른다.' },

  /* ---------- rhino_B 갑옷 장수풍뎅이 (mature, earth) ---------- */
  rhinoB_basic: { id: 'rhinoB_basic', name: '뿔 투구 돌격', element: 'earth', type: 'damage', target: 'single',   power: 1.05, cd: 0, desc: '단단한 뿔 투구로 적 하나를 들이받는다.' },
  rhinoB_s1:   { id: 'rhinoB_s1',    name: '집게 던지기', element: 'earth', type: 'damage', target: 'single',   power: 1.85, cd: 2, desc: '거대한 집게를 내리쳐 적 하나를 집어 던진다.' },
  rhinoB_s2:   { id: 'rhinoB_s2',    name: '분노의 돌진', element: 'earth', type: 'damage', target: 'allEnemies', power: 0.90, cd: 3, desc: '온몸으로 돌진해 적 전체를 밀쳐 낸다.' },

  /* ---------- lion_A_ult 태양사자왕 (perfect, fire) ---------- */
  lionAU_basic: { id: 'lionAU_basic', name: '태양 할퀴기', element: 'fire', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '태양의 열기를 담아 적 하나를 할퀸다.' },
  lionAU_s1:    { id: 'lionAU_s1',    name: '태양 홍염',   element: 'fire', type: 'damage', target: 'single',     power: 2.05, cd: 2, desc: '작은 태양을 떨어뜨려 적 하나를 불태운다.' },
  lionAU_s2:    { id: 'lionAU_s2',    name: '일식의 포효', element: 'fire', type: 'damage', target: 'allEnemies', power: 1.00, cd: 3, desc: '왕의 포효가 불길이 되어 적 전체를 휩쓴다.' },
  lionAU_s3:    { id: 'lionAU_s3',    name: '태양왕의 심판', element: 'fire', type: 'damage', target: 'single',   power: 2.90, cd: 4, ult: true, desc: '[궁극기] 하늘의 태양이 적 하나를 내리쳐 심판한다.' },

  /* ---------- lion_B_ult 불꽃 피에로왕 (perfect, fire) ---------- */
  lionBU_basic: { id: 'lionBU_basic', name: '왕의 불꽃 카드', element: 'fire', type: 'damage', target: 'single', power: 1.05, cd: 0, desc: '불타는 카드를 던져 적 하나를 베어낸다.' },
  lionBU_s1:    { id: 'lionBU_s1',    name: '왕의 카드 마술', element: 'fire', type: 'damage', target: 'single', power: 1.80, cd: 2, effect: { stat: 'atk', pct: -0.20, turns: 2 }, desc: '현란한 카드 마술로 적 하나를 공격하고 공격력을 20% 낮춘다 (2턴).' },
  lionBU_s2:    { id: 'lionBU_s2',    name: '대연기 퍼레이드', element: 'fire', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, effect: { stat: 'atk', pct: -0.10, turns: 2 }, desc: '불꽃 퍼레이드로 적 전체를 공격하고 공격력을 10% 낮춘다 (2턴).' },
  lionBU_s3:    { id: 'lionBU_s3',    name: '불꽃 피날레', element: 'fire', type: 'damage', target: 'single', power: 2.70, cd: 4, ult: true, effect: { stat: 'atk', pct: -0.20, turns: 2 }, desc: '[궁극기] 거대한 불꽃 피날레로 적 하나를 태우고 공격력을 20% 낮춘다 (2턴).' },

  /* ---------- seal_A_ult 해황물개 (perfect, water) ---------- */
  sealAU_basic: { id: 'sealAU_basic', name: '해황의 이빨', element: 'water', type: 'damage', target: 'single',    power: 1.05, cd: 0, desc: '바다의 왕답게 날카로운 이빨로 적 하나를 물어뜯는다.' },
  sealAU_s1:    { id: 'sealAU_s1',    name: '대해일 단층', element: 'water', type: 'damage', target: 'single',    power: 2.05, cd: 2, desc: '바다를 갈라 놓는 해일로 적 하나를 내리친다.' },
  sealAU_s2:    { id: 'sealAU_s2',    name: '해류 회오리', element: 'water', type: 'damage', target: 'allEnemies', power: 0.98, cd: 3, desc: '거대한 해류 회오리가 적 전체를 휩쓸어 간다.' },
  sealAU_s3:    { id: 'sealAU_s3',    name: '해황의 분노', element: 'water', type: 'damage', target: 'single',    power: 2.90, cd: 4, ult: true, desc: '[궁극기] 폭풍 같은 바다의 분노로 적 하나를 집어삼킨다.' },

  /* ---------- seal_B_ult 해파리 여왕 (perfect, water) ---------- */
  sealBU_basic: { id: 'sealBU_basic', name: '여왕의 촉수', element: 'water', type: 'damage', target: 'single',    power: 1.05, cd: 0, desc: '물결치는 촉수로 적 하나를 휘감아 친다.' },
  sealBU_s1:    { id: 'sealBU_s1',    name: '생명의 세레나데', element: 'water', type: 'heal', target: 'allAllies', power: 1.15, cd: 3, desc: '바다의 축복이 담긴 노래로 아군 전체를 크게 회복시킨다.' },
  sealBU_s2:    { id: 'sealBU_s2',    name: '맹독 소용돌이', element: 'water', type: 'damage', target: 'single',   power: 1.65, cd: 2, effect: { stat: 'def', pct: -0.25, turns: 2 }, desc: '맹독 소용돌이로 적 하나를 공격하고 방어력을 25% 낮춘다 (2턴).' },
  sealBU_s3:    { id: 'sealBU_s3',    name: '심해의 축복', element: 'water', type: 'heal',   target: 'lowestAlly', power: 3.00, cd: 4, ult: true, desc: '[궁극기] 가장 지친 아군 하나를 크게 회복시킨다.' },

  /* ---------- rhino_A_ult 대지타이탄 코뿔소 (perfect, earth) ---------- */
  rhinoAU_basic: { id: 'rhinoAU_basic', name: '타이탄 뿔', element: 'earth', type: 'damage', target: 'single',   power: 1.05, cd: 0, desc: '산을 뚫는 뿔로 적 하나를 받아친다.' },
  rhinoAU_s1:   { id: 'rhinoAU_s1',    name: '대지의 성벽', element: 'earth', type: 'buff', target: 'allAllies', power: 0, cd: 3, effect: { stat: 'def', pct: 0.45, turns: 2 }, desc: '거대한 대지의 성벽으로 아군 전체의 방어력을 45% 올린다 (2턴).' },
  rhinoAU_s2:   { id: 'rhinoAU_s2',    name: '지각 붕괴',   element: 'earth', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, desc: '대지를 갈라트려 적 전체를 파묻는다.' },
  rhinoAU_s3:   { id: 'rhinoAU_s3',    name: '타이탄 강림', element: 'earth', type: 'damage', target: 'single',   power: 2.65, cd: 4, ult: true, effect: { stat: 'def', pct: -0.25, turns: 2 }, desc: '[궁극기] 대지의 거인이 강림해 적 하나를 짓밟고 방어력을 25% 낮춘다 (2턴).' },

  /* ---------- rhino_B_ult 장수풍뎅이 콜로서스 (perfect, earth) ---------- */
  rhinoBU_basic: { id: 'rhinoBU_basic', name: '콜로서스 집게', element: 'earth', type: 'damage', target: 'single', power: 1.05, cd: 0, desc: '거대한 집게로 적 하나를 집어 올린다.' },
  rhinoBU_s1:   { id: 'rhinoBU_s1',    name: '거대 집게 베기', element: 'earth', type: 'damage', target: 'single', power: 2.05, cd: 2, desc: '산처럼 큰 집게를 내리쳐 적 하나를 베어 낸다.' },
  rhinoBU_s2:   { id: 'rhinoBU_s2',    name: '대지 분쇄',     element: 'earth', type: 'damage', target: 'allEnemies', power: 1.00, cd: 3, desc: '거대한 몸으로 대지를 짓밟아 적 전체를 분쇄한다.' },
  rhinoBU_s3:   { id: 'rhinoBU_s3',    name: '콜로서스 크래시', element: 'earth', type: 'damage', target: 'single', power: 2.90, cd: 4, ult: true, desc: '[궁극기] 콜로서스의 몸통 박치기로 적 하나를 짓눌러 버린다.' },

  /* ---------- dino 잎새수룡 (common, earth, child) ---------- */
  dino_basic:   { id: 'dino_basic',   name: '잎날 할퀴기', element: 'earth', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '잎처럼 날카로운 발톱으로 적 하나를 할퀸다.' },
  dino_s1:      { id: 'dino_s1',      name: '가시덩굴',   element: 'earth', type: 'damage', target: 'single',     power: 1.45, cd: 2, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '가시덩굴로 적 하나를 묶어 공격하고, 방어력을 20% 낮춘다 (2턴).' },
  dino_s2:      { id: 'dino_s2',      name: '잎사귀 폭풍', element: 'earth', type: 'damage', target: 'allEnemies', power: 0.78, cd: 3, desc: '잎사귀 칼날이 적 전체를 휩쓴다.' },

  /* ---------- dino_A 검풍룡 (common, earth, mature) ---------- */
  dinoA_basic:  { id: 'dinoA_basic',  name: '풍검 베기',   element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '바람을 두른 검으로 적 하나를 벤다.' },
  dinoA_s1:     { id: 'dinoA_s1',     name: '검풍 일섬',   element: 'earth', type: 'damage', target: 'single',     power: 1.85, cd: 2, desc: '한 번의 검풍으로 적 하나를 깊게 베어낸다.' },
  dinoA_s2:     { id: 'dinoA_s2',     name: '칼날 폭풍',   element: 'earth', type: 'damage', target: 'allEnemies', power: 0.90, cd: 3, desc: '휘몰아치는 칼날 바람이 적 전체를 덮친다.' },

  /* ---------- dino_B 초목갑룡 (common, earth, mature) ---------- */
  dinoB_basic:  { id: 'dinoB_basic',  name: '갑옷 박치기', element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '나무 갑옷을 두른 머리로 적 하나를 들이받는다.' },
  dinoB_s1:     { id: 'dinoB_s1',     name: '대지 방벽',   element: 'earth', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.35, turns: 2 }, desc: '아군 전체의 방어력을 35% 올린다 (2턴).' },
  dinoB_s2:     { id: 'dinoB_s2',     name: '덩굴 채찍',   element: 'earth', type: 'damage', target: 'single',     power: 1.45, cd: 2, effect: { stat: 'def', pct: -0.15, turns: 2 }, desc: '덩굴 채찍으로 적 하나를 때리고 방어력을 15% 낮춘다 (2턴).' },

  /* ---------- dino_A_ult 폭풍검룡 (common, earth, perfect) ---------- */
  dinoAU_basic: { id: 'dinoAU_basic', name: '폭풍검 일격', element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '폭풍을 두른 검으로 적 하나를 벤다.' },
  dinoAU_s1:    { id: 'dinoAU_s1',    name: '천공 검풍',   element: 'earth', type: 'damage', target: 'single',     power: 2.05, cd: 2, desc: '하늘을 가르는 검풍으로 적 하나를 베어낸다.' },
  dinoAU_s2:    { id: 'dinoAU_s2',    name: '칼날 태풍',   element: 'earth', type: 'damage', target: 'allEnemies', power: 1.00, cd: 3, desc: '거대한 칼날 태풍이 적 전체를 휘감는다.' },
  dinoAU_s3:    { id: 'dinoAU_s3',    name: '폭풍검룡 참격', element: 'earth', type: 'damage', target: 'single',   power: 2.90, cd: 4, ult: true, desc: '[궁극기] 폭풍의 검룡이 적 하나를 단번에 베어 가른다.' },

  /* ---------- dino_B_ult 세계수갑룡 (common, earth, perfect) ---------- */
  dinoBU_basic: { id: 'dinoBU_basic', name: '세계수 가지', element: 'earth', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '거대한 가지로 적 하나를 후려친다.' },
  dinoBU_s1:    { id: 'dinoBU_s1',    name: '생명의 숲',   element: 'earth', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.45, turns: 2 }, desc: '울창한 숲이 피어나 아군 전체의 방어력을 45% 올린다 (2턴).' },
  dinoBU_s2:    { id: 'dinoBU_s2',    name: '뿌리 지진',   element: 'earth', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, effect: { stat: 'atk', pct: -0.10, turns: 2 }, desc: '뿌리가 대지를 흔들어 적 전체를 공격하고 공격력을 10% 낮춘다 (2턴).' },
  dinoBU_s3:    { id: 'dinoBU_s3',    name: '세계수 심판', element: 'earth', type: 'damage', target: 'single',     power: 2.60, cd: 4, ult: true, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '[궁극기] 세계수의 가지가 내리쳐 적 하나를 짓누르고 방어력을 20% 낮춘다 (2턴).' },

  /* ---------- mech 톱니그라 (rare, water, child) ---------- */
  mech_basic:   { id: 'mech_basic',   name: '톱니 펀치',   element: 'water', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '강철 주먹으로 적 하나를 내리친다.' },
  mech_s1:      { id: 'mech_s1',      name: '증기 캐논',   element: 'water', type: 'damage', target: 'single',     power: 1.50, cd: 2, effect: { stat: 'def', pct: -0.20, turns: 2 }, desc: '뜨거운 증기를 뿜어 공격하고 적의 방어력을 20% 낮춘다 (2턴).' },
  mech_s2:      { id: 'mech_s2',      name: '회전 톱니',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.82, cd: 3, desc: '몸을 돌리며 톱니로 적 전체를 벤다.' },
  mech_s3:      { id: 'mech_s3',      name: '강철 방벽',   element: 'water', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.25, turns: 2 }, desc: '아군 전체의 방어력을 25% 올린다 (2턴).' },

  /* ---------- mech_A 포격톱니 (rare, water, mature) ---------- */
  mechA_basic:  { id: 'mechA_basic',  name: '포격 주먹',   element: 'water', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '화력이 실린 주먹으로 적 하나를 친다.' },
  mechA_s1:     { id: 'mechA_s1',     name: '융단 포격',   element: 'water', type: 'damage', target: 'single',     power: 1.75, cd: 2, desc: '포문을 몰아 쏘아 적 하나를 집중 포격한다.' },
  mechA_s2:     { id: 'mechA_s2',     name: '포화 세례',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, desc: '쏟아지는 포탄이 적 전체를 때린다.' },
  mechA_s3:     { id: 'mechA_s3',     name: '조준 사격',   element: 'water', type: 'damage', target: 'single',     power: 1.35, cd: 2, effect: { stat: 'atk', pct: -0.15, turns: 2 }, desc: '급소를 노려 공격하고 적의 공격력을 15% 낮춘다 (2턴).' },

  /* ---------- mech_B 철벽톱니 (rare, water, mature) ---------- */
  mechB_basic:  { id: 'mechB_basic',  name: '강철 방패격', element: 'water', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '거대한 방패로 적 하나를 밀쳐낸다.' },
  mechB_s1:     { id: 'mechB_s1',     name: '철벽 방패',   element: 'water', type: 'buff',   target: 'allAllies',  power: 0,    cd: 3, effect: { stat: 'def', pct: 0.35, turns: 2 }, desc: '아군 전체의 방어력을 35% 올린다 (2턴).' },
  mechB_s2:     { id: 'mechB_s2',     name: '충격 방패격', element: 'water', type: 'damage', target: 'single',     power: 1.40, cd: 2, effect: { stat: 'atk', pct: -0.20, turns: 2 }, desc: '방패로 찍어 누르며 적의 공격력을 20% 낮춘다 (2턴).' },
  mechB_s3:     { id: 'mechB_s3',     name: '냉각 분사',   element: 'water', type: 'damage', target: 'allEnemies', power: 0.80, cd: 3, effect: { stat: 'atk', pct: -0.10, turns: 1 }, desc: '차가운 물을 뿌려 적 전체를 공격하고 공격력을 10% 낮춘다 (1턴).' },

  /* ---------- angel 성광천사 (epic, light, child) ---------- */
  angel_basic:  { id: 'angel_basic',  name: '빛의 지팡이', element: 'light', type: 'damage', target: 'single',     power: 1.00, cd: 0, desc: '빛이 감긴 지팡이로 적 하나를 친다.' },
  angel_s1:     { id: 'angel_s1',     name: '섬광 베기',   element: 'light', type: 'damage', target: 'single',     power: 1.60, cd: 2, desc: '눈부신 섬광을 담아 적 하나를 벤다.' },
  angel_s2:     { id: 'angel_s2',     name: '치유의 빛',   element: 'light', type: 'heal',   target: 'lowestAlly', power: 1.90, cd: 2, desc: '체력이 가장 낮은 아군 하나를 회복시킨다.' },
  angel_s3:     { id: 'angel_s3',     name: '성광 폭발',   element: 'light', type: 'damage', target: 'allEnemies', power: 0.85, cd: 4, desc: '성스러운 빛이 터져 적 전체를 공격한다.' },

  /* ---------- angel_A 섬광천사 (epic, light, mature) ---------- */
  angelA_basic: { id: 'angelA_basic', name: '광검 베기',   element: 'light', type: 'damage', target: 'single',     power: 1.05, cd: 0, desc: '빛의 검으로 적 하나를 벤다.' },
  angelA_s1:    { id: 'angelA_s1',    name: '섬광 일격',   element: 'light', type: 'damage', target: 'single',     power: 1.85, cd: 2, desc: '번쩍이는 검광으로 적 하나를 내리친다.' },
  angelA_s2:    { id: 'angelA_s2',    name: '광속 베기',   element: 'light', type: 'damage', target: 'allEnemies', power: 0.95, cd: 3, desc: '빛의 속도로 지나가며 적 전체를 벤다.' },
  angelA_s3:    { id: 'angelA_s3',    name: '성검 해방',   element: 'light', type: 'damage', target: 'single',     power: 2.45, cd: 4, ult: true, desc: '[궁극기] 성검의 힘을 모두 풀어 적 하나에게 강력한 일격을 가한다.' },

  /* ---------- angel_B 치유천사 (epic, light, mature) ---------- */
  angelB_basic: { id: 'angelB_basic', name: '치유의 지팡이', element: 'light', type: 'damage', target: 'single',   power: 1.05, cd: 0, desc: '지팡이로 적 하나를 툭 친다.' },
  angelB_s1:    { id: 'angelB_s1',    name: '치유의 성가', element: 'light', type: 'heal',   target: 'allAllies',  power: 0.90, cd: 3, desc: '성가를 불러 아군 전체를 회복시킨다.' },
  angelB_s2:    { id: 'angelB_s2',    name: '빛의 흐름',   element: 'light', type: 'heal',   target: 'lowestAlly', power: 2.20, cd: 2, desc: '체력이 가장 낮은 아군 하나를 크게 회복시킨다.' },
  angelB_s3:    { id: 'angelB_s3',    name: '정화의 빛',   element: 'light', type: 'damage', target: 'single',     power: 1.40, cd: 2, desc: '정화의 빛으로 적 하나를 내리친다.' },

  /* ---------- dragon_light 성광 드래곤 (legend, light) ---------- */
  dragonL_basic: { id: 'dragonL_basic', name: '성광 브레스', element: 'light', type: 'damage', target: 'single',   power: 1.10, cd: 0, desc: '눈부신 빛의 숨결로 적 하나를 태운다.' },
  dragonL_s1:    { id: 'dragonL_s1',    name: '성광 섬광',   element: 'light', type: 'damage', target: 'single',   power: 2.10, cd: 2, desc: '성광이 번쩍이며 적 하나를 꿰뚫는다.' },
  dragonL_s2:    { id: 'dragonL_s2',    name: '성스러운 폭풍', element: 'light', type: 'damage', target: 'allEnemies', power: 1.05, cd: 3, desc: '빛의 폭풍이 적 전체를 휩쓴다.' },
  dragonL_s3:    { id: 'dragonL_s3',    name: '천상의 심판', element: 'light', type: 'damage', target: 'single',   power: 3.00, cd: 4, ult: true, desc: '[궁극기] 하늘에서 성광의 심판이 내려와 적 하나를 소멸시킨다.' },

  /* ---------- vampire_dark 밤의 군주 (legend, dark) ---------- */
  vampD_basic:   { id: 'vampD_basic',   name: '피의 갈고리', element: 'dark', type: 'damage', target: 'single',     power: 1.10, cd: 0, desc: '검붉은 갈고리로 적 하나를 할퀸다.' },
  vampD_s1:      { id: 'vampD_s1',      name: '암흑 참격',   element: 'dark', type: 'damage', target: 'single',     power: 2.10, cd: 2, effect: { stat: 'atk', pct: -0.15, turns: 2 }, desc: '어둠의 참격으로 적 하나를 베고 공격력을 15% 낮춘다 (2턴).' },
  vampD_s2:      { id: 'vampD_s2',      name: '월식의 장막', element: 'dark', type: 'damage', target: 'allEnemies', power: 1.00, cd: 3, effect: { stat: 'def', pct: -0.15, turns: 2 }, desc: '어둠의 장막이 적 전체를 덮쳐 방어력을 15% 낮춘다 (2턴).' },
  vampD_s3:      { id: 'vampD_s3',      name: '영원한 밤',   element: 'dark', type: 'damage', target: 'single',     power: 3.00, cd: 4, ult: true, desc: '[궁극기] 끝나지 않는 밤이 적 하나를 집어삼킨다.' }
};

/* ============================================================
   MONSTERS — 28 collectible monsters
   ============================================================ */

const MONSTERS = {

  /* ===== NEW STARTER LINE: lion (불) ===== */
  lion: {
    id: 'lion', name: '불 사자', element: 'fire', rarity: 'common', stage: 'child', role: '균형형',
    img: 'img/lion.webp', atkStyle: 'melee',
    stats: { hp: 280, atk: 60, def: 32, spd: 104 },
    skills: ['lion_basic', 'lion_s1', 'lion_s2'],
    passive: null,
    blurb: '온몸이 불꽃으로 타오르는 어린 사자. 불꽃을 검처럼 다루는 길과, 불꽃 마술로 적을 흔드는 길로 자란다.',
    evo: [
      { to: 'lion_A', role: '공격형', lv: 4, gold: 120, stones: 2 },
      { to: 'lion_B', role: '교란형', lv: 4, gold: 120, stones: 2 }
    ]
  },
  lion_A: {
    id: 'lion_A', name: '화염사자', element: 'fire', rarity: 'common', stage: 'mature', role: '공격형',
    img: 'img/lion_A.webp', atkStyle: 'melee',
    stats: { hp: 410, atk: 94, def: 48, spd: 112 },
    skills: ['lionA_basic', 'lionA_s1', 'lionA_s2'],
    passive: null,
    blurb: '등에 불꽃 날개를 돋우고 갈기를 세운 불 사자의 공격형 갈래. 거침없는 불길로 적을 밀어붙인다.',
    evo: [
      { to: 'lion_A_ult', role: '공격형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  lion_A_ult: {
    id: 'lion_A_ult', name: '태양사자왕', element: 'fire', rarity: 'common', stage: 'perfect', role: '공격형',
    img: 'img/lion_A_ult.webp', atkStyle: 'melee',
    stats: { hp: 640, atk: 140, def: 82, spd: 122 },
    skills: ['lionAU_basic', 'lionAU_s1', 'lionAU_s2', 'lionAU_s3'],
    passive: null,
    blurb: '황금빛 불꽃 날개를 활짝 펴고 태양의 왕좌에 오른 완전체. 궁극기 「태양왕의 심판」으로 적 하나를 불태운다.',
    evo: []
  },
  lion_B: {
    id: 'lion_B', name: '불꽃 피에로', element: 'fire', rarity: 'common', stage: 'mature', role: '교란형',
    img: 'img/lion_B.webp', atkStyle: 'ranged',
    stats: { hp: 390, atk: 82, def: 48, spd: 118 },
    skills: ['lionB_basic', 'lionB_s1', 'lionB_s2'],
    passive: null,
    blurb: '불꽃을 저글링하며 싸우는 광대 사자. 적의 공격력을 낮춰 흐름을 뒤집는 교란형 갈래.',
    evo: [
      { to: 'lion_B_ult', role: '교란형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  lion_B_ult: {
    id: 'lion_B_ult', name: '불꽃 피에로왕', element: 'fire', rarity: 'common', stage: 'perfect', role: '교란형',
    img: 'img/lion_B_ult.webp', atkStyle: 'ranged',
    stats: { hp: 620, atk: 128, def: 80, spd: 128 },
    skills: ['lionBU_basic', 'lionBU_s1', 'lionBU_s2', 'lionBU_s3'],
    passive: null,
    blurb: '불꽃 퍼레이드를 이끄는 광대들의 왕. 궁극기 「불꽃 피날레」로 무대를 화염으로 물들인다.',
    evo: []
  },

  /* ===== NEW STARTER LINE: seal (물) ===== */
  seal: {
    id: 'seal', name: '물 물개', element: 'water', rarity: 'common', stage: 'child', role: '균형형',
    img: 'img/seal.webp', atkStyle: 'ranged',
    stats: { hp: 290, atk: 55, def: 36, spd: 98 },
    skills: ['seal_basic', 'seal_s1', 'seal_s2'],
    passive: null,
    blurb: '몸집은 작아도 파도를 부르는 물개의 아기. 거센 파도를 다루는 길과, 바다의 노래로 치유하는 길로 자란다.',
    evo: [
      { to: 'seal_A', role: '공격형', lv: 4, gold: 120, stones: 2 },
      { to: 'seal_B', role: '회복형', lv: 4, gold: 120, stones: 2 }
    ]
  },
  seal_A: {
    id: 'seal_A', name: '바다사자', element: 'water', rarity: 'common', stage: 'mature', role: '공격형',
    img: 'img/seal_A.webp', atkStyle: 'melee',
    stats: { hp: 420, atk: 88, def: 54, spd: 106 },
    skills: ['sealA_basic', 'sealA_s1', 'sealA_s2'],
    passive: null,
    blurb: '물보라 갈기를 세우고 바다를 호령하는 성숙기. 거대한 해일을 몰아 적을 내리친다.',
    evo: [
      { to: 'seal_A_ult', role: '공격형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  seal_A_ult: {
    id: 'seal_A_ult', name: '해황물개', element: 'water', rarity: 'common', stage: 'perfect', role: '공격형',
    img: 'img/seal_A_ult.webp', atkStyle: 'melee',
    stats: { hp: 660, atk: 136, def: 88, spd: 116 },
    skills: ['sealAU_basic', 'sealAU_s1', 'sealAU_s2', 'sealAU_s3'],
    passive: null,
    blurb: '바다의 왕좌에 오른 완전체 물개. 궁극기 「해황의 분노」로 바다를 통째로 뒤집는다.',
    evo: []
  },
  seal_B: {
    id: 'seal_B', name: '해파리 무희', element: 'water', rarity: 'common', stage: 'mature', role: '회복형',
    img: 'img/seal_B.webp', atkStyle: 'ranged',
    stats: { hp: 400, atk: 72, def: 52, spd: 114 },
    skills: ['sealB_basic', 'sealB_s1', 'sealB_s2'],
    passive: null,
    blurb: '구름 같은 촉수를 흔들며 춤추는 물의 무희. 아군을 치유하고 적을 독으로 약화시킨다.',
    evo: [
      { to: 'seal_B_ult', role: '회복형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  seal_B_ult: {
    id: 'seal_B_ult', name: '해파리 여왕', element: 'water', rarity: 'common', stage: 'perfect', role: '회복형',
    img: 'img/seal_B_ult.webp', atkStyle: 'ranged',
    stats: { hp: 640, atk: 114, def: 86, spd: 124 },
    skills: ['sealBU_basic', 'sealBU_s1', 'sealBU_s2', 'sealBU_s3'],
    passive: null,
    blurb: '심해의 노래로 생명을 살리는 해파리들의 여왕. 궁극기 「심해의 축복」으로 아군을 되살린다.',
    evo: []
  },

  /* ===== NEW STARTER LINE: rhino (땅) ===== */
  rhino: {
    id: 'rhino', name: '땅 코뿔소', element: 'earth', rarity: 'common', stage: 'child', role: '수호형',
    img: 'img/rhino.webp', atkStyle: 'melee',
    stats: { hp: 330, atk: 52, def: 44, spd: 86 },
    skills: ['rhino_basic', 'rhino_s1', 'rhino_s2'],
    passive: null,
    blurb: '등에 바위 껍질을 이고 있는 든든한 아기 코뿔소. 바위를 다루는 길과, 갑옷을 갖춘 갑충의 길로 자란다.',
    evo: [
      { to: 'rhino_A', role: '수호형', lv: 4, gold: 120, stones: 2 },
      { to: 'rhino_B', role: '공격형', lv: 4, gold: 120, stones: 2 }
    ]
  },
  rhino_A: {
    id: 'rhino_A', name: '바위코뿔소', element: 'earth', rarity: 'common', stage: 'mature', role: '수호형',
    img: 'img/rhino_A.webp', atkStyle: 'melee',
    stats: { hp: 560, atk: 68, def: 88, spd: 88 },
    skills: ['rhinoA_basic', 'rhinoA_s1', 'rhinoA_s2'],
    passive: null,
    blurb: '온몸이 암반으로 뒤덮인 성벽 같은 코뿔소. 아군을 지키며 바위를 떨어뜨려 반격한다.',
    evo: [
      { to: 'rhino_A_ult', role: '수호형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  rhino_A_ult: {
    id: 'rhino_A_ult', name: '대지타이탄 코뿔소', element: 'earth', rarity: 'common', stage: 'perfect', role: '수호형',
    img: 'img/rhino_A_ult.webp', atkStyle: 'melee',
    stats: { hp: 840, atk: 108, def: 126, spd: 94 },
    skills: ['rhinoAU_basic', 'rhinoAU_s1', 'rhinoAU_s2', 'rhinoAU_s3'],
    passive: null,
    blurb: '걸어다니는 산이라 불리는 완전체. 궁극기 「타이탄 강림」으로 대지의 무게를 적에게 내리친다.',
    evo: []
  },
  rhino_B: {
    id: 'rhino_B', name: '갑옷 장수풍뎅이', element: 'earth', rarity: 'common', stage: 'mature', role: '공격형',
    img: 'img/rhino_B.webp', atkStyle: 'melee',
    stats: { hp: 460, atk: 90, def: 62, spd: 100 },
    skills: ['rhinoB_basic', 'rhinoB_s1', 'rhinoB_s2'],
    passive: null,
    blurb: '돌껍질 갑옷에 거대한 집게뿔을 단 장수풍뎅이. 강한 돌진으로 적진을 무너뜨린다.',
    evo: [
      { to: 'rhino_B_ult', role: '공격형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  rhino_B_ult: {
    id: 'rhino_B_ult', name: '장수풍뎅이 콜로서스', element: 'earth', rarity: 'common', stage: 'perfect', role: '공격형',
    img: 'img/rhino_B_ult.webp', atkStyle: 'melee',
    stats: { hp: 700, atk: 138, def: 96, spd: 108 },
    skills: ['rhinoBU_basic', 'rhinoBU_s1', 'rhinoBU_s2', 'rhinoBU_s3'],
    passive: null,
    blurb: '거인의 반열에 오른 갑충 완전체. 궁극기 「콜로서스 크래시」로 모든 것을 짓밟는다.',
    evo: []
  },

  /* ===== EXISTING LINE: dino (땅) ===== */
  dino: {
    id: 'dino', name: '잎새수룡', element: 'earth', rarity: 'common', stage: 'child', role: '균형형',
    img: 'img/dino.webp', atkStyle: 'melee',
    stats: { hp: 270, atk: 54, def: 34, spd: 100 },
    skills: ['dino_basic', 'dino_s1', 'dino_s2'],
    passive: null,
    blurb: '머리에 돋은 잎새와 단단한 발톱의 도마뱀 몬스터. 검을 쓰는 길과 갑옷을 두르는 길로 나뉘어 자란다.',
    evo: [
      { to: 'dino_A', role: '공격형', lv: 4, gold: 120, stones: 2 },
      { to: 'dino_B', role: '수호형', lv: 4, gold: 120, stones: 2 }
    ]
  },
  dino_A: {
    id: 'dino_A', name: '검풍룡', element: 'earth', rarity: 'common', stage: 'mature', role: '공격형',
    img: 'img/dino_A.webp', atkStyle: 'melee',
    stats: { hp: 410, atk: 92, def: 48, spd: 112 },
    skills: ['dinoA_basic', 'dinoA_s1', 'dinoA_s2'],
    passive: null,
    blurb: '날개처럼 자란 칼날과 풍검을 다루는 잎새수룡의 공격형 갈래.',
    evo: [
      { to: 'dino_A_ult', role: '공격형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  dino_A_ult: {
    id: 'dino_A_ult', name: '폭풍검룡', element: 'earth', rarity: 'common', stage: 'perfect', role: '공격형',
    img: 'img/dino_A_ult.webp', atkStyle: 'melee',
    stats: { hp: 640, atk: 136, def: 82, spd: 122 },
    skills: ['dinoAU_basic', 'dinoAU_s1', 'dinoAU_s2', 'dinoAU_s3'],
    passive: null,
    blurb: '폭풍을 칼처럼 두르는 완전체 검룡. 궁극기 「폭풍검룡 참격」으로 적을 단숨에 가른다.',
    evo: []
  },
  dino_B: {
    id: 'dino_B', name: '초목갑룡', element: 'earth', rarity: 'common', stage: 'mature', role: '수호형',
    img: 'img/dino_B.webp', atkStyle: 'melee',
    stats: { hp: 530, atk: 68, def: 84, spd: 88 },
    skills: ['dinoB_basic', 'dinoB_s1', 'dinoB_s2'],
    passive: null,
    blurb: '나무와 잎사귀를 갑옷처럼 두른 잎새수룡의 수호형 갈래.',
    evo: [
      { to: 'dino_B_ult', role: '수호형', lv: 9, gold: 350, stones: 4 }
    ]
  },
  dino_B_ult: {
    id: 'dino_B_ult', name: '세계수갑룡', element: 'earth', rarity: 'common', stage: 'perfect', role: '수호형',
    img: 'img/dino_B_ult.webp', atkStyle: 'melee',
    stats: { hp: 820, atk: 110, def: 124, spd: 94 },
    skills: ['dinoBU_basic', 'dinoBU_s1', 'dinoBU_s2', 'dinoBU_s3'],
    passive: null,
    blurb: '하늘을 덮는 세계수를 등에 지고 걷는 거대 갑룡. 궁극기 「세계수 심판」으로 숲의 이름으로 벌한다.',
    evo: []
  },

  /* ===== EXISTING LINE: mech (물, 레어) ===== */
  mech: {
    id: 'mech', name: '톱니그라', element: 'water', rarity: 'rare', stage: 'child', role: '균형형',
    img: 'img/mech.webp', atkStyle: 'melee',
    stats: { hp: 310, atk: 54, def: 42, spd: 88 },
    skills: ['mech_basic', 'mech_s1', 'mech_s2', 'mech_s3'],
    passive: null,
    blurb: '몸의 절반이 톱니와 강철로 된 기계 곰. 포격에 눈을 뜨는 길과 철벽에 눈을 뜨는 길로 갈라진다.',
    evo: [
      { to: 'mech_A', role: '공격형', lv: 5, gold: 150, stones: 2 },
      { to: 'mech_B', role: '수호형', lv: 5, gold: 150, stones: 2 }
    ]
  },
  mech_A: {
    id: 'mech_A', name: '포격톱니', element: 'water', rarity: 'rare', stage: 'mature', role: '공격형',
    img: 'img/mech_A.webp', atkStyle: 'ranged',
    stats: { hp: 440, atk: 94, def: 54, spd: 102 },
    skills: ['mechA_basic', 'mechA_s1', 'mechA_s2', 'mechA_s3'],
    passive: null,
    blurb: '어깨에 대포를 올리고 화력을 높인 톱니그라의 공격형 갈래.',
    evo: []
  },
  mech_B: {
    id: 'mech_B', name: '철벽톱니', element: 'water', rarity: 'rare', stage: 'mature', role: '수호형',
    img: 'img/mech_B.webp', atkStyle: 'melee',
    stats: { hp: 580, atk: 68, def: 96, spd: 86 },
    skills: ['mechB_basic', 'mechB_s1', 'mechB_s2', 'mechB_s3'],
    passive: null,
    blurb: '커다란 강철 방패를 든 톱니그라의 수호형 갈래.',
    evo: []
  },

  /* ===== EXISTING LINE: angel (빛, 에픽) ===== */
  angel: {
    id: 'angel', name: '성광천사', element: 'light', rarity: 'epic', stage: 'child', role: '지원형',
    img: 'img/angel.webp', atkStyle: 'ranged',
    stats: { hp: 270, atk: 52, def: 32, spd: 108 },
    skills: ['angel_basic', 'angel_s1', 'angel_s2', 'angel_s3'],
    passive: { name: '천사의 가호', desc: '아군 전체의 방어력이 12% 올라간다.', stat: 'def', pct: 0.12, scope: 'team' },
    blurb: '머리 위에 빛의 고리를 띤 아기 천사. 빛을 검으로 쓰는 길과 빛을 치유로 쓰는 길로 나뉜다.',
    evo: [
      { to: 'angel_A', role: '공격형', lv: 5, gold: 150, stones: 2 },
      { to: 'angel_B', role: '회복형', lv: 5, gold: 150, stones: 2 }
    ]
  },
  angel_A: {
    id: 'angel_A', name: '섬광천사', element: 'light', rarity: 'epic', stage: 'mature', role: '공격형',
    img: 'img/angel_A.webp', atkStyle: 'melee',
    stats: { hp: 410, atk: 94, def: 50, spd: 118 },
    skills: ['angelA_basic', 'angelA_s1', 'angelA_s2', 'angelA_s3'],
    passive: { name: '광휘', desc: '아군 전체의 공격력이 10% 올라간다.', stat: 'atk', pct: 0.10, scope: 'team' },
    blurb: '빛을 검으로 바꿔 싸우는 성광천사의 공격형 갈래.',
    evo: []
  },
  angel_B: {
    id: 'angel_B', name: '치유천사', element: 'light', rarity: 'epic', stage: 'mature', role: '회복형',
    img: 'img/angel_B.webp', atkStyle: 'ranged',
    stats: { hp: 450, atk: 74, def: 60, spd: 108 },
    skills: ['angelB_basic', 'angelB_s1', 'angelB_s2', 'angelB_s3'],
    passive: { name: '자애', desc: '아군 전체의 방어력이 15% 올라간다.', stat: 'def', pct: 0.15, scope: 'team' },
    blurb: '빛으로 아군을 치유하는 성광천사의 회복형 갈래.',
    evo: []
  },

  /* ===== LEGENDARIES ===== */
  dragon_light: {
    id: 'dragon_light', name: '성광 드래곤', element: 'light', rarity: 'legend', stage: 'legend', role: '공격형',
    img: 'img/dragon_light.webp', atkStyle: 'ranged',
    stats: { hp: 800, atk: 152, def: 108, spd: 124 },
    skills: ['dragonL_basic', 'dragonL_s1', 'dragonL_s2', 'dragonL_s3'],
    passive: { name: '성광의 위엄', desc: '아군 전체의 공격력이 15% 올라간다.', stat: 'atk', pct: 0.15, scope: 'team' },
    blurb: '빛의 성역을 지키는 전설의 드래곤. 성광의 브레스와 천상의 심판으로 모든 어둠을 태워 버린다.',
    evo: []
  },
  vampire_dark: {
    id: 'vampire_dark', name: '밤의 군주', element: 'dark', rarity: 'legend', stage: 'legend', role: '공격형',
    img: 'img/vampire_dark.webp', atkStyle: 'ranged',
    stats: { hp: 740, atk: 156, def: 98, spd: 132 },
    skills: ['vampD_basic', 'vampD_s1', 'vampD_s2', 'vampD_s3'],
    passive: { name: '밤의 지배', desc: '아군 전체의 방어력이 18% 올라간다.', stat: 'def', pct: 0.18, scope: 'team' },
    blurb: '월식 아래에서만 모습을 드러내는 전설의 군주. 어둠의 참격과 영원한 밤으로 적을 집어삼킨다.',
    evo: []
  }
};

/* ============================================================
   SUMMON (알 가챠)
   ============================================================ */

const SUMMON_POOLS = {
  normal: {
    id: 'normal', name: '일반 알', desc: '불·물·땅 몬스터가 주로 나와요. 가끔 레어·에픽도!',
    costGold: 100,
    entries: [
      { id: 'lion', w: 20 },
      { id: 'seal', w: 20 },
      { id: 'rhino', w: 20 },
      { id: 'dino', w: 18 },
      { id: 'mech', w: 16 },
      { id: 'angel', w: 6 }
    ]
  },
  special: {
    id: 'special', name: '성광·월식 알', desc: '빛·어둠 몬스터만 나와요. 아주 낮은 확률로 전설 등장!',
    costStones: 4, costGold: 600,
    entries: [
      { id: 'angel', w: 46 },
      { id: 'angel_A', w: 10 },
      { id: 'angel_B', w: 10 },
      { id: 'mech', w: 12 },
      { id: 'mech_A', w: 4 },
      { id: 'mech_B', w: 4 },
      { id: 'dragon_light', w: 4 },
      { id: 'vampire_dark', w: 4 }
    ]
  }
};

/* ============================================================
   CHAPTERS & STAGES (5 chapter themes: forest / volcano / ocean / temple / eclipse)
   ============================================================ */

const CHAPTERS = [
  {
    id: 'ch1', no: 1, name: '잎새 숲', element: 'earth', theme: 'forest',
    desc: '땅의 기운이 가득한 숲. 잎새수룡과 땅 코뿔소가 살아간다.',
    stages: [
      { id: 'ch1_1', name: '숲 입구',          enemies: [{ id: 'dino', lv: 1 }],                                                   exp: 40,  gold: 80,  stones: 1, guaranteeFirstCapture: true, foeScale: 0.50 },
      { id: 'ch1_2', name: '이끼 오솔길',      enemies: [{ id: 'dino', lv: 2 }, { id: 'rhino', lv: 2 }],                             exp: 65,  gold: 60,  stones: 1, foeScale: 0.60 },
      { id: 'ch1_3', name: '고목 언덕',        enemies: [{ id: 'dino', lv: 3 }, { id: 'rhino', lv: 3 }, { id: 'dino', lv: 3 }],      exp: 95,  gold: 75,  stones: 1, foeScale: 0.66 },
      { id: 'ch1_4', name: '초목갑룡의 둥지',  enemies: [{ id: 'dino', lv: 4 }, { id: 'dino_B', lv: 5 }, { id: 'dino', lv: 4 }],    exp: 150, gold: 120, stones: 2, boss: true, foeScale: 0.70 }
    ]
  },
  {
    id: 'ch2', no: 2, name: '불꽃 화산', element: 'fire', theme: 'volcano',
    desc: '용암이 흐르는 화산 지대. 불 사자 일족이 영역을 지킨다.',
    stages: [
      { id: 'ch2_1', name: '용암 자락',        enemies: [{ id: 'lion', lv: 4 }, { id: 'lion', lv: 4 }],                              exp: 90,  gold: 80,  stones: 1, foeScale: 0.76 },
      { id: 'ch2_2', name: '재의 계곡',        enemies: [{ id: 'lion', lv: 5 }, { id: 'rhino_B', lv: 5 }, { id: 'lion', lv: 5 }],   exp: 120, gold: 95,  stones: 1, foeScale: 0.80 },
      { id: 'ch2_3', name: '불꽃 광장',        enemies: [{ id: 'lion_B', lv: 6 }, { id: 'lion', lv: 6 }, { id: 'lion_B', lv: 6 }], exp: 150, gold: 120, stones: 1, foeScale: 0.82 },
      { id: 'ch2_4', name: '불꽃 피에로의 무대', enemies: [{ id: 'lion', lv: 6 }, { id: 'lion_B', lv: 7 }, { id: 'lion_A', lv: 7 }], exp: 220, gold: 190, stones: 2, boss: true, foeScale: 0.84 }
    ]
  },
  {
    id: 'ch3', no: 3, name: '톱니 호수', element: 'water', theme: 'ocean',
    desc: '물속에 톱니가 잠든 호수. 물개와 톱니그라가 물길을 지킨다.',
    stages: [
      { id: 'ch3_1', name: '잔잔한 물가',      enemies: [{ id: 'seal', lv: 7 }, { id: 'seal', lv: 7 }],                              exp: 160, gold: 130, stones: 1, foeScale: 0.80 },
      { id: 'ch3_2', name: '톱니 수로',        enemies: [{ id: 'mech', lv: 8 }, { id: 'seal_A', lv: 8 }, { id: 'mech', lv: 8 }],    exp: 200, gold: 160, stones: 1, foeScale: 0.84 },
      { id: 'ch3_3', name: '수문 앞',          enemies: [{ id: 'mech', lv: 8 }, { id: 'seal_B', lv: 9 }, { id: 'mech_A', lv: 9 }], exp: 250, gold: 200, stones: 1, foeScale: 0.86 },
      { id: 'ch3_4', name: '철벽톱니의 수문',  enemies: [{ id: 'mech', lv: 9 }, { id: 'mech_B', lv: 10 }, { id: 'mech', lv: 9 }],  exp: 320, gold: 260, stones: 2, boss: true, foeScale: 0.86 }
    ]
  },
  {
    id: 'ch4', no: 4, name: '성광 성역', element: 'light', theme: 'temple',
    desc: '빛의 기운이 감도는 성역. 귀한 빛 속성 몬스터만 모습을 드러낸다.',
    stages: [
      { id: 'ch4_1', name: '성광 회랑',        enemies: [{ id: 'angel', lv: 10 }, { id: 'angel', lv: 10 }],                            exp: 260, gold: 200, stones: 1, foeScale: 0.82 },
      { id: 'ch4_2', name: '빛의 제단',        enemies: [{ id: 'angel', lv: 11 }, { id: 'angel_A', lv: 11 }, { id: 'angel', lv: 11 }], exp: 320, gold: 240, stones: 1, foeScale: 0.84 },
      { id: 'ch4_3', name: '섬광천사의 성문',  enemies: [{ id: 'angel_B', lv: 12 }, { id: 'angel_A', lv: 12 }, { id: 'angel', lv: 12 }], exp: 420, gold: 330, stones: 3, boss: true, foeScale: 0.84 }
    ]
  },
  {
    id: 'ch5', no: 5, name: '월식 심연', element: 'dark', theme: 'eclipse',
    desc: '월식이 머무는 심연. 전설의 밤의 군주와 성광 드래곤이 기다린다.',
    stages: [
      { id: 'ch5_1', name: '월식의 문턱',      enemies: [{ id: 'vampire_dark', lv: 12 }, { id: 'angel_B', lv: 12 }],                 exp: 400, gold: 320, stones: 2, foeScale: 0.74 },
      { id: 'ch5_2', name: '어둠의 회랑',      enemies: [{ id: 'vampire_dark', lv: 13 }, { id: 'vampire_dark', lv: 13 }],           exp: 480, gold: 380, stones: 2, foeScale: 0.76 },
      { id: 'ch5_3', name: '성광과 월식',      enemies: [{ id: 'dragon_light', lv: 13 }, { id: 'vampire_dark', lv: 13 }, { id: 'angel_A', lv: 12 }], exp: 600, gold: 500, stones: 3, boss: true, foeScale: 0.74 },
      { id: 'ch5_4', name: '태초의 빛',        enemies: [{ id: 'vampire_dark', lv: 14 }, { id: 'dragon_light', lv: 14 }, { id: 'vampire_dark', lv: 14 }], exp: 800, gold: 700, stones: 5, boss: true, foeScale: 0.70 }
    ]
  }
];

/* flat stage list */
const STAGES = [];
CHAPTERS.forEach(function (ch) {
  ch.stages.forEach(function (st) {
    st.chapter = ch.id;
    st.theme = ch.theme;
    st.chapterName = ch.no + '장 · ' + ch.name;
    STAGES.push(st);
  });
});

/* all monsters in the roster have finished art */
Object.keys(MONSTERS).forEach(function (id) { MONSTERS[id].ready = true; });

/* ordered roster for dex / evolution listing */
const MONSTER_ORDER = Object.keys(MONSTERS);
