/* 足球网红扩展：亲足协解说/退役球员自媒体 + 青训赛事流量生态「追风少年足球」 */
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

// 1) 新增网红：亲足协解说（退役球员/解说员，虚构平台与名字）+ 青训赛事流量派
const roster = D.INFLUENCERS || [];
const proFa = roster.filter(function (x) { return x.stance === 'pro_fa'; });
assert(proFa.length >= 3, 'at least 3 pro-FA commentators: ' + proFa.length);
const REAL_NAMES = ['董路', '足球小将', '咪咕', '抖音', '快手', 'B站', '小红书', '微博'];
proFa.forEach(function (x) {
  assert(x.name && x.platform && x.type && x.followers > 0 && x.desc, 'pro-FA influencer complete: ' + x.id);
  assert(/解说|评论/.test(x.type) || /退役/.test(x.type), 'pro-FA is commentator/retired player: ' + x.type);
  REAL_NAMES.forEach(function (w) { assert((x.name + x.platform + x.type + x.desc).indexOf(w) < 0, x.id + ' avoids real name/platform: ' + w); });
});
assert(proFa.some(function (x) { return x.platform === '鲸视体育'; }) && proFa.some(function (x) { return x.platform === '云看台'; }), 'pro-FA uses fictional sports platforms');
const hypeInf = roster.filter(function (x) { return x.id === 'inf_zhuifeng'; })[0];
assert(hypeInf && hypeInf.stance === 'hype' && /追风少年足球/.test(hypeInf.desc), 'youth-hype influencer exists');
REAL_NAMES.forEach(function (w) { assert((hypeInf.name + hypeInf.platform + hypeInf.type + hypeInf.desc).indexOf(w) < 0, 'hype influencer avoids real name/platform: ' + w); });
assert(/低龄|邀请赛/.test(hypeInf.desc) && /曝光|商业|训练/.test(hypeInf.desc), 'hype influencer desc objectively reflects low-age tournaments and training/exposure impact');
assert(!/虚荣|侵蚀|吹捧|神童|走弯路/.test(hypeInf.desc), 'hype influencer desc avoids biased good/bad wording');
assert(!/直播|带货/.test(hypeInf.desc), 'hype influencer desc does not involve kids livestreaming/selling');
const grassroots = roster.filter(function (x) { return x.stance === 'grassroots'; });
assert(grassroots.length >= 2, 'at least 2 good grassroots youth influencer groups: ' + grassroots.length);
grassroots.forEach(function (x) {
  assert(x.name && x.platform && x.type && /民间青训/.test(x.type) && x.desc, 'grassroots group complete: ' + x.id);
  assert(!/直播|带货/.test(x.desc), 'grassroots group does not sell/stream kids: ' + x.id);
  REAL_NAMES.forEach(function (w) { assert((x.name + x.platform + x.type + x.desc).indexOf(w) < 0, x.id + ' avoids real name/platform: ' + w); });
});
assert(grassroots.some(function (x) { return x.id === 'inf_shanwa'; }) && grassroots.some(function (x) { return x.id === 'inf_qingmiao'; }), 'good grassroots groups are fictional and identifiable');

