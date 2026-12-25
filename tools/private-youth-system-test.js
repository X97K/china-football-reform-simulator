/* 民间商业青训体系独立面板 + 地方足协关系机制 */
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
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 9; s.funds = 100; s.events.pending = []; return s; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function policy(id) { return D.POLICIES.filter(function (p) { return p.id === id; })[0]; }
function setAllLocal(s, val) { Object.keys(s.localFAs.items).forEach(function (id) { s.localFAs.items[id].relation = val; }); E.syncLawLocalAssociations(s); }

// 1) 初始独立面板：民间商业青训体系阶段、地方足协关系与操作入口
{
  const s = fresh();
  const cs = E.getYouthCommercialSystemOverview(s);
  assert(cs.stage === 0 && cs.stageLabel === '民间自办', 'initial commercial youth stage 0');
  assert(cs.localFARelation && cs.localFARelation.value === 45 && cs.localFARelation.label === '谨慎观望', 'initial commercial-local FA relation 45 / 谨慎观望');
  const stD = E.getActionState(s, 'youth_hype_local_dialogue');
  assert(stD.ok, 'local dialogue action available at start: ' + stD.reason);
  const html = V.youth(s, {});
  ['民间商业青训体系：「追风少年足球」× 地方足协关系', '民间商业青训体系', '与地方足协的关系机制', '发展阶段：民间自办',
    '侧重', '走出职业球员', '国家队考察', '参与少儿', '赛事/商业收入', '≥65 共融协作', '55—64 协作交流', '35—54 谨慎观望', '&lt;35 戒备抵触',
    '民间青训与地方足协对话会', '民间青训与地方足协对话会', '青训赛事与传播规范指引', '与民间商业青训合作共建', '查看追风少年详细观察'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'youth view shows independent commercial youth panel content: ' + t);
  });
  assert(html.indexOf('id="private-youth-section"') >= 0 && html.indexOf('id="youth-hype-section"') >= 0, 'independent panel and detailed panel both anchored');
  const lfHtml = V.localfa(s, {});
  assert(lfHtml.indexOf('民间商业青训 × 地方足协关系') >= 0 && lfHtml.indexOf('45 / 100') >= 0, 'local FA page shows commercial youth relationship');
}

// 2) 对话会行动：提升民间青训-地方足协关系与各地方足协关系，并缩短合作观察期；每季度一次
{
  const s = fresh();
  const beforeRel = E.getYouthHypeLocalFARelation(s).value;
  const beforeAvg = E.getLocalFAOverview(s).avgRelation;
  const r = E.performAction(s, 'youth_hype_local_dialogue');
  assert(r.ok, 'dialogue action runs: ' + (r.reason || r.message));
  assert(E.getYouthHypeLocalFARelation(s).value === beforeRel + 8, 'dialogue raises commercial-local relation by +8: ' + beforeRel + ' -> ' + E.getYouthHypeLocalFARelation(s).value);
  assert(E.getLocalFAOverview(s).avgRelation > beforeAvg + 1, 'dialogue also raises local FA average relation');
  assert(s.news.some(function (n) { return /各地足协.*民间商业青训对话会|地方足协与民间商业青训对话会/.test(n.title); }), 'dialogue news generated');
  assert(s.youthHype.history.some(function (h) { return /对话会/.test(h.text); }), 'dialogue recorded in youth hype history');
  const again = E.getActionState(s, 'youth_hype_local_dialogue');
  assert(!again.ok, 'dialogue limited once per quarter');
  // 观察期内使用对话会：缩短观察期 1 个阶段
  const s2 = fresh();
  s2.turn = 3;
  s2.localFAs.coopSuspicionUntil = 7;
  s2.youthHype.cooperation = { active: true, startTurn: 2, mode: 'official_coach_support' };
  const r2 = E.performAction(s2, 'youth_hype_local_dialogue');
  assert(r2.ok && s2.localFAs.coopSuspicionUntil === 6, 'dialogue shortens cooperation suspicion by 1 stage: ' + s2.localFAs.coopSuspicionUntil);
}

