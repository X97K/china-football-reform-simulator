/* 地方足协会员协会：按球风分化的地方派系、关系与政策成功率/效果联动、青训风格偏向、行动与共建试点 */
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
function clear(s) { let g = 0; while (s.events.pending.length && g++ < 60) { const r = E.resolveEventChoice(s, 0); if (!r.ok) s.events.pending.shift(); } }
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 5; s.funds = 100; s.events.pending = []; return s; }
function setAllRelations(s, val) { Object.keys(s.localFAs.items).forEach(function (id) { s.localFAs.items[id].relation = val; }); E.syncLawLocalAssociations(s); }
function policyById(id) { return D.POLICIES.filter(function (p) { return p.id === id; })[0]; }

// 1) 地方足协数据：12 家重点会员协会、8 种球风、政策偏好与青训侧重完整
{
  assert(Array.isArray(D.LOCAL_FAS) && D.LOCAL_FAS.length === 12, '12 local football associations defined: ' + (D.LOCAL_FAS || []).length);
  assert(D.LOCAL_FA_STYLES && Object.keys(D.LOCAL_FA_STYLES).length === 8, '8 local playing styles defined');
  const styles = D.LOCAL_FAS.map(function (x) { return x.style; });
  ['possession', 'direct', 'press', 'counter', 'wings', 'total', 'vertical', 'catenaccio'].forEach(function (st) { assert(styles.indexOf(st) >= 0, 'local FA style covered: ' + st); });
  D.LOCAL_FAS.forEach(function (x) {
    const st = D.LOCAL_FA_STYLES[x.style];
    assert(x.name && x.short && x.region && x.desc && x.weight > 0, 'local FA definition complete: ' + x.id);
    assert(st && st.label && st.youthMethod && st.policyFocus && st.policyFocus.length >= 3 && st.metricBias, 'style metadata complete: ' + x.style);
    st.policyFocus.forEach(function (pid) { assert(policyById(pid), 'style focus policy exists: ' + pid); });
  });
  const names = D.LOCAL_FAS.map(function (x) { return x.name; }).join('、');
  ['上海足协', '广东足协', '山东足协', '辽宁足协'].forEach(function (n) { assert(names.indexOf(n) >= 0, 'local FA includes ' + n); });
  assert(D.ACTIONS.local_fa_consult && D.ACTIONS.local_fa_tour, 'local FA actions defined');
  assert(D.ACTIONS.local_fa_consult.section === 'local' && D.ACTIONS.local_fa_tour.section === 'local', 'local FA actions use own category');
  assert(D.EVENTS.some(function (e) { return e.id === 'local_fa_demand'; }), 'local FA demand event registered');
}

// 2) 初始状态：关系、法治联动、球风与政策匹配
{
  const s = fresh();
  const ov = E.getLocalFAOverview(s);
  assert(ov.list.length === 12 && ov.avgRelation > 44 && ov.avgRelation < 55, 'initial avg relation neutral: ' + ov.avgRelation);
  assert(ov.lowList.length === 0 && ov.highList.length === 0 && ov.pilotList.length === 0, 'initial local FAs neutral, no pilots');
  assert(s.law.localAssociations.relation === ov.avgRelation, 'law local association relation synced with local FAs: ' + s.law.localAssociations.relation);
  const sh = ov.list.filter(function (x) { return x.id === 'sh'; })[0];
  const sd = ov.list.filter(function (x) { return x.id === 'sd'; })[0];
  assert(sh.style === 'possession' && sh.styleName === '传控' && /传控|技术/.test(sh.styleLabel), 'Shanghai FA is possession style');
  assert(sd.style === 'direct' && sd.styleName === '长传冲吊' && /身体|冲击/.test(sd.styleLabel), 'Shandong FA is physical/direct style');
  assert(ov.list.some(function (x) { return x.style === 'press'; }), 'high-press local FA exists');
  assert(sh.policyFocus.indexOf('low_age_tech') >= 0 && sh.policyFocus.indexOf('technical_style') >= 0, 'possession FA focuses low-age tech policy');
  assert(sd.policyFocus.indexOf('youth_scouting') >= 0 && sd.policyFocus.indexOf('low_age_tech') < 0, 'direct/physical FA focuses scouting, not low-age tech');
  const m = E.getLocalFAPolicyModifier(s, policyById('low_age_tech'));
  assert(m.alignedCount === 4 && m.chanceDelta > 0 && m.effectMul > 1, 'low-age policy matches 4 associations at start: ' + m.summary);
}