// 2) 亲足协解说：在各种场景下都稳定发声支持足协（包括其他派系主政/蛰伏期）
{
  const s = fresh();
  const contexts = [
    { kind: 'action', actionId: 'character_class', name: '新星德育与心理课堂' },
    { kind: 'policy', name: '校园足球 · 扩面', domain: 'youth', tone: 'pos' },
    { kind: 'pressure', label: '测试改革' },
    { kind: 'handover', actorName: '代理主席', repealed: 2 },
    { kind: 'match', headline: '国足战平', tone: 'neu' },
    { kind: 'coach', action: 'appoint', group: 'u17', coachName: '测试教练', style: 'press', fit: 60, bonus: 1, aligned: true },
    { kind: 'ntcoach', action: 'dismiss', teamName: '男足国家队', coachName: '测试主帅' },
    { kind: 'enterprise', entName: '测试企业', dealName: '冠名与赞助' },
    { kind: 'city', action: 'start', cityName: '测试市', modelName: '校园足球型' },
    { kind: 'overseas', playerName: '测试球员', leagueName: '荷甲', style: 'possession' },
    { kind: 'retire', playerName: '测试老将', age: 36, reason: 'age' }
  ];
  contexts.forEach(function (ctx) {
    const posts = E.generateInfluencerPosts(s, ctx);
    assert(posts.some(function (p) { return p.stance === 'pro_fa' && p.tone === 'pos'; }), 'pro-FA supportive post in context: ' + ctx.kind);
  });
  // 其他派系主政（玩家蛰伏期）依然支持足协
  s.career.status = 'department'; s.career.departmentId = 'youth';
  const depPosts = E.generateInfluencerPosts(s, { kind: 'action', actionId: 'character_class', name: '新星德育与心理课堂' });
  assert(depPosts.some(function (p) { return p.stance === 'pro_fa' && p.tone === 'pos'; }), 'pro-FA still supports FA during other faction rule');
  // 亲足协发声会小幅提升官媒评价
  const s2 = fresh();
  const beforeOfficial = s2.metrics.mediaOfficial;
  const posts2 = E.generateInfluencerPosts(s2, { kind: 'policy', name: '测试政策', domain: 'national', tone: 'pos' });
  assert(posts2.some(function (p) { return p.stance === 'pro_fa'; }) && s2.metrics.mediaOfficial > beforeOfficial, 'pro-FA voice slightly lifts official media score');
}

// 3)  initialState 自带追风少年状态；概览字段完整
{
  const s = fresh();
  assert(s.youthHype && typeof s.youthHype.heat === 'number', 'initial state includes youthHype');
  const yh = E.getYouthHypeOverview(s);
  ['brand', 'heat', 'influence', 'vanity', 'trophies', 'commercial', 'kids', 'partners', 'regulated', 'policyDrag', 'history'].forEach(function (k) {
    assert(k in yh, 'youthHype overview field: ' + k);
  });
  assert(yh.brand === '追风少年足球' && yh.owner === '追风老李', 'brand/owner fictional and readable');
}