// 3) 合作共建按地方足协关系差异化：关系好扣得少、观察期短；关系差扣得多、观察期长
{
  const sGood = fresh(); sGood.youthHype.localFARelation = 65; sGood.youthHype.proPlayers = 2;
  const avgG = E.getLocalFAOverview(sGood).avgRelation;
  const rG = E.performAction(sGood, 'youth_hype_cooperate');
  assert(rG.ok, 'cooperate from good relation works');
  assert(sGood.youthHype.localFARelation === 57, 'good prior relation drops 8: ' + sGood.youthHype.localFARelation);
  assert(E.getLocalFAOverview(sGood).avgRelation < avgG - 2 && E.getLocalFAOverview(sGood).avgRelation > avgG - 4, 'good relation local FA drop is smaller');
  assert(sGood.localFAs.coopSuspicionUntil === 2, 'good prior relation suspicion 2 stages: ' + sGood.localFAs.coopSuspicionUntil);
  const sBad = fresh(); sBad.youthHype.localFARelation = 32; sBad.youthHype.proPlayers = 2;
  const avgB = E.getLocalFAOverview(sBad).avgRelation;
  const rB = E.performAction(sBad, 'youth_hype_cooperate');
  assert(rB.ok, 'cooperate from bad relation works');
  assert(sBad.youthHype.localFARelation === 17, 'bad prior relation drops 15: ' + sBad.youthHype.localFARelation);
  assert(E.getLocalFAOverview(sBad).avgRelation < avgB - 4, 'bad relation local FA drop is larger');
  assert(sBad.localFAs.coopSuspicionUntil === 4, 'bad prior relation suspicion 4 stages');
  assert(E.getYouthHypeLocalFARelation(sBad).label === '戒备抵触', 'low relation label becomes 戒备抵触');
  assert(V.localfa(sBad, {}).indexOf('商业青训合作观察期') >= 0, 'local FA page warns suspicion period');
}

// 4) 关系机制作用于青训/体教政策落地：关系好加成、关系差拖累，不影响非青训政策
{
  const base = fresh();
  const high = clone(base), low = clone(base);
  high.youthHype.localFARelation = 80; low.youthHype.localFARelation = 20;
  const pHigh = E.getLocalFAPolicyModifier(high, policy('low_age_tech'));
  const pMid = E.getLocalFAPolicyModifier(base, policy('low_age_tech'));
  const pLow = E.getLocalFAPolicyModifier(low, policy('low_age_tech'));
  assert(pHigh.chanceDelta > pMid.chanceDelta + 0.01 && pHigh.effectMul > pMid.effectMul + 0.015, 'high commercial-local relation boosts youth policy: ' + pHigh.chanceDelta + ' vs ' + pMid.chanceDelta);
  assert(pLow.chanceDelta < pMid.chanceDelta - 0.015 && pLow.effectMul < pMid.effectMul - 0.02, 'low commercial-local relation hurts youth policy: ' + pLow.chanceDelta + ' vs ' + pMid.chanceDelta);
  assert(/民间青训-地方关系协作顺畅/.test(pHigh.summary) && /民间青训-地方关系紧张/.test(pLow.summary), 'policy summary exposes commercial-local relation effect');
  assert(pHigh.commercialLocalRelation === 80 && pLow.commercialLocalRelation === 20, 'modifier exposes relation value');
  const nHigh = E.getLocalFAPolicyModifier(high, policy('technical_style'));
  const nMid = E.getLocalFAPolicyModifier(base, policy('technical_style'));
  assert(Math.abs(nHigh.chanceDelta - nMid.chanceDelta) < 0.001, 'commercial-local relation does not change national policy modifier');
}

// 5) 阶段演进：备案指导 → 合作共建 → 体系融合
{
  const s = fresh();
  const yh = E.ensureYouthHype(s);
  yh.regulatedUntil = (s.turn || 0) + 4;
  assert(E.getYouthCommercialSystemOverview(s).stage === 1 && E.getYouthCommercialSystemOverview(s).stageLabel === '备案指导中', 'regulated state reaches 备案指导中');
  yh.cooperation = { active: true, startTurn: s.turn, mode: 'official_coach_support' };
  yh.proPlayers = 2; yh.localFARelation = 58;
  assert(E.getYouthCommercialSystemOverview(s).stage === 2 && E.getYouthCommercialSystemOverview(s).stageLabel === '合作共建', 'cooperation reaches 合作共建');
  yh.proPlayers = 3; yh.localFARelation = 72;
  const cs = E.getYouthCommercialSystemOverview(s);
  assert(cs.stage === 3 && cs.stageLabel === '体系融合', 'cooperation + relation>=70 + 3 pro players reaches 体系融合');
  const html = V.youth(s, {});
  assert(html.indexOf('发展阶段：体系融合') >= 0 && html.indexOf('当前：体系融合') >= 0, 'panel reflects 体系融合 stage');
}

