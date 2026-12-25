/* 私人邮件与民间青训机构扩展：事件文案去指向性、私人邮件回复与关系经营、8 家基层民间青训机构 */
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

// 1) 事件与界面文案不再直白指向现实或明示腐蚀方式，统一用国际青少年赛事表述
{
  const banned = /海外低龄|低龄邀请赛|低龄海外|合作费|规则上灵活|暗示|过度包装|神童|吹成|未来国脚|流量道具|拿孩子换|动了.*蛋糕/;
  const s = fresh(); s.turn = 4; E.ensureYouthHype(s);
  ['youth_hype_endorse', 'youth_hype_alliance', 'youth_hype_scandal'].forEach(function (id) {
    const ev = E.EVENT_MAP[id];
    const blob = [ev.title, typeof ev.intro === 'function' ? ev.intro(s) : ''].concat(ev.choices.map(function (c) {
      return [c.label, c.detail, typeof c.outcome === 'function' ? c.outcome(s) : (c.outcome || ''), typeof c.news === 'function' ? JSON.stringify(c.news(s)) : ''].join(' ');
    })).join(' ');
    assert(!banned.test(blob), id + ' copy avoids pointing/corruption hints: ' + (blob.match(banned) || [])[0]);
  });
  const html = V.youth(s, {});
  assert(html.indexOf('国际青少年') >= 0 && !/海外低龄|低龄邀请赛|神童|吹成|一棍子打死/.test(html), 'youth view uses neutral international youth competition wording');
  assert(html.indexOf('低龄邀请赛奖杯') < 0 && html.indexOf('国际青少年赛事奖杯') >= 0, 'trophy label neutralized');
  // 青少年国际赛事奖杯名称使用“国家/地区 + U 系列杯赛”的中性命名
  const cups = D.YOUTH_HYPE ? null : null;
  const titleNews = E.EVENT_MAP['youth_hype_endorse'];
  assert(/青少年足球发展合作伙伴/.test(titleNews.title), 'endorse event title neutralized');
}

// 2) 私人邮件：事件后收到邮件，回复会悄悄影响资源、风险与关系，且存档安全
{
  const s = fresh(); s.turn = 4; s.events.pending = ['youth_hype_endorse'];
  const rEv = E.resolveEventChoice(s, 0);
  assert(rEv.ok, 'endorse event resolves');
  const ov0 = E.getEmailOverview(s);
  assert(ov0.unread === 1 && ov0.items.some(function (m) { return m.tplId === 'hype_support' && m.fromName === '追风老李'; }), 'private email arrives after hype event');
  const mail = ov0.items.filter(function (m) { return m.tplId === 'hype_support'; })[0];
  assert(/中国青少年足球/.test(mail.subject) && /公益训练营|国际青少年|基层教练/.test(mail.body), 'private email packaged as helping Chinese football');
  assert(!/回扣|贿赂|顾问费|好处费|走账|不公开账目/.test(mail.subject + mail.body), 'email body itself has no explicit corrupt hints');
  // JSON 序列化后再回复（验证状态里没有函数，存档安全）
  const saved = clone(s);
  const beforeFunds = saved.funds, beforeRisk = saved.risk;
  const rReply = E.replyPrivateEmail(saved, mail.id, 0);
  assert(rReply.ok && saved.funds > beforeFunds && saved.risk > beforeRisk, 'accepting private meeting quietly adds funds and risk: funds ' + beforeFunds + '->' + saved.funds + ', risk ' + beforeRisk + '->' + saved.risk);
  assert(!/公开账目|汇入|指定账户|顾问费|回扣/.test(rReply.replyText) && rReply.replyText.indexOf('青训指导') >= 0, 'reply outcome stays subtle without teaching corrupt method');
  assert(saved.events.pending.length === 0 && saved.emails.items.filter(function (m) { return m.id === mail.id; })[0].handled === true, 'email marked handled');
  assert(E.getEmailOverview(saved).unread === 0, 'unread count decreases');
  const again = E.replyPrivateEmail(saved, mail.id, 0);
  assert(!again.ok && /已经回复/.test(again.reason), 'handled email cannot be replied twice');
  // 只谈公开合作：不涨风险，增加公信力
  const sPub = fresh(); sPub.turn = 4; sPub.events.pending = ['youth_hype_endorse']; E.resolveEventChoice(sPub, 0);
  const mailPub = E.getEmailOverview(sPub).items[0];
  const risk0 = sPub.risk;
  const rPub = E.replyPrivateEmail(sPub, mailPub.id, 1);
  assert(rPub.ok && sPub.risk <= risk0 + 0.01 && sPub.metrics.integrity >= 0, 'public-channel reply does not add hidden risk');
}