// 3) 关系高低直接决定政策成功率与效果：关系低时很多政策推不动，关系高时获得加成
{
  const base = fresh();
  const a = JSON.parse(JSON.stringify(base)), b = JSON.parse(JSON.stringify(base)), c = JSON.parse(JSON.stringify(base));
  setAllRelations(a, 22); setAllRelations(b, 46); setAllRelations(c, 80);
  const pa = policyById('low_age_tech'), pOther = policyById('women_football');
  const ma = E.getLocalFAPolicyModifier(a, pa), mb = E.getLocalFAPolicyModifier(b, pa), mc = E.getLocalFAPolicyModifier(c, pa);
  assert(ma.chanceDelta <= -0.18 && ma.effectMul <= 0.8 && ma.penaltyActive, 'low relation penalizes chance/effect: ' + ma.chanceDelta + ' / ' + ma.effectMul);
  assert(mc.chanceDelta >= 0.08 && mc.effectMul >= 1.05 && mc.bonusActive, 'high relation boosts chance/effect: ' + mc.chanceDelta + ' / ' + mc.effectMul);
  assert(ma.chanceDelta < mb.chanceDelta && mb.chanceDelta < mc.chanceDelta, 'chance delta monotonic with relation');
  const ia = E.getPolicyAttemptInfo(a, 'low_age_tech'), ib = E.getPolicyAttemptInfo(b, 'low_age_tech'), ic = E.getPolicyAttemptInfo(c, 'low_age_tech');
  assert(ia.chancePct < ib.chancePct - 15 && ic.chancePct > ib.chancePct + 8, 'policy success chance reflects local FA relations: ' + ia.chancePct + ' / ' + ib.chancePct + ' / ' + ic.chancePct);
  assert(ia.localFA && ia.localFA.penaltyActive && ic.localFA && ic.localFA.bonusActive, 'attempt info exposes local FA status');
  // 非风格匹配政策也会受整体关系影响（关系低时“好多政策”都推不顺）
  const moLow = E.getLocalFAPolicyModifier(a, pOther), moHigh = E.getLocalFAPolicyModifier(c, pOther);
  assert(moLow.chanceDelta <= -0.18 && moHigh.chanceDelta > 0, 'non-aligned policy also affected by overall local FA relations');
  assert(E.getPolicyAttemptInfo(a, 'women_football').chancePct < E.getPolicyAttemptInfo(b, 'women_football').chancePct - 10, 'non-aligned policy chance drops when local FAs are neglected');
  // 聚合效果：低关系时打折、高关系时提升
  [a, b, c].forEach(function (x) { x.policies.low_age_tech = 1; x.policies.technical_style = 1; });
  const ea = E.aggregatePolicyEffects(a), eb = E.aggregatePolicyEffects(b), ec = E.aggregatePolicyEffects(c);
  assert(ea.youthQuality < eb.youthQuality && eb.youthQuality < ec.youthQuality, 'aggregate policy effects scale with local FA relations: ' + ea.youthQuality.toFixed(3) + ' / ' + eb.youthQuality.toFixed(3) + ' / ' + ec.youthQuality.toFixed(3));
  // 失败原因可出现“地方足协配合不足”
  let sawLocalFail = false;
  for (let seed = 1; seed <= 260 && !sawLocalFail; seed++) {
    const t = JSON.parse(JSON.stringify(a));
    clear(t); t.ap = 5; t.funds = 100; t.events.pending = []; t.rngState = seed;
    const rr = E.buyPolicy(t, 'campus_football');
    if (rr && rr.failed && rr.failTitle === '地方足协配合不足') sawLocalFail = true;
  }
  assert(sawLocalFail, 'policy failure can be caused by insufficient local FA cooperation');
}

