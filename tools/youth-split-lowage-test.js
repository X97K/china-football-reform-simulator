/* 青训与体教拆分：职业青训 / 体育教育；青训希望方策 / 青苗成长方策；资源门槛、舆情加成与中性文案 */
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

// 1) 板块拆分：职业青训 / 体育教育；政策完整归类；新政策 3 级完整
{
  assert(D.DOMAINS.pro_youth && D.DOMAINS.pro_youth.name === '职业青训' && D.DOMAINS.sports_edu && D.DOMAINS.sports_edu.name === '体育教育', 'two new policy domains exist');
  assert(D.DOMAINS.youth && D.DOMAINS.youth.name === '青训与体教', 'legacy youth domain metadata retained for actions/UI compatibility');
  const noYouth = D.POLICIES.filter(function (p) { return p.domain === 'youth'; });
  assert(noYouth.length === 0, 'all old youth policies assigned into pro_youth or sports_edu');
  const proIds = D.POLICIES.filter(function (p) { return p.domain === 'pro_youth'; }).map(function (p) { return p.id; });
  const eduIds = D.POLICIES.filter(function (p) { return p.domain === 'sports_edu'; }).map(function (p) { return p.id; });
  ['coach_pipeline', 'study_abroad', 'youth_league', 'dual_track', 'youth_scouting', 'elite_youth_plan', 'youth_compensation', 'low_age_tech'].forEach(function (id) { assert(proIds.indexOf(id) >= 0, 'pro_youth contains ' + id); });
  ['campus_football', 'school_sports', 'youth_wellbeing', 'girls_youth', 'keep_kids_path'].forEach(function (id) { assert(eduIds.indexOf(id) >= 0, 'sports_edu contains ' + id); });
  ['low_age_tech', 'keep_kids_path'].forEach(function (id) {
    const p = D.POLICIES.filter(function (x) { return x.id === id; })[0];
    assert(p && p.levels.length === 3 && p.levels.every(function (lv) { return lv.name && lv.cost > 0 && lv.ap >= 1 && lv.upkeep >= 1 && lv.effects && lv.factions; }), 'new policy complete: ' + id);
  });
  const pLow = D.POLICIES.filter(function (p) { return p.id === 'low_age_tech'; })[0];
  const pKeep = D.POLICIES.filter(function (p) { return p.id === 'keep_kids_path'; })[0];
  assert(pLow.name === '青训希望方策' && pLow.levels[0].name.indexOf('U11') >= 0, 'low-age policy renamed 青训希望方策 and Lv.1 is U11 no-ranking');
  assert(pKeep.name === '青苗成长方策' && /12 岁/.test(pKeep.desc), 'keep-kids policy renamed 青苗成长方策 and desc keeps the 12-year link');
}