// 6) 动态更新：受地方足协平均关系、合作、对话与近期沟通影响；跨档会记录历史与新闻
{
  const s = fresh(); s.turn = 4;
  E.ensureYouthHype(s).localFARelation = 40;
  setAllLocal(s, 76);
  const v0 = E.getYouthHypeLocalFARelation(s).value;
  for (let i = 0; i < 12; i++) E.updateYouthHypeLocalFARelationAtEnd(s, true);
  assert(E.getYouthHypeLocalFARelation(s).value > v0 + 4, 'healthy local FA average lifts commercial-local relation: ' + v0 + ' -> ' + E.getYouthHypeLocalFARelation(s).value);
  const sLow = fresh(); sLow.turn = 4;
  E.ensureYouthHype(sLow).localFARelation = 55;
  E.ensureYouthHype(sLow).cooperation = { active: true, startTurn: 2, mode: 'official_coach_support' };
  sLow.localFAs.coopSuspicionUntil = 8;
  setAllLocal(sLow, 26);
  const l0 = E.getYouthHypeLocalFARelation(sLow).value;
  for (let i = 0; i < 12; i++) E.updateYouthHypeLocalFARelationAtEnd(sLow, true);
  assert(E.getYouthHypeLocalFARelation(sLow).value < l0 - 4, 'low local FA average + suspicion drags relation down: ' + l0 + ' -> ' + E.getYouthHypeLocalFARelation(sLow).value);
  // 跨档：mid -> high 触发历史与新闻
  const sCross = fresh(); sCross.turn = 4;
  const yhC = E.ensureYouthHype(sCross);
  yhC.localFARelation = 64.9; yhC.localRelBand = 'mid'; yhC.proPlayers = 3;
  yhC.cooperation = { active: true, startTurn: 2, mode: 'official_coach_support' };
  yhC.localDialogueTurn = 4;
  setAllLocal(sCross, 82);
  let crossed = false;
  for (let i = 0; i < 12 && !crossed; i++) {
    E.updateYouthHypeLocalFARelationAtEnd(sCross, true);
    if (yhC.localRelBand === 'high') crossed = true;
  }
  assert(crossed && E.getYouthHypeLocalFARelation(sCross).value >= 65, 'relation crosses into high band: ' + yhC.localFARelation);
  assert(sCross.news.some(function (n) { return /地方足协与民间商业青训关系升温/.test(n.title); }) && yhC.history.some(function (h) { return /关系升温/.test(h.text); }), 'threshold crossing records history and news');
  // updateYouthHypeAtEndTurn 也会驱动关系变化（存档安全）
  const sDrift = clone(fresh());
  sDrift.youthHype.localFARelation = 30;
  E.updateYouthHypeAtEndTurn(sDrift, false);
  assert(sDrift.youthHype.localFARelation !== 30, 'quarterly youth hype update also drifts commercial-local relation');
  const saved = JSON.parse(JSON.stringify(sDrift));
  assert(E.getYouthHypeLocalFARelation(saved).value === sDrift.youthHype.localFARelation, 'commercial-local relation is save-safe');
}

// 7) 旧存档迁移默认补齐关系字段
{
  const s = fresh();
  delete s.youthHype.localFARelation; delete s.youthHype.localDialogueTurn; delete s.youthHype.localRelBand;
  assert(E.getYouthHypeLocalFARelation(s).value === 45, 'old save defaults commercial-local relation to 45');
  assert(E.getYouthHypeLocalFARelation(s).label === '谨慎观望', 'old save defaults to 谨慎观望');
}

console.log('ALL PRIVATE COMMERCIAL YOUTH SYSTEM TESTS PASSED');
