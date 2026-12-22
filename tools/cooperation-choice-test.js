/* 社会资源合作：公开合作的正向收益 + 可自主选择的隐晦“额外安排” */
const path = require('path');
const fs = require('fs');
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
function fresh() { const s = E.createInitialState('standard'); clear(s); s.ap = 5; s.funds = 100; s.events.pending = []; return s; }

// 1) 每项合作都有公开正向收益、公开资金与隐晦的“额外安排”文案；公开文案不露骨
const EXPLICIT_WORDS = ['回扣', '贿赂', '受贿', '行贿', '洗钱', '色情', '陪侍', '毒品', '吸毒', '赌球', '假球', '女明星', '干股'];
assert(E.CORRUPTION_ACTS.length >= 15, 'cooperation acts present: ' + E.CORRUPTION_ACTS.length);
E.CORRUPTION_ACTS.forEach(function (a) {
  assert(a.publicEffects && Object.keys(a.publicEffects).length >= 1, a.id + ' has public positive effects');
  Object.keys(a.publicEffects).forEach(function (k) {
    assert(typeof a.publicEffects[k] === 'number' && a.publicEffects[k] > 0, a.id + ' public effect positive: ' + k);
  });
  assert(a.cleanGain > 0 && a.extraGain > 0 && Math.abs(a.cleanGain + a.extraGain - a.gain) < 0.001, a.id + ' clean/extra gain split');
  assert(a.temptation && a.temptation.length > 15, a.id + ' has veiled temptation text');
  const cov = E.getCorruptionCover(a);
  EXPLICIT_WORDS.forEach(function (w) {
    assert(a.temptation.indexOf(w) < 0, a.id + ' temptation too explicit: ' + w);
    assert((cov.name + cov.desc).indexOf(w) < 0, a.id + ' cover too explicit: ' + w);
  });
});

// 2) 只签公开合作：拿到真实正向收益，不记暗账、不加隐性风险、不被翻旧账
{
  const s = fresh();
  E.getEnterprisesOverview(s);
  const before = { funds: s.funds, commercial: s.metrics.commercial, risk: s.risk, integrity: s.metrics.integrity, ap: s.ap };
  const st = E.getCorruptionActState(s, 'kickback');
  assert(st.ok && st.publicGain === 1.1 && st.extraGain === 1.1 && st.temptation, 'state exposes public/extra/temptation');
  const res = E.commitCleanCooperation(s, 'kickback');
  assert(res.ok && res.clean === true, 'clean cooperation ok: ' + res.reason);
  assert(Math.abs((s.funds - before.funds) - st.publicGain) < 0.001, 'clean path gets public gain only: ' + (s.funds - before.funds));
  assert(s.ap === before.ap - 1, 'clean cooperation costs 1 AP');
  assert(s.metrics.commercial > before.commercial, 'clean cooperation brings real football benefit');
  assert(s.corruption.acts.length === 0 && s.corruption.cleanPacts.length === 1, 'clean pact recorded separately, no dark record');
  assert(s.corruption.cleanPacts[0].kind === 'kickback' && s.corruption.cleanPacts[0].gain === st.publicGain, 'clean pact info recorded');
  assert(s.risk <= before.risk + 0.001, 'clean cooperation adds no hidden risk');
  assert(E.getCorruptionRisk(s).watchlist.length === 0, 'clean cooperation adds no watchlist evidence');
  assert(E.getCorruptionRisk(s).chancePct === 0, 'no investigation chance from clean pact');
  assert(E.getCorruptionRisk(s).publicGainTotal === st.publicGain && E.getCorruptionRisk(s).cleanPacts.length === 1, 'risk overview includes clean pacts');
  const afterIntegrity = s.metrics.integrity;
  assert(E.processOldDeals(s, 'late') === null && E.processOldDeals(s, 'exit') === null, 'clean pact produces no old-deal exposure');
  assert(Math.abs(s.metrics.integrity - afterIntegrity) < 0.001, 'clean cooperation leaves integrity intact');
  assert(!E.getEndingEducationWarnings(s).some(function (w) { return w.title.indexOf('权力寻租') >= 0; }), 'clean path does not trigger rent-seeking ending warning');
  const st2 = E.getCorruptionActState(s, 'kickback');
  assert(!st2.ok && st2.cleanDone && /公开/.test(st2.reason), 'clean pact locks repeat claim: ' + st2.reason);
  s.ap = 5;
  assert(!E.commitCleanCooperation(s, 'kickback').ok, 'cannot sign same clean pact twice');
  const finHtml = V.finance(s, {});
  assert(finHtml.indexOf('已建立公开合作') >= 0 && finHtml.indexOf('公开合作') >= 0, 'finance view reflects clean pact');
  assert(finHtml.indexOf('商业价值提升') >= 0, 'cooperation card shows real football benefit');
}