// 4) 低龄邀请赛奖杯、带货、虚荣侵蚀、青训伤害与企业联盟（每半年结算）
{
  const s = fresh();
  const yh = E.ensureYouthHype(s);
  Object.assign(yh, { heat: 70, influence: 30, vanity: 20, trophies: 1, commercial: 0.5, kids: 40, partners: [], regulatedUntil: -1, endorsed: false, lastPartnerTurn: -99, lastAllianceTurn: -99 });
  s.turn = 0;
  const q0 = s.metrics.youthQuality;
  const kids0 = s.youth.players.filter(function (p) { return p.age <= 14; });
  const before = {};
  kids0.forEach(function (p) { before[p.id] = { disc: p.discipline, fame: p.fame }; });
  const info = E.updateYouthHypeAtEndTurn(s, true);
  assert(info.newTrophy === true && info.trophies === 2, 'low-age invitational trophy gained: ' + info.trophies);
  assert(info.commercial > 0.5, 'trophy + livestream selling grows commercial income: ' + info.commercial);
  assert(info.vanity > 20, 'vanity/discipline erosion grows: ' + info.vanity);
  assert(info.partnerNames.length === 1 && info.newPartner, 'first related enterprise joins alliance: ' + info.newPartner);
  assert(s.metrics.youthQuality < q0, 'youth quality takes damage: ' + q0 + ' -> ' + s.metrics.youthQuality);
  assert(info.affectedKids.length >= 1, 'affected young kids recorded');
  assert(info.affectedKids.some(function (nm) {
    const p = s.youth.players.filter(function (x) { return x.name === nm; })[0];
    return p && p.hypeKid === true && p.discipline < before[p.id].disc && p.fame > before[p.id].fame;
  }), 'featured kids are marked, gain fame and lose discipline');
  assert(info.notes.some(function (n) { return /顶尖苗子|系统训练|曝光/.test(n); }), 'objective notes about training time / top talent present: ' + info.notes.join(' / '));
  assert(s.influencers.posts.some(function (p) { return p.infId === 'inf_zhuifeng'; }), 'hype influencer posts trophy video');
  assert(yh.history.length >= 1 && yh.history.some(function (h) { return /冠军|奖杯/.test(h.text); }), 'history records trophy event');
  assert(yh.achievements.some(function (a) { return /追风少年足球夺得.*冠军/.test(a.text) && /U\d+|国际|杯|邀请赛|大会/.test(a.text); }), 'trophy creates a specific tournament achievement: ' + JSON.stringify(yh.achievements.map(function (a) { return a.text; })));
  // 第二次（turn=2）再拿奖杯 + 第二家企业加入 + 企业联盟向足协施压
  s.turn = 2;
  const info2 = E.updateYouthHypeAtEndTurn(s, true);
  assert(info2.partners === 2, 'second related enterprise joins: ' + info2.partners);
  assert(info2.notes.some(function (n) { return n.indexOf('企业联盟向足协提交建议') >= 0; }), 'enterprise alliance submits suggestions affecting FA reform: ' + info2.notes.join(' / '));
  assert(E.getYouthHypePolicyDrag(s) > 0, 'alliance creates youth policy drag: ' + E.getYouthHypePolicyDrag(s));
  // 规范整改后阻力消失、热度受影响
  yh.regulatedUntil = s.turn + 4;
  assert(E.getYouthHypePolicyDrag(s) === 0, 'regulation removes policy drag');
  const ov = E.getYouthHypeOverview(s);
  assert(ov.regulated === true && ov.regulatedLeft > 0 && ov.policyDrag === 0, 'overview reflects regulation');
}

