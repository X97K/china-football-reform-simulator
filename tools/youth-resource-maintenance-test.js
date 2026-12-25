/* 青训资源保障扩展：欧日韩参照门槛、无上限建设（费用递增）与每阶段维护成本、赤字欠费衰减、富余资源加成 */
const path = require('path');
const root = path.join(__dirname, '..');
global.window = global;
require(path.join(root, 'js/data.js'));
require(path.join(root, 'js/data-ext.js'));
const E = require(path.join(root, 'js/engine.js'));
const D = global.CFR_DATA;
global.CFR_ENGINE = E;
require(path.join(root, 'js/ui-kit.js'));
require(path.join(root, 'js/views.js'));
const V = global.CFR_VIEWS;
function assert(c, m) { if (!c) throw new Error('ASSERT FAIL: ' + m); }
function clear(s) { let g = 0; while (s.events.pending.length && g++ < 40) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 5; s.funds = 200; s.events.pending = []; return s; }
function resetQuarter(s) { s.quarter = 0; s.flags.actionUsage = {}; s.flags.categoryUsage = {}; s.flags.categoryApUsed = {}; s.ap = 5; }

// 1) 数量门槛参照欧日韩；国际参照数据与档位说明齐全；初始满足 Lv.1
{
  const s = fresh();
  const ov = E.getYouthResourceOverview(s);
  assert(ov.tiers.length === 3, 'three tiers');
  assert(ov.tiers[0].coaches === 15000 && ov.tiers[0].bases === 8 && ov.tiers[0].stadiums === 10, 'Lv.1 reference thresholds: ' + JSON.stringify(ov.tiers[0]));
  assert(ov.tiers[1].coaches === 30000 && ov.tiers[1].bases === 16 && ov.tiers[1].stadiums === 24, 'Lv.2 reference thresholds: ' + JSON.stringify(ov.tiers[1]));
  assert(ov.tiers[2].coaches === 60000 && ov.tiers[2].bases === 30 && ov.tiers[2].stadiums === 45, 'Lv.3 reference thresholds: ' + JSON.stringify(ov.tiers[2]));
  assert(ov.tiers[0].met === true && ov.tiers[1].met === false && ov.tiers[2].met === false, 'initial resources meet Lv.1 only');
  assert(ov.tiers.every(function (t) { return typeof t.refNote === 'string' && t.refNote.length > 6; }), 'each tier carries a reference note');
  assert(Array.isArray(ov.references) && ov.references.length === 4, 'four international reference cards');
  assert(ov.references.some(function (x) { return x.name === '德国'; }) && ov.references.some(function (x) { return x.name === '日本'; }) && ov.references.some(function (x) { return x.name === '韩国'; }), 'references cover Germany/Japan/Korea');
  assert(ov.references.some(function (x) { return /339|Stützpunkte/.test(x.bases); }) && ov.references.some(function (x) { return /10\.2 万/.test(x.coaches); }), 'references contain real-world numbers');
}

// 2) 维护成本：教练/基地/场地按数量持续计费，计入支出预算青训项
{
  const s = fresh();
  const ov = E.getYouthResourceOverview(s);
  const mt = ov.maintenance;
  assert(mt.coachCost === 0.75 && mt.baseCost === 0.8 && mt.stadiumCost === 0.5 && mt.total === 2.05, 'initial maintenance: ' + JSON.stringify(mt));
  const up = E.getUpkeepBreakdown(s);
  const yItem = up.items.find(function (x) { return x.key === 'youth'; });
  assert(yItem && /青训资源维护 2\.05 亿/.test(yItem.sub), 'youth upkeep line includes resource maintenance breakdown: ' + (yItem && yItem.sub));
  const baseUpkeep = E.getUpkeep(s);
  s.youth.resources = { bases: 2, stadiums: 4, coaches: 0, arrears: 0 };
  const ov2 = E.getYouthResourceOverview(s);
  assert(ov2.maintenance.total === 2.05 + 2 * 0.1 + 4 * 0.05, 'maintenance grows linearly with resources: ' + ov2.maintenance.total);
  assert(E.getUpkeep(s) > baseUpkeep, 'more resources raise total upkeep');
  assert(E.getUpkeep(s) < 10, 'initial-like upkeep still in realistic range: ' + E.getUpkeep(s));
}

