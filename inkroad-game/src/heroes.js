// 잉크로드 - 영웅·아이템·병사·괴수 정보
// 숫자를 바꾸면 게임의 균형이 바뀝니다.
//   hp/hpL  : 체력 / 레벨마다 늘어나는 체력      mp/mpL : 마나 / 레벨마다
//   ad/adL  : 공격력 / 레벨마다                   as     : 1초에 때리는 횟수
//   range   : 기본 공격 거리 (몸 가장자리 사이)    armor  : 방어력 (100이면 받는 피해 절반)
// 기술: cd = 재사용 대기(초), mana = 드는 마나, minLevel = 열리는 레벨
//       ai = 컴퓨터가 이 기술을 언제 쓰는지 알려 주는 꼬리표, aiRange = 쓸 거리
//         enemy(적에게 던짐) · engage(적에게 돌진) · escape(도망) · self(싸울 때 나에게)
//         aoeSelf(내 주변 범위) · heal(아군 회복) · mask(자르 가면 바꾸기)
window.IR = window.IR || {};

(function (IR) {
  const clampToRange = (u, tx, ty, max) => {
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy) || 1;
    if (d <= max) return { x: tx, y: ty };
    return { x: u.x + (dx / d) * max, y: u.y + (dy / d) * max };
  };
  const dirTo = (u, tx, ty) => {
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy) || 1;
    return { dx: dx / d, dy: dy / d };
  };
  const S = { skill: true };

  IR.HEROES = {
    // ── 새벽 왕국 출신 ───────────────────────────────
    bran: {
      name: '바위등 브란', role: '수호자', home: 'dawn', tex: 'hero-bran', ranged: false, lane: 'north',
      hp: 780, hpL: 105, mp: 280, mpL: 35, ad: 52, adL: 3.5, as: 0.8, range: 70, speed: 320, armor: 25,
      hpRegen: 5, mpRegen: 5,
      intro: '단단한 몸으로 앞에서 맞아 주고, 적을 기절시킵니다.',
      skills: {
        Q: {
          name: '바위 던지기', cd: 7, mana: 40, ai: 'enemy', aiRange: 640,
          desc: '바위를 던져 처음 맞은 적에게 피해 + 1.5초 느리게',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1100, range: 660, width: 60, pierce: false, tex: 'fx-rock',
              onHit: (t) => { w.damage(u, t, 60 + 20 * u.level, S); w.applyStatus(t, { slow: 0.4, slowDur: 1.5 }); } });
          },
        },
        W: {
          name: '돌벽 쾅', cd: 12, mana: 50, ai: 'aoeSelf', aiRange: 170,
          desc: '땅을 내리쳐 주변 적에게 피해 + 0.8초 기절',
          cast(w, u) {
            w.area({ owner: u, x: u.x, y: u.y, r: 175, delay: 0.15, color: 0x8a7a5a,
              onHit: (t) => { w.damage(u, t, 50 + 18 * u.level, S); w.applyStatus(t, { stun: 0.8 }); } });
          },
        },
        E: {
          name: '굳은 등', cd: 14, mana: 40, ai: 'self',
          desc: '3초 보호막 + 4초 동안 방어력 크게 오름',
          cast(w, u) {
            w.applyStatus(u, { shield: 110 + 30 * u.level, shieldDur: 3 });
            w.addBuff(u, 'stoneback', 4, { armor: 40 });
          },
        },
        R: {
          name: '성벽 내리기', cd: 70, mana: 100, minLevel: 6, ai: 'enemy', aiRange: 600,
          desc: '가리킨 곳에 성벽 조각을 떨어뜨려 피해 + 1.25초 기절',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 600);
            w.area({ owner: u, x: p.x, y: p.y, r: 230, delay: 0.5, color: 0x8a7a5a,
              onHit: (t) => { w.damage(u, t, 140 + 30 * u.level, S); w.applyStatus(t, { stun: 1.25 }); } });
          },
        },
      },
    },

    sea: {
      name: '물결검 세아', role: '검사', home: 'dawn', tex: 'hero-sea', ranged: false, lane: 'north',
      hp: 700, hpL: 94, mp: 300, mpL: 40, ad: 60, adL: 4.5, as: 0.9, range: 70, speed: 330, armor: 22,
      hpRegen: 4, mpRegen: 5,
      intro: '물결을 날리고 미끄러지듯 파고드는 근접 싸움꾼.',
      skills: {
        Q: {
          name: '물결 베기', cd: 5, mana: 35, ai: 'enemy', aiRange: 460,
          desc: '바라보는 쪽으로 물결을 날려 지나가는 적 모두에게 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 14, dx, dy, speed: 1300, range: 470, width: 90, pierce: true, tex: 'fx-wave',
              onHit: (t) => w.damage(u, t, 55 + 15 * u.level + 0.6 * u.ad, S) });
          },
        },
        W: {
          name: '물방울 방패', cd: 14, mana: 50, ai: 'self',
          desc: '3초 동안 피해를 막는 보호막 + 2초 동안 빨라짐',
          cast(w, u) { w.applyStatus(u, { shield: 70 + 25 * u.level, shieldDur: 3, haste: 0.3, hasteDur: 2 }); },
        },
        E: {
          name: '물살 미끄러지기', cd: 10, mana: 40, isDash: true, ai: 'engage', aiRange: 320,
          desc: '가리킨 쪽으로 미끄러지듯 돌진, 지나간 적에게 피해',
          cast(w, u, tx, ty) {
            w.dash(u, tx, ty, { maxDist: 320, speed: 1500, onPass: (t) => w.damage(u, t, 35 + 12 * u.level + 0.4 * u.ad, S) });
          },
        },
        R: {
          name: '해일', cd: 55, mana: 100, minLevel: 6, ai: 'enemy', aiRange: 640,
          desc: '가리킨 곳에 큰 물결을 일으켜 큰 피해 + 2초 동안 느리게',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 650);
            w.area({ owner: u, x: p.x, y: p.y, r: 220, delay: 0.6, color: 0x3d7fb8,
              onHit: (t) => { w.damage(u, t, 180 + 35 * u.level + 0.8 * u.ad, S); w.applyStatus(t, { slow: 0.4, slowDur: 2 }); } });
          },
        },
      },
    },

    oren: {
      name: '별잉크 오렌', role: '마법사', home: 'dawn', tex: 'hero-oren', ranged: true, projTex: 'fx-star', projSpeed: 1000, lane: 'mid',
      hp: 520, hpL: 78, mp: 380, mpL: 50, ad: 48, adL: 3, as: 0.75, range: 440, speed: 320, armor: 12,
      hpRegen: 3, mpRegen: 7,
      intro: '멀리서 별자리를 그려 큰 범위 피해를 줍니다. 몸은 약해요.',
      skills: {
        Q: {
          name: '별똥 잉크', cd: 5, mana: 45, ai: 'enemy', aiRange: 740, farm: true,
          desc: '가리킨 곳에 잉크 별똥을 떨어뜨려 범위 피해',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 750);
            w.area({ owner: u, x: p.x, y: p.y, r: 140, delay: 0.5, color: 0x6a5acd,
              onHit: (t) => w.damage(u, t, 60 + 18 * u.level, S) });
          },
        },
        W: {
          name: '별자리 묶기', cd: 10, mana: 50, ai: 'enemy', aiRange: 740,
          desc: '별빛을 날려 처음 맞은 적을 1.2초 묶고 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1150, range: 760, width: 55, pierce: false, tex: 'fx-star',
              onHit: (t) => { w.damage(u, t, 40 + 13 * u.level, S); w.applyStatus(t, { root: 1.2 }); } });
          },
        },
        E: {
          name: '반짝 걸음', cd: 14, mana: 50, isDash: true, ai: 'escape',
          desc: '가리킨 쪽으로 순식간에 이동',
          cast(w, u, tx, ty) { w.dash(u, tx, ty, { maxDist: 300, speed: 3200 }); },
        },
        R: {
          name: '별폭발', cd: 70, mana: 120, minLevel: 6, ai: 'enemy', aiRange: 700,
          desc: '넓은 곳에 별을 모아 1초 뒤 아주 큰 피해',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 720);
            w.area({ owner: u, x: p.x, y: p.y, r: 270, delay: 1.0, color: 0x6a5acd,
              onHit: (t) => w.damage(u, t, 185 + 36 * u.level, S) });
          },
        },
      },
    },

    // ── 황혼 부족 출신 ───────────────────────────────
    kiri: {
      name: '덩굴활 키리', role: '사수', home: 'dusk', tex: 'hero-kiri', ranged: true, projTex: 'fx-arrow', projSpeed: 1100, lane: 'south',
      hp: 580, hpL: 86, mp: 300, mpL: 40, ad: 57, adL: 4.5, as: 0.88, range: 440, speed: 320, armor: 14,
      hpRegen: 3, mpRegen: 5,
      intro: '꾸준한 원거리 공격. 아이템이 쌓일수록 강해집니다.',
      skills: {
        Q: {
          name: '덩굴 화살', cd: 8, mana: 40, ai: 'enemy', aiRange: 760,
          desc: '처음 맞은 적에게 피해를 주고 1초 동안 덩굴로 묶음',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1200, range: 800, width: 55, pierce: false, tex: 'fx-vine',
              onHit: (t) => { w.damage(u, t, 50 + 18 * u.level + 0.6 * u.ad, S); w.applyStatus(t, { root: 1.0 }); } });
          },
        },
        W: {
          name: '바람 손놀림', cd: 12, mana: 40, ai: 'self',
          desc: '4초 동안 공격 속도 50% 빨라짐',
          cast(w, u) { w.addBuff(u, 'windhand', 4, { as: 0.5 }); },
        },
        E: {
          name: '뒤구르기', cd: 12, mana: 30, isDash: true, ai: 'escape',
          desc: '가리킨 쪽으로 재빨리 굴러 이동',
          cast(w, u, tx, ty) { w.dash(u, tx, ty, { maxDist: 280, speed: 1300 }); },
        },
        R: {
          name: '덩굴 비', cd: 60, mana: 100, minLevel: 6, ai: 'enemy', aiRange: 700,
          desc: '가리킨 곳에 덩굴 화살 비를 내려 피해 + 2초 동안 느리게',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 700);
            w.area({ owner: u, x: p.x, y: p.y, r: 200, delay: 0.8, color: 0xc4603a,
              onHit: (t) => { w.damage(u, t, 150 + 30 * u.level + 0.6 * u.ad, S); w.applyStatus(t, { slow: 0.5, slowDur: 2 }); } });
          },
        },
      },
    },

    muga: {
      name: '모닥불 무가', role: '길잡이', home: 'dusk', tex: 'hero-muga', ranged: true, projTex: 'fx-ember', projSpeed: 950, lane: 'south',
      hp: 610, hpL: 90, mp: 360, mpL: 45, ad: 48, adL: 3.3, as: 0.78, range: 420, speed: 325, armor: 18,
      hpRegen: 4, mpRegen: 7,
      intro: '불씨를 나눠 아군을 회복시키고 빠르게 만들어 줍니다.',
      skills: {
        Q: {
          name: '불씨 던지기', cd: 6, mana: 35, ai: 'enemy', aiRange: 640,
          desc: '불씨를 던져 지나가는 적 모두에게 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1000, range: 660, width: 70, pierce: true, tex: 'fx-ember',
              onHit: (t) => w.damage(u, t, 65 + 21 * u.level, S) });
          },
        },
        W: {
          name: '불씨 나눔', cd: 9, mana: 55, ai: 'heal', aiRange: 450,
          desc: '나와 주변 아군 영웅의 체력을 회복',
          cast(w, u) {
            for (const a of w.alliesNear(u, 450)) w.heal(u, a, 70 + 25 * u.level);
            w.ring(u.x, u.y, 450, 0xe8a040);
          },
        },
        E: {
          name: '불길 걸음', cd: 14, mana: 40, ai: 'self',
          desc: '나와 주변 아군이 2.5초 동안 30% 빨라짐',
          cast(w, u) {
            for (const a of w.alliesNear(u, 450)) w.applyStatus(a, { haste: 0.3, hasteDur: 2.5 });
            w.ring(u.x, u.y, 450, 0xe8a040);
          },
        },
        R: {
          name: '큰 모닥불', cd: 70, mana: 120, minLevel: 6, ai: 'heal', aiRange: 500,
          desc: '가리킨 곳에 모닥불을 피워 안의 아군은 크게 회복, 적은 피해',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 500);
            w.area({ owner: u, x: p.x, y: p.y, r: 260, delay: 0.4, color: 0xe8a040,
              onHit: (t) => w.damage(u, t, 120 + 30 * u.level, S),
              onAlly: (a) => w.heal(u, a, 150 + 40 * u.level) });
          },
        },
      },
    },

    jar: {
      name: '뿔가면 자르', role: '검사', home: 'dusk', tex: 'hero-jar', ranged: false, lane: 'north',
      hp: 730, hpL: 100, mp: 260, mpL: 30, ad: 59, adL: 4.6, as: 0.85, range: 70, speed: 335, armor: 20,
      hpRegen: 4, mpRegen: 4,
      intro: '공격 가면과 방어 가면을 바꿔 쓰는 싸움꾼.',
      skills: {
        Q: {
          name: '뿔 들이받기', cd: 9, mana: 40, isDash: true, ai: 'engage', aiRange: 300,
          desc: '가리킨 쪽으로 돌진, 지나간 적에게 피해 + 1초 느리게',
          cast(w, u, tx, ty) {
            w.dash(u, tx, ty, { maxDist: 300, speed: 1400,
              onPass: (t) => { w.damage(u, t, 60 + 18 * u.level + 0.6 * u.ad, S); w.applyStatus(t, { slow: 0.4, slowDur: 1.2 }); } });
          },
        },
        W: {
          name: '가면 바꾸기', cd: 3, mana: 0, ai: 'mask',
          desc: '공격 가면(공격력·공격 속도↑) ↔ 방어 가면(방어력·회복↑)',
          cast(w, u) { u.mask = u.mask === 'defense' ? 'attack' : 'defense'; w.emit('mask', { hero: u }); },
        },
        E: {
          name: '크게 휘두르기', cd: 7, mana: 35, ai: 'aoeSelf', aiRange: 190, farm: true,
          desc: '주변을 크게 휘둘러 모든 적에게 피해',
          cast(w, u) {
            w.area({ owner: u, x: u.x, y: u.y, r: 190, delay: 0.1, color: 0x7a3418,
              onHit: (t) => w.damage(u, t, 55 + 18 * u.level + 0.7 * u.ad, S) });
          },
        },
        R: {
          name: '광폭', cd: 70, mana: 80, minLevel: 6, ai: 'self',
          desc: '6초 동안 공격 속도·이동 속도가 크게 오르고 때릴 때 체력 회복',
          cast(w, u) { w.addBuff(u, 'frenzy', 6, { as: 0.5, ms: 45, lifesteal: 0.3 }); },
        },
      },
    },
  };
  IR.HERO_ORDER = ['bran', 'sea', 'oren', 'kiri', 'muga', 'jar'];

  // ── 아이템 (4갈래 × 기본 3 + 완성 3) ─────────────────
  // from: 이 기본 아이템을 가지고 있으면 그 값만큼 싸게 사고, 기본 아이템은 완성 아이템으로 바뀝니다.
  // 이동 아이템(신발)은 하나만 가질 수 있습니다.
  IR.ITEMS = {
    dagger: { cat: '공격', name: '잉크 단검', cost: 350, ad: 12 },
    feather: { cat: '공격', name: '바람 깃털', cost: 350, as: 0.15 },
    hunter: { cat: '공격', name: '사냥꾼 칼', cost: 400, ad: 8, lifesteal: 0.06 },
    greatsword: { cat: '공격', name: '먹구름 대검', cost: 1300, ad: 45, from: 'dagger', done: true },
    stormbow: { cat: '공격', name: '폭풍 활', cost: 1400, as: 0.4, ad: 15, from: 'feather', done: true },
    bloodink: { cat: '공격', name: '피의 잉크칼', cost: 1500, ad: 30, lifesteal: 0.15, from: 'hunter', done: true },

    vest: { cat: '방어', name: '가죽 조끼', cost: 300, armor: 12 },
    belt: { cat: '방어', name: '튼튼한 허리띠', cost: 350, hp: 160 },
    moss: { cat: '방어', name: '이끼 반지', cost: 300, regen: 3 },
    stonemail: { cat: '방어', name: '바위껍질 갑옷', cost: 1400, armor: 40, hp: 200, from: 'vest', done: true },
    giantbelt: { cat: '방어', name: '거인의 허리띠', cost: 1300, hp: 550, from: 'belt', done: true },
    oakshield: { cat: '방어', name: '고목 방패', cost: 1500, hp: 300, armor: 20, regen: 6, from: 'moss', done: true },

    stardust: { cat: '마법', name: '별가루 주머니', cost: 350, sp: 0.12 },
    inkpot: { cat: '마법', name: '푸른 잉크병', cost: 300, mp: 200, mpRegen: 3 },
    hourglass: { cat: '마법', name: '작은 모래시계', cost: 400, cdr: 0.1 },
    starstaff: { cat: '마법', name: '별자리 지팡이', cost: 1300, sp: 0.35, from: 'stardust', done: true },
    sageink: { cat: '마법', name: '현자의 잉크병', cost: 1400, mp: 400, mpRegen: 5, cdr: 0.15, sp: 0.1, from: 'inkpot', done: true },
    compass: { cat: '마법', name: '시간의 나침반', cost: 1500, cdr: 0.25, sp: 0.15, from: 'hourglass', done: true },

    shoes: { cat: '이동', name: '가벼운 신', cost: 300, ms: 30 },
    cloak: { cat: '이동', name: '바람 망토', cost: 350, ms: 20, armor: 6 },
    sandals: { cat: '이동', name: '나그네 짚신', cost: 350, ms: 20, regen: 2 },
    galeboots: { cat: '이동', name: '질풍 장화', cost: 900, ms: 60, from: 'shoes', done: true },
    shadowboots: { cat: '이동', name: '그림자 장화', cost: 1000, ms: 50, armor: 15, from: 'cloak', done: true },
    travelboots: { cat: '이동', name: '여행자 장화', cost: 900, ms: 50, regen: 5, from: 'sandals', done: true },
  };
  IR.ITEM_CATS = ['공격', '방어', '마법', '이동'];
  IR.STAT_NAMES = { ad: '공격력', as: '공격 속도', lifesteal: '흡혈', armor: '방어력', hp: '체력', regen: '초당 회복', sp: '기술 피해', mp: '마나', mpRegen: '초당 마나', cdr: '재사용 감소', ms: '이동 속도' };
  IR.PCT_STATS = { as: 1, lifesteal: 1, sp: 1, cdr: 1 };

  // 컴퓨터 영웅이 사는 순서
  IR.BUILDS = {
    bran: ['belt', 'cloak', 'giantbelt', 'vest', 'stonemail', 'shadowboots', 'moss', 'oakshield', 'hourglass', 'compass', 'hunter', 'bloodink'],
    sea: ['dagger', 'shoes', 'greatsword', 'hunter', 'bloodink', 'galeboots', 'vest', 'stonemail', 'belt', 'giantbelt', 'feather', 'stormbow'],
    oren: ['stardust', 'shoes', 'starstaff', 'hourglass', 'compass', 'galeboots', 'inkpot', 'sageink', 'belt', 'giantbelt', 'vest', 'stonemail'],
    kiri: ['feather', 'shoes', 'stormbow', 'hunter', 'bloodink', 'galeboots', 'dagger', 'greatsword', 'vest', 'stonemail', 'belt', 'giantbelt'],
    muga: ['inkpot', 'sandals', 'sageink', 'moss', 'oakshield', 'travelboots', 'hourglass', 'compass', 'stardust', 'starstaff', 'belt', 'giantbelt'],
    jar: ['hunter', 'shoes', 'bloodink', 'belt', 'giantbelt', 'galeboots', 'dagger', 'greatsword', 'vest', 'stonemail', 'moss', 'oakshield'],
  };


  // ── 병사·건물·괴수 ───────────────────────────────
  IR.UNITS = {
    melee: { hp: 300, ad: 14, as: 0.8, range: 40, speed: 200, r: 16, xp: 60, gold: 20, aggro: 330 },
    ranged: { hp: 220, ad: 22, as: 0.7, range: 300, speed: 200, r: 14, xp: 40, gold: 15, aggro: 360 },
    tower: { hp: 1800, r: 30, range: 520, as: 0.9, heroDmg: 150, minionPct: 0.4, gold: 150 },
    core: { hp: 2600, r: 55 },
    WAVE_EVERY: 30,     // 병사 무리가 나오는 간격(초)
    FIRST_WAVE: 5,      // 첫 병사가 나오는 시간(초)
    START_GOLD: 500,
    GOLD_PER_SEC: 2,
  };

  // 중립 괴수: 맞으면 때린 영웅을 쫓아오고, 집에서 멀어지면 돌아가 체력을 회복합니다.
  IR.MONSTERS = {
    beast: { name: '숲 짐승', tex: 'mon-beast', hp: 560, ad: 26, as: 0.8, range: 50, speed: 260, r: 22,
      xp: 90, gold: 50, first: 60, respawn: 75, leash: 420 },
    turtle: { name: '먹물 거북', tex: 'mon-turtle', hp: 2600, ad: 55, as: 0.7, range: 70, speed: 140, r: 48,
      xp: 220, gold: 150, first: 120, respawn: 180, leash: 380, team: true,
      reward: '잡은 팀 영웅 전원: 90초 동안 공격력·기술 피해 20%↑, 회복↑' },
    golem: { name: '나침반 골렘', tex: 'mon-golem', hp: 4800, ad: 90, as: 0.6, range: 80, speed: 130, r: 52,
      xp: 300, gold: 200, first: 600, respawn: 240, leash: 380, team: true,
      reward: '잡은 팀 병사: 2분 동안 크게 강해짐' },
  };

  IR.xpNeed = (level) => 280 + 110 * (level - 1); // 길 하나를 혼자 맡아도 15~20분에 최고 레벨쯤
  IR.MAX_LEVEL = 15;
})(window.IR);