// 3) 来自地方足协/派系/企业的私人邮件与主动发信：拉近信任、提高关系与信心
{
  const s = fresh();
  // 主动写信：地方足协、追风老李、派系前辈各一次/季度
  const opts = E.getPrivateEmailComposeOptions(s);
  assert(opts.length === 3 && opts.every(function (o) { return o.available; }), 'compose options available');
  const targetFa = opts[0].target;
  const targetRel0 = s.localFAs.items[targetFa].relation;
  const rL = E.sendPrivateEmail(s, 'local_fa');
  assert(rL.ok && s.localFAs.items[targetFa].relation > targetRel0 + 2, 'private email to local FA raises that FA relation: ' + targetRel0 + ' -> ' + s.localFAs.items[targetFa].relation);
  const rL2 = E.sendPrivateEmail(s, 'local_fa');
  assert(!rL2.ok && /本季度已写/.test(rL2.reason), 'second local FA email blocked in same quarter');
  const loc0 = s.factions.local;
  const rF = E.sendPrivateEmail(s, 'faction', 'local');
  assert(rF.ok && s.factions.local > loc0 + 0.5, 'private email to faction raises trust/political capital');
  const rH = E.sendPrivateEmail(s, 'hype');
  assert(rH.ok && /追风老李/.test(rH.message), 'private email to hype founder works');
  assert(!E.sendPrivateEmail(s, 'faction', 'local').ok, 'faction email limited once per quarter');
  s.quarter = 1;
  assert(E.sendPrivateEmail(s, 'local_fa').ok, 'next quarter allows private email again');
  // 地方足协来信：回复提升该协会关系与地方实干派信任
  const s2 = fresh();
  const lowest = E.getLocalFAOverview(s2).list.slice().sort(function (a, b) { return a.relation - b.relation; })[0];
  const mailLf = E.queuePrivateEmail(s2, 'local_fa_private', { faId: lowest.id, key: 'test' });
  assert(mailLf, 'local FA private email queued');
  const rel0 = s2.localFAs.items[lowest.id].relation, locF0 = s2.factions.local;
  const viewLf = E.getEmailOverview(s2).items.filter(function (m) { return m.id === mailLf.id; })[0];
  assert(viewLf.fromName.indexOf(lowest.name) >= 0 && /青训|全运会/.test(viewLf.body), 'local FA email talks about local youth training & National Games');
  const rLf = E.replyPrivateEmail(s2, mailLf.id, 0);
  assert(rLf.ok && s2.localFAs.items[lowest.id].relation > rel0 + 3 && s2.factions.local > locF0, 'replying local FA private email raises relation & local faction confidence');
  assert(E.getEmailOverview(s2).items.some(function (m) { return m.id === mailLf.id && m.handled && m.replyLabel; }), 'local FA email shows handled reply');
  // 派系元老来信：私下茶叙提升派系关系与政治资本
  const s3 = fresh();
  const mailFa = E.queuePrivateEmail(s3, 'faction_private', { factionId: 'grassroots', key: 'test' });
  const fac0 = s3.factions.grassroots, pol0 = s3.political;
  const rFa = E.replyPrivateEmail(s3, mailFa.id, 0);
  assert(rFa.ok && s3.factions.grassroots > fac0 + 3 && s3.political > pol0, 'faction private reply raises faction relation and political capital');
  // 企业来信：接受私下会面 -> 资金与风险；公开合作 -> 合规
  const s4 = fresh();
  const mailEnt = E.queuePrivateEmail(s4, 'enterprise_private', { entId: D.ENTERPRISES[0].id, key: 'test' });
  const funds4 = s4.funds, risk4 = s4.risk;
  const rEnt = E.replyPrivateEmail(s4, mailEnt.id, 0);
  assert(rEnt.ok && s4.funds > funds4 && s4.risk > risk4, 'enterprise private meeting adds funds and hidden risk');
  const s5 = fresh();
  const mailEnt2 = E.queuePrivateEmail(s5, 'enterprise_private', { entId: D.ENTERPRISES[0].id, key: 'test' });
  const risk5 = s5.risk;
  assert(E.replyPrivateEmail(s5, mailEnt2.id, 1).ok && s5.risk <= risk5 + 0.01, 'public enterprise cooperation keeps risk clean');
  // 阶段结束自动生成邮件：追风热度、地方足协低关系、派系/企业周期
  const s6 = fresh(); s6.turn = 2; E.ensureYouthHype(s6).heat = 60; E.ensureYouthHype(s6).trophies = 1;
  const added = E.generatePrivateEmailsAtEndTurn(s6, 2);
  assert(added.length >= 2 && E.getEmailOverview(s6).items.length >= 2, 'private emails generated over turns: ' + added.length);
  assert(E.getEmailOverview(s6).items.some(function (m) { return m.tplId === 'hype_support' || m.tplId === 'local_fa_private'; }), 'auto emails include hype/local FA');
  // 界面：治理页私人邮件面板与按钮
  const gHtml = V.governance(s6, {});
  ['私人邮件', '打开私人邮箱', '写一封私人邮件', '地方青训'].forEach(function (t) { assert(gHtml.indexOf(t) >= 0, 'governance page shows email UI: ' + t); });
}