// 3) 建设行动：费用递增、无硬上限可反复建设、教练即时入册且不会被自然增长冲掉
{
  const s = fresh();
  assert(D.ACTIONS.youth_build_base && D.ACTIONS.youth_build_base.special === 'youth_resource' && D.ACTIONS.youth_build_base.section === 'youth', 'build base action defined');
  assert(D.ACTIONS.youth_build_stadium && D.ACTIONS.youth_build_stadium.special === 'youth_resource', 'build stadium action defined');
  assert(D.ACTIONS.youth_expand_coaches && D.ACTIONS.youth_expand_coaches.special === 'youth_resource', 'expand coaches action defined');
  const f0 = s.funds;
  const r1 = E.performAction(s, 'youth_build_base');
  assert(r1.ok && /资金 -1\.5/.test(r1.message) && /新建青训基地 1 座/.test(r1.message) && /维护费/.test(r1.message), 'build base action message: ' + (r1.message || r1.reason));
  assert(Math.abs((f0 - s.funds) - 1.5) < 0.001, 'first base costs 1.5: ' + (f0 - s.funds));
  const ov1 = E.getYouthResourceOverview(s);
  assert(ov1.bases === 9 && ov1.built.bases === 1 && ov1.maintenance.baseCost === 0.9, 'base +1 and maintenance +0.1');
  const bi2 = E.getYouthResourceBuildInfo(s, 'base');
  assert(bi2.nextCost === 1.65, 'second base costs 1.65 (10% escalation): ' + bi2.nextCost);
  assert(E.getActionState(s, 'youth_build_base').ok === false, 'same action limited once per quarter');
  // 跨季度反复建设 26 次：数量没有硬上限
  let builtBases = 1;
  for (let q = 0; q < 26; q++) {
    resetQuarter(s); s.funds = 500;
    const rr = E.performAction(s, 'youth_build_base');
    if (!rr.ok) throw new Error('ASSERT FAIL: build base repeatedly quarter ' + q + ': ' + rr.reason);
    builtBases++;
  }
  const ovEnd = E.getYouthResourceOverview(s);
  assert(ovEnd.built.bases === builtBases && ovEnd.bases === 8 + builtBases, 'no hard cap on bases: built ' + ovEnd.built.bases + ', total ' + ovEnd.bases);
  assert(E.getYouthResourceBuildInfo(s, 'base').nextCost > 1.65, 'construction cost keeps escalating');
  assert(ovEnd.tiers[2].met === false || ovEnd.bases >= 30, 'tier status reflects built bases');
  // 体育场/场地
  resetQuarter(s); s.funds = 200;
  const st0 = ovEnd.stadiums;
  const rs = E.performAction(s, 'youth_build_stadium');
  assert(rs.ok && /资金 -0\.8/.test(rs.message), 'build stadium message: ' + (rs.message || rs.reason));
  assert(Math.abs((200 - s.funds) - 0.8) < 0.001, 'first stadium costs 0.8: ' + (200 - s.funds));
  const ovSt = E.getYouthResourceOverview(s);
  assert(ovSt.stadiums === st0 + 1 && ovSt.built.stadiums === 1, 'stadium +1');
  // 教练扩编
  resetQuarter(s); s.funds = 200;
  const coBefore = E.getYouthResourceOverview(s).coaches;
  const rc = E.performAction(s, 'youth_expand_coaches');
  assert(rc.ok && /资金 -0\.8/.test(rc.message), 'expand coaches message: ' + (rc.message || rc.reason));
  assert(Math.abs((200 - s.funds) - 0.8) < 0.001, 'first coach batch costs 0.8: ' + (200 - s.funds));
  const ovCo = E.getYouthResourceOverview(s);
  assert(ovCo.coaches === coBefore + 2000 && ovCo.built.coaches === 2000, 'coaches +2000 instantly: ' + JSON.stringify([coBefore, ovCo.coaches]));
  assert(E.getYouthResourceBuildInfo(s, 'coaches').nextCost === 0.88, 'next coach batch costs 0.88');
  const csTotal0 = s.youth.coachSystem.total;
  E.updateYouthAtEndTurn(s);
  assert(s.youth.coachSystem.total >= csTotal0 - 500, 'hired coaches stay in coach system target: ' + [csTotal0, s.youth.coachSystem.total]);
  // 资金不足时锁定
  resetQuarter(s); s.funds = 0.5;
  const stPoor = E.getActionState(s, 'youth_build_stadium');
  assert(stPoor.ok === false && /资金不足/.test(stPoor.reason), 'build blocked when funds insufficient: ' + stPoor.reason);
  assert(E.performAction(s, 'youth_build_stadium').ok === false, 'build rejected when funds insufficient');
}

// 4) 越多越好：富余资源加成随数量上升（超过 Lv.3 仍有效但边际递减），并实际影响梯队成长
{
  const a = fresh(); const b = fresh(); const c = fresh();
  b.youth.coachSystem.total = 90000; b.youth.resources = { bases: 30, stadiums: 45, coaches: 0, arrears: 0 };
  c.youth.coachSystem.total = 180000; c.youth.resources = { bases: 60, stadiums: 90, coaches: 0, arrears: 0 };
  const sa = E.getYouthResourceSurplus(a), sb = E.getYouthResourceSurplus(b), sc = E.getYouthResourceSurplus(c);
  assert(sa.strength > 0 && sb.strength > sa.strength && sc.strength > sb.strength, 'more resources keep raising strength: ' + [sa.strength, sb.strength, sc.strength]);
  assert(sb.qualityBonus > sa.qualityBonus && sb.growthBonus > sa.growthBonus, 'more resources give higher bonus');
  assert(sc.strength - sb.strength < sb.strength - sa.strength, 'bonus has diminishing returns beyond Lv.3: ' + [sa.strength, sb.strength, sc.strength]);
  // 实际梯队成长：同样随机种子下，资源雄厚的梯队成长更高
  const gBase = fresh(); gBase.half = 0; gBase.rngState = 24680;
  const gRich = JSON.parse(JSON.stringify(gBase));
  gRich.youth.coachSystem.total = 120000; gRich.youth.resources = { bases: 60, stadiums: 90, coaches: 0, arrears: 0 };
  const kids = gBase.youth.players.filter(function (p) { return p.age <= 15; });
  const before = {};
  kids.forEach(function (p) { before[p.id] = p.ovr; });
  E.updateYouthAtEndTurn(gBase); E.updateYouthAtEndTurn(gRich);
  let gainBase = 0, gainRich = 0, n = 0;
  kids.forEach(function (p) {
    const pr = gRich.youth.players.filter(function (x) { return x.id === p.id; })[0];
    if (!pr) return;
    gainBase += p.ovr - before[p.id]; gainRich += pr.ovr - before[p.id]; n++;
  });
  assert(n >= 5, 'youth kids available for comparison: ' + n);
  assert(gainRich > gainBase + 0.03, 'rich resources boost youth growth: ' + gainBase.toFixed(2) + ' -> ' + gainRich.toFixed(2));
}

