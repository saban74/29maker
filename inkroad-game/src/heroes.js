// 잉크로드 - 영웅 정보와 기술
// 숫자(체력, 공격력, 재사용 대기 시간 등)를 바꾸면 영웅의 세기가 바뀝니다.
//   hp/hpL  : 체력 / 레벨마다 늘어나는 체력
//   mp/mpL  : 마나 / 레벨마다 늘어나는 마나
//   ad/adL  : 공격력 / 레벨마다 늘어나는 공격력
//   as      : 1초에 몇 번 때리는지
//   range   : 기본 공격 거리 (몸 가장자리 사이 거리)
// 기술: cd = 재사용 대기(초), mana = 드는 마나, minLevel = 열리는 레벨
// 기술 피해는 레벨과 공격력에 따라 커집니다. (1단계 기획: 레벨이 오르면 기술이 강해짐)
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

  IR.HEROES = {
    sea: {
      name: '물결검 세아', role: '검사', tex: 'hero-sea', ranged: false,
      hp: 680, hpL: 90, mp: 300, mpL: 40, ad: 60, adL: 4.5, as: 0.9, range: 70, speed: 330,
      hpRegen: 4, mpRegen: 5,
      skills: {
        Q: {
          name: '물결 베기', cd: 5, mana: 35,
          desc: '바라보는 쪽으로 물결을 날려 지나가는 적 모두에게 피해',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({
              owner: u, x: u.x, y: u.y - 14, dx, dy, speed: 1300, range: 470, width: 90, pierce: true, tex: 'fx-wave',
              onHit: (t) => w.damage(u, t, 55 + 15 * u.level + 0.6 * u.ad, { skill: true }),
            });
          },
        },
        W: {
          name: '물방울 방패', cd: 14, mana: 50,
          desc: '3초 동안 피해를 막는 보호막 + 2초 동안 빨라짐',
          cast(w, u) {
            w.applyStatus(u, { shield: 70 + 25 * u.level, shieldDur: 3, haste: 0.3, hasteDur: 2 });
          },
        },
        E: {
          name: '물살 미끄러지기', cd: 10, mana: 40, isDash: true,
          desc: '가리킨 쪽으로 미끄러지듯 돌진, 지나간 적에게 피해',
          cast(w, u, tx, ty) {
            w.dash(u, tx, ty, {
              maxDist: 320, speed: 1500,
              onPass: (t) => w.damage(u, t, 35 + 12 * u.level + 0.4 * u.ad, { skill: true }),
            });
          },
        },
        R: {
          name: '해일', cd: 55, mana: 100, minLevel: 6,
          desc: '가리킨 곳에 큰 물결을 일으켜 큰 피해 + 2초 동안 느리게',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 650);
            w.area({
              owner: u, x: p.x, y: p.y, r: 220, delay: 0.6, color: 0x3d7fb8,
              onHit: (t) => {
                w.damage(u, t, 180 + 35 * u.level + 0.8 * u.ad, { skill: true });
                w.applyStatus(t, { slow: 0.4, slowDur: 2 });
              },
            });
          },
        },
      },
    },

    kiri: {
      name: '덩굴활 키리', role: '사수', tex: 'hero-kiri', ranged: true, projTex: 'fx-arrow', projSpeed: 1100,
      hp: 560, hpL: 82, mp: 300, mpL: 40, ad: 56, adL: 4.2, as: 0.85, range: 420, speed: 320,
      hpRegen: 3, mpRegen: 5,
      skills: {
        Q: {
          name: '덩굴 화살', cd: 8, mana: 40,
          desc: '처음 맞은 적에게 피해를 주고 1초 동안 덩굴로 묶음',
          cast(w, u, tx, ty) {
            const { dx, dy } = dirTo(u, tx, ty);
            w.skillshot({
              owner: u, x: u.x, y: u.y - 20, dx, dy, speed: 1200, range: 800, width: 55, pierce: false, tex: 'fx-vine',
              onHit: (t) => {
                w.damage(u, t, 50 + 18 * u.level + 0.6 * u.ad, { skill: true });
                w.applyStatus(t, { root: 1.0 });
              },
            });
          },
        },
        W: {
          name: '바람 손놀림', cd: 14, mana: 40,
          desc: '4초 동안 공격 속도 40% 빨라짐',
          cast(w, u) { w.applyStatus(u, { atkHaste: 0.4, atkHasteDur: 4 }); },
        },
        E: {
          name: '뒤구르기', cd: 12, mana: 30, isDash: true,
          desc: '가리킨 쪽으로 재빨리 굴러 이동',
          cast(w, u, tx, ty) { w.dash(u, tx, ty, { maxDist: 280, speed: 1300 }); },
        },
        R: {
          name: '덩굴 비', cd: 60, mana: 100, minLevel: 6,
          desc: '가리킨 곳에 덩굴 화살 비를 내려 피해 + 2초 동안 느리게',
          cast(w, u, tx, ty) {
            const p = clampToRange(u, tx, ty, 700);
            w.area({
              owner: u, x: p.x, y: p.y, r: 200, delay: 0.8, color: 0xc4603a,
              onHit: (t) => {
                w.damage(u, t, 150 + 30 * u.level + 0.6 * u.ad, { skill: true });
                w.applyStatus(t, { slow: 0.5, slowDur: 2 });
              },
            });
          },
        },
      },
    },
  };

  // 병사와 건물 정보
  IR.UNITS = {
    melee: { hp: 300, ad: 14, as: 0.8, range: 40, speed: 200, r: 16, xp: 60, aggro: 330 },
    ranged: { hp: 220, ad: 22, as: 0.7, range: 300, speed: 200, r: 14, xp: 40, aggro: 360 },
    tower: { hp: 1600, r: 30, range: 520, as: 0.9, heroDmg: 140, minionPct: 0.4 },
    core: { hp: 2000, r: 55 },
    WAVE_EVERY: 30,   // 병사 무리가 나오는 간격(초)
    FIRST_WAVE: 5,    // 첫 병사가 나오는 시간(초)
  };

  // 다음 레벨까지 필요한 경험치
  IR.xpNeed = (level) => 200 + 60 * (level - 1);
  IR.MAX_LEVEL = 15;
})(window.IR);