// 3) 接受“额外安排”：公开好处照常兑现，但多出暗账与后续代价（由玩家自己选择）
{
  const s = fresh();
  E.getEnterprisesOverview(s);
  const before = { funds: s.funds, commercial: s.metrics.commercial, risk: s.risk, integrity: s.metrics.integrity };
  const def = E.CORRUPTION_ACTS.filter(function (a) { return a.id === 'ent_sex_trade'; })[0];
  const st = E.getCorruptionActState(s, 'ent_sex_trade');
  assert(st.ok, 'vice opportunity available');
  const res = E.commitCorruption(s, 'ent_sex_trade');
  assert(res.ok && res.tone === 'pos' && !res.clean, 'temptation cooperation ok');
  assert(Math.abs((s.funds - before.funds) - def.gain) < 0.001, 'temptation gets full gain: ' + (s.funds - before.funds));
  assert(s.metrics.commercial > before.commercial, 'temptation still delivers the real football benefits');
  assert(s.corruption.acts.length === 1 && s.corruption.cleanPacts.length === 0, 'temptation recorded in dark ledger');
  assert(s.risk > before.risk, 'temptation adds hidden risk');
  assert(E.getCorruptionRisk(s).chancePct > 0, 'temptation carries investigation chance');
  assert(s.corruption.acts[0].deferred.integrity < 0, 'negative side deferred');
  const late = E.processOldDeals(s, 'late');
  assert(late && s.metrics.integrity < before.integrity, 'old deals later reduce integrity');
  assert(E.getEndingEducationWarnings(s).some(function (w) { return w.title.indexOf('权力寻租') >= 0; }), 'ending education warns about rent-seeking');
  ['廉政风险', '调查概率', '证据', '伸出', '回扣', '贿赂', '色情', '陪侍', '毒品', '赌球', '假球'].forEach(function (w) {
    assert(res.message.indexOf(w) < 0, 'temptation toast hides explicit word: ' + w);
  });
}

// 4) 全部 17 项合作都能走公开合作路径，且都能给足球带来正向收益
{
  const s = fresh();
  s.funds = 500;
  E.getEnterprisesOverview(s);
  Object.keys(s.enterprises.items).forEach(function (id) { s.enterprises.items[id].relation = 90; s.enterprises.items[id].willing = 85; });
  s.cities = [{ key: 'lanhai', cityId: 'lanhai', modelId: 'events', phase: 1, quality: 50, authenticity: 50, brand: 50, brandBoost: 0, debt: 0, invested: 1, tourismMult: 1, jobsMult: 1, taxMult: 1 }];
  let idx = 0;
  E.CORRUPTION_ACTS.forEach(function (a) {
    s.ap = 5; s.events.pending = [];
    const st = E.getCorruptionActState(s, a.id);
    assert(st.ok, 'clean path available for ' + a.id + ': ' + st.reason);
    const before = {};
    Object.keys(a.publicEffects).forEach(function (k) { before[k] = k.indexOf('city') === 0 ? 0 : s.metrics[k]; });
    const r = E.commitCleanCooperation(s, a.id);
    assert(r.ok, 'clean commit ok for ' + a.id + ': ' + r.reason);
    idx++;
    assert(s.corruption.cleanPacts.length === idx && s.corruption.acts.length === 0, 'clean pact count after ' + a.id);
    assert(r.tokens.length >= 2, 'clean commit returns funds + football benefit tokens for ' + a.id);
  });
  assert(idx === E.CORRUPTION_ACTS.length, 'all acts support clean cooperation');
}

// 5) 界面与交互入口：公开合作优先，隐晦“额外安排”由玩家主动点开
{
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  ['听听对方怎么说', '按规矩签公开合作', '婉拒额外安排 · 只签公开合作', '接受这份额外安排', 'confirm-corrupt-clean', 'corrupt-temptation', 'temptation-box', 'coop-extra-entry'].forEach(function (t) {
    assert(appSrc.indexOf(t) >= 0, 'app.js has cooperation choice UI: ' + t);
  });
  const sV = fresh();
  const entHtml = V.enterprises(sV, { enterpriseSector: 'all' });
  assert(entHtml.indexOf('合作好处') >= 0 && entHtml.indexOf('商业价值提升') >= 0 && entHtml.indexOf('城市品牌提升') >= 0, 'enterprise cooperation cards show real football benefits');
  const finHtml = V.finance(sV, {});
  ['廉政警示', '被调查概率', '隐秘收益', '可能留下的证据'].forEach(function (w) { assert(finHtml.indexOf(w) < 0, 'finance still hides sensitive warning: ' + w); });
  const sClean = fresh();
  assert(E.commitCleanCooperation(sClean, 'kickback').ok, 'clean cooperation for UI record');
  const finClean = V.finance(sClean, {});
  assert(finClean.indexOf('社会合作支持') >= 0 && finClean.indexOf('公开合作 1 项') >= 0, 'finance summary counts clean pact');
}

console.log('ALL COOPERATION CHOICE TESTS PASSED');
