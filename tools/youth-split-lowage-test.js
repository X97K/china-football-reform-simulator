/* 青训与体教拆分：职业青训 / 体育教育；低龄技术优先（英格兰/西班牙/法国/阿巴经验）与 12 岁不断档 */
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
  assert(D.POLICIES.filter(function (p) { return p.id === 'low_age_tech'; })[0].levels[0].name.indexOf('U11') >= 0, 'low-age policy Lv.1 is U11 no-ranking');
  assert(D.POLICIES.filter(function (p) { return p.id === 'keep_kids_path'; })[0].name.indexOf('12 岁') >= 0, 'keep-kids policy names the 12-year dropout problem');
}

// 2) 政策页两个板块可分别筛选，互不串场
{
  const s = fresh();
  const proHtml = V.policies(s, { policyDomain: 'pro_youth' });
  ['职业青训', '低龄技术优先与竞赛改革', '教练员培养体系', '精英青训学院计划', '全国青少年联赛'].forEach(function (t) { assert(proHtml.indexOf(t) >= 0, 'pro_youth policy page shows: ' + t); });
  const proCount = D.POLICIES.filter(function (p) { return p.domain === 'pro_youth'; }).length;
  const eduCount = D.POLICIES.filter(function (p) { return p.domain === 'sports_edu'; }).length;
  assert((proHtml.match(/<article class="policy-card/g) || []).length === proCount, 'pro_youth filter renders exactly pro_youth policy cards');
  assert(proHtml.indexOf('<h3>校园足球扩面</h3>') < 0, 'pro_youth filter excludes sports_edu policy cards');
  const eduHtml = V.policies(s, { policyDomain: 'sports_edu' });
  ['体育教育', '校园足球扩面', '校园体育师资与场地计划', '12 岁不断档：留人与平台衔接计划', '女足青训与校园女足计划'].forEach(function (t) { assert(eduHtml.indexOf(t) >= 0, 'sports_edu policy page shows: ' + t); });
  assert((eduHtml.match(/<article class="policy-card/g) || []).length === eduCount, 'sports_edu filter renders exactly sports_edu policy cards');
  assert(eduHtml.indexOf('<h3>低龄技术优先与竞赛改革</h3>') < 0, 'sports_edu filter excludes pro_youth policy cards');
  // 新政策可正常部署与升级
  s.ap = 5; s.funds = 100;
  const info = E.getPolicyAttemptInfo(s, 'low_age_tech');
  assert(info && info.level === 1 && info.chancePct >= 12 && info.planName.indexOf('专项计划') >= 0, 'new policy deploy info works: ' + JSON.stringify(info && info.planName));
  const info2 = E.getPolicyAttemptInfo(s, 'keep_kids_path');
  assert(info2 && info2.level === 1 && info2.planName.indexOf('专项计划') >= 0, 'keep-kids policy deploy info works');
}

// 3) 青训页面：低龄青训导向面板（五项原则）+ 职业青训/体育教育双政策栏
{
  const s = fresh();
  const html = V.youth(s, {});
  ['14 岁前练什么：低龄青训导向', '英格兰：U11 以下不比比分', '西班牙：统一技术语言、U13 前不固定位置', '法国：80% 训练在对抗与比赛情境中',
    '阿根廷/巴西：保留街头创造力', '12 岁不断档：留人比早拿冠军重要', '低龄青训健康度', '待推进',
    '职业青训政策', '体育教育政策', 'data-domain="pro_youth"', 'data-domain="sports_edu"', 'lowage-section'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'youth view shows low-age content: ' + t);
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
  assert(/技术打底|留人扩面/.test(ov4.summary), 'summary reflects mature low-age system: ' + ov4.summary);
  const htmlOn = V.youth(s, {});
  assert(htmlOn.indexOf('已落地') >= 0, 'youth panel shows landed principles');
}

// 5) 实际青训成长受益：U13 以下在低龄技术计划下成长更快
{
  const a = fresh(), b = fresh();
  a.half = 0; b.half = 0; a.rngState = 424242; b.rngState = 424242;
  b.policies.low_age_tech = 3; b.policies.keep_kids_path = 2;
  const youngA = a.youth.players.filter(function (p) { return p.age <= 13; });
  const beforeA = {}, beforeB = {};
  youngA.forEach(function (p) { beforeA[p.id] = p.ovr; });
  b.youth.players.filter(function (p) { return p.age <= 13; }).forEach(function (p) { beforeB[p.id] = p.ovr; });
  E.updateYouthAtEndTurn(a); E.updateYouthAtEndTurn(b);
  let gainA = 0, gainB = 0, n = 0;
  youngA.forEach(function (p) {
    const pb = b.youth.players.filter(function (x) { return x.id === p.id; })[0];
    if (!pb) return;
    gainA += (p.ovr - beforeA[p.id]); gainB += (pb.ovr - beforeB[p.id]); n++;
  });
  assert(n >= 3, 'young kids available for growth comparison: ' + n);
  assert(gainB > gainA + 0.05, 'low-age tech + keep-kids policies boost U13 growth: ' + gainA.toFixed(2) + ' -> ' + gainB.toFixed(2));
}

// 6) 拆板块后旧联动仍有效：追风少年联盟会拖慢新青训政策；发展倾向匹配体教/青年
{
  const sBase = fresh();
  const sDrag = JSON.parse(JSON.stringify(sBase));
  const yh = E.ensureYouthHype(sDrag); yh.partners = ['yunjin', 'qingfeng']; yh.influence = 60; yh.regulatedUntil = -1; yh.endorsed = false;
  const cLowBase = E.getPolicyAttemptInfo(sBase, 'low_age_tech').chancePct;
  const cLowDrag = E.getPolicyAttemptInfo(sDrag, 'low_age_tech').chancePct;
  assert(cLowDrag < cLowBase, 'youth-hype alliance drags low_age_tech success: ' + cLowBase + '% -> ' + cLowDrag + '%');
  const cKeepDrag = E.getPolicyAttemptInfo(sDrag, 'keep_kids_path').chancePct;
  const cKeepBase = E.getPolicyAttemptInfo(sBase, 'keep_kids_path').chancePct;
  assert(cKeepDrag < cKeepBase, 'youth-hype alliance also drags sports_edu policy: ' + cKeepBase + '% -> ' + cKeepDrag + '%');
  const polLow = D.POLICIES.filter(function (p) { return p.id === 'low_age_tech'; })[0];
  const polEdu = D.POLICIES.filter(function (p) { return p.id === 'keep_kids_path'; })[0];
  const sEdu = fresh(); sEdu.profile = { name: '体教测试', primary: 'edu', secondary: 'grassroots' };
  assert(E.getPolicyDirectionAffinity(sEdu, polLow).primary === true && E.getPolicyDirectionAffinity(sEdu, polEdu).primary === true, 'edu/grassroots profile matches both youth domains');
  const sPlayers = fresh(); sPlayers.profile = { name: '战术测试', primary: 'media', secondary: 'bureau' };
  assert(E.getPolicyDirectionAffinity(sPlayers, polEdu).primary === false && E.getPolicyDirectionAffinity(sPlayers, polEdu).secondary === false, 'unrelated profile gets no youth-domain affinity');
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(appSrc.indexOf("ui.policyDomain") >= 0, 'policy filter state supports new domains via existing goto-domain switch');
}

console.log('ALL YOUTH SPLIT & LOW-AGE DEVELOPMENT TESTS PASSED');