// 4) 依靠地方足协派系：球风匹配 + 共建试点叠加成功率与效果，试点最多计 3 个
{
  const s = fresh(); setAllRelations(s, 60);
  const pa = policyById('low_age_tech'), pOther = policyById('women_football');
  const before = E.getLocalFAPolicyModifier(s, pa);
  assert(before.alignedCount === 4 && before.pilotCount === 0, 'aligned associations counted before pilots');
  const st0 = E.getLocalFAPilotState(s, 'sh');
  assert(st0.ok && st0.def.id === 'sh', 'Shanghai FA pilot available at relation 60: ' + st0.reason);
  const relBefore = s.localFAs.items.sh.relation;
  const r1 = E.runLocalFAPilot(s, 'sh');
  assert(r1.ok && s.localFAs.items.sh.pilot === true, 'pilot established: ' + (r1.reason || r1.message));
  assert(s.localFAs.items.sh.relation > relBefore, 'pilot raises relation by +6');
  assert(s.ap === 4 && Math.abs(s.funds - 98.8) < 0.01, 'pilot costs 1 AP and 1.2 funds');
  const after = E.getLocalFAPolicyModifier(s, pa);
  assert(after.pilotCount === 1 && after.chanceDelta > before.chanceDelta + 0.015 && after.effectMul > before.effectMul + 0.02, 'pilot adds success chance and effect for matching policy: ' + after.chanceDelta + ' / ' + after.effectMul);
  const stAgain = E.getLocalFAPilotState(s, 'sh');
  assert(stAgain.ok === false && /已是共建试点/.test(stAgain.reason), 'cannot pilot same association twice');
  // 试点对不匹配的政策无试点加成
  const mOther = E.getLocalFAPolicyModifier(s, pOther);
  assert(mOther.pilotCount === 0, 'pilot only benefits style-matching policies');
  // 关系不足 50 时无法试点
  const sLow = fresh(); sLow.localFAs.items.sd.relation = 40;
  const stLow = E.getLocalFAPilotState(sLow, 'sd');
  assert(stLow.ok === false && /关系需达到 50/.test(stLow.reason), 'pilot blocked below relation 50: ' + stLow.reason);
  // 多个试点叠加，最多计 3 个
  const sMulti = fresh(); setAllRelations(sMulti, 75); sMulti.ap = 9; sMulti.funds = 100;
  ['sh', 'js', 'gd', 'sc'].forEach(function (id) { const rr = E.runLocalFAPilot(sMulti, id); assert(rr.ok, 'pilot ' + id + ' ok: ' + (rr.reason || '')); });
  const mMulti = E.getLocalFAPolicyModifier(sMulti, pa);
  assert(mMulti.pilotCount === 3, 'pilot bonus capped at 3: ' + mMulti.pilotCount);
  const expectedRel = E.getLocalFAPolicyModifier(sMulti, pa);
  assert(expectedRel.chanceDelta <= 0.20, 'pilot/relation bonus capped: ' + expectedRel.chanceDelta);
}