// 5) 玩家行动 & 事件：规范整改可执行；三类事件可触发且选项影响明确
{
  const s = fresh();
  const st = E.getActionState(s, 'youth_hype_regulate');
  assert(st.ok, 'youth_hype_regulate action available: ' + st.reason);
  const beforeInf = E.ensureYouthHype(s).influence;
  const res = E.performAction(s, 'youth_hype_regulate');
  assert(res.ok, 'perform youth_hype_regulate ok: ' + res.reason);
  const yh = E.ensureYouthHype(s);
  assert(yh.regulatedUntil > s.turn && yh.influence < beforeInf, 'regulation sets 4-stage window and lowers influence');
  const st2 = E.getActionState(s, 'youth_hype_regulate');
  assert(!st2.ok && /规范整改/.test(st2.reason), 'action locked while regulation active: ' + st2.reason);
  assert(s.influencers.posts.some(function (p) { return p.stance === 'pro_fa' && p.tone === 'pos'; }), 'pro-FA commentators support regulation');
  assert(s.influencers.posts.some(function (p) { return p.infId === 'inf_zhuifeng'; }), 'hype influencer reacts to regulation');
  // 事件注册与条件
  const evE = E.EVENT_MAP['youth_hype_endorse'];
  const evA = E.EVENT_MAP['youth_hype_alliance'];
  const evS = E.EVENT_MAP['youth_hype_scandal'];
  assert(evE && evA && evS, 'three youth-hype events registered');
  // 文案正确：不让孩子直播/带货，强调的是自媒体吹捧与走弯路；并承认仍可能走出职业球员
  [evE, evA, evS].forEach(function (ev) {
    const sTxt = fresh(); sTxt.turn = 4; E.ensureYouthHype(sTxt);
    const blob = [ev.title, typeof ev.intro === 'function' ? ev.intro(sTxt) : ''].concat(ev.choices.map(function (c) { return [c.label, c.detail, typeof c.outcome === 'function' ? c.outcome(sTxt) : (c.outcome || ''), typeof c.news === 'function' ? JSON.stringify(c.news(sTxt)) : ''].join(' '); })).join(' ');
    assert(!/直播|带货/.test(blob), ev.id + ' copy no longer mentions kids livestreaming/selling');
  });
  assert(/职业|踢出来|球星/.test(evE.choices[0].outcome + evS.choices[0].outcome + evS.choices[1].outcome), 'event copy acknowledges some top talents can still turn pro');
  assert(evE.when(fresh()) === false, 'endorse event waits until turn 2 and attention');
  const sE = fresh(); sE.turn = 4;
  assert(evE.when(sE) === true, 'endorse event triggers with heat >= 42');
  // 事件：接受官方背书 → 拿钱与短期曝光，但虚荣与影响力上涨、青训承压
  const sEnd = fresh(); sEnd.turn = 4; sEnd.events.pending = ['youth_hype_endorse'];
  const funds0 = sEnd.funds, yhEnd = E.ensureYouthHype(sEnd);
  const rEnd = E.resolveEventChoice(sEnd, 0);
  assert(rEnd.ok && yhEnd.endorsed === true && sEnd.funds > funds0, 'endorse choice applies: funds + official endorsement');
  assert(yhEnd.vanity > 16 && yhEnd.influence > 18, 'endorsement raises vanity and influence');
  assert(evE.when(sEnd) === false, 'endorsed path no longer asks for endorsement again');
  // 事件：规范管理 → 进入整改
  const sReg = fresh(); sReg.turn = 4; sReg.events.pending = ['youth_hype_endorse'];
  const rReg = E.resolveEventChoice(sReg, 1);
  assert(rReg.ok && E.isYouthHypeRegulated(sReg) === true, 'regulate choice starts regulation window');
  // 事件二：联盟施压 → 坚持监管
  const sAll = fresh(); sAll.turn = 4; sAll.events.pending = ['youth_hype_alliance'];
  const yhAll = E.ensureYouthHype(sAll); yhAll.partners = ['yunjin']; yhAll.heat = 55;
  assert(evA.when(sAll) === true, 'alliance event triggers with partner enterprise');
  const rAll = E.resolveEventChoice(sAll, 1);
  assert(rAll.ok && E.isYouthHypeRegulated(sAll) === true && yhAll.influence < 40, 'holding regulatory line pushes back alliance');
  // 事件三：虚荣与带货风波 → 保护孩子
  const sSc = fresh(); sSc.turn = 4; sSc.events.pending = ['youth_hype_scandal'];
  const yhSc = E.ensureYouthHype(sSc); yhSc.vanity = 50; yhSc.trophies = 3;
  assert(evS.when(sSc) === true, 'scandal event triggers at high vanity/trophies');
  const rSc = E.resolveEventChoice(sSc, 0);
  assert(rSc.ok && yhSc.vanity < 50 && E.isYouthHypeRegulated(sSc), 'protect-kids choice lowers vanity and regulates');
}

// 6) 政策阻力：联盟会拖慢青训政策成功率；规范后阻力消失
{
  const s = fresh();
  const yh = E.ensureYouthHype(s);
  yh.partners = ['yunjin', 'qingfeng']; yh.influence = 60; yh.regulatedUntil = -1; yh.endorsed = false;
  assert(E.getPolicyAttemptInfo(s, 'campus_football') && E.getPolicyAttemptInfo(s, 'campus_football').chancePct >= 12, 'policy attempt info still valid');
  const drag = E.getYouthHypePolicyDrag(s);
  assert(drag > 0.05, 'policy drag from alliance: ' + drag);
  const reasonTitles = [];
  const origRand = s.rngState;
  // 用大量随机种子看失败原因中是否会出现流量联盟带节奏的说明（保持原有 failTitle 不变）
  let foundMention = false;
  for (let i = 0; i < 80 && !foundMention; i++) {
    const t = fresh();
    const yht = E.ensureYouthHype(t);
    yht.partners = ['yunjin', 'qingfeng']; yht.influence = 60;
    t.metrics.mediaSelf = 40; t.metrics.fanTrust = 45; t.political = 40; t.funds = 100; t.ap = 5;
    t.rngState = i * 7919 + 13;
    t.policies = {};
    t.policyPlans = {};
    const rr = E.buyPolicy(t, 'campus_football');
    if (rr && rr.failed && rr.failText.indexOf('追风少年') >= 0) foundMention = true;
  }
  assert(foundMention, 'youth policy failure text can mention the hype alliance');
  yh.regulatedUntil = s.turn + 4;
  assert(E.getYouthHypePolicyDrag(s) === 0, 'regulation removes policy drag');
}

