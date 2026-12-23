// 잉크로드 - 영웅·아이템·병사·괴수 정보
// 숫자를 바꾸면 게임의 균형이 바뀝니다.
//   hp/hpL  : 체력 / 레벨마다 늘어나는 체력      mp/mpL : 마나 / 레벨마다
//   ad/adL  : 공격력 / 레벨마다                   as     : 1초에 때리는 횟수
//   range   : 기본 공격 거리 (몸 가장자리 사이)    armor  : 방어력 (100이면 받는 피해 절반)
// 기술: cd = 재사용 대기(초), mana = 드는 마나, minLevel = 열리는 레벨
//       ai = 컴퓨터가 이 기술을 언제 쓰는지 알려 주는 꼬리표, aiRange = 쓸 거리
//         enemy(적에게 던짐) · engage(적에게 돌진) · escape(도망) · self(싸울 때 나에게)
//         aoeSelf(내 주변 범위) · heal(아군 회복) · mask(자르 가면 바꾸기)
//         execute(체력 낮은 적 마무리) · stealth(숨어서 다가가기) · allyShield(다친 아군에게 보호막)
// 기술 효과 도구(units.js): damage 피해 · applyStatus 상태(slow 느리게, root 묶기, stun 기절, silence 침묵,
//   shield 보호막, haste 빠르게, stealth 투명, taunt 도발) · push/pushDir 밀치기·끌어당기기
//   skillshot 날아가는 것 · area 잠시 뒤 터지는 범위 · zone 오래 남는 장판·덫 · dash 돌진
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
          name: '수호 맹세', cd: 14, mana: 50, ai: 'allyShield', aiRange: 550,
          desc: '나에게 보호막 + 방어력↑, 가장 다친 가까운 아군에게도 보호막',
          cast(w, u) {
            w.applyStatus(u, { shield: 100 + 28 * u.level, shieldDur: 3 });
            w.addBuff(u, 'stoneback', 4, { armor: 35 });
            const a = w.alliesNear(u, 550).filter((x) => x !== u).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
            if (a) { w.applyStatus(a, { shield: 80 + 24 * u.level, shieldDur: 3 }); w.ring(a.x, a.y, 70, 0x9fd3ee); }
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
          name: '해일', cd: 60, mana: 100, minLevel: 6, ai: 'enemy', aiRange: 600,
          desc: '큰 물결을 앞으로 보내 맞은 적 모두에게 큰 피해 + 뒤로 밀어내고 느리게',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 14, dx, dy, speed: 1000, range: 720, width: 200, pierce: true, tex: 'fx-wave', scale: 2.2,
              onHit: (t) => { w.damage(u, t, 170 + 34 * u.level + 0.8 * u.ad, S); w.pushDir(t, dx, dy, 240, 1100); w.applyStatus(t, { slow: 0.4, slowDur: 2 }); } });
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
          name: '별자리 봉인', cd: 11, mana: 55, ai: 'enemy', aiRange: 740,
          desc: '별빛을 날려 처음 맞은 적을 1.2초 묶고 침묵(기술 못 씀) + 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1150, range: 760, width: 55, pierce: false, tex: 'fx-star',
              onHit: (t) => { w.damage(u, t, 40 + 13 * u.level, S); w.applyStatus(t, { root: 1.2, silence: 1.2 }); } });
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
      hp: 570, hpL: 84, mp: 300, mpL: 40, ad: 55, adL: 4.4, as: 0.88, range: 440, speed: 320, armor: 14,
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
          desc: '가리킨 곳에 3초 동안 덩굴 화살 비. 안에 있는 적은 계속 피해 + 크게 느려짐',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 700);
            w.zone({ owner: u, x: p.x, y: p.y, r: 220, dur: 3, every: 0.5, firstTick: 0.3, color: 0xc4603a,
              onTick: (t) => { w.damage(u, t, 28 + 6 * u.level + 0.12 * u.ad, S); w.applyStatus(t, { slow: 0.5, slowDur: 0.7 }); } });
          },
        },
      },
    },

    muga: {
      name: '모닥불 무가', role: '길잡이', home: 'dusk', tex: 'hero-muga', ranged: true, projTex: 'fx-ember', projSpeed: 950, lane: 'south',
      hp: 630, hpL: 92, mp: 360, mpL: 45, ad: 48, adL: 3.3, as: 0.78, range: 420, speed: 325, armor: 18,
      hpRegen: 4, mpRegen: 7,
      intro: '불씨를 나눠 아군을 회복시키고 빠르게 만들어 줍니다.',
      skills: {
        Q: {
          name: '불씨 밭', cd: 7, mana: 40, ai: 'enemy', aiRange: 640, farm: true,
          desc: '가리킨 곳에 2초 동안 타는 불밭. 안의 적은 계속 피해 + 조금 느려짐',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 640);
            w.zone({ owner: u, x: p.x, y: p.y, r: 150, dur: 2, every: 0.5, firstTick: 0.2, color: 0xe8a040,
              onTick: (t) => { w.damage(u, t, 25 + 8 * u.level, S); w.applyStatus(t, { slow: 0.25, slowDur: 0.6 }); } });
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
      hp: 710, hpL: 97, mp: 260, mpL: 30, ad: 58, adL: 4.5, as: 0.85, range: 70, speed: 335, armor: 20,
      hpRegen: 4, mpRegen: 4,
      intro: '공격 가면과 방어 가면을 바꿔 쓰는 싸움꾼.',
      skills: {
        Q: {
          name: '뿔 들이받기', cd: 9, mana: 40, isDash: true, ai: 'engage', aiRange: 300,
          desc: '가리킨 쪽으로 돌진, 부딪힌 적에게 피해 + 앞으로 밀어냄',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.dash(u, tx, ty, { maxDist: 300, speed: 1400,
              onPass: (t) => { w.damage(u, t, 60 + 18 * u.level + 0.6 * u.ad, S); w.pushDir(t, dx, dy, 180, 1500); w.applyStatus(t, { slow: 0.3, slowDur: 1 }); } });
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

    // ── 새벽 왕국 출신 (5단계에 더함) ───────────────────
    lumi: {
      name: '등불지기 루미', role: '길잡이', home: 'dawn', tex: 'hero-lumi', ranged: true, projTex: 'fx-light', projSpeed: 1000, lane: 'south',
      hp: 600, hpL: 88, mp: 360, mpL: 45, ad: 47, adL: 3.2, as: 0.76, range: 430, speed: 325, armor: 17,
      hpRegen: 4, mpRegen: 7,
      intro: '등불로 아군을 지키고, 눈부신 빛으로 적의 기술을 막습니다.',
      skills: {
        Q: {
          name: '눈부신 빛', cd: 8, mana: 45, ai: 'enemy', aiRange: 700,
          desc: '빛 구슬을 날려 처음 맞은 적에게 피해 + 1초 침묵(기술 못 씀)',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1150, range: 720, width: 60, pierce: false, tex: 'fx-light',
              onHit: (t) => { w.damage(u, t, 66 + 21 * u.level, S); w.applyStatus(t, { silence: 1.0 }); } });
          },
        },
        W: {
          name: '등불 방패', cd: 10, mana: 50, ai: 'allyShield', aiRange: 600,
          desc: '가장 다친 가까운 아군(나 포함)에게 보호막 + 2초 동안 빨라짐',
          cast(w, u) {
            const a = w.mostHurtAlly(u, 600);
            w.applyStatus(a, { shield: 90 + 30 * u.level, shieldDur: 2.5, haste: 0.25, hasteDur: 2 });
            w.ring(a.x, a.y, 80, 0xf3d36a);
          },
        },
        E: {
          name: '등불 덫', cd: 12, mana: 45, ai: 'enemy', aiRange: 520,
          desc: '가리킨 곳에 4초 동안 등불을 놓음. 안의 적은 느려지고 조금씩 피해',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 520);
            w.zone({ owner: u, x: p.x, y: p.y, r: 170, dur: 4, every: 0.5, color: 0xf3d36a,
              onTick: (t) => { w.damage(u, t, 6 + 2 * u.level, S); w.applyStatus(t, { slow: 0.35, slowDur: 0.7 }); } });
          },
        },
        R: {
          name: '새벽 등불', cd: 75, mana: 120, minLevel: 6, ai: 'aoeSelf', aiRange: 420,
          desc: '내 주변을 크게 밝혀 아군 영웅은 큰 보호막, 적은 피해 + 1.5초 침묵',
          cast(w, u) {
            w.area({ owner: u, x: u.x, y: u.y, r: 460, delay: 0.3, color: 0xf3d36a,
              onHit: (t) => { w.damage(u, t, 100 + 25 * u.level, S); w.applyStatus(t, { silence: 1.5 }); },
              onAlly: (a) => w.applyStatus(a, { shield: 140 + 40 * u.level, shieldDur: 3 }) });
          },
        },
      },
    },

    miro: {
      name: '그림자붓 미로', role: '암살자', home: 'dawn', tex: 'hero-miro', ranged: false, lane: 'mid',
      hp: 680, hpL: 98, mp: 280, mpL: 35, ad: 64, adL: 5.0, as: 0.85, range: 75, speed: 340, armor: 24,
      hpRegen: 4, mpRegen: 5,
      intro: '먹물 그림자로 숨었다가 뒤로 파고들어 약한 적을 마무리합니다.',
      skills: {
        Q: {
          name: '먹물 표창', cd: 6, mana: 35, ai: 'enemy', aiRange: 680, farm: true,
          desc: '표창을 던져 처음 맞은 적에게 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1400, range: 700, width: 50, pierce: false, tex: 'fx-shuriken',
              onHit: (t) => w.damage(u, t, 50 + 16 * u.level + 0.7 * u.ad, S) });
          },
        },
        W: {
          name: '먹 그림자', cd: 16, mana: 50, ai: 'stealth',
          desc: '3초 동안 투명해지고 빨라짐 + 4초 동안 공격력↑·흡혈. 공격하면 투명이 풀림',
          cast(w, u) {
            w.applyStatus(u, { stealth: 3, haste: 0.3, hasteDur: 3 });
            w.addBuff(u, 'ambush', 4, { adPct: 0.4, lifesteal: 0.2 }, '기습');
            w.ring(u.x, u.y, 90, 0x3a2717);
          },
        },
        E: {
          name: '그림자 도약', cd: 11, mana: 40, isDash: true, ai: 'engage', aiRange: 450,
          desc: '가리킨 곳 가까운 적의 등 뒤로 순간이동 + 피해 (적이 없으면 그쪽으로 이동)',
          cast(w, u, tx, ty) {
            const t = w.nearestEnemy(u, tx, ty, 180);
            if (t && Math.hypot(t.x - u.x, t.y - u.y) <= 520) {
              const { dx, dy } = dirTo(u, t.x, t.y);
              w.dash(u, t.x + dx * (t.r + 30), t.y + dy * (t.r + 30), { maxDist: 560, speed: 4000 });
              w.damage(u, t, 50 + 17 * u.level + 0.6 * u.ad, S);
              w.applyStatus(t, { slow: 0.3, slowDur: 1 });
            } else w.dash(u, tx, ty, { maxDist: 350, speed: 4000 });
          },
        },
        R: {
          name: '붓끝 마무리', cd: 50, mana: 90, minLevel: 6, ai: 'execute', aiRange: 380,
          desc: '가리킨 곳의 적들에게 피해. 적의 체력이 적을수록 최대 2배',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 380);
            w.area({ owner: u, x: p.x, y: p.y, r: 120, delay: 0.05, color: 0x3a2717,
              onHit: (t) => w.damage(u, t, (110 + 30 * u.level + 1.0 * u.ad) * (2 - t.hp / t.maxHp), S) });
          },
        },
      },
    },

    gordon: {
      name: '쇠사슬 고든', role: '수호자', home: 'dawn', tex: 'hero-gordon', ranged: false, lane: 'north',
      hp: 780, hpL: 106, mp: 290, mpL: 35, ad: 55, adL: 3.6, as: 0.8, range: 75, speed: 325, armor: 26,
      hpRegen: 5, mpRegen: 5,
      intro: '쇠사슬로 적을 끌어오고, 외쳐서 자신을 때리게 만듭니다.',
      skills: {
        Q: {
          name: '쇠사슬 갈고리', cd: 13, mana: 55, ai: 'enemy', aiRange: 720,
          desc: '갈고리를 던져 처음 맞은 적에게 피해 + 내 앞으로 끌어옴',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1300, range: 760, width: 60, pierce: false, tex: 'fx-chain',
              onHit: (t) => { w.damage(u, t, 62 + 20 * u.level, S); w.push(t, u.x, u.y, -(u.r + t.r + 30), 1600); w.applyStatus(t, { stun: 0.3 }); } });
          },
        },
        W: {
          name: '쇠공 휘두르기', cd: 9, mana: 40, ai: 'aoeSelf', aiRange: 190, farm: true,
          desc: '쇠공을 휘둘러 주변 적에게 피해 + 바깥으로 밀어냄',
          cast(w, u) {
            w.area({ owner: u, x: u.x, y: u.y, r: 200, delay: 0.12, color: 0x6b6b6b,
              onHit: (t) => { w.damage(u, t, 45 + 16 * u.level, S); w.push(t, u.x, u.y, 170, 1300); } });
          },
        },
        E: {
          name: '도발 외침', cd: 15, mana: 50, ai: 'aoeSelf', aiRange: 280,
          desc: '주변 적이 1.2초 동안 나만 공격(기술 못 씀) + 3초 동안 방어력↑',
          cast(w, u) {
            w.addBuff(u, 'roar', 3, { armor: 35 }, '버티기');
            for (const e of w.units) {
              if (e.alive && w.hostile(u, e) && !w.isStructure(e) && Math.hypot(e.x - u.x, e.y - u.y) <= 300) w.applyStatus(e, { taunt: 1.2, by: u });
            }
            w.ring(u.x, u.y, 300, 0xb0402c);
          },
        },
        R: {
          name: '쇠사슬 감옥', cd: 75, mana: 110, minLevel: 6, ai: 'enemy', aiRange: 600,
          desc: '가리킨 곳에 쇠사슬을 내려 피해 + 1.5초 묶기, 그 뒤 2.5초 느려지는 땅',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 600);
            w.area({ owner: u, x: p.x, y: p.y, r: 240, delay: 0.6, color: 0x6b6b6b,
              onHit: (t) => { w.damage(u, t, 120 + 28 * u.level, S); w.applyStatus(t, { root: 1.5 }); } });
            w.zone({ owner: u, x: p.x, y: p.y, r: 240, dur: 3.1, every: 0.4, firstTick: 0.6, color: 0x6b6b6b,
              onTick: (t) => w.applyStatus(t, { slow: 0.4, slowDur: 0.6 }) });
          },
        },
      },
    },

    // ── 황혼 부족 출신 (5단계에 더함) ───────────────────
    popo: {
      name: '독버섯 포포', role: '마법사', home: 'dusk', tex: 'hero-popo', ranged: true, projTex: 'fx-spore', projSpeed: 950, lane: 'mid',
      hp: 530, hpL: 80, mp: 370, mpL: 48, ad: 47, adL: 3, as: 0.75, range: 430, speed: 320, armor: 12,
      hpRegen: 3, mpRegen: 7,
      intro: '포자 구름과 버섯 덫으로 땅을 차지하는 마법사. 몸은 약해요.',
      skills: {
        Q: {
          name: '포자 구름', cd: 7, mana: 50, ai: 'enemy', aiRange: 700, farm: true,
          desc: '가리킨 곳에 2초 동안 포자 구름. 안의 적은 계속 피해',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 700);
            w.zone({ owner: u, x: p.x, y: p.y, r: 160, dur: 2, every: 0.5, firstTick: 0.25, color: 0x7a9a3a,
              onTick: (t) => w.damage(u, t, 15 + 4.5 * u.level, S) });
          },
        },
        W: {
          name: '버섯 덫', cd: 10, mana: 45, ai: 'enemy', aiRange: 520,
          desc: '가리킨 곳에 버섯을 심음(10초). 적이 밟으면 터져 피해 + 크게 느려짐',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 520);
            w.zone({ owner: u, x: p.x, y: p.y, r: 90, dur: 10, every: 0.15, arm: 0.6, trap: true, color: 0xb0402c,
              onTrigger: () => {
                w.area({ owner: u, x: p.x, y: p.y, r: 190, delay: 0.05, color: 0x7a9a3a,
                  onHit: (t) => { w.damage(u, t, 60 + 19 * u.level, S); w.applyStatus(t, { slow: 0.55, slowDur: 2 }); } });
              } });
          },
        },
        E: {
          name: '잠 포자', cd: 13, mana: 50, ai: 'enemy', aiRange: 640,
          desc: '포자를 날려 처음 맞은 적에게 피해 + 1.5초 침묵 + 느리게',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1050, range: 660, width: 60, pierce: false, tex: 'fx-spore',
              onHit: (t) => { w.damage(u, t, 40 + 12 * u.level, S); w.applyStatus(t, { silence: 1.5, slow: 0.3, slowDur: 1.5 }); } });
          },
        },
        R: {
          name: '거대 버섯', cd: 75, mana: 120, minLevel: 6, ai: 'enemy', aiRange: 650,
          desc: '가리킨 곳에 거대 버섯이 터져 큰 피해 + 1.5초 침묵, 3초 동안 독 구름',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 650);
            w.area({ owner: u, x: p.x, y: p.y, r: 270, delay: 0.8, color: 0x7a9a3a,
              onHit: (t) => { w.damage(u, t, 140 + 28 * u.level, S); w.applyStatus(t, { silence: 1.5 }); } });
            w.zone({ owner: u, x: p.x, y: p.y, r: 270, dur: 3.8, every: 0.5, firstTick: 1.0, color: 0x7a9a3a,
              onTick: (t) => w.damage(u, t, 9 + 3 * u.level, S) });
          },
        },
      },
    },

    harang: {
      name: '바람매 하랑', role: '사수', home: 'dusk', tex: 'hero-harang', ranged: true, projTex: 'fx-feather', projSpeed: 1150, lane: 'south',
      hp: 560, hpL: 82, mp: 300, mpL: 40, ad: 54, adL: 4.3, as: 0.88, range: 450, speed: 325, armor: 14,
      hpRegen: 3, mpRegen: 5,
      intro: '매와 함께 싸우는 사수. 아주 먼 곳까지 폭풍 화살을 날립니다.',
      skills: {
        Q: {
          name: '관통 깃털', cd: 8, mana: 45, ai: 'enemy', aiRange: 760, farm: true,
          desc: '깃털 화살을 쏘아 일직선의 적 모두에게 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1500, range: 800, width: 60, pierce: true, tex: 'fx-feather',
              onHit: (t) => w.damage(u, t, 38 + 12 * u.level + 0.55 * u.ad, S) });
          },
        },
        W: {
          name: '매 부르기', cd: 14, mana: 50, ai: 'enemy', aiRange: 600,
          desc: '가리킨 곳 위로 매를 띄움(4초). 가까운 적을 계속 쪼아 피해',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 600);
            w.zone({ owner: u, x: p.x, y: p.y, r: 380, dur: 4, every: 0.8, color: 0x8a6a48, pick: 'nearest',
              onTick: (t) => w.damage(u, t, 9 + 3 * u.level + 0.15 * u.ad, S) });
          },
        },
        E: {
          name: '돌풍 뛰기', cd: 13, mana: 35, isDash: true, ai: 'escape',
          desc: '가리킨 쪽으로 뛰면서, 출발한 곳 주변의 적을 밀쳐냄',
          cast(w, u, tx, ty) {
            const x0 = u.x, y0 = u.y;
            for (const e of w.units) {
              if (e.alive && w.hostile(u, e) && !w.isStructure(e) && Math.hypot(e.x - x0, e.y - y0) <= 210) { w.push(e, x0, y0, 200, 1300); w.damage(u, e, 25 + 8 * u.level, S); }
            }
            w.ring(x0, y0, 210, 0x8fb8c8);
            w.dash(u, tx, ty, { maxDist: 300, speed: 1400 });
          },
        },
        R: {
          name: '폭풍 화살', cd: 70, mana: 100, minLevel: 6, ai: 'enemy', aiRange: 1100,
          desc: '아주 멀리 가는 큰 화살. 맞은 적 모두에게 큰 피해, 처음 맞은 영웅은 1초 기절',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            let stunned = false;
            w.skillshot({ owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1700, range: 1500, width: 100, pierce: true, tex: 'fx-feather', scale: 2.2,
              onHit: (t) => {
                w.damage(u, t, 120 + 26 * u.level + 0.65 * u.ad, S);
                if (!stunned && t.kind === 'hero') { stunned = true; w.applyStatus(t, { stun: 1.0 }); }
              } });
          },
        },
      },
    },

    gor: {
      name: '늪거인 고르', role: '싸움꾼', home: 'dusk', tex: 'hero-gor', ranged: false, lane: 'north',
      hp: 790, hpL: 108, mp: 260, mpL: 30, ad: 58, adL: 4.2, as: 0.75, range: 80, speed: 315, armor: 24,
      hpRegen: 5, mpRegen: 4,
      intro: '늪에서 온 거인. 적이 많을수록 더 많이 회복하며 땅을 흔듭니다.',
      skills: {
        Q: {
          name: '진흙 던지기', cd: 7, mana: 40, ai: 'enemy', aiRange: 600, farm: true,
          desc: '가리킨 곳에 진흙덩이를 던져 범위 피해 + 1.5초 느리게',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 600);
            w.area({ owner: u, x: p.x, y: p.y, r: 170, delay: 0.4, color: 0x6b5a3a,
              onHit: (t) => { w.damage(u, t, 55 + 18 * u.level + 0.5 * u.ad, S); w.applyStatus(t, { slow: 0.45, slowDur: 1.5 }); } });
          },
        },
        W: {
          name: '늪 삼키기', cd: 14, mana: 50, ai: 'self',
          desc: '체력 회복 (가까운 적 영웅이 많을수록 더 많이) + 2초 방어력↑',
          cast(w, u) {
            const n = w.enemyHeroesNear(u, 450).length;
            w.heal(u, u, (45 + 14 * u.level) * (1 + 0.4 * n));
            w.addBuff(u, 'mud', 2, { armor: 30 });
            w.ring(u.x, u.y, 120, 0x6b5a3a);
          },
        },
        E: {
          name: '몸통 박치기', cd: 11, mana: 40, isDash: true, ai: 'engage', aiRange: 330,
          desc: '가리킨 쪽으로 돌진해 부딪힌 적에게 피해 + 밀어내고 0.5초 기절',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.dash(u, tx, ty, { maxDist: 330, speed: 1300,
              onPass: (t) => { w.damage(u, t, 40 + 14 * u.level + 0.5 * u.ad, S); w.pushDir(t, dx, dy, 160, 1400); w.applyStatus(t, { stun: 0.5 }); } });
          },
        },
        R: {
          name: '대지 흔들기', cd: 70, mana: 100, minLevel: 6, ai: 'aoeSelf', aiRange: 300,
          desc: '0.6초 뒤 내 주변 땅을 흔들어 큰 피해 + 1.2초 기절',
          cast(w, u) {
            w.area({ owner: u, x: u.x, y: u.y, r: 330, delay: 0.6, color: 0x6b5a3a,
              onHit: (t) => { w.damage(u, t, 145 + 30 * u.level + 0.6 * u.ad, S); w.applyStatus(t, { stun: 1.2 }); } });
          },
        },
      },
    },
  };
  IR.HERO_ORDER = ['bran', 'sea', 'oren', 'lumi', 'miro', 'gordon', 'kiri', 'muga', 'jar', 'popo', 'harang', 'gor'];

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
    lumi: ['inkpot', 'sandals', 'sageink', 'belt', 'giantbelt', 'travelboots', 'hourglass', 'compass', 'moss', 'oakshield', 'vest', 'stonemail'],
    miro: ['dagger', 'shoes', 'greatsword', 'hunter', 'bloodink', 'galeboots', 'hourglass', 'compass', 'vest', 'stonemail', 'belt', 'giantbelt'],
    gordon: ['belt', 'cloak', 'giantbelt', 'vest', 'stonemail', 'shadowboots', 'moss', 'oakshield', 'hourglass', 'compass', 'inkpot', 'sageink'],
    popo: ['stardust', 'shoes', 'starstaff', 'inkpot', 'sageink', 'galeboots', 'hourglass', 'compass', 'belt', 'giantbelt', 'vest', 'stonemail'],
    harang: ['feather', 'shoes', 'stormbow', 'dagger', 'greatsword', 'galeboots', 'hunter', 'bloodink', 'vest', 'stonemail', 'belt', 'giantbelt'],
    gor: ['belt', 'shoes', 'giantbelt', 'hunter', 'bloodink', 'galeboots', 'vest', 'stonemail', 'dagger', 'greatsword', 'moss', 'oakshield'],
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