// 5) 地方足协行动：联席会议、走访、会员协会改革；不同行动都能改善关系与法治联动
{
  const s = fresh();
  const before = E.getLocalFAOverview(s).avgRelation;
  const stC = E.getActionState(s, 'local_fa_consult');
  assert(stC.ok && stC.cat === 'local' && stC.apCost === 1, 'local_fa_consult state ok: ' + stC.reason);
  const rC = E.performAction(s, 'local_fa_consult');
  assert(rC.ok && E.getLocalFAOverview(s).avgRelation > before + 2, 'consult raises avg relation: ' + before + ' -> ' + E.getLocalFAOverview(s).avgRelation);
  assert(s.law.localAssociations.reform > 40 && s.law.localAssociations.relation === E.getLocalFAOverview(s).avgRelation, 'consult also advances reform and syncs law relation');
  assert(s.news.some(function (n) { return /地方足协联席会议/.test(n.title); }), 'consult news generated');
  // 同板块第二项行动本季度连动 0 AP
  s.funds = 100;
  const stT = E.getActionState(s, 'local_fa_tour');
  assert(stT.ok && stT.apCost === 0, 'second local action in same quarter uses 0 AP: ' + stT.apCost);
  const lowId = Object.keys(s.localFAs.items).sort(function (a, b) { return s.localFAs.items[a].relation - s.localFAs.items[b].relation; })[0];
  const lowBefore = s.localFAs.items[lowId].relation;
  const rT = E.performAction(s, 'local_fa_tour');
  assert(rT.ok && s.localFAs.items[lowId].relation >= lowBefore + 5, 'tour boosts lowest associations more');
  // 法治页地方足协改革也改善各地方足协关系
  const s2 = fresh();
  const avg2 = E.getLocalFAOverview(s2).avgRelation;
  const rR = E.performAction(s2, 'local_fa_reform');
  assert(rR.ok && E.getLocalFAOverview(s2).avgRelation > avg2 + 3, 'local_fa_reform raises local FA relations: ' + avg2 + ' -> ' + E.getLocalFAOverview(s2).avgRelation);
  assert(s2.law.localAssociations.reform > 40, 'local_fa_reform advances reform');
}

// 6) 长期不沟通：关系缓慢下滑，触发地方足协配合惩罚与事件；事件选项可修复关系
{
  const s = fresh();
  const startAvg = E.getLocalFAOverview(s).avgRelation;
  for (let i = 0; i < 6; i++) { s.turn = i * 2; E.updateLocalFAsAtEndTurn(s, true); }
  const ov = E.getLocalFAOverview(s);
  assert(ov.avgRelation < startAvg - 4, 'neglected local FA relations drift down: ' + startAvg + ' -> ' + ov.avgRelation);
  assert(ov.lowList.length >= 1, 'some local FAs become low when neglected: ' + ov.lowList.length);
  const mod = E.getLocalFAPolicyModifier(s, policyById('low_age_tech'));
  assert(mod.penaltyActive && mod.chanceDelta < -0.04 && mod.effectMul < 0.97, 'neglect triggers chance/effect penalty: ' + mod.summary);
  // 事件条件：低关系触发、高关系不触发
  const ev = E.EVENT_MAP['local_fa_demand'];
  assert(ev && ev.when(s) === true, 'local_fa_demand event triggers when relations are low');
  const sHigh = fresh(); setAllRelations(sHigh, 65); sHigh.turn = 6;
  assert(ev.when(sHigh) === false, 'local_fa_demand does not trigger when relations are healthy');
  // 事件选项 1：联席会议 + 下放权限，修复关系
  const sEv = fresh(); setAllRelations(sEv, 30); sEv.turn = 4; sEv.funds = 50; sEv.events.pending = ['local_fa_demand'];
  const beforeAvg = E.getLocalFAOverview(sEv).avgRelation;
  const rr = E.resolveEventChoice(sEv, 0);
  assert(rr.ok && E.getLocalFAOverview(sEv).avgRelation > beforeAvg + 3, 'event choice repairs local FA relations: ' + beforeAvg + ' -> ' + E.getLocalFAOverview(sEv).avgRelation);
  // 事件选项 2：试点倾斜直接建立试点
  const sEv2 = fresh(); setAllRelations(sEv2, 30); sEv2.turn = 4; sEv2.funds = 50; sEv2.events.pending = ['local_fa_demand'];
  const rr2 = E.resolveEventChoice(sEv2, 1);
  assert(rr2.ok && E.getLocalFAOverview(sEv2).pilotList.length === 2, 'event choice can establish 2 local FA pilots');
}