// 5) 维护欠费：半年结算时账户赤字 → 自建基地/场地失修、外聘教练离岗、新闻与警告；盈余时不受影响
{
  const s = fresh();
  s.youth.resources = { bases: 2, stadiums: 3, coaches: 4000, arrears: 0 };
  s.youth.coachSystem.total = 19000;
  s.quarter = 1; s.funds = -120; s.ap = 5; s.events.pending = [];
  const rep = E.advanceTurn(s);
  assert(rep && rep.youthResourceArrears && rep.youthResourceArrears.lost.length === 3, 'arrears triggered when funds negative: ' + JSON.stringify(rep && rep.youthResourceArrears));
  const res = s.youth.resources;
  assert(res.bases === 1 && res.stadiums === 2 && res.coaches === 2000, 'built resources decay on arrears: ' + JSON.stringify(res));
  assert(res.arrears === 1, 'arrears counter increments');
  assert(rep.warnings.some(function (w) { return /青训资源维护欠费/.test(w); }), 'warning mentions arrears');
  assert(s.news.some(function (n) { return /青训资源维护欠费/.test(n.title); }), 'news reports maintenance arrears');
  assert(rep.youthResourceArrears.lost.some(function (x) { return /外聘青训教练 2,000 人/.test(x); }), 'lost coaches reported: ' + JSON.stringify(rep.youthResourceArrears.lost));
  assert(s.youth.coachSystem.total < 19000 - 1000, 'coach total reduced by departed coaches: ' + s.youth.coachSystem.total);
  // 盈余时不衰减
  const s2 = fresh();
  s2.youth.resources = { bases: 2, stadiums: 3, coaches: 4000, arrears: 0 };
  s2.youth.coachSystem.total = 19000;
  s2.quarter = 1; s2.funds = 80; s2.ap = 5; s2.events.pending = [];
  const rep2 = E.advanceTurn(s2);
  assert(rep2 && !rep2.youthResourceArrears, 'no arrears when funds stay positive');
  assert(s2.youth.resources.bases === 2 && s2.youth.resources.stadiums === 3 && s2.youth.resources.coaches === 4000 && s2.youth.resources.arrears === 0, 'no decay without arrears');
}

// 6) 旧存档兼容 + 界面展示
{
  const s = fresh();
  delete s.youth.resources;
  const ov = E.getYouthResourceOverview(s);
  assert(ov.built.bases === 0 && ov.maintenance.total === 2.05, 'old save defaults resources to 0');
  assert(E.getActionState(s, 'youth_build_base').ok === true, 'build action available on old save');
  const html = V.youth(s, {});
  ['青训资源保障：教练 · 基地 · 体育场', '青训资源维护成本（每阶段）', '富余资源加成（越多越好）', '青训资源建设与维护',
    '新建青训基地', '新建 / 改造青训体育场', '扩充青训教练队伍', '国际参照：欧洲与日韩的青训资源规模',
    '德国', '日本', '韩国', '西班牙 / 英格兰', '339 个天才培养基地', '10.2 万名在册指导者', '无建设上限',
    'data-action="do-action" data-id="youth_build_base"', 'data-id="youth_build_stadium"', 'data-id="youth_expand_coaches"'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'youth page shows: ' + t);
  });
  const rb = D.RULEBOOK.find(function (sec) { return sec.id === 'mechanics'; });
  assert(rb && rb.items.some(function (it) { return it.title === '青训资源数量参照、无上限建设与维护成本'; }), 'rulebook has new maintenance rule');
  s.funds = 0.2;
  const htmlPoor = V.youth(s, {});
  assert(htmlPoor.indexOf('资金不足（本次建设需要') >= 0, 'UI shows insufficient funds reason');
  s.funds = 200;
  E.performAction(s, 'youth_build_base');
  assert(s.youth.resources.bases === 1, 'old save can build after default init');
}

console.log('ALL YOUTH RESOURCE MAINTENANCE TESTS PASSED');