// 7) 界面展示：青训页生态面板、媒体页网红阵容与立场标签、战报摘要字段
{
  const s = fresh();
  const yHtml = V.youth(s, {});
  ['社会青训赛事观察：「追风少年足球」', '国际青少年赛事奖杯', '赛事曝光对少儿球员的影响', '合作企业网络', '走出职业球员', '青训赛事与传播规范指引',
    '基层民间青训团体观察', '山娃青训日记', '青苗公益青训', '累计推荐/输送苗子', '基层反馈'].forEach(function (t) {
    assert(yHtml.indexOf(t) >= 0, 'youth view shows youth ecosystem panels: ' + t);
  });
  assert(!/孩子直播|少儿直播|直播带货/.test(yHtml), 'youth view never implies kids livestream/sell');
  // 三块区域与政策卡片改为客观中性描述，旧标题/评价词和“不会被阻断”不再出现
  ['低龄青训导向', '14 岁前练什么', '青训赛事流量生态', '好的民间青训团体', '默默托底', '虚荣与自律侵蚀', '吹捧', '神童', '走弯路', '侵蚀', '流量派', '不会被阻断'].forEach(function (t) {
    assert(yHtml.indexOf(t) < 0, 'youth view copy should be neutral, should not contain: ' + t);
  });
  const mHtml = V.media(s, {});
  ['解说老海', '鲸视体育', '林指导说球', '云看台', '追风老李', '山娃青训日记', '青苗公益青训', '民间青训'].forEach(function (t) {
    assert(mHtml.indexOf(t) >= 0, 'media view shows new influencers: ' + t);
  });
  // 立场与说明不再明示：不显示“支持足协/青训流量/民间青训”立场标签，也没有悬停简介剧透，由玩家自己观察辨别
  assert(mHtml.indexOf('inf-stance') < 0 && mHtml.indexOf('支持足协') < 0 && mHtml.indexOf('青训流量') < 0, 'media roster hides stance tags');
  const chips = mHtml.match(/<div class="inf-chip"[^>]*>/g) || [];
  assert(chips.length >= 14 && chips.every(function (c) { return c.indexOf('title=') < 0; }), 'influencer chips have no hover description tooltip');
  assert(mHtml.indexOf('谁在踏实做事') >= 0, 'media panel lets the player judge influencers by observing them');
  [proFa[0], hypeInf, grassroots[0]].forEach(function (x) {
    assert(mHtml.indexOf('title="' + x.desc.slice(0, 12)) < 0, 'roster does not expose profile description: ' + x.id);
  });
  // 旧存档缺少 youthHype / influencers 时也能正常补齐渲染
  const old = fresh();
  delete old.youthHype; delete old.influencers;
  const ov = E.getInfluencerOverview(old);
  assert(ov.roster.some(function (x) { return x.id === 'inf_haige'; }) && old.youthHype && typeof old.youthHype.heat === 'number', 'old save migrates youthHype + new roster');
  assert(V.youth(old, {}).indexOf('追风少年足球') >= 0, 'old save renders youth-hype panel');
  const appSrc = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert(appSrc.indexOf('report.youthAchievements') >= 0 && appSrc.indexOf('青训好消息') >= 0, 'half-year report only reports youth good news/achievements');
  assert(appSrc.indexOf('孩子虚荣/自律侵蚀') < 0 && appSrc.indexOf('企业联盟：') < 0 && appSrc.indexOf('累计向职业梯队/校园足球推荐') < 0, 'half-year report hides youth-hype stats and reminders');
}