// 4) 基层民间青训机构扩展到 8 家：与地方足协、俱乐部青训、学校网点协作，仍以默默贡献为主
{
  const s = fresh();
  const gy = E.getGrassrootsYouthOverview(s);
  assert(gy.groups.length === 8, '8 grassroots youth institutions: ' + gy.groups.length);
  ['山娃青训日记', '青苗公益青训', '城乡校园青训联盟', '岭南社区足球学堂', '齐鲁公益青训驿站', '北方基层教练互助社', '西北少年足球之家', '山城校园足球志愿团'].forEach(function (n) {
    const g = gy.groups.filter(function (x) { return x.name === n; })[0];
    assert(g, 'grassroots group exists: ' + n);
    assert(g.localFaName && g.clubName && g.schoolName && g.model && g.desc && g.focus, 'grassroots group links FA/club/school: ' + n);
  });
  assert(gy.kids >= 100 && gy.coaches >= 20, 'initial grassroots scale expanded: kids ' + gy.kids + ', coaches ' + gy.coaches);
  const html = V.youth(s, {});
  ['基层民间青训团体观察', '城乡校园青训联盟', '岭南社区足球学堂', '齐鲁公益青训驿站', '北方基层教练互助社', '西北少年足球之家', '山城校园足球志愿团',
    '地方足协：四川足协', '俱乐部青训：成都锦城', '学校网点：', '基层反馈', '累计推荐/输送苗子'].forEach(function (t) {
    assert(html.indexOf(t) >= 0, 'youth view shows expanded grassroots content: ' + t);
  });
  // 半年结算：8 家机构共同贡献青训人口/覆盖/质量，并记录基层新闻
  const s2 = fresh();
  const pop0 = s2.metrics.youthPop, cov0 = s2.metrics.campusCoverage, q0 = s2.metrics.youthQuality;
  const before = E.getGrassrootsYouthOverview(s2);
  const info = E.updateGrassrootsYouthAtEndTurn(s2, true);
  assert(info.groupCount === 8 && info.offered > before.offered, 'half-year grassroots contribution with 8 groups');
  assert(s2.metrics.youthPop > pop0 && s2.metrics.campusCoverage > cov0 && s2.metrics.youthQuality > q0, 'grassroots groups contribute to youth metrics');
  assert(s2.news.some(function (n) { return /民间青训好消息/.test(n.title) && /地方足协/.test(n.summary); }), 'grassroots news mentions FA/club/school collaboration');
  assert(E.getGrassrootsYouthOverview(s2).history[0].text.indexOf('民间青训团体') >= 0, 'grassroots history records collective contribution');
}

console.log('ALL PRIVATE EMAIL / GRASSROOTS INSTITUTION TESTS PASSED');