// 7) 地方青训培养方式与流派偏向：青训侧重、风格权重、新苗流派、半年指标加成
{
  const s = fresh();
  const w0 = E.getLocalFAStyleWeights(s);
  assert(w0.possession > w0.catenaccio && w0.press > w0.catenaccio, 'style weights reflect local FA influence (possession/press > catenaccio): ' + JSON.stringify(w0));
  const sLow = JSON.parse(JSON.stringify(s)); sLow.localFAs.items.sh.relation = 5; sLow.localFAs.items.js.relation = 5;
  const wLow = E.getLocalFAStyleWeights(sLow);
  assert(wLow.possession < w0.possession, 'lower local FA relations reduce that style weight');
  // 新苗流派优先落到同风格俱乐部
  const yBefore = s.youth.players.length;
  for (let i = 0; i < 20; i++) {
    const p = E.addYouthProspect(s, { age: 15 });
    const club = E.CLUB_MAP[p.clubId];
    assert(p.style && D.TACTICS[p.style], 'new youth prospect gets a valid style: ' + p.style);
    assert(!club || club.style === p.style, 'new youth prospect style matches local style club when available: ' + p.style + ' vs ' + (club && club.style));
  }
  assert(s.youth.players.length === yBefore + 20, 'youth prospects added');
  // 半年结算：地方足协按球风贡献青训指标
  const sGrowth = fresh();
  const q0 = sGrowth.metrics.youthQuality, str0 = sGrowth.metrics.youthStrength;
  E.updateLocalFAsAtEndTurn(sGrowth, true);
  assert(sGrowth.metrics.youthQuality > q0 || sGrowth.metrics.youthStrength > str0, 'local FA style development contributes to youth metrics: ' + q0 + ' -> ' + sGrowth.metrics.youthQuality + ', ' + str0 + ' -> ' + sGrowth.metrics.youthStrength);
  assert(sGrowth.localFAs.history.length >= 1 && sGrowth.localFAs.history[0].text.indexOf('地方足协平均关系') >= 0, 'local FA history records half-year summary');
}

// 8) 界面：地方足协页、政策卡片提示、治理与法治联动、旧存档迁移
{
  const s = fresh();
  const html = V.localfa(s, {});
  ['地方足协', '上海足协', '广东足协', '山东足协', '辽宁足协', '传控 · 海派传控', '长传冲吊 · 身体冲击', '高位压迫',
    '青训侧重', '地方政策偏好', '共建试点', '地方配合度', '召开地方足协联席会议', '走访地方足协与青训基地',
    '球风匹配', '平均关系'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'local FA view shows: ' + t);
  });
  assert(html.indexOf('undefined') < 0 && html.indexOf('NaN') < 0, 'local FA view has no undefined/NaN');
  const polHtml = V.policies(s, { policyDomain: 'pro_youth' });
  assert(polHtml.indexOf('地方足协：') >= 0 && polHtml.indexOf('球风匹配') >= 0 && polHtml.indexOf('查看地方足协') >= 0, 'policy card shows local FA cooperation & style match');
  const gHtml = V.governance(s, {});
  assert(gHtml.indexOf('地方足协：按球风分化的地方派系') >= 0 && gHtml.indexOf('前往地方足协') >= 0, 'governance page links local FA system');
  const lHtml = V.law(s, {});
  assert(lHtml.indexOf('前往地方足协页查看与沟通') >= 0, 'law page links local FA system');
  const rbHtml = V.rulebook(s, {});
  assert(rbHtml.indexOf('地方足协：按球风分化的地方派系') >= 0 && rbHtml.indexOf('共建试点') >= 0, 'rulebook explains local FA system');
  // 低关系时政策卡片显示警示
  const sLow = fresh(); setAllRelations(sLow, 22);
  const polLow = V.policies(sLow, { policyDomain: 'pro_youth' });
  assert(polLow.indexOf('localfa-line is-warn') >= 0 && polLow.indexOf('成功率 -') >= 0, 'policy card warns when local FA relations are low');
  // 旧存档迁移补齐 localFAs
  const old = fresh(); delete old.localFAs; E.ensureP0States(old);
  assert(old.localFAs && old.localFAs.items && Object.keys(old.localFAs.items).length === 12, 'old save migrates local FAs state');
  assert(V.localfa(old, {}).indexOf('上海足协') >= 0, 'migrated save renders local FA page');
}

console.log('ALL LOCAL FA TESTS PASSED');