// 8) 好的民间青训团体：年年送苗子、反哺青训指标，与青训页面联动
{
  const s = fresh();
  s.turn = 0;
  const gy0 = E.getGrassrootsYouthOverview(s);
  assert(gy0.groups.length >= 2 && gy0.kids > 0 && gy0.coaches > 0 && gy0.trust > 0, 'grassroots overview complete');
  const q0 = s.metrics.youthQuality, campus0 = s.metrics.campusCoverage, pop0 = s.metrics.youthPop;
  const info = E.updateGrassrootsYouthAtEndTurn(s, true);
  const gy1 = E.getGrassrootsYouthOverview(s);
  assert(info.newOffer >= 1 && gy1.offered > gy0.offered, 'grassroots groups recommend young prospects yearly: ' + gy1.offered);
  assert(gy1.kids > gy0.kids && gy1.coaches > gy0.coaches && gy1.trust > gy0.trust, 'grassroots groups grow kids/coaches/trust');
  assert(s.metrics.youthQuality > q0 && s.metrics.campusCoverage > campus0 && s.metrics.youthPop > pop0, 'grassroots groups contribute to youth metrics');
  assert(gy1.history.some(function (h) { return /推荐/.test(h.text); }), 'grassroots history records contribution');
  assert(s.youthHype.achievements.some(function (a) { return /培养\/推荐/.test(a.text); }), 'grassroots yearly offer creates a good-news achievement');
  assert(s.influencers.posts.some(function (p) { return p.stance === 'grassroots' && p.tone === 'pos'; }), 'grassroots influencer posts positive youth message');
  assert(s.news.some(function (n) { return /民间青训/.test(n.title) && /培养\/推荐|推荐/.test(n.title) && n.tone === 'pos'; }), 'news acknowledges grassroots contribution');
  // 规范行动同步鼓舞正规民间青训
  const sReg = fresh();
  const trustBefore = E.getGrassrootsYouthOverview(sReg).trust;
  E.performAction(sReg, 'youth_hype_regulate');
  assert(E.getGrassrootsYouthOverview(sReg).trust > trustBefore, 'regulation action supports good grassroots groups');
  // 好的民间青训会出现在青训政策/行动的网红声量里
  const sPost = fresh();
  const posts = E.generateInfluencerPosts(sPost, { kind: 'policy', name: '校园足球 · 扩面', domain: 'youth', tone: 'pos' });
  assert(posts.some(function (p) { return p.stance === 'grassroots' && p.tone === 'pos'; }), 'grassroots groups voice support on youth policy');
}

// 9) 追风少年并非出不了职业球员：被吹捧的顶尖苗子仍可能升入一线队，并计入“走出职业球员”
{
  const s = fresh();
  const yh = E.ensureYouthHype(s);
  const cand = s.youth.players.filter(function (p) { return p.age >= 19; })[0];
  assert(cand, 'youth candidate exists');
  cand.age = 19; cand.ovr = 82; cand.potential = 86; cand.hypeKid = true;
  const info = E.updateYouthAtEndTurn(s);
  assert(info.promoted.indexOf(cand.name) >= 0, 'hype-marked top talent can still be promoted: ' + info.promoted.join(','));
  assert(yh.proPlayers >= 1, 'proPlayers counts promoted hype kids: ' + yh.proPlayers);
  assert(yh.history.some(function (h) { return /升入一线队/.test(h.text); }), 'history records top talent breaking through');
  assert(yh.achievements.some(function (a) { return /培养出青训球员/.test(a.text); }), 'achievement logs developed player good news');
  assert(s.news.some(function (n) { return n.title.indexOf('追风少年出品的') >= 0; }), 'news records top talent breaking through');
  assert(E.getYouthHypeOverview(s).proPlayers >= 1, 'overview exposes proPlayers');
}

console.log('ALL INFLUENCER & YOUTH-HYPE TESTS PASSED');