// 2) 政策页两个板块可分别筛选，互不串场
{
  const s = fresh();
  const proHtml = V.policies(s, { policyDomain: 'pro_youth' });
  ['职业青训', '青训希望方策', '教练员培养体系', '精英青训学院计划', '全国青少年联赛', '青训资源保障'].forEach(function (t) { assert(proHtml.indexOf(t) >= 0, 'pro_youth policy page shows: ' + t); });
  const proCount = D.POLICIES.filter(function (p) { return p.domain === 'pro_youth'; }).length;
  const eduCount = D.POLICIES.filter(function (p) { return p.domain === 'sports_edu'; }).length;
  assert((proHtml.match(/<article class="policy-card/g) || []).length === proCount, 'pro_youth filter renders exactly pro_youth policy cards');
  assert(proHtml.indexOf('<h3>校园足球扩面</h3>') < 0, 'pro_youth filter excludes sports_edu policy cards');
  const eduHtml = V.policies(s, { policyDomain: 'sports_edu' });
  ['体育教育', '校园足球扩面', '校园体育师资与场地计划', '青苗成长方策', '女足青训与校园女足计划'].forEach(function (t) { assert(eduHtml.indexOf(t) >= 0, 'sports_edu policy page shows: ' + t); });
  assert((eduHtml.match(/<article class="policy-card/g) || []).length === eduCount, 'sports_edu filter renders exactly sports_edu policy cards');
  assert(eduHtml.indexOf('<h3>青训希望方策</h3>') < 0, 'sports_edu filter excludes pro_youth policy cards');
  assert(proHtml.indexOf('不会被阻断') < 0 && eduHtml.indexOf('不会被阻断') < 0, 'policy cards no longer promise guaranteed implementation');
  // 新政策可正常部署与升级
  s.ap = 5; s.funds = 100;
  const info = E.getPolicyAttemptInfo(s, 'low_age_tech');
  assert(info && info.level === 1 && info.chancePct >= 12 && info.planName.indexOf('专项计划') >= 0, 'new policy deploy info works: ' + JSON.stringify(info && info.planName));
  const info2 = E.getPolicyAttemptInfo(s, 'keep_kids_path');
  assert(info2 && info2.level === 1 && info2.planName.indexOf('专项计划') >= 0, 'keep-kids policy deploy info works');
}

// 3) 青训页面：青训希望方策面板（五项原则）+ 青训资源保障 + 职业青训/体育教育双政策栏
{
  const s = fresh();
  const html = V.youth(s, {});
  ['青训希望方策：低龄培养方向', '英格兰：U11 以下不比比分', '西班牙：统一技术语言、U13 前不固定位置', '法国：80% 训练在对抗与比赛情境中',
    '阿根廷/巴西：保留街头创造力', '12 岁衔接：让想踢球的孩子留在体系里', '低龄培养成熟度', '待推进',
    '青训资源保障：教练 · 基地 · 体育场', '青训教练培养体系', '企业与投资', '社会与区域',
    '社会青训赛事观察：「追风少年足球」', '基层民间青训团体观察',
    '职业青训政策', '体育教育政策', 'data-domain="pro_youth"', 'data-domain="sports_edu"', 'lowage-section', 'youth-resource-section'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'youth view shows low-age content: ' + t);
  });
  // 三块区域改为客观中性描述：不刻意说好/坏，也不再用旧标题与旧评价词
  ['14 岁前练什么', '低龄青训导向', '低龄青训健康度', '青训赛事流量生态', '好的民间青训团体', '默默托底',
    '虚荣与自律侵蚀', '吹捧', '神童', '走弯路', '侵蚀', '危害', '不会阻断', '不会被阻断', '流量派', '托底'].forEach(function (t) {
    assert(html.indexOf(t) < 0, 'youth view copy keeps neutral and objective, should not contain: ' + t);
  });
  assert(V.policies(s, { policyDomain: 'all' }).indexOf('职业青训') >= 0 && V.policies(s, { policyDomain: 'all' }).indexOf('体育教育') >= 0, 'policy page lists both new domain pills');
}

// 4) 低龄健康度与五项原则随政策逐级落地
{
  const s = fresh();
  const ov0 = E.getLowAgeDevelopmentOverview(s);
  assert(ov0.lowTech === 0 && ov0.keepKids === 0 && ov0.principles.length === 5 && ov0.index >= 0 && ov0.index <= 100, 'base low-age overview');
  assert(ov0.principles.every(function (x) { return x.status === false; }), 'no principle landed at Lv.0');
  s.policies.low_age_tech = 1;
  const ov1 = E.getLowAgeDevelopmentOverview(s);
  assert(ov1.lowTech === 1 && ov1.index > ov0.index, 'health index rises at Lv.1');
  assert(ov1.principles[0].status === true && ov1.principles[1].status === false, 'Lv.1 lands England principle only');
  s.policies.low_age_tech = 3; s.policies.coach_pipeline = 1;
  const ov3 = E.getLowAgeDevelopmentOverview(s);
  assert(ov3.principles[0].status && ov3.principles[1].status && ov3.principles[2].status && ov3.principles[3].status, 'Lv.3 + coach Lv.1 lands Spain/France/Argentina-Brazil principles');
  assert(ov3.principles[4].status === false, 'keep-kids principle still pending');
  s.policies.keep_kids_path = 2;
  const ov4 = E.getLowAgeDevelopmentOverview(s);
  assert(ov4.principles.every(function (x) { return x.status === true; }) && ov4.index > ov3.index, 'keep-kids policy lands fifth principle and raises index');
  assert(/技术培养与 12 岁衔接|青训路径趋于完整/.test(ov4.summary), 'summary reflects mature low-age system: ' + ov4.summary);
  const htmlOn = V.youth(s, {});
  assert(htmlOn.indexOf('已落地') >= 0, 'youth panel shows landed principles');
}

// 5) 实际青训成长受益：U13 以下在低龄技术计划下成长更快
{
  const base = fresh(); base.half = 0; base.rngState = 424242;
  const a = JSON.parse(JSON.stringify(base)), b = JSON.parse(JSON.stringify(base));
  b.policies.low_age_tech = 3; b.policies.keep_kids_path = 2;
  const youngA = a.youth.players.filter(function (p) { return p.age <= 13; });
  const beforeA = {};
  youngA.forEach(function (p) { beforeA[p.id] = p.ovr; });
  E.updateYouthAtEndTurn(a); E.updateYouthAtEndTurn(b);
  let gainA = 0, gainB = 0, n = 0;
  youngA.forEach(function (p) {
    const pb = b.youth.players.filter(function (x) { return x.id === p.id; })[0];
    if (!pb) return;
    gainA += (p.ovr - beforeA[p.id]); gainB += (pb.ovr - beforeA[p.id]); n++;
  });
  assert(n >= 3, 'young kids available for growth comparison: ' + n);
  assert(gainB > gainA + 0.05, 'low-age tech + keep-kids policies boost U13 growth: ' + gainA.toFixed(2) + ' -> ' + gainB.toFixed(2));
}

// 6) 低龄改革推进环境：按正常成功率推进（不保证 100%），舆情三项≥75 +12%，阻力期效果约 55%，达标后支持并恢复 100%
{
  const s = fresh();
  const res0 = E.getLowAgeResistanceInfo(s);
  assert(res0.active === true && res0.factor === 0.55 && res0.blocked === false, 'resistance active at start');
  assert(E.getNationalExpectationStatus(s).met === false, 'no national expectation met at start');
  const infoLow = E.getPolicyAttemptInfo(s, 'low_age_tech');
  assert(infoLow.assured !== true && infoLow.chancePct >= 12 && infoLow.chancePct < 100 && infoLow.resistanceGuard && infoLow.resistanceGuard.active, 'low-age policy uses normal success chance (no guaranteed 100%): ' + infoLow.chancePct);
  const infoKeep = E.getPolicyAttemptInfo(s, 'keep_kids_path');
  assert(infoKeep.assured !== true && infoKeep.chancePct >= 12 && infoKeep.chancePct < 100 && infoKeep.resistanceGuard.active === true, 'keep-kids policy uses normal success chance too');
  // 舆情监督三项（官媒评价、自媒体口碑、球迷信任）均 ≥75：成功率 +12%；任意一项低于 75 不触发
  const sBase = fresh();
  const sPub = fresh(); sPub.metrics.mediaOfficial = 80; sPub.metrics.mediaSelf = 80; sPub.metrics.fanTrust = 80;
  const sPubMiss = fresh(); sPubMiss.metrics.mediaOfficial = 80; sPubMiss.metrics.mediaSelf = 80; sPubMiss.metrics.fanTrust = 74;
  const cBase = E.getPolicyAttemptInfo(sBase, 'low_age_tech');
  const cPub = E.getPolicyAttemptInfo(sPub, 'low_age_tech');
  const cPubMiss = E.getPolicyAttemptInfo(sPubMiss, 'low_age_tech');
  assert(cBase.publicSupport === false && cPub.publicSupport === true && cPub.publicSupportBoost === 12, 'public support flag reflects all three metrics >= 75');
  assert(Math.abs((cPub.chance - cBase.chance) - 0.12) < 0.011, 'public supervision +12% success chance: ' + cBase.chancePct + '% -> ' + cPub.chancePct + '%');
  assert(cPubMiss.publicSupport === false && cPubMiss.chancePct <= cBase.chancePct + 1, 'any one metric under 75 gives no public-support bonus');
  // 资源门槛：Lv.1 初始满足；Lv.2 教练数量/质量、基地、体育场不足时被 canBuyPolicy 拒绝；通过教练培养体系与企业/社会来源补齐后解锁
  const r0 = E.getYouthResourceOverview(s);
  assert(r0.tiers.length === 3 && r0.tiers[0].met === true && r0.tiers[1].met === false && r0.tiers[2].met === false, 'initial youth resources meet Lv.1 only: ' + JSON.stringify(r0.tiers.map(function (t) { return t.met; })));
  assert(E.canBuyPolicy(s, 'low_age_tech').ok === true, 'Lv.1 youth policy is available with initial resources');
  s.policies.low_age_tech = 1;
  const blocked = E.canBuyPolicy(s, 'low_age_tech');
  assert(blocked.ok === false && /青训教练数量不足/.test(blocked.reason) && /青训教练质量不足/.test(blocked.reason) && /青训基地不足/.test(blocked.reason) && /青训体育场\/场地不足/.test(blocked.reason), 'Lv.2 blocked by youth resource requirements: ' + blocked.reason);
  const attemptLv2 = E.getPolicyAttemptInfo(s, 'low_age_tech');
  assert(attemptLv2.youthReq && attemptLv2.youthReq.label === 'Lv.2' && attemptLv2.youthReq.met === false, 'policy attempt info exposes youth resource requirement');
  // 企业合作 + 社会设施分别增加基地/场地
  const fac0 = E.getYouthFacilityStats(s);
  const eid = D.ENTERPRISES[0].id;
  const esT = E.ensureEnterprisesState(s); esT.deals = (esT.deals || []).concat([{ entId: eid, kind: 'youth' }, { entId: eid, kind: 'youth' }, { entId: eid, kind: 'city' }]);
  const facEnt = E.getYouthFacilityStats(s);
  assert(facEnt.bases === fac0.bases + 5 && facEnt.stadiums === fac0.stadiums + 4, 'enterprise youth/city deals add bases and stadiums: ' + JSON.stringify([fac0.bases, fac0.stadiums, facEnt.bases, facEnt.stadiums]));
  s.society = Object.assign({}, s.society, { facilities: 60, stadiumAsset: 60, countyCoverage: 40 });
  const facSoc = E.getYouthFacilityStats(s);
  assert(facSoc.bases > facEnt.bases && facSoc.stadiums > facEnt.stadiums, 'society facilities/assets add bases and stadiums');
  // 教练培养体系提升数量与质量、并通过建设行动补齐自建基地/场地后 Lv.2 解锁
  s.youth.coachSystem.total = 30000; s.metrics.coachQuality = 45;
  s.youth.resources = { bases: 1, stadiums: 6, coaches: 0, arrears: 0 };
  const r1 = E.getYouthResourceOverview(s);
  assert(r1.tiers[1].met === true && r1.tiers[2].met === false, 'coach system + enterprise/society/built resources unlock Lv.2 but not Lv.3: ' + JSON.stringify({ b: r1.bases, st: r1.stadiums, c: r1.coaches }));
  assert(E.canBuyPolicy(s, 'low_age_tech').ok === true, 'Lv.2 youth policy unlocks once resources are met');
  // 政策并非必定成功：存在失败种子，也存在成功种子；成功时关联赞助企业关系下降、新闻与网红发声
  let sawFail = false;
  for (let seed = 1; seed <= 120 && !sawFail; seed++) {
    const t = fresh(); t.policies = {}; t.policyPlans = {}; t.ap = 5; t.funds = 100; t.rngState = seed;
    const rr = E.buyPolicy(t, 'low_age_tech');
    if (rr.attempted && rr.failed && !rr.ok) sawFail = true;
  }
  assert(sawFail, 'low-age policy is not guaranteed: some random seeds fail and need redeployment');
  let sBuy = null, buy = null;
  for (let seed = 1; seed <= 120 && !buy; seed++) {
    const t = fresh(); t.policies = {}; t.policyPlans = {}; t.ap = 5; t.funds = 100; t.rngState = seed;
    const yhT = E.ensureYouthHype(t); yhT.partners = ['yunjin'];
    const esT2 = E.ensureEnterprisesState(t); esT2.items.yunjin.relation = 80; esT2.items.yunjin.willing = 80;
    const rr = E.buyPolicy(t, 'low_age_tech');
    if (rr.ok) { buy = rr; sBuy = t; }
  }
  assert(buy && sBuy.policies.low_age_tech === 1, 'low-age policy succeeds on a favorable seed: ' + JSON.stringify(buy && (buy.reason || buy.message)));
  const esBuy = E.ensureEnterprisesState(sBuy);
  assert(esBuy.items.yunjin.relation < 80 && esBuy.items.yunjin.willing < 80, 'related sponsor enterprise cools down when low-age reform launches');
  assert(sBuy.news.some(function (n) { return n.title.indexOf('青训改革推进') >= 0; }), 'news explains sponsor concern neutrally');
  assert(sBuy.influencers.posts.some(function (p) { return p.infId === 'inf_zhuifeng' && p.tone === 'neg' && /U11|不排名/.test(p.text); }), 'hype influencer voices opposition to low-age reform');
  const proHtml = V.policies(sBuy, { policyDomain: 'pro_youth' });
  assert(proHtml.indexOf('青训改革推进环境') >= 0 && proHtml.indexOf('生效效果约 55%') >= 0 && proHtml.indexOf('不会被阻断') < 0 && proHtml.indexOf('舆情监督') >= 0 && proHtml.indexOf('青训资源保障') >= 0, 'policy card shows normal chance + public-support hint + resources + 55% environment');
  // 效果打折：相同政策等级下，有阻力时 aggregate 效果约为达标时的 55%
  const sAct = fresh(); const sMet = fresh();
  [sAct, sMet].forEach(function (x) { x.policies.low_age_tech = 2; x.policies.keep_kids_path = 1; });
  sMet.national.results.unshift({ id: 1, turn: sMet.turn, year: 2026, half: 0, code: 'asian_cup', kind: 'cup', team: 'senior', name: '亚洲杯', label: '四强', tier: 4, detail: '', headline: '亚洲杯四强', tone: 'pos' });
  const aggAct = E.aggregatePolicyEffects(sAct), aggMet = E.aggregatePolicyEffects(sMet);
  assert(E.getLowAgeResistanceInfo(sAct).active === true && E.getLowAgeResistanceInfo(sMet).active === false, 'resistance differs with/without expectation met');
  assert(aggAct.youthQuality > 0 && aggMet.youthQuality > aggAct.youthQuality * 1.6, 'policy effects discounted while resisting: ' + aggAct.youthQuality + ' vs ' + aggMet.youthQuality);
  assert(Math.abs(aggAct.youthQuality / aggMet.youthQuality - 0.55) < 0.03, 'discount close to 55%: ' + (aggAct.youthQuality / aggMet.youthQuality).toFixed(3));
  assert(aggMet.youthPop > aggAct.youthPop, 'keep-kids policy also stronger after support');
  // 国奥 U23 / U系列也算；两项良好战绩也达标
  const sU23 = fresh(); sU23.national.results.unshift({ team: 'u23', tier: 4, turn: sU23.turn, code: 'u23_afc', name: 'U23亚洲杯', label: '四强' });
  assert(E.getNationalExpectationStatus(sU23).met === true && E.getNationalExpectationStatus(sU23).youthMet === true, 'U23 Olympic team result counts as expectation met');
  const sTwo = fresh();
  sTwo.national.results.unshift({ team: 'u17', tier: 3, turn: sTwo.turn, code: 'u17_afc', name: 'U17亚洲杯', label: '八强' }, { team: 'u20', tier: 3, turn: sTwo.turn, code: 'u20_afc', name: 'U20亚洲杯', label: '八强' });
  assert(E.getNationalExpectationStatus(sTwo).met === true, 'two good U-series results meet expectation');
  const sOne = fresh(); sOne.national.results.unshift({ team: 'u17', tier: 3, turn: sOne.turn, code: 'u17_afc', name: 'U17亚洲杯', label: '八强' });
  assert(E.getNationalExpectationStatus(sOne).met === false, 'single good result not enough');
  const sOld = fresh(); sOld.turn = 12; sOld.national.results.unshift({ team: 'senior', tier: 4, turn: 0, code: 'asian_cup', name: '亚洲杯', label: '四强' });
  assert(E.getNationalExpectationStatus(sOld).met === false, 'old result outside 8-stage window does not count');
  // 达标后：追风少年转为支持、不再抵制，效果 100%；发布支持言论；半年度公告
  const sSup = fresh(); sSup.policies.low_age_tech = 1;
  sSup.national.results.unshift({ team: 'senior', tier: 4, turn: sSup.turn, code: 'asian_cup', name: '亚洲杯', label: '四强' });
  const resSup = E.getLowAgeResistanceInfo(sSup);
  assert(resSup.active === false && resSup.factor === 1 && /支持/.test(resSup.summary), 'support status after expectation met');
  assert(E.getYouthHypePolicyDrag(sSup) === 0, 'general youth-policy lobbying drag also disappears once expectations met');
  const infoSup = E.getPolicyAttemptInfo(sSup, 'low_age_tech');
  assert(infoSup.assured !== true && infoSup.chancePct < 100, 'no forced 100% after resistance lifted');
  const postsSup = E.generateInfluencerPosts(sSup, { kind: 'policy', name: '青训希望方策', domain: 'pro_youth', tone: 'pos', policyId: 'low_age_tech' });
  assert(postsSup.some(function (p) { return p.infId === 'inf_zhuifeng' && p.tone === 'pos' && /支持/.test(p.text); }), 'hype influencer praises low-age reform once national results meet expectations');
  sSup.turn = 2; sSup.half = 0;
  E.updateYouthHypeAtEndTurn(sSup, true);
  assert(E.ensureYouthHype(sSup).lowAgeBacked === true && sSup.news.some(function (n) { return n.title.indexOf('追风少年转向支持青训改革') >= 0; }), 'support announcement news triggered');
  const ovSup = E.getLowAgeDevelopmentOverview(sSup);
  assert(ovSup.resistance.active === false && ovSup.effectiveIndex === ovSup.index, 'low-age health effective index restored');
  const uHtmlSup = V.youth(sSup, {});
  assert(uHtmlSup.indexOf('已获支持') >= 0, 'youth panel shows support status');
  const uHtmlAct = V.youth(sAct, {});
  assert(uHtmlAct.indexOf('政策推进环境') >= 0 && uHtmlAct.indexOf('55%') >= 0, 'youth panel shows policy environment status');
  // 成长加成同样按 55% 生效：同一批小球员，达标后成长高于阻力期
  const gBase = fresh(); gBase.half = 0; gBase.rngState = 555;
  const gAct = JSON.parse(JSON.stringify(gBase)), gMet = JSON.parse(JSON.stringify(gBase));
  [gAct, gMet].forEach(function (x) { x.policies.low_age_tech = 3; x.policies.keep_kids_path = 2; });
  gMet.national.results.unshift({ team: 'u23', tier: 4, turn: gMet.turn, code: 'u23_afc', name: 'U23亚洲杯', label: '四强' });
  const young = gAct.youth.players.filter(function (p) { return p.age <= 13; });
  const before = {};
  young.forEach(function (p) { before[p.id] = p.ovr; });
  E.updateYouthAtEndTurn(gAct); E.updateYouthAtEndTurn(gMet);
  let gainAct = 0, gainMet = 0;
  young.forEach(function (p) {
    const pm = gMet.youth.players.filter(function (x) { return x.id === p.id; })[0];
    if (pm) { gainAct += p.ovr - before[p.id]; gainMet += pm.ovr - before[p.id]; }
  });
  assert(gainMet > gainAct + 0.02, 'low-age growth bonus restored after support: ' + gainAct.toFixed(2) + ' -> ' + gainMet.toFixed(2));
  // 发展倾向匹配不变
  const polLow = D.POLICIES.filter(function (p) { return p.id === 'low_age_tech'; })[0];
  const polEdu = D.POLICIES.filter(function (p) { return p.id === 'keep_kids_path'; })[0];
  const sEdu = fresh(); sEdu.profile = { name: '体教测试', primary: 'edu', secondary: 'grassroots' };
  assert(E.getPolicyDirectionAffinity(sEdu, polLow).primary === true && E.getPolicyDirectionAffinity(sEdu, polEdu).primary === true, 'edu/grassroots profiles match both youth domains');
  const sOther = fresh(); sOther.profile = { name: '战术测试', primary: 'media', secondary: 'bureau' };
  assert(E.getPolicyDirectionAffinity(sOther, polEdu).primary === false && E.getPolicyDirectionAffinity(sOther, polEdu).secondary === false, 'unrelated profile gets no youth-domain affinity');
}

console.log('ALL YOUTH SPLIT & LOW-AGE DEVELOPMENT TESTS PASSED');
