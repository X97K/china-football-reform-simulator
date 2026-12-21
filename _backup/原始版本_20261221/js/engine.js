/* 中国足球改革模拟器 · 模拟引擎
 * 纯数据驱动，不依赖 DOM；可在浏览器与 Node 中运行。
 */
(function (global) {
  'use strict';

  const D = global.CFR_DATA || (typeof require !== 'undefined' ? require('./data.js') : null);
  if (!D) throw new Error('CFR_DATA 未加载');

  const FACTION_IDS = D.FACTION_IDS;
  const POLICY_MAP = {}; D.POLICIES.forEach(function (p) { POLICY_MAP[p.id] = p; });
  const CITY_MAP = {}; D.CITIES.forEach(function (c) { CITY_MAP[c.id] = c; });
  const MODEL_MAP = {}; D.CITY_MODELS.forEach(function (m) { MODEL_MAP[m.id] = m; });
  const EVENT_MAP = {}; D.EVENTS.forEach(function (e) { EVENT_MAP[e.id] = e; });
  const ACH_MAP = {}; D.ACHIEVEMENTS.forEach(function (a) { ACH_MAP[a.id] = a; });
  const TACTICS = D.TACTICS || {};
  const TACTIC_ORDER = D.TACTIC_ORDER || ['possession', 'press', 'counter', 'wings', 'direct'];
  const STYLE_BEATS = D.STYLE_BEATS || {};
  const LEAGUE_MAP = {}; (D.OVERSEAS_LEAGUES || []).forEach(function (l) { LEAGUE_MAP[l.id] = l; });
  const CLUB_MAP = {}; D.CLUBS.forEach(function (c) { CLUB_MAP[c.id] = c; });
  const ENTERPRISE_SECTORS = D.ENTERPRISE_SECTORS || {};
  const ENTERPRISE_DEAL_TYPES = D.ENTERPRISE_DEAL_TYPES || [];
  const ENTERPRISES = D.ENTERPRISES || [];
  const ENTERPRISE_MAP = {}; ENTERPRISES.forEach(function (e) { ENTERPRISE_MAP[e.id] = e; });
  const ENTERPRISE_DEAL_MAP = {}; ENTERPRISE_DEAL_TYPES.forEach(function (t) { ENTERPRISE_DEAL_MAP[t.id] = t; });
  const VICE_SOURCES = D.VICE_SOURCES || {};
  const ENTERPRISE_BASE_INCOME = 1.3;
  const AGE_GROUPS = [
    { key: 'u9', name: 'U9 启蒙', range: '8—9 岁', min: 8, max: 9, focus: '兴趣、球感、协调性与小场地游戏，不急于固定位置' },
    { key: 'u11', name: 'U11 基础', range: '10—11 岁', min: 10, max: 11, focus: '技术启蒙、双脚能力、第一次团队配合与战术概念' },
    { key: 'u13', name: 'U13 成长', range: '12—14 岁', min: 12, max: 14, focus: '位置认知、技术定型与第一次系统战术课' },
    { key: 'u15', name: 'U15 发展', range: '15—16 岁', min: 15, max: 16, focus: '对抗强度、战术执行、体能敏感期与精英联赛' },
    { key: 'u17', name: 'U17 精英', range: '17—18 岁', min: 17, max: 18, focus: '高强度对抗、多流派战术切换与国字号选拔' },
    { key: 'u19', name: 'U19 衔接', range: '19—21 岁', min: 19, max: 21, focus: '一线队衔接、留洋出口与职业素养' }
  ];
  const AGE_GROUP_MAP = {}; AGE_GROUPS.forEach(function (g) { AGE_GROUP_MAP[g.key] = g; });
  function styleBeats(a, b) {
    const t = TACTICS[a];
    return !!(t && t.beats && t.beats.indexOf(b) >= 0);
  }
  function coachLicense(q) {
    return q >= 80 ? '职业级' : q >= 64 ? 'A级' : q >= 52 ? 'B级' : q >= 40 ? 'C级' : 'D级';
  }
  function coachOverall(c) {
    return round1(0.35 * c.attrs.tactical + 0.25 * c.attrs.youthDev + 0.2 * c.attrs.communication + 0.1 * c.attrs.fitness + 0.1 * c.attrs.gk);
  }
  function makeCoachMastery(style, secondaryStyle, quality) {
    const m = {};
    const primary = clamp(round1(64 + (quality - 40) * 1.4), 62, 88);
    const secondary = clamp(round1(50 + (quality - 40) * 1.0), 48, 70);
    TACTIC_ORDER.forEach(function (k, i) {
      if (k === style) m[k] = primary;
      else if (k === secondaryStyle) m[k] = secondary;
      else m[k] = 28 + ((i * 7 + Math.round(quality)) % 14);
    });
    return m;
  }
  function createInitialCoachSystem() {
    return {
      total: 15000,
      license: { d: 8600, c: 4100, b: 1700, a: 520, pro: 80 },
      lecturers: 140, foreign: 18, graduates: 0, actionGrads: 0,
      styleMix: { press: 0.17, possession: 0.24, total: 0.06, direct: 0.13, counter: 0.15, wings: 0.14, catenaccio: 0.06, vertical: 0.05 }
    };
  }
  const SURNAMES = ['李', '王', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗', '梁', '宋', '郑', '谢', '韩', '唐', '冯', '于', '董', '萧', '程', '曹', '袁', '邓', '许', '傅', '沈', '曾', '彭', '吕'];
  const GIVEN = ['子轩', '浩然', '嘉树', '宇航', '俊杰', '明远', '博文', '一鸣', '天佑', '泽楷', '梓豪', '思远', '逸飞', '承宇', '景行', '修远', '启航', '文昊', '奕辰', '瑞霖', '家豪', '志远', '晨曦', '凯文', '子墨', '云帆', '星野', '立诚', '致远', '锦程'];
  const POSITIONS = ['门将', '中卫', '中卫', '右后卫', '左后卫', '后腰', '中场', '前腰', '边锋', '边锋', '前锋', '前锋'];

  /* ============================================================
   * 工具
   * ============================================================ */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  function nextRand(s) {
    let t = (s.rngState = (s.rngState + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function randInt(s, a, b) { return Math.floor(nextRand(s) * (b - a + 1)) + a; }
  function chance(s, p) { return nextRand(s) < p; }
  function pickWeighted(s, arr) {
    let total = 0;
    arr.forEach(function (x) { total += (x.weight == null ? 1 : x.weight); });
    let r = nextRand(s) * total;
    for (let i = 0; i < arr.length; i++) {
      r -= (arr[i].weight == null ? 1 : arr[i].weight);
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }
  function poisson(s, lambda) {
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= nextRand(s); } while (p > L && k < 30);
    return k - 1;
  }

  const FX_BOUNDS = {
    youthPop: [0, 500], youthQuality: [0, 100], youthStrength: [0, 100], campusCoverage: [0, 100],
    coachQuality: [0, 100], leagueHealth: [0, 100], seniorStrength: [20, 100], womenStrength: [20, 100],
    integrity: [0, 100], mediaOfficial: [0, 100], mediaSelf: [0, 100], fanTrust: [0, 100],
    balance: [0, 100], commercial: [0, 100], attendance: [0.3, 8]
  };

  const FX_META = {
    funds: { label: '资金', unit: '亿', digits: 1, good: 'up' },
    political: { label: '政治资本', digits: 0, good: 'up' },
    risk: { label: '廉政风险', digits: 0, good: 'down' },
    youthPop: { label: '青训人口', unit: '万', digits: 1, good: 'up' },
    youthQuality: { label: '青训质量', digits: 1, good: 'up' },
    youthStrength: { label: '青年队实力', digits: 1, good: 'up' },
    campusCoverage: { label: '校园覆盖', digits: 1, good: 'up' },
    coachQuality: { label: '教练水平', digits: 1, good: 'up' },
    leagueHealth: { label: '联赛健康', digits: 1, good: 'up' },
    seniorStrength: { label: '男足实力', digits: 1, good: 'up' },
    womenStrength: { label: '女足实力', digits: 1, good: 'up' },
    integrity: { label: '清廉指数', digits: 1, good: 'up' },
    mediaOfficial: { label: '官媒评价', digits: 1, good: 'up' },
    mediaSelf: { label: '自媒体口碑', digits: 1, good: 'up' },
    fanTrust: { label: '球迷信任', digits: 1, good: 'up' },
    balance: { label: '体教融合', digits: 1, good: 'up' },
    commercial: { label: '商业价值', digits: 1, good: 'up' },
    attendance: { label: '场均上座', unit: '万', digits: 2, good: 'up' },
    cityBrand: { label: '城市品牌', digits: 1, good: 'up' },
    cityQuality: { label: '运营品质', digits: 1, good: 'up' },
    cityAuthenticity: { label: '城市真实性', digits: 1, good: 'up' },
    cityTourismMult: { label: '文旅系数', digits: 2, good: 'up' },
    cityJobsMult: { label: '就业系数', digits: 2, good: 'up' },
    cityTaxMult: { label: '税收系数', digits: 2, good: 'up' },
    cityDebt: { label: '城市债务', unit: '亿', digits: 1, good: 'down' }
  };

  function formatDelta(key, value) {
    let meta = FX_META[key];
    if (!meta && D.FACTIONS[key]) meta = { label: D.FACTIONS[key].short, digits: 0, good: 'up', full: D.FACTIONS[key].name };
    if (!meta) return { key: key, label: key, full: key, text: (value > 0 ? '+' : '') + value, good: value > 0, css: value > 0 ? 'pos' : 'neg' };
    const digits = meta.digits == null ? 1 : meta.digits;
    let abs = Math.abs(value).toFixed(digits);
    if (digits > 0) abs = abs.replace(/\.?0+$/, '');
    const sign = value > 0 ? '+' : '-';
    const isGood = meta.good === 'down' ? value < 0 : value > 0;
    return {
      key: key, label: meta.label, full: meta.full || meta.label,
      text: sign + abs + (meta.unit || ''), good: isGood, css: isGood ? 'pos' : 'neg'
    };
  }
  function effectTokens(eff) {
    if (!eff) return [];
    const out = [];
    Object.keys(eff).forEach(function (k) {
      const v = eff[k];
      if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      out.push(formatDelta(k, v));
    });
    return out;
  }
  function summarizeEffects(eff) {
    return effectTokens(eff).map(function (t) { return t.label + ' ' + t.text; }).join(' · ');
  }

  function periodInfo(turn) {
    const t = Math.max(0, turn);
    const year = 2026 + Math.floor(t / 2);
    const half = t % 2;
    return { turn: t, year: year, half: half, label: year + '年' + (half === 0 ? '上半年' : '下半年'), short: String(year).slice(2) + (half === 0 ? '上' : '下') };
  }

  /* ============================================================
   * 任期、部门蛰伏、竞选承诺与接班人
   * ============================================================ */
  const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五'];
  const TERM_LEN = 8;
  function termNumberLabel(n) { n = Number(n) || 1; return '第' + (CN_NUM[n] || n) + '任期'; }
  const SPECIAL_METRICS = {
    youthPop5: { label: '注册青少年' }, seniorStrengthNorm: { label: '男足实力' }, cityVitality: { label: '足球城活跃度' },
    nationalMood: { label: '国字号口碑' }, overseas: { label: '海外军团' }, lowRisk: { label: '低风险' }
  };
  function getCityVitality(s) {
    const c = s.city;
    if (c.phase === 0) return 15;
    if (c.phase === 1) return 28;
    if (c.phase === 2) return 45;
    let v = 58 + getEffBrand(s) * 0.22;
    v += (c.quality - 50) * 0.15;
    return clamp(round1(v), 0, 100);
  }
  function getSpecialMetric(s, key) {
    const m = s.metrics;
    if (key === 'youthPop5') return clamp(m.youthPop * 5, 0, 100);
    if (key === 'seniorStrengthNorm') return clamp((m.seniorStrength - 35) * 1.8, 0, 100);
    if (key === 'cityVitality') return getCityVitality(s);
    if (key === 'nationalMood') return clamp(nationalResultScore(s) * 0.6 + m.mediaOfficial * 0.4, 0, 100);
    if (key === 'overseas') return clamp(getOverseasCount(s) * 4, 0, 100);
    if (key === 'lowRisk') return clamp(100 - s.risk, 0, 100);
    return typeof m[key] === 'number' ? m[key] : 0;
  }
  const DEPARTMENTS = [
    {
      id: 'youth', name: '青训发展部', role: '青训发展部主任', glyph: '青', color: '#1F6B52', soft: '#E7F1EB',
      desc: '主管校园足球、青训梯队、教练培养与青少年联赛。',
      domains: ['youth'], policies: ['campus_football', 'dual_track', 'coach_pipeline', 'study_abroad', 'youth_league'],
      actions: ['edu_meeting', 'coach_seminar', 'coach_abroad', 'character_class', 'budget_apply'],
      relationPolicies: ['campus_football', 'dual_track', 'coach_pipeline', 'study_abroad', 'youth_league'],
      relationActions: ['coach_seminar', 'coach_abroad', 'character_class', 'edu_meeting', 'budget_apply'],
      metrics: [{ key: 'youthQuality', label: '青训质量' }, { key: 'coachQuality', label: '教练水平' }, { key: 'campusCoverage', label: '校园覆盖' }, { key: 'youthPop5', label: '注册青少年' }],
      relationExtra: function (s) {
        return s.flags && s.flags.tacticsChangedAge ? { score: 1, text: '亲自调整过年龄段战术' } : null;
      }
    },
    {
      id: 'league', name: '联赛与俱乐部部', role: '联赛与俱乐部部主任', glyph: '联', color: '#255C8A', soft: '#E7EFF6',
      desc: '主管俱乐部准入、转播商业、球迷文化与外援政策。',
      domains: ['league'], policies: ['club_governance', 'tv_rights', 'fan_culture', 'foreign_stars', 'agent_governance'],
      actions: ['club_dialogue', 'agent_registry', 'agent_transparency', 'agent_crackdown', 'agent_awards'],
      relationPolicies: ['club_governance', 'tv_rights', 'fan_culture', 'foreign_stars', 'agent_governance'],
      relationActions: ['club_dialogue', 'agent_registry', 'agent_transparency', 'agent_crackdown', 'agent_awards'],
      metrics: [{ key: 'leagueHealth', label: '联赛健康' }, { key: 'commercial', label: '商业价值' }, { key: 'fanTrust', label: '球迷信任' }, { key: 'attendance25', label: '上座', get: function (s) { return clamp(s.metrics.attendance * 25, 0, 100); } }],
      relationExtra: null
    },
    {
      id: 'governance', name: '纪检与赛风部', role: '纪检与赛风部主任', glyph: '廉', color: '#9A3B2F', soft: '#F6E8E4',
      desc: '主管反腐、裁判职业化、赛风赛纪与球员保护。',
      domains: ['governance'], policies: ['anti_corruption', 'referee_reform', 'youth_protection'],
      actions: ['audit_release', 'discipline_talk'],
      relationPolicies: ['anti_corruption', 'referee_reform', 'youth_protection'],
      relationActions: ['audit_release', 'discipline_talk'],
      metrics: [{ key: 'integrity', label: '清廉指数' }, { key: 'lowRisk', label: '低风险' }, { key: 'mediaSelf', label: '自媒体口碑' }, { key: 'leagueHealth', label: '联赛健康' }],
      relationExtra: null
    },
    {
      id: 'economy', name: '产业与足球城办公室', role: '产业与足球城办公室主任', glyph: '城', color: '#5D478B', soft: '#EEEAF5',
      desc: '主管重点城市、产业赞助、企业招商、女足振兴与足球城项目。',
      domains: ['economy'], policies: ['key_cities', 'industry_sponsor', 'enterprise_invest', 'women_football'],
      actions: ['city_community', 'city_youth', 'city_event', 'city_invest', 'city_promo', 'budget_apply', 'investor_roadshow', 'enterprise_service'],
      relationPolicies: ['key_cities', 'industry_sponsor', 'enterprise_invest', 'women_football'],
      relationActions: ['city_community', 'city_youth', 'city_event', 'city_invest', 'city_promo', 'budget_apply', 'investor_roadshow', 'enterprise_service'],
      metrics: [{ key: 'commercial', label: '商业价值' }, { key: 'womenStrength', label: '女足实力' }, { key: 'fanTrust', label: '球迷信任' }, { key: 'cityVitality', label: '足球城活跃度' }],
      relationExtra: function (s) {
        if (s.city.phase > 0 || (s.city.invested || 0) > 0) return { score: 3, text: '任内启动足球城项目' };
        return null;
      }
    },
    {
      id: 'national', name: '国家队技术部', role: '国家队技术总监', glyph: '国', color: '#B07A2B', soft: '#F5EEDF',
      desc: '主管技术路线、归化战略与国家队保障体系。',
      domains: ['national'], policies: ['technical_style', 'naturalization', 'national_team'],
      actions: ['press_conference'],
      relationPolicies: ['technical_style', 'naturalization', 'national_team'],
      relationActions: ['press_conference'],
      metrics: [{ key: 'seniorStrength', label: '男足实力' }, { key: 'womenStrength', label: '女足实力' }, { key: 'mediaOfficial', label: '官媒评价' }, { key: 'youthStrength', label: '青年队实力' }],
      relationExtra: function (s) {
        const major = (s.national && (s.national.results || []).some(function (r) { return r.tier >= 5; })) || (s.flags && (s.flags.wc2030 || s.flags.wc2034)) || (s.flags && s.flags.wcQualified && Object.keys(s.flags.wcQualified).length > 0);
        if (major) return { score: 3, text: '国字号取得大赛突破' };
        if (s.flags && s.flags.tacticsChangedSenior) return { score: 1, text: '亲自调整过国家队战术' };
        return null;
      }
    },
    {
      id: 'fans', name: '球迷与媒体事务部', role: '球迷与媒体事务部主任', glyph: '粉', color: '#8A3D70', soft: '#F5E7EF',
      desc: '主管球迷文化、舆情沟通与球员场外教育。',
      domains: [], policies: ['fan_culture', 'youth_protection'],
      actions: ['press_conference', 'fan_open_day', 'character_class'],
      relationPolicies: ['fan_culture', 'youth_protection'],
      relationActions: ['press_conference', 'fan_open_day', 'character_class'],
      metrics: [{ key: 'fanTrust', label: '球迷信任' }, { key: 'mediaSelf', label: '自媒体口碑' }, { key: 'mediaOfficial', label: '官媒评价' }, { key: 'youthQuality', label: '场外教育基础' }],
      relationExtra: function (s) {
        const resolved = (s.fans && s.fans.stats && s.fans.stats.resolved) || 0;
        return resolved >= 2 ? { score: 1, text: '处理场外风波 ' + resolved + ' 起' } : null;
      }
    }
  ];
  const DEPARTMENT_MAP = {}; DEPARTMENTS.forEach(function (d) { DEPARTMENT_MAP[d.id] = d; });
  const ELECTION_PROMISES = [
    { id: 'youth_ten', title: '青训十年计划', glyph: '青', color: '#1F6B52', desc: '继续扩大校园足球与梯队，青训投入不因换届中断。', blocs: ['edu', 'grassroots', 'media'], metrics: [{ key: 'youthQuality', label: '青训质量' }, { key: 'campusCoverage', label: '校园覆盖' }, { key: 'youthPop5', label: '注册青少年' }] },
    { id: 'clean_fa', title: '清廉足协与公平联赛', glyph: '廉', color: '#255C8A', desc: '常态化反腐与裁判职业化，把权力关进制度笼子。', blocs: ['media', 'bureau', 'grassroots'], metrics: [{ key: 'integrity', label: '清廉指数' }, { key: 'lowRisk', label: '低风险' }, { key: 'mediaOfficial', label: '官媒评价' }] },
    { id: 'league_revival', title: '联赛振兴与俱乐部造血', glyph: '联', color: '#A8792B', desc: '完善俱乐部治理、转播分红与球迷文化，让联赛先活下来。', blocs: ['capital', 'local', 'media'], metrics: [{ key: 'leagueHealth', label: '联赛健康' }, { key: 'commercial', label: '商业价值' }, { key: 'fanTrust', label: '球迷信任' }] },
    { id: 'world_cup_push', title: '再冲一次世界杯', glyph: '国', color: '#9A3B2F', desc: '集中资源保障国家队，技术路线与保障体系一张蓝图干到底。', blocs: ['bureau', 'media', 'players'], metrics: [{ key: 'seniorStrengthNorm', label: '男足实力' }, { key: 'nationalMood', label: '国字号口碑' }] },
    { id: 'city_engine', title: '足球城与产业引擎', glyph: '城', color: '#5D478B', desc: '以重点城市、女足与足球消费拉动产业，让足球反哺城市。', blocs: ['local', 'capital', 'edu'], metrics: [{ key: 'commercial', label: '商业价值' }, { key: 'womenStrength', label: '女足实力' }, { key: 'cityVitality', label: '足球城活跃度' }] },
    { id: 'overseas_open', title: '留洋与开放', glyph: '洋', color: '#0E7490', desc: '送更多新星去欧洲与二级联赛，请进先进教练与体系。', blocs: ['media', 'players', 'grassroots'], metrics: [{ key: 'overseas', label: '海外军团' }, { key: 'youthQuality', label: '青训质量' }, { key: 'mediaSelf', label: '自媒体口碑' }] }
  ];
  const ELECTION_PROMISE_MAP = {}; ELECTION_PROMISES.forEach(function (p) { ELECTION_PROMISE_MAP[p.id] = p; });
  const SUCCESSOR_CANDIDATES = [
    { id: 'shen', name: '沈知远', age: 44, title: '青训学院派', glyph: '青', color: '#1F6B52', desc: '你一手提拔的青训技术官员，坚信体教融合与多流派青训，愿意把你的青训蓝图继续做下去。', promise: '把青训与体教融合走到底，让校园与梯队持续供血。', focus: ['youth', 'national'], policies: ['campus_football', 'dual_track', 'coach_pipeline', 'technical_style', 'youth_league', 'study_abroad', 'national_team'] },
    { id: 'gu', name: '顾承岳', age: 49, title: '联赛职业经理人', glyph: '联', color: '#255C8A', desc: '职业联盟出身的实干派，擅长俱乐部治理、转播商业与联赛经营，能让改革在市场上站稳脚跟。', promise: '用职业化治理与商业开发，把联赛变成改革的现金流。', focus: ['league', 'economy'], policies: ['club_governance', 'tv_rights', 'fan_culture', 'foreign_stars', 'industry_sponsor', 'referee_reform', 'key_cities'] },
    { id: 'lin', name: '林若溪', age: 41, title: '女足与校园足球推手', glyph: '溪', color: '#8A3D70', desc: '女足功勋转型管理者，重视基层、女足与校园足球，善于赢得媒体与家长的信任。', promise: '让更多女孩和普通孩子踢上球，用基层与女足托起足球人口。', focus: ['economy', 'youth'], policies: ['women_football', 'campus_football', 'dual_track', 'key_cities', 'youth_protection', 'fan_culture'] }
  ];
  const RIVAL_PROFILES = [
    { name: '周振邦', title: '前地方足协主席', desc: '地方体育系统出身，主张稳字当头，优先保障联赛与全运成绩。', boost: 1 },
    { name: '梁启明', title: '职业经理人', desc: '资本与转播圈推举的改革派，强调商业化与俱乐部自治。', boost: 2 },
    { name: '秦若海', title: '资深媒体人', desc: '以“透明足协”为口号的黑马，擅长舆论与球迷沟通。', boost: 0 },
    { name: '韩立群', title: '退役国脚', desc: '球员与球迷双料偶像，承诺提升国家队保障与青训投入。', boost: 1 }
  ];
  /* ============================================================
   * 经纪人公司与球员代理行业
   * ============================================================ */
  const AGENCIES = [
    { id: 'star', name: '星途国际体育', short: '星途', glyph: '星', color: '#1F6B52', soft: '#E7F1EB', type: '国际综合经纪', dev: 80, prof: 86, greed: 22, commercial: 84, overseas: 90, youth: 55, entertainment: false, shady: false, trustBase: 58, desc: '头部国际经纪公司，欧洲与主流联赛通道成熟，重视球员长期规划与职业素养；佣金偏高，但很少把球员推向夜店与快餐式商业。' },
    { id: 'future', name: '未来之星青训经纪', short: '未来之星', glyph: '苗', color: '#2F7D5B', soft: '#E7F1EB', type: '青训深耕型', dev: 88, prof: 78, greed: 18, commercial: 46, overseas: 58, youth: 90, entertainment: false, shady: false, trustBase: 60, desc: '从 U13 起陪伴球员成长，擅长与学校、家长和俱乐部沟通，青训补偿与长期合同规范；商业开发能力一般，但能把好苗子带正。' },
    { id: 'campus', name: '校园之星经纪', short: '校园之星', glyph: '校', color: '#0E7490', soft: '#E2F0F4', type: '体教融合型', dev: 82, prof: 80, greed: 15, commercial: 32, overseas: 40, youth: 85, entertainment: false, shady: false, trustBase: 56, desc: '专注校园足球与体教融合球员，尊重学业与成长节奏，自律管理严格；海外资源有限，但几乎不会诱导球员过早商业化。' },
    { id: 'returnee', name: '海归球员经纪', short: '海归', glyph: '归', color: '#255C8A', soft: '#E7EFF6', type: '留洋通道型', dev: 74, prof: 72, greed: 30, commercial: 58, overseas: 78, youth: 45, entertainment: false, shady: false, trustBase: 52, desc: '由退役留洋球员创办，熟悉欧洲二级联赛与试训渠道，能帮球员少走弯路；经营规模不大，偶尔过度乐观地鼓动球员留洋。' },
    { id: 'zhongyuan', name: '中原联合经纪', short: '中原', glyph: '中', color: '#A8792B', soft: '#F5EEDF', type: '本土综合型', dev: 68, prof: 70, greed: 36, commercial: 62, overseas: 35, youth: 60, entertainment: false, shady: false, trustBase: 55, desc: '本土老牌经纪公司，人脉深、办事稳，既做青训也做转会；育才和商业都中规中矩，偶尔更看重转会佣金。' },
    { id: 'speed', name: '极速转会经纪', short: '极速', glyph: '速', color: '#C07A1E', soft: '#F7ECD9', type: '转会套利型', dev: 42, prof: 52, greed: 68, commercial: 72, overseas: 60, youth: 40, entertainment: false, shady: false, trustBase: 46, desc: '擅长制造转会传闻与竞价，能把球员卖出去，也容易怂恿年轻人频繁跳槽；重交易佣金，对长期培养耐心不足。' },
    { id: 'jinyuan', name: '金元体育营销', short: '金元', glyph: '金', color: '#9A3B2F', soft: '#F6E8E4', type: '商业流量型', dev: 36, prof: 44, greed: 80, commercial: 90, overseas: 45, youth: 30, entertainment: true, shady: false, trustBase: 40, desc: '商业资源与娱乐人脉极强，擅长把球员包装成流量明星、安排综艺与代言；也能带球员出入夜店酒局，是“带坏天才”的典型推手。' },
    { id: 'black', name: '黑金中介（灰色）', short: '黑金', glyph: '黑', color: '#4B3B36', soft: '#EEEAE4', type: '灰色中介', dev: 18, prof: 16, greed: 94, commercial: 68, overseas: 20, youth: 25, entertainment: true, shady: true, trustBase: 20, desc: '无证或半地下操作，靠阴阳合同、诱骗未成年球员、酒局与赌球链条牟利。能把一颗新星迅速拖入深渊；合规度提升后可被压缩，但高压过度也会转入地下。' }
  ];
  const AGENCY_MAP = {}; AGENCIES.forEach(function (a) { AGENCY_MAP[a.id] = a; });
  const AGENCY_BASE_WEIGHTS = {
    youthHigh: { star: 22, future: 26, campus: 14, returnee: 6, zhongyuan: 10, speed: 6, jinyuan: 12, black: 4 },
    youthNormal: { star: 8, future: 20, campus: 16, returnee: 6, zhongyuan: 22, speed: 10, jinyuan: 12, black: 6 },
    seniorStar: { star: 30, future: 2, campus: 2, returnee: 10, zhongyuan: 16, speed: 12, jinyuan: 22, black: 6 },
    seniorNormal: { star: 10, future: 12, campus: 8, returnee: 8, zhongyuan: 26, speed: 16, jinyuan: 14, black: 6 },
    legion: { star: 30, future: 3, campus: 2, returnee: 26, zhongyuan: 8, speed: 16, jinyuan: 11, black: 4 }
  };
  function pickAgencyForPlayer(s, p, kind, goodOnly) {
    const pol = (s.policies && s.policies.agent_governance) || 0;
    let key = kind;
    if (kind === 'youth') key = (p.potential || 0) >= 78 ? 'youthHigh' : 'youthNormal';
    else if (kind === 'senior') key = ((p.ovr || 0) >= 72 || (p.potential || 0) >= 82) ? 'seniorStar' : 'seniorNormal';
    const weights = Object.assign({}, AGENCY_BASE_WEIGHTS[key] || AGENCY_BASE_WEIGHTS.seniorNormal);
    if (goodOnly) {
      Object.keys(weights).forEach(function (id) { const ag = AGENCY_MAP[id]; if (!ag || ag.shady || ag.prof < 70) weights[id] = 0; });
    }
    if (kind === 'youth' && (p.potential || 0) >= 78 && s.metrics && s.metrics.balance >= 60) weights.campus = (weights.campus || 0) + 4;
    if (pol > 0) weights.black = Math.max(1, Math.round((weights.black || 0) * Math.max(0.25, 1 - pol * 0.22)));
    const ids = Object.keys(weights);
    let total = 0; ids.forEach(function (id) { total += weights[id] || 0; });
    if (total <= 0) return 'zhongyuan';
    let seed = 0;
    String((p.id || '') + kind + (p.name || '')).split('').forEach(function (ch) { seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; });
    let r = ((seed % 10000) / 10000) * total;
    for (let i = 0; i < ids.length; i++) { r -= weights[ids[i]] || 0; if (r <= 0) return ids[i]; }
    return ids[0];
  }
  function ensureAgentsState(s) {
    if (!s.agents) s.agents = { history: [], lastReport: null, switches: 0 };
    const a = s.agents;
    if (!Array.isArray(a.history)) a.history = [];
    if (typeof a.switches !== 'number') a.switches = 0;
    const assign = function (list, kind) {
      (list || []).forEach(function (p) {
        if (p.agentId && AGENCY_MAP[p.agentId]) return;
        if (kind === 'youth' && (p.age || 0) < 13) { p.agentId = null; return; }
        p.agentId = pickAgencyForPlayer(s, p, kind, false);
      });
    };
    assign(s.youth && s.youth.players, 'youth');
    assign(s.players, 'senior');
    assign(s.overseas && s.overseas.legion, 'legion');
    return a;
  }
  function getAgentIndustry(s) {
    const pol = policyLevel(s, 'agent_governance');
    const ad = (s.flags && s.flags.actionsDone) || {};
    const reg = Math.min(4, ad.agent_registry || 0), trans = Math.min(3, ad.agent_transparency || 0), crack = Math.min(4, ad.agent_crackdown || 0), awards = Math.min(3, ad.agent_awards || 0);
    const m = s.metrics || { commercial: 40 };
    const freedom = clamp(round1(66 - pol * 4 - crack * 7 - trans * 3 + awards * 2), 10, 95);
    const compliance = clamp(round1(32 + pol * 10 + reg * 4 + trans * 5 + crack * 6 + awards * 2), 0, 100);
    const trust = clamp(round1(46 + reg * 3 + awards * 6 - trans * 3 - crack * 7 - Math.max(0, pol - 1) * 3), 10, 95);
    const marketPol = policyLevel(s, 'tv_rights') + policyLevel(s, 'foreign_stars');
    const vitality = clamp(round1(48 + (m.commercial - 40) * 0.35 + (trust - 45) * 0.35 + (freedom - 55) * 0.35 + (compliance - 45) * 0.15 + marketPol * 2), 10, 100);
    const suppressed = freedom < 35 || trust < 30;
    const boom = compliance >= 58 && freedom >= 55 && trust >= 52;
    let stateLabel = '常态监管';
    if (suppressed) stateLabel = '行业受压';
    else if (boom) stateLabel = '合规繁荣';
    else if (freedom < 48 || trust < 40) stateLabel = '监管偏紧';
    else if (compliance < 45) stateLabel = '监管偏松';
    return {
      policyLevel: pol, freedom: freedom, compliance: compliance, trust: trust, vitality: vitality, suppressed: suppressed, boom: boom,
      stateLabel: stateLabel, counts: { registry: reg, transparency: trans, crackdown: crack, awards: awards }
    };
  }
  function getAgencyState(s, ag) {
    const ind = getAgentIndustry(s);
    const ad = (s.flags && s.flags.actionsDone) || {};
    const reg = Math.min(4, ad.agent_registry || 0), trans = Math.min(3, ad.agent_transparency || 0), crack = Math.min(4, ad.agent_crackdown || 0), awards = Math.min(3, ad.agent_awards || 0);
    const pol = policyLevel(s, 'agent_governance');
    const compliance = clamp(round1(ag.prof * 0.55 + ind.compliance * 0.45 - (ag.shady ? 22 : 0)), 5, 98);
    const trust = clamp(round1(ag.trustBase + reg * (ag.shady ? 0.5 : 2) + awards * 4 - trans * (ag.shady ? 0.5 : 2) - crack * (ag.shady ? 1 : 6) - Math.max(0, pol - 1) * (ag.shady ? 0 : 1) - ((ind.suppressed && !ag.shady) ? 4 : 0)), 5, 95);
    return { agency: ag, compliance: compliance, trust: trust };
  }
  function getPlayerAgency(s, p) {
    if (!p || !p.agentId) return null;
    return AGENCY_MAP[p.agentId] || null;
  }
  function getAgentImpact(s, p, kind) {
    const ag = getPlayerAgency(s, p);
    if (!ag) return { agency: null, dev: 0, commercial: 0, risk: 0, discipline: 0, overseas: 0 };
    const ind = getAgentIndustry(s);
    const suppressBad = ag.shady ? Math.max(0.25, 1 - ind.compliance / 140) : 1;
    const devRaw = (ag.dev - 55) / 100 * 0.075 + (ag.prof - 60) / 100 * 0.03 - (ag.greed - 35) / 100 * 0.035;
    const dev = devRaw * (ag.shady ? suppressBad : 1) + (kind === 'youth' && ag.youth >= 75 ? 0.012 : 0);
    const discipline = ((ag.prof - 50) / 100 * 7 - (ag.greed - 40) / 100 * 6) * (ag.shady ? (0.4 + 0.6 * suppressBad) : 1);
    const risk = ((ag.greed - ag.prof) / 100 * 0.22 + (ag.entertainment ? 0.07 : 0) - (ag.shady ? (1 - suppressBad) * 0.22 : 0));
    const commercial = ((ag.commercial - 50) / 100 * 8 + (ag.greed - 40) / 100 * 4) * (ag.shady ? suppressBad : 1);
    const overseas = (ag.overseas - 50) / 100 * 0.055;
    return { agency: ag, dev: round2(dev), commercial: round1(commercial), risk: round2(risk), discipline: round1(discipline), overseas: round2(overseas) };
  }
  function updateAgentsAtEndTurn(s) {
    const agents = ensureAgentsState(s);
    const ind = getAgentIndustry(s);
    const info = { industry: ind, suppressed: false, boom: false, switches: 0 };
    if (ind.suppressed) {
      applyRawEffects(s, { commercial: -0.5, mediaSelf: -0.2, fanTrust: -0.15 });
      if (s.overseas && s.overseas.leagues) Object.keys(s.overseas.leagues).forEach(function (k) { s.overseas.leagues[k].relation = clamp(s.overseas.leagues[k].relation - 0.25, 0, 100); });
      info.suppressed = true;
    } else if (ind.boom) {
      applyRawEffects(s, { commercial: 0.3, mediaSelf: 0.15 });
      info.boom = true;
    }
    let switches = 0;
    const pools = [[s.youth && s.youth.players, 'youth'], [s.players, 'senior'], [s.overseas && s.overseas.legion, 'legion']];
    pools.forEach(function (pair) {
      (pair[0] || []).forEach(function (p) {
        const ag = AGENCY_MAP[p.agentId];
        if (!ag) return;
        if (ag.shady && ind.compliance >= 58 && chance(s, 0.18)) {
          p.agentId = pickAgencyForPlayer(s, p, pair[1], true);
          switches++;
        }
      });
    });
    if (switches > 0) {
      info.switches = switches; agents.switches = (agents.switches || 0) + switches;
      addNews(s, { source: 'pro', title: '行业合规见效：' + switches + ' 名球员更换正规经纪团队', summary: '随着经纪人注册与合同透明改革推进，部分球员离开灰色中介，转投合规经纪公司。', tone: 'pos', tag: '经纪行业' });
      agents.history.unshift({ turn: s.turn, type: 'switch', text: switches + ' 名球员离开灰色中介，转投正规经纪团队' });
    }
    if (ind.suppressed && chance(s, 0.35)) {
      addNews(s, { source: 'self', title: '经纪人行业抱怨监管过重：优质客户与商业资源开始外流', summary: '多家经纪公司私下表示，频繁检查与高压执法让行业空间收窄，一些年轻球员的商业合作被推迟，海外中介正趁机接触。', tone: 'neg', tag: '经纪行业' });
    }
    if (agents.history.length > 20) agents.history.length = 20;
    agents.lastReport = { turn: s.turn, industry: ind, switches: switches };
    return info;
  }
  function runAgentAction(s, actionId) {
    const agents = ensureAgentsState(s);
    const ind = getAgentIndustry(s);
    let extra = '';
    if (actionId === 'agent_registry') extra = '经纪人注册档案与培训覆盖扩大，合规度与行业信任回暖';
    else if (actionId === 'agent_transparency') extra = ind.freedom < 48 ? '佣金审查趋严，部分经纪公司抱怨交易成本上升' : '佣金与青训补偿更透明，球员权益得到保护';
    else if (actionId === 'agent_crackdown') {
      if (ind.suppressed) {
        applyRawEffects(s, { commercial: -1.8, mediaSelf: -1, capital: -2, youthQuality: -0.3 });
        extra = '监管力度过大，行业自由度与信任跌破警戒线：优质经纪资源开始外流，商业合作与青训通道受损';
        addNews(s, { source: 'self', title: '经纪行业集体反弹：高压整治让优质资源加速外流', summary: '多家正规经纪公司抱怨检查过密、空间收窄，一些年轻球员的商业合作被推迟，海外中介趁机接触其客户。', tone: 'neg', tag: '经纪行业' });
      } else extra = '黑经纪与阴阳合同受到震慑，行业合规度提升，但仍保留基本商业空间';
    } else if (actionId === 'agent_awards') {
      if (ind.trust >= 55) { applyRawEffects(s, { commercial: 0.5, mediaSelf: 0.5 }); extra = '自律公约获得响应，经纪行业活力与商业合作提升'; }
      else extra = '表彰释放善意，但此前的强硬监管仍让部分经纪公司心存疑虑';
    }
    agents.history.unshift({ turn: s.turn, type: 'action', text: extra });
    if (agents.history.length > 20) agents.history.length = 20;
    return extra;
  }
  function getAgentsOverview(s) {
    const agents = ensureAgentsState(s);
    const ind = getAgentIndustry(s);
    const pools = [];
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      if (!p.agentId) return;
      pools.push({ p: p, kind: 'youth', name: p.name, age: p.age, pos: p.pos, team: p.clubName || '青训梯队', label: p.age <= 15 ? 'U15 新星' : p.age <= 17 ? 'U17 新星' : 'U19 新星', ovr: round1(p.ovr), potential: round1(p.potential), agentId: p.agentId });
    });
    (s.players || []).forEach(function (p) {
      if (!p.agentId) return;
      pools.push({ p: p, kind: 'senior', name: p.name, age: p.age, pos: p.pos, team: p.club || '国内俱乐部', label: '成年队球星', ovr: round1(p.ovr), potential: round1(p.potential), agentId: p.agentId });
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      if (!p.agentId) return;
      const l = LEAGUE_MAP[p.leagueId];
      pools.push({ p: p, kind: 'legion', name: p.name, age: p.age, pos: p.pos, team: (l ? l.name : '海外') + ' · ' + p.clubName, label: '留洋球员', ovr: round1(p.ovr), potential: round1(p.potential), agentId: p.agentId });
    });
    const counts = {}, tops = {};
    pools.forEach(function (x) {
      counts[x.agentId] = (counts[x.agentId] || 0) + 1;
      const score = (x.potential || 0) + (x.ovr || 0);
      if (!tops[x.agentId] || score > tops[x.agentId].score) tops[x.agentId] = { score: score, name: x.name, age: x.age, label: x.label, ovr: x.ovr, potential: x.potential };
    });
    const list = AGENCIES.map(function (ag) {
      const st = getAgencyState(s, ag);
      return { id: ag.id, name: ag.name, short: ag.short, glyph: ag.glyph, color: ag.color, soft: ag.soft, type: ag.type, desc: ag.desc, dev: ag.dev, prof: ag.prof, greed: ag.greed, commercial: ag.commercial, overseas: ag.overseas, youth: ag.youth, entertainment: ag.entertainment, shady: ag.shady, compliance: st.compliance, trust: st.trust, count: counts[ag.id] || 0, topPlayer: tops[ag.id] || null };
    });
    const impacts = pools.slice().sort(function (a, b) { return ((b.potential || 0) + (b.ovr || 0)) - ((a.potential || 0) + (a.ovr || 0)); }).slice(0, 12).map(function (x) {
      const imp = getAgentImpact(s, x.p, x.kind); const ag = AGENCY_MAP[x.agentId];
      const tags = [];
      if (imp.dev >= 0.02) tags.push('成长助推'); else if (imp.dev <= -0.015) tags.push('成长受阻');
      if (imp.risk >= 0.08) tags.push('高风险'); else if (imp.risk <= -0.05) tags.push('风险较低');
      return { name: x.name, age: x.age, pos: x.pos, team: x.team, label: x.label, kind: x.kind, agentName: ag.name, agentShort: ag.short, agentColor: ag.color, agentShady: ag.shady, dev: imp.dev, risk: imp.risk, discipline: imp.discipline, disciplineImpact: imp.discipline, tags: tags };
    });
    return {
      industry: ind, agencies: list, impacts: impacts, totalPlayers: pools.length,
      news: (s.news || []).filter(function (n) { return n.tag === '经纪行业'; }).slice(0, 6),
      history: (agents.history || []).slice(0, 10)
    };
  }

  function createCareerState(s) {
    const termNum = (s && s.term) || 1;
    return {
      termNumber: termNum, termStartTurn: termNum >= 2 ? Math.max(0, Math.floor(((s && s.turn) || 0) / 8) * 8) : 0,
      status: 'president', departmentId: null, deptStartTurn: null, deptBaseline: null, rival: null,
      pendingDecision: null, lastTermResult: null, lastDeptResult: null, promises: [], lastElection: null,
      termsLog: [], successorEpilogue: null, deptAttempts: 0
    };
  }
  function ensureCareer(s) {
    if (!s.career) s.career = createCareerState(s);
    const c = s.career;
    if (typeof c.termNumber !== 'number') c.termNumber = s.term || 1;
    if (typeof c.termStartTurn !== 'number') c.termStartTurn = Math.max(0, Math.floor((s.turn || 0) / 8) * 8);
    if (!c.status) c.status = s.gameOver ? 'ended' : 'president';
    if (!Array.isArray(c.termsLog)) c.termsLog = [];
    if (!Array.isArray(c.promises)) c.promises = [];
    if (typeof c.deptAttempts !== 'number') c.deptAttempts = 0;
    return c;
  }
  function getTermInfo(s) {
    const c = ensureCareer(s);
    const inDept = c.status === 'department';
    const start = inDept ? (c.deptStartTurn != null ? c.deptStartTurn : s.turn) : c.termStartTurn;
    const stage = Math.max(0, s.turn - start);
    const startYear = 2026 + Math.floor(start / 2);
    const endYear = startYear + 3;
    const dep = inDept ? DEPARTMENT_MAP[c.departmentId] : null;
    return {
      status: c.status, inDept: inDept, termNumber: c.termNumber, startTurn: start, endTurn: start + TERM_LEN,
      stage: Math.min(TERM_LEN, stage), active: Math.min(8, Math.max(1, Math.min(8, stage) + 1)),
      startYear: startYear, endYear: endYear, label: inDept ? ('蛰伏期 · ' + (dep ? dep.name : '')) : termNumberLabel(c.termNumber),
      years: startYear + ' — ' + endYear, department: dep, rival: c.rival, pendingDecision: c.pendingDecision
    };
  }
  function getActiveDepartment(s) {
    const c = s.career;
    if (!c || c.status !== 'department' || !c.departmentId) return null;
    return DEPARTMENT_MAP[c.departmentId] || null;
  }

  /* ============================================================
   * 初始化
   * ============================================================ */
  function createEmptyWcq() {
    return { cycle: 2030, stage: 'pre', r36Passed: false, r18Total: 0, points: 0, qualified: false, played: false, via: null, exitAt: null };
  }
  function createEmptyCity() {
    return {
      selected: false, cityId: null, modelId: null, phase: 0, turnsInPhase: 0, opTurns: 0,
      quality: 50, authenticity: 50, brand: 35, brandBoost: 0, tourismMult: 1, jobsMult: 1, taxMult: 1,
      debt: 0, invested: 0, tourismTotal: 0, taxTotal: 0, tourismRate: 0, jobs: 0, taxRate: 0,
      lastRates: { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: 35 },
      totalCost: 0, planCost: 0, startCost: 0, finishCost: 0, openedTurn: null
    };
  }
  function createInitialClubs() {
    return D.CLUBS.map(function (c) {
      const o = clone(c);
      o.points = 0; o.played = 0; o.w = 0; o.d = 0; o.l = 0; o.gf = 0; o.ga = 0; o.titles = 0; o.crisisFlag = false; o.tier = 1;
      return o;
    });
  }
  function initialFame(ovr, potential, age, kind) {
    if (kind === 'youth') return clamp(round1((potential - 60) * 0.75 + (age >= 16 ? 5 : 0)), 2, 48);
    const base = (ovr - 55) * 0.85 + (age <= 26 ? 5 : 0);
    return clamp(round1(base + (kind === 'legion' ? 7 : 0)), 5, 68);
  }
  function initialDiscipline(ovr, potential, age, kind, seed) {
    const s = ((ovr * 7 + potential * 3 + age * 5 + (seed || 0)) % 17) - 8;
    if (kind === 'youth') return clamp(Math.round(56 + (age - 13) * 2 + s * 0.8), 34, 86);
    return clamp(Math.round(58 + (ovr % 9) * 1.6 + s * 0.7 + (kind === 'legion' ? 4 : 0)), 36, 88);
  }
  function createInitialPlayers() {
    return D.PLAYERS.filter(function (p) { return !p.league; }).map(function (p, i) {
      const o = clone(p);
      o.fame = clamp(round1(initialFame(o.ovr, o.potential, o.age, 'senior') + (o.status === '新星' ? 8 : 0)), 5, 72);
      o.discipline = initialDiscipline(o.ovr, o.potential, o.age, 'senior', i);
      return o;
    });
  }

  function addNews(s, item) {
    const n = {
      id: ++s.newsSeq,
      turn: s.turn, year: 2026 + Math.floor(Math.max(0, s.turn) / 2), half: Math.max(0, s.turn) % 2,
      source: item.source || 'pro', title: item.title || '', summary: item.summary || '',
      tone: item.tone || 'neu', tag: item.tag || ''
    };
    s.news.unshift(n);
    if (s.news.length > 120) s.news.length = 120;
    return n;
  }

  /* ============================================================
   * 青训梯队、教练、战术与海外联赛
   * ============================================================ */
  function styleName(key) { return (TACTICS[key] && TACTICS[key].name) || key || '未知'; }
  function ageToGroup(age) {
    if (age <= 9) return 'u9';
    if (age <= 11) return 'u11';
    if (age <= 14) return 'u13';
    if (age <= 16) return 'u15';
    if (age <= 18) return 'u17';
    return 'u19';
  }
  function ageTrait(pos, style) {
    const map = {
      possession: ['技术细腻', '视野开阔', '一脚出球', '节奏感强'],
      press: ['跑动积极', '反抢凶狠', '体能充沛', '压迫意识强'],
      counter: ['速度见长', '冲刺能力强', '防守纪律好', '转换果断'],
      wings: ['边路爆点', '传中出色', '往返能力强', '脚下灵活'],
      direct: ['对抗强硬', '头球出色', '支点作用', '二点球敏锐']
    };
    const arr = map[style] || map.possession;
    return arr[(pos ? pos.length : 0) % arr.length];
  }
  function genPlayerName(s) {
    const used = {};
    (s.players || []).forEach(function (p) { used[p.name] = 1; });
    if (s.youth && s.youth.players) s.youth.players.forEach(function (p) { used[p.name] = 1; });
    if (s.overseas && s.overseas.legion) s.overseas.legion.forEach(function (p) { used[p.name] = 1; });
    for (let i = 0; i < 60; i++) {
      const nm = SURNAMES[randInt(s, 0, SURNAMES.length - 1)] + GIVEN[randInt(s, 0, GIVEN.length - 1)];
      if (!used[nm]) return nm;
    }
    return '新星' + (1000 + Math.floor(nextRand(s) * 9000));
  }
  function mkInitialCoach(key, name, age, style, secondaryStyle, staff, attrs, note) {
    const c = { key: key, name: name, age: age, style: style, secondaryStyle: secondaryStyle, staff: staff, attrs: attrs, note: note, level: 1 };
    c.quality = coachOverall(c);
    c.license = coachLicense(c.quality);
    c.mastery = makeCoachMastery(style, secondaryStyle, c.quality);
    return c;
  }
  function createInitialCoaches() {
    return {
      u9: mkInitialCoach('u9', '周启明', 45, 'possession', 'vertical', { assistants: 2, gk: 1, fitness: 1, analyst: 0 }, { tactical: 44, youthDev: 48, communication: 50, fitness: 36, gk: 34 }, '启蒙教练组，擅长小场地、球感与协调性训练，重视让孩子先爱上足球。'),
      u11: mkInitialCoach('u11', '李国栋', 43, 'press', 'possession', { assistants: 3, gk: 1, fitness: 1, analyst: 1 }, { tactical: 48, youthDev: 46, communication: 45, fitness: 43, gk: 36 }, '体教融合背景，重视跑动、反抢意识与比赛阅读。'),
      u13: mkInitialCoach('u13', '吴志强', 41, 'vertical', 'possession', { assistants: 3, gk: 1, fitness: 1, analyst: 1 }, { tactical: 46, youthDev: 44, communication: 42, fitness: 46, gk: 34 }, '学院派少帅，推崇夺回球权后的快速纵向打击。'),
      u15: mkInitialCoach('u15', '郑海峰', 47, 'counter', 'catenaccio', { assistants: 3, gk: 1, fitness: 1, analyst: 1 }, { tactical: 50, youthDev: 43, communication: 45, fitness: 43, gk: 36 }, '前职业后卫，擅长防守组织、低位纪律与快速转换。'),
      u17: mkInitialCoach('u17', '孙立军', 50, 'wings', 'total', { assistants: 4, gk: 1, fitness: 2, analyst: 2 }, { tactical: 56, youthDev: 49, communication: 47, fitness: 46, gk: 38 }, '带过国青队，重视边路宽度、全能属性与战术执行。'),
      u19: mkInitialCoach('u19', '高铭', 52, 'total', 'possession', { assistants: 4, gk: 1, fitness: 2, analyst: 2 }, { tactical: 60, youthDev: 52, communication: 49, fitness: 47, gk: 40 }, '留洋经历丰富，强调位置轮转、职业素养与一线队衔接。')
    };
  }
  function createYouthState(s) {
    const coaches = createInitialCoaches();
    const players = [];
    let seq = 0;
    const bands = [{ minAge: 8, maxAge: 9, floor: 0 }, { minAge: 10, maxAge: 11, floor: 74 }, { minAge: 12, maxAge: 13, floor: 76 }, { minAge: 15, maxAge: 16, floor: 78 }, { minAge: 17, maxAge: 18, floor: 81 }, { minAge: 19, maxAge: 20, floor: 83 }];
    let idx = 0;
    bands.forEach(function (band) {
      const bandPlayers = [];
      for (let i = 0; i < 8; i++) {
        const club = D.CLUBS[(idx * 7 + 3) % D.CLUBS.length];
        const age = band.minAge + (i % 2);
        const pos = POSITIONS[(idx * 5 + 3) % POSITIONS.length];
        const style = club.style || TACTIC_ORDER[idx % TACTIC_ORDER.length];
        const tierBonus = (club.academyTier || 2) - 1;
        const ovr = clamp(round1(35 + tierBonus * 1.5 + (age - 8) * 1.5 + randInt(s, -2, 3)), 33, 65);
        const potential = clamp(round1(ovr + randInt(s, 10, 21) + tierBonus * 2.2 + (age <= 11 ? 1.5 : 0)), 55, 88);
        const p = {
          id: 'y' + (++seq), name: genPlayerName(s), age: age, pos: pos, clubId: club.id, clubName: club.name + '青训学院',
          style: style, ovr: ovr, potential: potential, status: '梯队', trait: ageTrait(pos, style), intakeTurn: 0,
          fame: initialFame(ovr, potential, age, 'youth'), discipline: initialDiscipline(ovr, potential, age, 'youth', idx)
        };
        players.push(p); bandPlayers.push(p); idx++;
      }
      // 每个年龄段保证有一名值得重点培养的尖子，高年龄段上限更高
      if (band.floor > 0 && bandPlayers.length) {
        const top = bandPlayers.slice().sort(function (a, b) { return b.potential - a.potential; })[0];
        top.potential = Math.max(top.potential, band.floor);
      }
    });
    // 确保有不同流派的顶尖苗子，便于展示“多流派人才库”
    const sorted = players.slice().sort(function (a, b) { return b.potential - a.potential; });
    if (sorted[0]) sorted[0].potential = Math.max(sorted[0].potential, 84);
    if (sorted[1]) sorted[1].potential = Math.max(sorted[1].potential, 82);
    // 至少让三种不同流派拥有 80+ 潜力新星
    const needStyles = TACTIC_ORDER.slice(0, 3);
    needStyles.forEach(function (st, i) {
      const cand = players.filter(function (p) { return p.style === st; }).sort(function (a, b) { return b.potential - a.potential; })[0];
      if (cand) cand.potential = Math.max(cand.potential, 81 + (i === 0 ? 1 : 0));
    });
    return { seq: seq, players: players, coaches: coaches, promoted: 0, intake: 0, exports: 0, coachSystem: createInitialCoachSystem() };
  }
  function legionStatus(ovr, league) {
    if (ovr >= league.level - 8) return '核心';
    if (ovr >= league.level - 14) return '主力';
    if (ovr >= league.level - 21) return '轮换';
    return '梯队';
  }
  function createOverseasState() {
    const st = { legion: [], leagues: {}, seq: 100, exports: 0, history: [] };
    D.OVERSEAS_LEAGUES.forEach(function (l) { st.leagues[l.id] = { relation: l.initialRelation }; });
    D.PLAYERS.filter(function (p) { return p.league; }).forEach(function (p, i) {
      const lg = LEAGUE_MAP[p.league]; if (!lg) return;
      st.legion.push({
        id: p.id, name: p.name, age: p.age, pos: p.pos, style: p.style || 'possession', ovr: p.ovr, potential: p.potential,
        leagueId: p.league, clubName: p.club, status: legionStatus(p.ovr, lg), sinceTurn: -1, apps: 0, goals: 0, source: '初始留洋',
        fame: initialFame(p.ovr, p.potential, p.age, 'legion'), discipline: initialDiscipline(p.ovr, p.potential, p.age, 'legion', i)
      });
    });
    return st;
  }
  function createEmptyTactics() {
    return { senior: 'possession', age: { u9: 'possession', u11: 'possession', u13: 'press', u15: 'counter', u17: 'wings', u19: 'total' } };
  }
  function getCoachMastery(coach, style) {
    if (!coach) return 0;
    if (coach.mastery && typeof coach.mastery[style] === 'number') return coach.mastery[style];
    if (coach.style === style) return 74;
    if (coach.secondaryStyle === style) return 58;
    return 36;
  }
  function getLeagueRelation(s, leagueId) {
    if (!s.overseas || !s.overseas.leagues[leagueId]) return 0;
    return s.overseas.leagues[leagueId].relation;
  }
  function getOverseasSummary(s) {
    const list = (s.overseas && s.overseas.legion) || [];
    let power = 0, income = 0, commercialValue = 0, fiveCount = 0, starCount = 0;
    list.forEach(function (p) {
      const l = LEAGUE_MAP[p.leagueId]; if (!l) return;
      const w = p.status === '核心' ? 1 : p.status === '主力' ? 0.8 : p.status === '轮换' ? 0.55 : 0.3;
      const lf = 0.6 + l.level / 235;
      power += Math.max(0, p.ovr - 62) * w * lf * 0.09;
      income += l.commercial * 0.0011 * w * (p.ovr / 70);
      commercialValue += l.commercial * w * (p.ovr / 75) * 0.045;
      if (l.region === '欧洲五大' && (l.tier || 1) === 1) fiveCount++;
      if (w >= 0.8 && p.ovr >= 70) starCount++;
    });
    return {
      count: list.length, fiveCount: fiveCount, starCount: starCount, power: round1(clamp(power, 0, 9)),
      income: round2(income), commercialValue: round1(commercialValue),
      avgOvr: list.length ? round1(list.reduce(function (a, p) { return a + p.ovr; }, 0) / list.length) : 0
    };
  }
  function getLegionPower(s) { return getOverseasSummary(s).power; }
  function getNationalPool(s) {
    const dom = (s.players || []).map(function (p) { return Object.assign({}, p, { overseas: false }); });
    const leg = ((s.overseas && s.overseas.legion) || []).map(function (p) {
      const l = LEAGUE_MAP[p.leagueId];
      return {
        id: p.id, name: p.name, pos: p.pos, age: p.age, style: p.style, ovr: p.ovr, potential: p.potential,
        club: (l ? l.name : '海外') + ' · ' + p.clubName, status: '留洋', overseas: true, leagueId: p.leagueId,
        legionStatus: p.status, note: '现效力' + (l ? l.fullName : '海外联赛') + '，当前定位：' + p.status + '；风格：' + styleName(p.style) + '。'
      };
    });
    return dom.concat(leg);
  }
  function getStyleCounts(s, scope) {
    const counts = {}; TACTIC_ORDER.forEach(function (k) { counts[k] = { count: 0, sum: 0, top: 0 }; });
    let pool = [];
    if (scope === 'senior') pool = getNationalPool(s).map(function (p) { return { style: p.style || 'possession', val: p.ovr }; });
    else if (scope === 'legion') pool = ((s.overseas && s.overseas.legion) || []).map(function (p) { return { style: p.style, val: p.potential }; });
    else if (scope === 'youth') pool = ((s.youth && s.youth.players) || []).map(function (p) { return { style: p.style, val: p.potential }; });
    else pool = ((s.youth && s.youth.players) || []).filter(function (p) { return ageToGroup(p.age) === scope; }).map(function (p) { return { style: p.style, val: p.potential }; });
    pool.forEach(function (x) { if (!counts[x.style]) return; counts[x.style].count++; counts[x.style].sum += x.val; if (x.val > counts[x.style].top) counts[x.style].top = x.val; });
    Object.keys(counts).forEach(function (k) { counts[k].avg = counts[k].count ? round1(counts[k].sum / counts[k].count) : 0; });
    return { total: pool.length, counts: counts };
  }
  function getTacticInfo(s, target) {
    const tactics = s.tactics || createEmptyTactics();
    let style = 'possession', coach = null, pool = [];
    if (target === 'senior') {
      style = tactics.senior || 'possession';
      pool = getNationalPool(s).map(function (p) { return { style: p.style || 'possession', weight: Math.max(40, p.ovr) }; });
    } else if (String(target).indexOf('age:') === 0) {
      const g = String(target).slice(4); style = (tactics.age && tactics.age[g]) || 'possession';
      coach = s.youth && s.youth.coaches ? s.youth.coaches[g] : null;
      pool = ((s.youth && s.youth.players) || []).filter(function (p) { return ageToGroup(p.age) === g; }).map(function (p) { return { style: p.style, weight: (p.potential * 0.55 + p.ovr * 0.45) }; });
    } else {
      const map = { u17: { styleKey: 'u17', min: 12, max: 17, coachGroup: 'u17' }, u20: { styleKey: 'u19', min: 15, max: 20, coachGroup: 'u19' }, u23: { styleKey: 'u19', min: 17, max: 23, coachGroup: 'u19' } };
      const m = map[target] || map.u20; style = (tactics.age && tactics.age[m.styleKey]) || 'possession';
      coach = s.youth && s.youth.coaches ? s.youth.coaches[m.coachGroup] : null;
      ((s.youth && s.youth.players) || []).forEach(function (p) { if (p.age >= m.min && p.age <= m.max) pool.push({ style: p.style, weight: p.potential * 0.55 + p.ovr * 0.45 }); });
      ((s.overseas && s.overseas.legion) || []).forEach(function (p) { if (p.age >= m.min && p.age <= m.max) pool.push({ style: p.style, weight: p.potential * 0.55 + p.ovr * 0.45 }); });
      if (target === 'u23') (s.players || []).forEach(function (p) { if (p.age <= 23) pool.push({ style: p.style || 'possession', weight: p.potential * 0.55 + p.ovr * 0.45 }); });
    }
    let total = 0, match = 0;
    pool.forEach(function (p) { total += (p.weight || 1); if (p.style === style) match += (p.weight || 1); });
    const fit = total > 0 ? match / total : 0;
    let bonus, coachMatch = null, mastery = null;
    if (coach) {
      mastery = getCoachMastery(coach, style);
      coachMatch = mastery >= 58 || coach.style === style || coach.secondaryStyle === style;
      const coachTerm = clamp((mastery - 45) / 22, -1.8, 2.0);
      bonus = clamp((fit - 0.2) * 5.5 + coachTerm, -2.5, 6.5);
    } else {
      bonus = clamp((fit - 0.2) * 8 + 0.5, -1.5, 6);
    }
    return { target: target, style: style, styleName: styleName(style), fit: round1(fit * 100), bonus: round1(bonus), coachMatch: coachMatch, coachName: coach ? coach.name : null, coachMastery: mastery, coachStyle: coach ? coach.style : null, poolSize: pool.length };
  }
  function setAgeStyle(s, group, style) {
    if (!AGE_GROUP_MAP[group] || !TACTICS[style]) return { ok: false, reason: '无效的年龄段或战术风格' };
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，青少年梯队事务不在你的职责范围内' };
    if (!s.tactics) s.tactics = createEmptyTactics();
    const old = s.tactics.age[group];
    s.tactics.age[group] = style;
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedAge = true;
    return { ok: true, changed: old !== style, message: AGE_GROUP_MAP[group].name + '主打风格已调整为「' + styleName(style) + '」' };
  }
  function pickDefaultStyle(s, groupKey, coach) {
    const sc = getStyleCounts(s, groupKey);
    let bestStyle = 'possession', bestVal = -1e9;
    TACTIC_ORDER.forEach(function (k) {
      const c = sc.counts[k];
      const share = sc.total > 0 ? c.count / sc.total : 0;
      const mastery = coach ? getCoachMastery(coach, k) : 50;
      const val = share * 20 + (c.avg || 0) * 0.06 + clamp((mastery - 45) / 22, -1.8, 2.0) * 2.2;
      if (val > bestVal) { bestVal = val; bestStyle = k; }
    });
    return bestStyle;
  }
  function applyDefaultAgeTactics(s) {
    if (!s.tactics) s.tactics = createEmptyTactics();
    AGE_GROUPS.forEach(function (g) {
      const coach = s.youth && s.youth.coaches ? s.youth.coaches[g.key] : null;
      s.tactics.age[g.key] = pickDefaultStyle(s, g.key, coach);
    });
  }
  function applyDefaultSeniorTactic(s) {
    if (!s.tactics) s.tactics = createEmptyTactics();
    const sc = getStyleCounts(s, 'senior');
    let bestStyle = 'possession', bestVal = -1;
    TACTIC_ORDER.forEach(function (k) {
      const c = sc.counts[k];
      const val = c.count * (c.avg || 0);
      if (val > bestVal) { bestVal = val; bestStyle = k; }
    });
    s.tactics.senior = bestStyle;
  }
  function setSeniorStyle(s, style) {
    if (!TACTICS[style]) return { ok: false, reason: '无效的战术风格' };
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'national') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，国家队事务由现任主席与技术部负责' };
    if (!s.tactics) s.tactics = createEmptyTactics();
    const old = s.tactics.senior;
    s.tactics.senior = style;
    if (!s.flags) s.flags = {};
    s.flags.tacticsChangedSenior = true;
    return { ok: true, changed: old !== style, message: '国家队主打风格已调整为「' + styleName(style) + '」' };
  }

  function createInitialState(difficulty) {
    const diff = D.DIFFICULTIES[difficulty] || D.DIFFICULTIES.standard;
    const seed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 20260611;
    const s = {
      version: 1, rngState: seed, difficulty: diff.id,
      turn: 0, term: 1, year: 2026, half: 0, ap: 3, maxAp: 3,
      funds: diff.funds, political: diff.political, risk: diff.risk,
      metrics: clone(D.INITIAL_METRICS), factions: clone(diff.factions),
      policies: {}, clubs: createInitialClubs(), players: createInitialPlayers(),
      city: createEmptyCity(),
      league: { season: 2026, history: [], scorers: {} },
      events: { pending: [], scheduled: [], seen: {}, log: [] },
      news: [], newsSeq: 0, watchlist: [],
      national: { results: [], lastResults: [], wcq: createEmptyWcq(), overseasCount: 8 },
      achievements: [], flags: {
        actionUsage: {}, actionsDone: {}, corruptionUsage: {}, wcQualified: {}, asianCupBest: 0, youthWorldCount: 0, womenWorldCupBest: 0, womenAsiaBest: 0,
        wc2030: false, wc2034: false, investigationDue: false, forcedOut: null, reelected: false
      },
      history: [], reports: [], termEvaluations: [], lastEvaluation: null, lastReport: null, gameOver: null,
      createdAt: Date.now()
    };
    s.career = createCareerState(s);
    s.tactics = createEmptyTactics();
    s.overseas = createOverseasState();
    s.domestic = createDomesticState();
    s.youth = createYouthState(s);
    // 各年龄段默认风格：取该年龄段人才储备最厚实的风格，并让主教练专长与之匹配
    applyDefaultAgeTactics(s);
    applyDefaultSeniorTactic(s);
    s.national.overseasCount = getOverseasCount(s);
    s.agents = { history: [], lastReport: null, switches: 0 };
    ensureAgentsState(s);
    s.fans = createFansState(s);
    s.finance = { lastGrant: null };
    ensureCorruptionState(s);
    s.enterprises = createEnterprisesState(s);
    addNews(s, { source: 'official', title: '中国足协完成换届，新任主席提出“青训为本、联赛为基、清廉为底”', summary: '新任主席在就职讲话中承诺：尊重足球规律，重建联赛信用，让更多孩子回到操场。', tone: 'pos', tag: '时政' });
    addNews(s, { source: 'pro', title: '深度｜中国足球的十年之问：为什么我们的孩子不踢球了？', summary: '从体校萎缩到校园足球“有场无赛”，从金元泡沫到俱乐部欠薪——新主席接手的是一套需要重装的系统。', tone: 'neu', tag: '深度' });
    addNews(s, { source: 'self', title: '新主席上任，球迷最关心的还是那三件事：别折腾、别欠薪、别再输给越南', summary: '评论区高赞留言：“我们不指望一夜进世界杯，只希望别再推倒重来。”', tone: 'neu', tag: '热议' });
    s.history.push(makeSnapshot(s, '就任', -1));
    generateEventsForTurn(s);
    return s;
  }

  function makeSnapshot(s, label, turn) {
    return {
      label: label, turn: turn, year: periodInfo(Math.max(0, turn)).year, half: periodInfo(Math.max(0, turn)).half,
      metrics: clone(s.metrics), funds: round1(s.funds), political: round1(s.political), risk: round1(s.risk),
      factions: clone(s.factions), cityPhase: s.city.phase,
      cityQuality: round1(s.city.quality), cityBrand: round1(getEffBrand(s)),
      cityRates: getCityRates(s), fifaRank: getFifaRank(s), asiaRank: getAsiaRank(s)
    };
  }

  /* ============================================================
   * 政策与财政
   * ============================================================ */
  function policyLevel(s, id) { return s.policies[id] || 0; }

  // 政策面板上的“每阶段效果”是投入强度；进入模型时会按指标转化为目标值或折算，
  // 以避免 16 个阶段线性叠加导致数值迅速封顶。
  const AGG_SCALE = {
    youthQuality: 0.35, youthStrength: 0.32, seniorStrength: 0.38, womenStrength: 0.40,
    campusCoverage: 0.85, coachQuality: 0.90
  };

  function aggregatePolicyEffects(s) {
    const total = {};
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      for (let i = 0; i < lvl; i++) {
        const eff = p.levels[i].effects || {};
        Object.keys(eff).forEach(function (k) {
          if (typeof eff[k] === 'number') total[k] = (total[k] || 0) + eff[k] * (AGG_SCALE[k] == null ? 1 : AGG_SCALE[k]);
        });
      }
    });
    return total;
  }

  function getCityRates(s) {
    const c = s.city;
    const brand = getEffBrand(s);
    if (!c.selected || c.phase < 3) return { tourism: 0, jobs: 0, tax: 0, fedShare: 0, brand: brand };
    const def = CITY_MAP[c.cityId], model = MODEL_MAP[c.modelId];
    const p4 = c.phase >= 4 ? 1 : 0;
    const qualityFactor = 0.55 + c.quality / 140;
    const brandFactor = 0.7 + brand / 240;
    const tourism = model.baseTourism * def.tourismMod * c.tourismMult * qualityFactor * brandFactor * (p4 ? 1.15 : 1);
    const jobs = model.baseJobs * def.jobsMod * c.jobsMult * (0.65 + c.quality / 170) * (p4 ? 1.1 : 1);
    const tax = model.baseTax * def.taxMod * c.taxMult * (0.65 + c.quality / 180) * (0.75 + brand / 220) * (p4 ? 1.15 : 1);
    return { tourism: round1(tourism), jobs: round1(jobs), tax: round1(tax), fedShare: round1(tax * 0.075), brand: round1(brand) };
  }

  function getEffBrand(s) { return clamp(s.city.brand + s.city.brandBoost, 0, 100); }

  function getPolicyUpkeep(ld) {
    if (!ld || !ld.upkeep) return 0;
    return Math.round(ld.upkeep * 0.4 * 2) / 2;
  }
  function getPolicyCost(ld) {
    if (!ld || !ld.cost) return 0;
    return Math.max(2, Math.round(ld.cost * 0.7 * 2) / 2);
  }

  const FINANCE_STREAM_DEFS = [
    { key: 'broadcast', name: '联赛转播与版权收入', glyph: '播', color: '#255C8A', soft: '#E7EFF6' },
    { key: 'sponsor', name: '赞助商与商业授权', glyph: '赞', color: '#A8792B', soft: '#F5EEDF' },
    { key: 'enterprise', name: '企业投资与产业合作', glyph: '企', color: '#9C5A1E', soft: '#F6EDE2' },
    { key: 'matchday', name: '比赛日与门票收入', glyph: '票', color: '#1F6B52', soft: '#E7F1EB' },
    { key: 'govGeneral', name: '国家体育总局年度拨款', glyph: '拨', color: '#4B5D57', soft: '#E8EEEB' },
    { key: 'govSpecial', name: '国家财政专项资金', glyph: '专', color: '#0E7490', soft: '#E2F0F4' },
    { key: 'overseas', name: '留洋分成与海外收入', glyph: '洋', color: '#5D478B', soft: '#EEEAF5' },
    { key: 'city', name: '足球城税收反哺', glyph: '城', color: '#714B2A', soft: '#F3EBDD' },
    { key: 'fan', name: '粉丝经济收入', glyph: '粉', color: '#8A3D70', soft: '#F5E7EF' }
  ];
  const POLICY_INCOME_STREAM = {
    tv_rights: 'broadcast', foreign_stars: 'sponsor', key_cities: 'sponsor', industry_sponsor: 'sponsor', enterprise_invest: 'enterprise',
    women_football: 'govSpecial', dual_track: 'govSpecial', youth_league: 'govSpecial'
  };
  const UPKEEP_DEFS = [
    { key: 'admin', name: '行政与运营', glyph: '行', color: '#7B6B52', sub: '足协本部、赛事组织、差旅与日常运营' },
    { key: 'youth', name: '青训与校园足球', glyph: '青', color: '#1F6B52', sub: '校园足球、梯队补贴、青训中心与教练培养' },
    { key: 'league', name: '联赛与俱乐部支持', glyph: '联', color: '#255C8A', sub: '联赛运营、裁判与技术保障、俱乐部扶持' },
    { key: 'national', name: '国家队与技术保障', glyph: '国', color: '#B07A2B', sub: '国家队集训、比赛、医疗、技术与后勤团队' },
    { key: 'governance', name: '治理与审计', glyph: '廉', color: '#9A3B2F', sub: '纪检、财务审计、裁判监督与赛风赛纪' },
    { key: 'economy', name: '足球城与产业扶持', glyph: '城', color: '#5D478B', sub: '足球城建设、重点城市与产业扶持' },
    { key: 'debt', name: '债务与融资成本', glyph: '债', color: '#6B5B4A', sub: '足球城项目债务利息' }
  ];
  function getFinanceBreakdown(s) {
    const m = s.metrics;
    const polInc = { broadcast: 0, sponsor: 0, enterprise: 0, govSpecial: 0 };
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      for (let i = 0; i < lvl; i++) {
        const inc = p.levels[i].income || 0;
        if (inc && POLICY_INCOME_STREAM[p.id]) polInc[POLICY_INCOME_STREAM[p.id]] += inc;
      }
    });
    const ind = getAgentIndustry(s);
    const ovs = s.overseas ? getOverseasSummary(s) : { income: 0, count: 0 };
    const entDetail = getEnterpriseIncomeDetail(s);
    const cityTax = s.city.phase >= 3 ? getCityRates(s).tax * 0.075 : 0;
    const vals = {
      broadcast: 4.6 + m.leagueHealth * 0.04 + m.commercial * 0.02 + m.fanTrust * 0.008 + polInc.broadcast,
      sponsor: 1.4 + m.commercial * 0.035 + m.attendance * 0.3 + ind.vitality * 0.006 + polInc.sponsor,
      enterprise: entDetail.total + polInc.enterprise,
      matchday: m.attendance * 0.85 + m.fanTrust * 0.012,
      govGeneral: 2.2 + (s.factions.bureau || 50) * 0.014 + s.political * 0.008,
      govSpecial: 0.6 + m.youthPop * 0.06 + m.campusCoverage * 0.015 + m.youthQuality * 0.012 + m.womenStrength * 0.006 + polInc.govSpecial,
      overseas: ovs.income || 0,
      city: cityTax,
      fan: s.fans ? getFanEconomy(s) : 0
    };
    const details = {
      broadcast: '中超媒体版权＋中甲/中乙转播分成；联赛健康 ' + Math.round(m.leagueHealth) + '、商业价值 ' + Math.round(m.commercial) + '、转播权政策 ' + policyLevel(s, 'tv_rights') + ' 级',
      sponsor: '国家队主赞助商、联赛冠名与授权商品；商业价值 ' + Math.round(m.commercial) + '、场均上座 ' + m.attendance.toFixed(1) + ' 万、经纪人行业活力 ' + ind.vitality,
      enterprise: '存量企业合作 ' + entDetail.base + ' 亿 ＋ ' + entDetail.activeCount + ' 份长期协议每阶段 ' + entDetail.deals + ' 亿 ＋ 招商政策 ' + round1(polInc.enterprise) + ' 亿；平均投资意愿 ' + Math.round(entDetail.avgWilling) + '、平均关系 ' + Math.round(entDetail.avgRelation),
      matchday: '各级职业联赛主场门票与比赛日消费；场均上座 ' + m.attendance.toFixed(2) + ' 万、球迷信任 ' + Math.round(m.fanTrust),
      govGeneral: '国家体育总局体育事业年度基础拨款；政治资本 ' + Math.round(s.political) + '、体育系统关系 ' + Math.round(s.factions.bureau || 50),
      govSpecial: '青少年足球、校园足球、女足与梯队建设专项资金；青训人口 ' + m.youthPop.toFixed(1) + ' 万、校园覆盖 ' + Math.round(m.campusCoverage) + '、青训质量 ' + Math.round(m.youthQuality) + '、女足实力 ' + Math.round(m.womenStrength),
      overseas: '留洋军团 ' + ovs.count + ' 人带来的转会分成与国际比赛收入',
      city: s.city.phase >= 3 ? '足球城进入运营期后的税收反哺；运营品质 ' + Math.round(s.city.quality) : '足球城尚未进入运营期，暂无税收反哺',
      fan: '球星与球队粉丝热度带来的商业收入；Top5 关注热度越高收入越多'
    };
    const streams = FINANCE_STREAM_DEFS.map(function (def) {
      const amount = round1(vals[def.key] || 0);
      return Object.assign({}, def, { amount: amount, detail: details[def.key] || '' });
    });
    const total = round1(streams.reduce(function (a, x) { return a + x.amount; }, 0));
    streams.forEach(function (x) { x.share = total > 0 ? round1(x.amount / total * 100) : 0; });
    const govTotal = round1(streams.filter(function (x) { return x.key === 'govGeneral' || x.key === 'govSpecial'; }).reduce(function (a, x) { return a + x.amount; }, 0));
    return {
      streams: streams, total: total, polInc: polInc,
      extra: {
        govTotal: govTotal, govShare: total > 0 ? round1(govTotal / total * 100) : 0,
        marketShare: total > 0 ? round1((total - govTotal - (s.overseas ? (ovs.income || 0) : 0)) / total * 100) : 0
      }
    };
  }
  function getUpkeepBreakdown(s) {
    const map = { admin: 3.0, youth: 1.2, league: 1.0, national: 1.3, governance: 0, economy: 0, debt: 0 };
    D.POLICIES.forEach(function (p) {
      const lvl = policyLevel(s, p.id);
      let up = 0;
      for (let i = 0; i < lvl; i++) up += getPolicyUpkeep(p.levels[i]);
      if (up > 0) {
        const k = p.domain === 'youth' ? 'youth' : p.domain === 'league' ? 'league' : p.domain === 'governance' ? 'governance' : p.domain === 'economy' ? 'economy' : p.domain === 'national' ? 'national' : 'admin';
        map[k] += up;
      }
    });
    map.debt += (s.city.debt || 0) * 0.03;
    const items = UPKEEP_DEFS.filter(function (def) { return map[def.key] > 0; }).map(function (def) {
      return { key: def.key, name: def.name, glyph: def.glyph, color: def.color, amount: round1(map[def.key]), sub: def.sub };
    });
    const total = round1(items.reduce(function (a, x) { return a + x.amount; }, 0));
    items.forEach(function (x) { x.share = total > 0 ? round1(x.amount / total * 100) : 0; });
    return { items: items, total: total };
  }
  function getIncome(s) { return getFinanceBreakdown(s).total; }
  function getUpkeep(s) { return getUpkeepBreakdown(s).total; }
  function getNet(s) { return round1(getIncome(s) - getUpkeep(s)); }

  /* ---------- 财政专款申报与腐败警示 ---------- */
  function calcBudgetGrant(s) {
    return clamp(round1(1.0 + s.metrics.youthQuality * 0.025 + s.metrics.campusCoverage * 0.015 + s.metrics.youthPop * 0.06 + s.metrics.womenStrength * 0.006 + s.political * 0.008 + policyLevel(s, 'dual_track') * 0.45 + policyLevel(s, 'campus_football') * 0.45), 1.2, 6.5);
  }
  function runFinanceAction(s, actionId) {
    if (actionId !== 'budget_apply') return '';
    const grant = calcBudgetGrant(s);
    s.funds = round1(s.funds + grant);
    if (!s.finance) s.finance = { lastGrant: null };
    s.finance.lastGrant = { turn: s.turn, amount: grant };
    addNews(s, { source: 'official', title: '财政部与国家体育总局下达青少年足球专项资金 ' + grant + ' 亿元', summary: '专项资金将用于校园足球、精英梯队、女足与基层教练培养，要求足协按季度公开预算执行进度，接受审计与绩效评价。', tone: 'pos', tag: '财政' });
    return '获批财政专项资金 ' + grant + ' 亿元（已计入足协账户）';
  }
  const CORRUPTION_ACTS = [
    {
      id: 'kickback', name: '权钱交易 · 收受赞助回扣', glyph: '贿', color: '#9A3B2F', gain: 2.2, risk: 11,
      effects: { capital: 2, integrity: -2, mediaSelf: -0.5 },
      desc: '在赞助合同里安排一笔“咨询费”，让赞助商把回扣打进你亲属控制的公司。钱来得最快，也最容易在审计里留下痕迹。',
      evidence: '赞助合同中的“咨询费”回流至你亲属控制的公司',
      watchKey: 'corrupt_kickback', watchText: '赞助回扣线索：某赞助商通过第三方咨询公司向你亲属账户支付“顾问费”，金额与合同佣金高度相关。'
    },
    {
      id: 'special_fund', name: '挪用青训专项资金', glyph: '挪', color: '#255C8A', gain: 3.0, risk: 13,
      effects: { youthQuality: -1.5, local: 1, integrity: -2.5, fanTrust: -1 },
      desc: '把国家下达的青训专款通过外包与关联公司层层转包，一部分真正落地，一部分进了私人腰包。你动的是孩子们和基层足球的钱。',
      evidence: '青训专项资金经多层外包转入关联空壳公司，实际用于青训的比例明显不足',
      watchKey: 'corrupt_special', watchText: '青训专款挪用线索：专项拨款经多层外包流向关联企业，部分“训练基地改造”项目查无实据。'
    },
    {
      id: 'referee_deal', name: '权钱交易 · 操纵裁判与赛果', glyph: '哨', color: '#B07A2B', gain: 1.6, risk: 15,
      effects: { leagueHealth: -2.5, integrity: -3, fanTrust: -2, capital: 1.5, mediaSelf: -1 },
      desc: '收受俱乐部好处，在关键场次裁判选派、赛程安排上“打个招呼”。钱不算多，却直接摧毁联赛公信力，也最容易和盘口、赌球链条缠在一起。',
      evidence: '关键场次裁判选派与俱乐部资金往来异常，赛果与盘口异动吻合',
      watchKey: 'corrupt_referee', watchText: '裁判选派异常：关键场次前有俱乐部资金流入关联账户，赛果与盘口异动被自媒体逐帧比对。'
    },
    {
      id: 'sex_trade', name: '权色交易 · 会所宴请与“公关陪伴”', glyph: '色', color: '#8A3D70', gain: 1.2, risk: 12,
      effects: { capital: 2, local: 1.5, integrity: -2.5, mediaSelf: -1.5 },
      desc: '接受商人安排的私人会所宴请、娱乐女明星作陪与“公关陪伴”，在觥筹交错间把项目审批和赞助合同签了。看似只是“人情往来”，实则是权色交易。',
      evidence: '商人买单的私人会所宴请与“公关陪伴”记录，涉及项目审批与赞助合同',
      watchKey: 'corrupt_sex', watchText: '会所与权色交易线索：赞助商买单的私人会所聚会照片流出，席间有娱乐女明星与“公关陪伴”，审批文件与合同随后火速落地。'
    },
    {
      id: 'project_cut', name: '权钱交易 · 工程与采购抽成', glyph: '工', color: '#5D478B', gain: 2.6, risk: 12,
      effects: { capital: 2, local: 1, leagueHealth: -1, integrity: -2 },
      desc: '把足球城、训练基地或赛事采购工程指定给关系企业，按合同金额抽取回扣。工程照建，但每一块砖都埋着证据。',
      evidence: '足球城与训练基地工程被指定给关系企业，合同价明显高于市场价，回扣经材料供应商洗出',
      watchKey: 'corrupt_project', watchText: '工程回扣线索：足球城配套工程与训练基地采购被指“量身定做”，中标企业与你的关系人存在资金往来。',
      reqKind: 'city'
    },
    /* ---------- 赌球与博彩相关（仍归入足协权力寻租，显示在财务与预算页） ---------- */
    {
      id: 'match_fixing', scope: 'finance', name: '赌球假球 · 操纵比赛与盘口', glyph: '球', color: '#9A3B2F', gain: 2.2, risk: 16,
      effects: { leagueHealth: -3, integrity: -3.5, fanTrust: -2.5, capital: 1.5, mediaSelf: -1 },
      desc: '通过中间人联系俱乐部、球员或裁判，在关键场次“做工作”制造比分，指使亲属在境外地下盘口下注获利。钱来得快，但假球与盘口资金链最容易顺藤摸瓜。',
      evidence: '关键场次出现异常比分与盘口异动，赛前有大额资金经境外地下博彩账户下注，与你亲属或关联人存在资金往来',
      watchKey: 'corrupt_match_fixing',
      watchText: '假球赌球线索：关键场次盘口异常波动，赛前境外博彩账户大额下注；资金经多层“跑分”后与你亲属账户产生关联。'
    },
    {
      id: 'betting_take', scope: 'finance', name: '权钱交易 · 博彩集团“信息费”', glyph: '盘', color: '#9A3B2F', gain: 2.0, risk: 15,
      effects: { leagueHealth: -2, integrity: -3, fanTrust: -2, mediaSelf: -1, capital: 1.5 },
      desc: '向境外博彩集团泄露国家队首发、伤停、裁判选派与赛程信息，或为地下盘口“站台”背书，收受所谓的“信息费”“顾问费”，通常通过虚拟货币或境外账户结算。',
      evidence: '国家队首发/伤停与裁判选派信息在赛前提前泄露给境外博彩集团，你亲属的境外钱包收到多笔“信息费”',
      watchKey: 'corrupt_betting_take',
      watchText: '博彩信息费线索：赛前敏感信息提前流出，境外博彩盘口随之异动；虚拟货币钱包与聊天记录显示你亲属按月收取“信息费”。'
    },
    /* ---------- 企业围猎：钱权交易与权色交易 ---------- */
    {
      id: 'enterprise_equity', scope: 'enterprise', name: '权钱交易 · 收受企业干股与期权', glyph: '股', color: '#255C8A', gain: 2.0, risk: 13,
      eligibleSectors: ['tech', 'ecommerce', 'private', 'foreign'], reqRelation: 46,
      effects: { capital: 2, integrity: -2.5, commercial: 0.4, mediaSelf: -0.4 },
      desc: '以“战略顾问”“品牌合作”名义收受科技、电商、民营或外资企业赠送的干股、期权或原始股，由亲属代持，等企业上市、融资或并购后套现。',
      evidence: '{ent}以“战略顾问”名义向你亲属代持的公司赠送干股/期权，约定上市或融资后变现',
      watchKey: 'corrupt_enterprise_equity',
      watchText: '企业干股线索：{ent}通过“战略顾问”协议向你的亲属代持公司授予干股/期权，授予时间与足协审批事项高度重合。',
      entRelationGain: 3, entWillingGain: 2
    },
    {
      id: 'enterprise_land', scope: 'enterprise', name: '权钱交易 · 低价土地与规划调整', glyph: '地', color: '#9C5A1E', gain: 3.0, risk: 15,
      eligibleSectors: ['realestate'], reqRelation: 40, reqCity: true,
      effects: { local: 1, capital: 1.5, integrity: -3, mediaSelf: -0.8, cityAuthenticity: -1.5 },
      desc: '以“足球城配套”“训练基地”名义，把住宅或商业用地低价定向出让给房企，或为其调整规划指标，再通过关联公司、亲属收受“顾问费”“茶水费”。',
      evidence: '{ent}以“足球城配套”名义低价获取住宅/商业用地，随后通过关联公司向你亲属支付“顾问费”',
      watchKey: 'corrupt_enterprise_land',
      watchText: '土地置换线索：{ent}以足球城配套名义低价拿地，规划调整与土地出让时间同足协审批节点高度重合，资金经多层转手进入你亲属账户。',
      entRelationGain: 4, entWillingGain: 3
    },
    {
      id: 'enterprise_procurement', scope: 'enterprise', name: '权钱交易 · 采购围标与设备回扣', glyph: '标', color: '#5D478B', gain: 2.4, risk: 14,
      eligibleSectors: ['tech', 'energy', 'soe', 'private', 'foreign'], reqRelation: 45, reqActivity: 'procurement',
      effects: { capital: 1.8, integrity: -2.5, leagueHealth: -1.2, youthQuality: -0.4, mediaSelf: -0.5 },
      desc: '在智慧场馆、青训设备、草坪灯光或数据系统采购中设置倾向性参数，让关系企业围标中标，再按合同额抽取回扣。',
      evidence: '{ent}在智慧场馆/青训设备采购中围标中标，合同价明显高于市场价，回扣经材料与软件供应商洗出',
      watchKey: 'corrupt_enterprise_procurement',
      watchText: '采购围标线索：{ent}在足协采购项目中“量身定做”参数中标，评审专家与投标企业存在关联，合同金额与回扣资金流向异常。',
      entRelationGain: 3, entWillingGain: 2
    },
    {
      id: 'enterprise_sex', scope: 'enterprise', name: '权色交易 · 企业会所与“公关陪伴”', glyph: '色', color: '#8A3D70', gain: 1.4, risk: 12,
      eligibleSectors: ['ecommerce', 'realestate', 'private', 'energy', 'soe'], reqRelation: 45,
      effects: { capital: 2, local: 0.8, integrity: -2.5, mediaSelf: -1.5, fanTrust: -0.6 },
      desc: '接受企业负责人安排的私人会所宴请、娱乐女明星作陪与“公关陪伴”，在觥筹交错间把赞助合同、赛事资源或审批事项签了；费用以“品牌推广费”“活动执行费”名义冲账。',
      evidence: '{ent}买单的私人会所宴请与“公关陪伴”（含娱乐女明星）记录流出，费用以“品牌推广费”冲账，相关合同与审批随后火速落地',
      watchKey: 'corrupt_enterprise_sex',
      watchText: '会所与权色交易线索：{ent}安排的私人会所聚会照片流出，席间有娱乐女明星与“公关陪伴”，赞助合同与审批文件随后异常加速。',
      entRelationGain: 3, entWillingGain: 3
    },
    /* ---------- 经纪行业寻租（来自经纪人公司） ---------- */
    {
      id: 'agency_bribe', scope: 'agency', name: '权钱交易 · 庇护黑金中介', glyph: '黑', color: '#4B3B36', gain: 1.8, risk: 14,
      eligibleAgencies: ['black', 'jinyuan', 'speed'],
      effects: { capital: 1.5, integrity: -2.2, leagueHealth: -1.5, fanTrust: -1.0, commercial: 0.3 },
      desc: '收受黑金中介或金元、极速经纪公司的“咨询费”，对其无证代理、阴阳合同、诱骗未成年球员留洋与赌球链条睁一只眼闭一只眼，甚至在专项整治前通风报信。',
      evidence: '{agency}通过第三方咨询公司向你亲属支付“顾问费”，你则在经纪人整治前提前通气、压下举报线索',
      watchKey: 'corrupt_agency_bribe',
      watchText: '黑金中介保护伞线索：{agency}在专项整治前收到风声，关键合同与聊天记录被提前删除；其“顾问费”流向与足协内部人员存在关联。'
    },
    {
      id: 'agency_sex', scope: 'agency', name: '权色交易 · 经纪公司的“公关饭局”', glyph: '局', color: '#8A3D70', gain: 1.2, risk: 12,
      eligibleAgencies: ['jinyuan', 'black', 'star'],
      effects: { capital: 1.5, integrity: -2.5, mediaSelf: -1.4, players: -0.4 },
      desc: '接受经纪公司以“商务洽谈”“球员签约庆功”名义安排的私人会所饭局、出境旅游与娱乐女明星作陪，随后在经纪人注册、球员转会或处罚事项上给予照顾。',
      evidence: '{agency}以“商务洽谈”名义安排私人会所、出境旅游与娱乐女明星作陪，费用由经纪公司承担，你随后在经纪人处罚与球员转会事项上给予照顾',
      watchKey: 'corrupt_agency_sex',
      watchText: '经纪公司公关饭局线索：{agency}组织的私人会所与出境游照片流出，席间有娱乐女明星作陪，相关球员转会与处罚结果随后出现异常。'
    },
    {
      id: 'agency_transfer', scope: 'agency', name: '权钱交易 · 转会留洋回扣', glyph: '佣', color: '#A8792B', gain: 2.0, risk: 14,
      eligibleAgencies: ['star', 'returnee', 'speed', 'jinyuan', 'zhongyuan'],
      effects: { capital: 1.8, integrity: -2.2, youthQuality: -0.6, fanTrust: -0.8, commercial: 0.4 },
      desc: '在球员留洋、转会与青训补偿中指定经纪公司，按转会费或佣金比例收取回扣，甚至虚增青训补偿与转会费套取资金。',
      evidence: '{agency}在球员留洋/转会中收取高额佣金，并按约定比例向你指定的关联账户支付回扣，部分青训补偿被虚增套取',
      watchKey: 'corrupt_agency_transfer',
      watchText: '转会回扣线索：{agency}经手的留洋/转会佣金明显高于行业水平，部分资金经境外账户回流；青训补偿金额与实际培养年限不符。'
    },
    /* ---------- 娱乐圈、网红公司、酒吧夜店：权色围猎 ---------- */
    {
      id: 'ent_sex_trade', scope: 'vice', viceSector: 'entertainment', name: '权色交易 · 娱乐圈“饭局与选角”', glyph: '娱', color: '#8A3D70', gain: 1.5, risk: 13,
      effects: { capital: 2, integrity: -2.6, mediaSelf: -1.5, fanTrust: -0.6 },
      desc: '接受影视公司与明星经纪人的“饭局”安排：娱乐女明星、新人演员作陪，换取足协相关赛事、综艺、代言与曝光资源。看似“资源互换”，实则是权色交易与利益输送。',
      evidence: '{vice}以“赛事合作/公益晚会”名义安排娱乐女明星与新人演员参加私人饭局并提供“公关陪伴”，随后拿到足协赛事授权与品牌合作',
      watchKey: 'corrupt_ent_sex',
      watchText: '娱乐圈饭局线索：{vice}组织的私人饭局照片与聊天记录流出，席间有娱乐女明星作陪；你出席后，相关赛事授权与代言合作异常顺利落地。'
    },
    {
      id: 'mcn_sex_trade', scope: 'vice', viceSector: 'mcn', name: '权色交易 · 网红公司“流量与陪伴”', glyph: '播', color: '#B4412B', gain: 1.4, risk: 12,
      effects: { capital: 1.8, integrity: -2.3, mediaSelf: -1.2, fanTrust: -0.8 },
      desc: '接受网红公司（MCN/直播公会）安排的头部网红“商务陪伴”、刷榜控评与直播带货分成；作为交换，在赛事转播、球员商业活动与足协官方账号合作上给予倾斜。',
      evidence: '{vice}安排旗下网红提供“商务陪伴”并组织刷榜控评，足协官方账号与赛事资源向其倾斜，部分带货收益流入你亲属控制的公司',
      watchKey: 'corrupt_mcn_sex',
      watchText: '网红公司围猎线索：{vice}旗下账号异常刷榜控评、抬高出镜率，网红“商务陪伴”与直播带货收益经壳公司流入你亲属账户。'
    },
    {
      id: 'nightclub_sex_trade', scope: 'vice', viceSector: 'nightlife', name: '权色交易 · 夜店老板的“私人招待”', glyph: '夜', color: '#5D478B', gain: 1.3, risk: 12,
      effects: { capital: 1.5, local: 0.8, integrity: -2.2, mediaSelf: -1.4, fanTrust: -0.7 },
      desc: '接受酒吧夜店老板提供的私人包厢、陪酒公关与免单招待，甚至收受夜店干股；作为回报，对其演出审批与球员夜生活风波“打个招呼”。',
      evidence: '{vice}老板长期提供私人包厢、陪酒公关与免单招待，并赠送夜店干股；你则在演出审批与球员夜店风波中为其打招呼、压舆情',
      watchKey: 'corrupt_nightclub_sex',
      watchText: '夜店老板围猎线索：{vice}私人包厢的陪酒与权色交易照片流出，你多次在球员夜店风波后压稿撤热搜，夜店干股分红流入亲属账户。'
    }
  ];
  const CORRUPTION_MAP = {}; CORRUPTION_ACTS.forEach(function (a) { CORRUPTION_MAP[a.id] = a; });
  function ensureCorruptionState(s) {
    if (!s.corruption) s.corruption = { acts: [], score: 0, evidence: [], totalGain: 0, caught: false };
    const c = s.corruption;
    if (!Array.isArray(c.acts)) c.acts = [];
    if (!Array.isArray(c.evidence)) c.evidence = [];
    if (typeof c.score !== 'number') c.score = 0;
    if (typeof c.totalGain !== 'number') c.totalGain = 0;
    if (typeof c.caught !== 'boolean') c.caught = false;
    if (!s.finance) s.finance = { lastGrant: null };
    return c;
  }
  function getCorruptionRisk(s) {
    const c = ensureCorruptionState(s);
    const acts = c.acts.length;
    const recent = c.acts.filter(function (a) { return (s.turn - a.turn) <= 4; }).length;
    let p = 0;
    if (acts > 0) {
      p = Math.max(0, (s.risk - 45) / 130) + c.score * 0.035 + recent * 0.03 + acts * 0.015 + policyLevel(s, 'anti_corruption') * 0.02 + (s.flags.investigationDue ? 0.15 : 0);
    }
    p = clamp(p, 0, 0.9);
    return {
      chance: p, chancePct: Math.round(p * 100), risk: round1(s.risk), score: round1(c.score),
      acts: c.acts, evidence: c.evidence, totalGain: round1(c.totalGain), caught: !!c.caught,
      watchlist: (s.watchlist || []).filter(function (w) { return w.key && w.key.indexOf('corrupt_') === 0; })
    };
  }
  function renderCorruptionText(tpl, ctx) {
    let out = String(tpl || '');
    out = out.replace(/\{ent\}/g, (ctx && ctx.ent && ctx.ent.name) || '某企业');
    out = out.replace(/\{agency\}/g, (ctx && ctx.agency && ctx.agency.name) || '某经纪公司');
    out = out.replace(/\{vice\}/g, (ctx && ctx.vice && ctx.vice.name) || '某公司');
    return out;
  }
  function resolveCorruptionContext(s, def, prev) {
    const scope = def.scope || 'finance';
    if (scope === 'enterprise') {
      const es = ensureEnterprisesState(s);
      const eligible = ENTERPRISES.filter(function (e) { return (def.eligibleSectors || []).indexOf(e.sector) >= 0; });
      const reqRel = def.reqRelation || 0;
      if (def.reqCity && !(s.city.phase > 0 || policyLevel(s, 'key_cities') > 0)) return { ok: false, reason: '需先启动足球城项目或实施「全国足球重点城市」政策，才有土地与规划可操作' };
      if (def.reqActivity === 'procurement' && !(s.city.phase > 0 || policyLevel(s, 'enterprise_invest') >= 1 || (es.deals && es.deals.length > 0))) return { ok: false, reason: '需先实施「体育产业招商与企业投资」政策，或启动足球城/签署企业合作协议，才有采购项目可操作' };
      const pool = eligible.filter(function (e) { const it = es.items[e.id]; return it && it.relation >= reqRel; });
      if (!pool.length) {
        const names = eligible.map(function (e) { return (ENTERPRISE_SECTORS[e.sector] || {}).name || e.sector; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('、');
        return { ok: false, reason: '需先与' + names + '等行业企业建立不低于 ' + reqRel + ' 的关系，才有企业愿意围猎' };
      }
      pool.sort(function (a, b) {
        const ia = es.items[a.id], ib = es.items[b.id];
        const aa = es.deals.some(function (d) { return d.entId === a.id; }) ? 1 : 0;
        const ab = es.deals.some(function (d) { return d.entId === b.id; }) ? 1 : 0;
        if (ab !== aa) return ab - aa;
        if (ib.relation !== ia.relation) return ib.relation - ia.relation;
        return ib.willing - ia.willing;
      });
      const ent = pool[0];
      const sd = ENTERPRISE_SECTORS[ent.sector] || { name: ent.sector };
      return { ok: true, ent: ent, entityId: ent.id, entityName: ent.name, label: ent.name + '（' + (sd.name || ent.sector) + '）', sectorName: sd.name || ent.sector };
    }
    if (scope === 'agency') {
      const ids = def.eligibleAgencies || [];
      let pool = AGENCIES.filter(function (a) { return !ids.length || ids.indexOf(a.id) >= 0; });
      if (!pool.length) pool = AGENCIES.slice();
      const counts = {};
      [[(s.youth && s.youth.players) || []], [s.players || []], [(s.overseas && s.overseas.legion) || []]].forEach(function (arr) {
        arr[0].forEach(function (p) { if (p && p.agentId) counts[p.agentId] = (counts[p.agentId] || 0) + 1; });
      });
      pool.sort(function (a, b) {
        const sa = (counts[a.id] || 0) + a.greed * 0.25 + (a.shady ? 6 : 0) + (def.id === 'agency_sex' && a.entertainment ? 8 : 0) + (def.id === 'agency_transfer' ? a.overseas * 0.05 : 0);
        const sb = (counts[b.id] || 0) + b.greed * 0.25 + (b.shady ? 6 : 0) + (def.id === 'agency_sex' && b.entertainment ? 8 : 0) + (def.id === 'agency_transfer' ? b.overseas * 0.05 : 0);
        return sb - sa;
      });
      const ag = pool[0];
      const agLabel = ag.name.indexOf('（') >= 0 ? ag.name : ag.name + '（' + ag.type + '）';
      return { ok: true, agency: ag, entityId: ag.id, entityName: ag.name, label: agLabel };
    }
    if (scope === 'vice') {
      const sd = VICE_SOURCES[def.viceSector];
      if (!sd || !sd.entities || !sd.entities.length) return { ok: false, reason: '围猎来源缺失' };
      const idx = (((prev || 0) % sd.entities.length) + sd.entities.length) % sd.entities.length;
      const v = sd.entities[idx];
      return { ok: true, vice: v, entityId: v.id, entityName: v.name, label: v.name + '（' + sd.name + '）', sectorName: sd.name };
    }
    return { ok: true };
  }
  function getCorruptionActState(s, actId) {
    const def = CORRUPTION_MAP[actId];
    if (!def) return { ok: false, reason: '未知操作' };
    const c = ensureCorruptionState(s);
    const prev = c.acts.filter(function (a) { return a.kind === actId; }).length;
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    if (s.events.pending && s.events.pending.length) reasons.push('请先处理待办事件');
    if ((s.ap || 0) < 1) reasons.push('行动点不足（需要 1 点行动点）');
    if (s.flags.corruptionUsage && s.flags.corruptionUsage[actId]) reasons.push('本阶段已经伸过一次手了，先避避风头');
    const scope = def.scope || 'finance';
    if (scope === 'finance' && def.reqKind === 'city' && !(s.city.phase > 0 || policyLevel(s, 'key_cities') > 0)) reasons.push('需先启动足球城项目或重点城市政策，才有工程与采购可操作');
    const ctx = resolveCorruptionContext(s, def, prev);
    if (!ctx.ok) reasons.push(ctx.reason);
    return {
      ok: reasons.length === 0, reason: reasons.join('；'), def: def, scope: scope,
      source: ctx.label || '', entityId: ctx.entityId || null, entityName: ctx.entityName || '',
      evidence: renderCorruptionText(def.evidence, ctx), watchText: renderCorruptionText(def.watchText, ctx),
      prev: prev, riskGain: round1(def.risk + prev * 2)
    };
  }
  function commitCorruption(s, actId) {
    ensureCorruptionState(s);
    const def = CORRUPTION_MAP[actId];
    const st = getCorruptionActState(s, actId);
    if (!st.ok) return { ok: false, reason: st.reason };
    const c = s.corruption;
    const riskGain = st.riskGain;
    s.ap = Math.max(0, (s.ap || 0) - 1);
    if (!s.flags.corruptionUsage) s.flags.corruptionUsage = {};
    s.flags.corruptionUsage[actId] = true;
    const tokens = applyRawEffects(s, Object.assign({ funds: def.gain, risk: riskGain }, def.effects || {}));
    const evidence = st.evidence || def.evidence;
    const watchText = st.watchText || def.watchText;
    const watchKey = def.watchKey + (st.entityId ? '_' + st.entityId : '');
    c.acts.push({ turn: s.turn, kind: def.id, name: def.name, gain: def.gain, risk: riskGain, evidence: evidence, source: st.source || '', scope: st.scope });
    c.evidence.push({ turn: s.turn, text: evidence });
    c.score = round1(c.score + 1 + def.risk * 0.05);
    c.totalGain = round1(c.totalGain + def.gain);
    if (def.scope === 'enterprise' && st.entityId && ENTERPRISE_MAP[st.entityId]) {
      const it = s.enterprises && s.enterprises.items ? s.enterprises.items[st.entityId] : null;
      if (it) {
        it.relation = clamp(round1(it.relation + (def.entRelationGain || 3)), 0, 100);
        it.willing = clamp(round1(it.willing + (def.entWillingGain || 2)), 8, 96);
        it.lastCorruptTurn = s.turn;
      }
    }
    upsertWatch(s, { key: watchKey, text: watchText, severity: 'high' });
    clampAll(s);
    const riskInfo = getCorruptionRisk(s);
    const sourceTxt = st.source ? '（围猎来源：' + st.source + '）' : '';
    return {
      ok: true, tone: 'neg', def: def, tokens: tokens, source: st.source || '', evidence: evidence,
      message: '你伸出了不该伸的手' + sourceTxt + '：隐秘收益 +' + def.gain + ' 亿，廉政风险 +' + riskGain + '；被调查概率约 ' + riskInfo.chancePct + '%/阶段。证据已经留下。',
      warning: '这是违法违纪行为：一旦被查实，违纪所得将被追缴，政治生命终结，改革成果蒙尘。'
    };
  }
  function triggerCorruptionEnding(s) {
    const c = ensureCorruptionState(s); c.caught = true;
    const confiscated = round1(c.totalGain * 1.6);
    s.funds = round1(Math.max(0, s.funds - confiscated));
    s.political = 0; s.risk = 100;
    s.metrics.integrity = clamp(s.metrics.integrity - 15, 0, 100);
    s.factions.bureau = clamp((s.factions.bureau || 50) - 25, 0, 100);
    s.factions.media = clamp((s.factions.media || 50) - 20, 0, 100);
    s.factions.local = clamp((s.factions.local || 50) - 15, 0, 100);
    const kinds = c.acts.map(function (a) { return a.kind; });
    const hasFund = kinds.indexOf('special_fund') >= 0;
    const hasEnterprise = kinds.some(function (k) { return k.indexOf('enterprise_') === 0; });
    const hasAgency = kinds.some(function (k) { return k.indexOf('agency_') === 0; });
    const hasGamble = ['referee_deal', 'match_fixing', 'betting_take'].some(function (k) { return kinds.indexOf(k) >= 0; });
    const hasSex = ['sex_trade', 'enterprise_sex', 'agency_sex', 'ent_sex_trade', 'mcn_sex_trade', 'nightclub_sex_trade'].some(function (k) { return kinds.indexOf(k) >= 0; });
    let detail = '收受贿赂、权钱交易';
    if (hasFund) detail += '、挪用青训专项资金';
    if (hasEnterprise) detail += '、收受企业干股与土地/采购寻租';
    if (hasAgency) detail += '、收受经纪公司利益';
    if (hasSex) detail += '、权色交易';
    if (hasGamble) detail += '、操纵比赛与赌球博彩';
    const reason = '纪检监察机关通报：你涉嫌严重违纪违法，经查存在' + detail + '等问题，已被开除党籍和公职，并移送检察机关依法审查起诉。违纪违法所得被全部追缴，你主导的改革成果也被蒙上阴影。';
    addNews(s, { source: 'official', title: '足协主席涉嫌严重违纪违法被立案审查调查', summary: reason + ' 纪检监察机关强调：足球领域腐败、赌球与权色交易破坏公平竞赛与青训根基，必须一查到底、绝不姑息。', tone: 'neg', tag: '监督' });
    const go = forceGameOver(s, reason);
    const ev = go.evaluation;
    ev.total = Math.min(ev.total, 12); ev.grade = 'E'; ev.eligible = false;
    ev.legacy = { title: '贪腐落马 · 警示结局', desc: '权力是人民赋予的，却被你当成了寻租工具。无论此前有多少改革成绩，贪腐、权钱与权色交易都让一切蒙尘——这是给后来者最沉重的警示。' };
    ev.reasons = [reason].concat(ev.reasons || []);
    s.gameOver.evaluation = ev; s.lastEvaluation = ev;
    if (s.termEvaluations && s.termEvaluations.length) s.termEvaluations[s.termEvaluations.length - 1] = ev;
    go.corruptionEnding = {
      acts: c.acts.map(function (a) { return { name: a.name, gain: a.gain, risk: a.risk, turn: a.turn, evidence: a.evidence }; }),
      score: c.score, totalGain: c.totalGain, confiscated: confiscated, evidence: c.evidence.slice(),
      warning: '贪腐、权钱交易、权色交易没有赢家：伸出去的手，迟早要被抓住。'
    };
    go.reason = reason;
    return go;
  }
  function checkCorruptionAtEndTurn(s) {
    const c = ensureCorruptionState(s);
    if (!c.acts.length || c.caught) return null;
    const info = getCorruptionRisk(s);
    if (chance(s, info.chance)) return triggerCorruptionEnding(s);
    if (info.chance >= 0.2) s.metrics.mediaSelf = clamp(s.metrics.mediaSelf - 0.5, 0, 100);
    return null;
  }

  /* ============================================================
   * 企业投资与产业招商
   * ============================================================ */
  function createEnterpriseItem(s, def) {
    const fit = enterpriseSectorFit(s, def);
    const pol = policyLevel(s, 'enterprise_invest');
    return {
      id: def.id, relation: def.relation,
      willing: clamp(round1(def.willingBase + fit * 0.55 + pol * 3), 12, 94),
      lastTurn: -99, lastKind: null, totalInvested: 0, signedCount: 0, completed: 0
    };
  }
  function createEnterprisesState(s) {
    const st = { items: {}, deals: [], history: [], stats: { totalInvested: 0, totalDeals: 0, expired: 0, exited: 0, lastTurn: 0 }, lastReport: null };
    ENTERPRISES.forEach(function (def) { st.items[def.id] = createEnterpriseItem(s, def); });
    return st;
  }
  function ensureEnterprisesState(s) {
    if (!s.enterprises) s.enterprises = createEnterprisesState(s);
    const st = s.enterprises;
    if (!st.items) st.items = {};
    if (!Array.isArray(st.deals)) st.deals = [];
    if (!Array.isArray(st.history)) st.history = [];
    if (!st.stats) st.stats = { totalInvested: 0, totalDeals: 0, expired: 0, exited: 0, lastTurn: 0 };
    ['totalInvested', 'totalDeals', 'expired', 'exited', 'lastTurn'].forEach(function (k) { if (typeof st.stats[k] !== 'number') st.stats[k] = 0; });
    ENTERPRISES.forEach(function (def) {
      if (!st.items[def.id]) st.items[def.id] = createEnterpriseItem(s, def);
      const it = st.items[def.id];
      if (typeof it.relation !== 'number') it.relation = def.relation;
      if (typeof it.willing !== 'number') it.willing = clamp(round1(def.willingBase + enterpriseSectorFit(s, def) * 0.55 + policyLevel(s, 'enterprise_invest') * 3), 12, 94);
      if (typeof it.totalInvested !== 'number') it.totalInvested = 0;
      if (typeof it.signedCount !== 'number') it.signedCount = 0;
      if (typeof it.completed !== 'number') it.completed = 0;
      if (it.lastTurn == null) it.lastTurn = -99;
    });
    st.deals = st.deals.filter(function (d) { return ENTERPRISE_MAP[d.entId] && ENTERPRISE_DEAL_MAP[d.kind]; });
    return st;
  }

  function enterpriseSectorFit(s, def) {
    const m = s.metrics, f = s.factions || {};
    const pol = policyLevel(s, 'enterprise_invest');
    let v = 0;
    if (def.sector === 'realestate') {
      v = (m.commercial - 45) * 0.18 + (s.city.phase >= 1 ? 7 : -5) + (m.leagueHealth - 45) * 0.12 + policyLevel(s, 'key_cities') * 2.2 + ((f.local || 50) - 50) * 0.12 + pol * 1.2;
    } else if (def.sector === 'ecommerce') {
      v = (m.commercial - 42) * 0.28 + (m.fanTrust - 45) * 0.2 + (m.mediaSelf - 45) * 0.12 + policyLevel(s, 'tv_rights') * 1.6 + policyLevel(s, 'industry_sponsor') * 1.4 + pol * 1.0;
    } else if (def.sector === 'tech') {
      v = (m.youthQuality - 40) * 0.18 + (m.coachQuality - 38) * 0.14 + (m.commercial - 42) * 0.15 + (m.leagueHealth - 45) * 0.08 + policyLevel(s, 'youth_league') * 1.2 + policyLevel(s, 'coach_pipeline') * 1.2 + policyLevel(s, 'technical_style') * 1.0 + pol * 1.0;
    } else if (def.sector === 'energy') {
      v = (s.political - 50) * 0.22 + ((f.bureau || 50) - 50) * 0.18 + ((f.local || 50) - 50) * 0.18 + (getEffBrand(s) - 50) * 0.08 + policyLevel(s, 'key_cities') * 1.8 + pol * 1.5 - Math.max(0, s.risk - 55) * 0.15;
    } else if (def.sector === 'soe') {
      v = (s.political - 50) * 0.2 + ((f.bureau || 50) - 50) * 0.16 + (m.balance - 45) * 0.12 + (m.integrity - 47) * 0.1 + policyLevel(s, 'key_cities') * 1.6 + policyLevel(s, 'industry_sponsor') * 1.0 + pol * 1.8;
    } else if (def.sector === 'foreign') {
      v = (m.integrity - 47) * 0.32 + (m.commercial - 42) * 0.2 + (m.mediaSelf - 45) * 0.1 + (48 - Math.min(100, Math.max(0, s.risk))) * 0.14 + ((f.media || 50) - 50) * 0.06 + pol * 1.2 - (s.flags && s.flags.investigationDue ? 10 : 0) - (s.corruption && s.corruption.acts && s.corruption.acts.length ? 4 : 0);
    } else if (def.sector === 'private') {
      v = (m.leagueHealth - 45) * 0.26 + (m.fanTrust - 45) * 0.16 + ((f.capital || 50) - 50) * 0.14 + (m.commercial - 42) * 0.16 + policyLevel(s, 'industry_sponsor') * 1.2 + pol * 0.8;
    }
    return round1(v);
  }
  function enterpriseTargetWilling(s, def, relation) {
    const fit = enterpriseSectorFit(s, def);
    const pol = policyLevel(s, 'enterprise_invest');
    const ad = (s.flags && s.flags.actionsDone) || {};
    const roadshow = Math.min(3, ad.investor_roadshow || 0);
    const service = Math.min(3, ad.enterprise_service || 0);
    const active = !!(s.enterprises && Array.isArray(s.enterprises.deals) && s.enterprises.deals.some(function (d) { return d.entId === def.id; }));
    let v = def.willingBase + fit * 0.55 + (relation - def.relation) * 0.22 + pol * 3 + roadshow * 1.5 + service * 1.2 - (active ? 8 : 0);
    if (def.sector === 'foreign' && (s.metrics.integrity < 40 || s.risk > 65)) v -= 12;
    return clamp(round1(v), 8, 96);
  }

  function scaleEffectMap(obj, k) {
    const out = {};
    Object.keys(obj || {}).forEach(function (key) { out[key] = Math.round(obj[key] * k * 100) / 100; });
    return out;
  }
  function mergeEffectMap(a, b) {
    const out = {};
    [a, b].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { out[k] = (out[k] || 0) + o[k]; }); });
    return out;
  }
  function buildEnterpriseDealEffects(def, kind, total, size) {
    const sector = def.sector;
    let imm = {}, ong = {};
    if (kind === 'sponsor') {
      imm = { commercial: 1.0, mediaSelf: 1.0, mediaOfficial: 0.5, fanTrust: 0.6, capital: 1.2 };
      ong = { commercial: 0.22, mediaSelf: 0.12, fanTrust: 0.08 };
      if (sector === 'ecommerce') { imm = mergeEffectMap(imm, { commercial: 0.4, fanTrust: 0.4 }); ong = mergeEffectMap(ong, { commercial: 0.05 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { mediaOfficial: 0.4 }); ong = mergeEffectMap(ong, { mediaOfficial: 0.04 }); }
      else if (sector === 'foreign') { imm = mergeEffectMap(imm, { mediaSelf: 0.3 }); ong = mergeEffectMap(ong, { mediaSelf: 0.04 }); }
      else if (sector === 'tech') { imm = mergeEffectMap(imm, { commercial: 0.2, mediaOfficial: 0.2 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { capital: 0.2, political: 0.2 }); }
      else if (sector === 'private') { imm = mergeEffectMap(imm, { fanTrust: 0.3 }); }
      else if (sector === 'realestate') { imm = mergeEffectMap(imm, { local: 0.4, commercial: 0.2 }); }
    } else if (kind === 'club') {
      imm = { leagueHealth: 1.4, commercial: 0.8, fanTrust: 0.6, capital: 1.8, players: 0.8 };
      ong = { leagueHealth: 0.3, commercial: 0.12 };
      if (sector === 'foreign') { imm = mergeEffectMap(imm, { mediaSelf: 0.4, commercial: 0.3 }); ong = mergeEffectMap(ong, { commercial: 0.04 }); }
      else if (sector === 'realestate') { imm = mergeEffectMap(imm, { local: 0.6, risk: 0.8 }); ong = mergeEffectMap(ong, { leagueHealth: 0.04 }); }
      else if (sector === 'private') { imm = mergeEffectMap(imm, { fanTrust: 0.4, players: 0.4, risk: 0.3 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { political: 0.3, local: 0.4 }); }
      else if (sector === 'ecommerce' || sector === 'tech') { imm = mergeEffectMap(imm, { commercial: 0.2 }); }
    } else if (kind === 'youth') {
      imm = { youthQuality: 0.7, youthPop: 0.25, campusCoverage: 0.9, coachQuality: 0.5, edu: 1.2, grassroots: 1.2, balance: 0.4 };
      ong = { youthQuality: 0.2, youthPop: 0.05, campusCoverage: 0.2, coachQuality: 0.12 };
      if (sector === 'tech') { imm = mergeEffectMap(imm, { coachQuality: 0.4, youthQuality: 0.2 }); ong = mergeEffectMap(ong, { coachQuality: 0.05 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { campusCoverage: 0.4, balance: 0.3 }); ong = mergeEffectMap(ong, { campusCoverage: 0.06 }); }
      else if (sector === 'ecommerce') { imm = mergeEffectMap(imm, { fanTrust: 0.3, mediaSelf: 0.3 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { youthPop: 0.1 }); }
      else if (sector === 'foreign') { imm = mergeEffectMap(imm, { coachQuality: 0.3, mediaSelf: 0.2 }); }
      else if (sector === 'private') { imm = mergeEffectMap(imm, { youthPop: 0.15 }); }
    } else if (kind === 'city') {
      const debtCut = round1(Math.min(12, total * 0.18));
      imm = { cityBrand: 2.5, cityQuality: 1.8, cityTourismMult: 0.03, cityJobsMult: 0.03, cityTaxMult: 0.03, local: 2.2, capital: 1.2, mediaSelf: 0.5, commercial: 0.4, cityDebt: -debtCut };
      ong = { cityBrand: 0.3, cityQuality: 0.15, local: 0.15 };
      if (sector === 'realestate') { imm = mergeEffectMap(imm, { cityAuthenticity: -1.5, risk: 1.0 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { mediaOfficial: 0.4 }); ong = mergeEffectMap(ong, { cityBrand: 0.05 }); }
      else if (sector === 'soe') { imm = mergeEffectMap(imm, { local: 0.5, mediaOfficial: 0.3 }); }
      else if (sector === 'foreign') { imm = mergeEffectMap(imm, { cityTourismMult: 0.01, mediaSelf: 0.3 }); }
      else if (sector === 'tech') { imm = mergeEffectMap(imm, { cityQuality: 0.3, mediaSelf: 0.2 }); }
    } else if (kind === 'overseas') {
      imm = { commercial: 0.9, mediaSelf: 1.0, youthQuality: 0.25, coachQuality: 0.3, fanTrust: 0.4, capital: 1.0, mediaOfficial: 0.3 };
      ong = { commercial: 0.1, mediaSelf: 0.08, youthQuality: 0.05 };
      if (sector === 'foreign') { imm = mergeEffectMap(imm, { commercial: 0.4, mediaSelf: 0.2 }); }
      else if (sector === 'tech') { imm = mergeEffectMap(imm, { coachQuality: 0.3 }); }
      else if (sector === 'ecommerce') { imm = mergeEffectMap(imm, { fanTrust: 0.3, commercial: 0.3 }); }
      else if (sector === 'energy') { imm = mergeEffectMap(imm, { mediaOfficial: 0.3 }); }
    }
    return { immediate: scaleEffectMap(imm, size), ongoing: scaleEffectMap(ong, size) };
  }
  function buildEnterpriseDealPreview(s, def, dt, item) {
    const prefer = (def.prefer && def.prefer[dt.id]) || 1;
    const pol = policyLevel(s, 'enterprise_invest');
    const raw = dt.base * def.scale * prefer * (0.72 + item.willing / 100 * 0.62) * (0.86 + item.relation / 100 * 0.3) * (1 + pol * 0.06);
    const total = round1(clamp(raw, dt.base * 0.45, dt.base * 2.6));
    const signing = round1(total * 0.3);
    const perStage = round1(total * 0.7 / dt.stages);
    const size = clamp(total / dt.base, 0.5, 2.8);
    const eff = buildEnterpriseDealEffects(def, dt.id, total, size);
    return {
      entId: def.id, kind: dt.id, kindName: dt.name, stages: dt.stages, total: total, signing: signing, perStage: perStage,
      scale: round1(size), immediate: eff.immediate, ongoing: eff.ongoing, demand: def.demand, riskNote: def.riskNote, prefer: prefer,
      reqWilling: dt.reqWilling, willing: item.willing, relation: item.relation
    };
  }
  function getEnterpriseDealState(s, entId, kind) {
    const def = ENTERPRISE_MAP[entId], dt = ENTERPRISE_DEAL_MAP[kind];
    if (!def || !dt) return { ok: false, reason: '未知企业或合作方式' };
    const es = ensureEnterprisesState(s), item = es.items[entId];
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'economy') reasons.push('你现在的职务是「' + dep.role + '」，产业招商与企业投资由产业与足球城办公室分管');
    if (s.events.pending && s.events.pending.length) reasons.push('请先处理待办事件');
    const active = es.deals.filter(function (d) { return d.entId === entId; })[0];
    if (active) reasons.push('该企业已有在执行中的合作协议（' + (ENTERPRISE_DEAL_MAP[active.kind] ? ENTERPRISE_DEAL_MAP[active.kind].short : active.kind) + '，剩余 ' + active.remaining + ' 阶段）');
    if ((s.ap || 0) < 1) reasons.push('行动点不足（需要 1 点）');
    if (item.willing < dt.reqWilling) reasons.push('企业投资意愿不足（需 ' + dt.reqWilling + '，当前 ' + Math.round(item.willing) + '）');
    if (kind === 'city' && !(s.city.phase > 0 || policyLevel(s, 'key_cities') > 0)) reasons.push('需先启动足球城项目，或实施「全国足球重点城市」政策');
    if (kind === 'overseas' && !(policyLevel(s, 'study_abroad') >= 1 || policyLevel(s, 'foreign_stars') >= 1 || policyLevel(s, 'enterprise_invest') >= 2)) reasons.push('需先实施「留洋与海外青训」或「外援与球星战略」，或「体育产业招商与企业投资」达到 Lv.2');
    const preview = buildEnterpriseDealPreview(s, def, dt, item);
    return { ok: reasons.length === 0, reason: reasons.join('；'), preview: preview, willing: round1(item.willing), relation: round1(item.relation), activeDeal: active || null };
  }
  function signEnterpriseDeal(s, entId, kind) {
    const def = ENTERPRISE_MAP[entId], dt = ENTERPRISE_DEAL_MAP[kind];
    const st = getEnterpriseDealState(s, entId, kind);
    if (!st.ok) return { ok: false, reason: st.reason };
    const es = ensureEnterprisesState(s), item = es.items[entId], pv = st.preview;
    s.ap -= 1;
    const tokens = applyRawEffects(s, Object.assign({}, pv.immediate, { funds: pv.signing }));
    if (kind === 'club') {
      const boost = round1(1.6 * pv.scale);
      getAllProClubs(s).forEach(function (c) { c.health = clamp(round1((c.health || 60) + boost), 0, 100); });
    }
    if (kind === 'overseas' && s.overseas && s.overseas.leagues) {
      const boost = round1((def.sector === 'foreign' ? 0.9 : 0.45) * pv.scale);
      Object.keys(s.overseas.leagues).forEach(function (k) { s.overseas.leagues[k].relation = clamp(round1(s.overseas.leagues[k].relation + boost), 0, 100); });
    }
    const sectorDef = ENTERPRISE_SECTORS[def.sector] || { name: def.sector };
    const deal = {
      id: 'ed' + s.turn + '_' + entId + '_' + kind + '_' + (es.stats.totalDeals + 1),
      entId: entId, entName: def.name, sector: def.sector, sectorName: sectorDef.name,
      kind: kind, kindName: dt.name, startTurn: s.turn, stages: dt.stages, remaining: dt.stages,
      total: pv.total, signing: pv.signing, perStage: pv.perStage, ongoing: pv.ongoing, signedTurn: s.turn
    };
    es.deals.push(deal);
    es.stats.totalInvested = round1((es.stats.totalInvested || 0) + pv.total);
    es.stats.totalDeals = (es.stats.totalDeals || 0) + 1;
    item.totalInvested = round1((item.totalInvested || 0) + pv.total);
    item.signedCount = (item.signedCount || 0) + 1;
    item.lastTurn = s.turn; item.lastKind = kind;
    item.relation = clamp(round1(item.relation + (def.sector === 'soe' ? 4 : 5)), 0, 100);
    item.willing = clamp(round1(item.willing - 4), 8, 96);
    es.history.unshift({ turn: s.turn, entId: entId, entName: def.name, sector: def.sector, sectorName: sectorDef.name, kind: kind, kindName: dt.name, total: pv.total, signing: pv.signing, perStage: pv.perStage, text: def.name + '与足协签署「' + dt.name + '」协议，合作总额 ' + pv.total + ' 亿元', tone: 'pos', type: 'sign' });
    if (es.history.length > 30) es.history.length = 30;
    addNews(s, { source: (kind === 'youth' || kind === 'overseas') ? 'official' : 'pro', title: def.name + '签约「' + dt.name + '」：合作总额 ' + pv.total + ' 亿元', summary: def.name + '（' + sectorDef.name + ' · ' + def.scaleLabel + '）与足协达成合作，首期到账 ' + pv.signing + ' 亿元，合同期 ' + dt.stages + ' 个阶段，每阶段计入足协收入 ' + pv.perStage + ' 亿元。企业关注：' + def.demand + '。', tone: 'pos', tag: '企业投资' });
    clampAll(s);
    const newAch = checkAchievements(s);
    return {
      ok: true, deal: deal, tokens: tokens, newAchievements: newAch,
      message: def.name + '签约「' + dt.name + '」：合作总额 ' + pv.total + ' 亿元，首期到账 ' + pv.signing + ' 亿元，每阶段收入 +' + pv.perStage + ' 亿元（共 ' + dt.stages + ' 阶段）'
    };
  }
  function getEnterpriseIncomeDetail(s) {
    const es = ensureEnterprisesState(s);
    const deals = round1(es.deals.reduce(function (a, d) { return a + (d.perStage || 0); }, 0));
    let relSum = 0, willSum = 0, n = 0;
    ENTERPRISES.forEach(function (def) {
      const it = es.items[def.id]; if (!it) return;
      relSum += it.relation; willSum += it.willing; n++;
    });
    return {
      base: ENTERPRISE_BASE_INCOME, deals: deals, total: round1(ENTERPRISE_BASE_INCOME + deals),
      activeCount: es.deals.length, avgRelation: n ? round1(relSum / n) : 0, avgWilling: n ? round1(willSum / n) : 0
    };
  }
  function getEnterpriseIncome(s) { return getEnterpriseIncomeDetail(s).total; }

  function runEnterpriseAction(s, actionId) {
    const es = ensureEnterprisesState(s);
    let msg = '';
    if (actionId === 'investor_roadshow') {
      ENTERPRISES.forEach(function (def) {
        const it = es.items[def.id]; if (!it) return;
        it.relation = clamp(round1(it.relation + 3), 0, 100);
        it.willing = clamp(round1(it.willing + 5), 8, 96);
      });
      addNews(s, { source: 'official', title: '足协举办体育产业招商大会：房地产、电商、科技、能源、国企、外资与民企同台', summary: '大会发布足球招商项目库与投资清单，涵盖联赛赞助、俱乐部股权、青训共建、足球城与海外合作。多家企业表达初步意向，但强调“规则要稳、账目要清”。', tone: 'pos', tag: '企业投资' });
      es.history.unshift({ turn: s.turn, type: 'action', text: '举办体育产业招商大会：各行业企业关系 +3、投资意愿 +5', tone: 'pos' });
      msg = '招商大会释放积极信号：各行业企业关系 +3、投资意愿 +5';
    } else if (actionId === 'enterprise_service') {
      ENTERPRISES.forEach(function (def) {
        const it = es.items[def.id]; if (!it) return;
        const gain = it.relation < 50 ? 7 : 4;
        it.relation = clamp(round1(it.relation + gain), 0, 100);
        it.willing = clamp(round1(it.willing + (gain >= 7 ? 4 : 2)), 8, 96);
      });
      addNews(s, { source: 'pro', title: '足协走访重点企业：现场协调注册、场地与青训补偿问题', summary: '恳谈会回应了企业在税务、赛事审批与舆情应对上的具体诉求，多家原本观望的企业表示愿意继续评估合作。', tone: 'neu', tag: '企业投资' });
      es.history.unshift({ turn: s.turn, type: 'action', text: '走访服务重点企业：关系偏冷企业 +7，其余 +4，投资意愿同步回升', tone: 'neu' });
      msg = '重点企业恳谈完成：关系偏冷企业 +7，其余 +4，投资意愿同步回升';
    }
    if (es.history.length > 30) es.history.length = 30;
    return msg;
  }

  function updateEnterprisesAtEndTurn(s) {
    const es = ensureEnterprisesState(s);
    const info = { active: es.deals.length, expired: [], risks: [] };
    function pushHistory(rec) { es.history.unshift(rec); if (es.history.length > 30) es.history.length = 30; }
    // 1) 履行中的协议：持续效果 + 剩余阶段递减 + 到期
    const remain = [];
    es.deals.slice().forEach(function (d) {
      if (d.ongoing) applyRawEffects(s, d.ongoing);
      d.remaining -= 1;
      if (d.remaining <= 0) {
        const item = es.items[d.entId];
        if (item) item.completed = (item.completed || 0) + 1;
        es.stats.expired = (es.stats.expired || 0) + 1;
        const text = d.entName + '的「' + d.kindName + '」协议到期（合同总额 ' + d.total + ' 亿元），是否续约取决于关系与投资意愿';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neu', type: 'expire' });
        addNews(s, { source: 'pro', title: d.entName + '「' + d.kindName + '」协议到期，续约待谈', summary: text + '。', tone: 'neu', tag: '企业投资' });
        info.expired.push({ entId: d.entId, entName: d.entName, kindName: d.kindName, total: d.total });
      } else remain.push(d);
    });
    es.deals = remain;
    function dropDeal(id) { es.deals = es.deals.filter(function (x) { return x.id !== id; }); }
    // 2) 行业风险：民企/房企在联赛低迷时中断俱乐部注资
    es.deals.slice().forEach(function (d) {
      if (d.kind === 'club' && (d.sector === 'private' || d.sector === 'realestate') && s.metrics.leagueHealth < 42 && chance(s, 0.22)) {
        dropDeal(d.id);
        es.stats.exited = (es.stats.exited || 0) + 1;
        const item = es.items[d.entId]; if (item) item.relation = clamp(round1(item.relation - 6), 0, 100);
        applyRawEffects(s, { leagueHealth: -1.2, fanTrust: -0.8, commercial: -0.4, mediaSelf: -0.8, players: -0.6 });
        const text = '俱乐部注资中断：' + d.entName + '因联赛环境低迷与自身资金压力，暂停「' + d.kindName + '」协议';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neg', type: 'exit' });
        addNews(s, { source: 'pro', title: d.entName + '暂停俱乐部注资：联赛环境与资金链承压', summary: '企业方面表示将重新评估投入节奏。俱乐部欠薪与退出风险再次升温，球迷在基地门口拉起横幅。', tone: 'neg', tag: '企业投资' });
        info.risks.push({ type: 'club_exit', text: text, tone: 'neg' });
      }
    });
    // 3) 行业风险：房企参与足球城引发“以地换建”质疑
    es.deals.slice().forEach(function (d) {
      if (d.kind === 'city' && d.sector === 'realestate' && (s.metrics.integrity < 48 || s.risk > 50) && chance(s, 0.2)) {
        applyRawEffects(s, { mediaSelf: -1.4, fanTrust: -0.9, integrity: -0.6, cityAuthenticity: -1.2 });
        const text = '地产商借足球城圈地？' + d.entName + '的「' + d.kindName + '」被自媒体质疑“球场只占一个小角”，城市真实性与足协公信力受损';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neg', type: 'land' });
        addNews(s, { source: 'self', title: '地产商借足球城圈地？' + d.entName + '项目规划图被扒', summary: '网友对比规划图发现，足球场只占配套用地一小角，大片区域是住宅与商业。足协被追问：招商引资本没错，但规则和边界在哪里？', tone: 'neg', tag: '企业投资' });
        info.risks.push({ type: 'land', text: text, tone: 'neg' });
      }
    });
    // 4) 行业风险：外资在清廉偏低或风险偏高时暂停履约并撤资
    es.deals.slice().forEach(function (d) {
      if (d.sector === 'foreign' && (s.metrics.integrity < 40 || s.risk > 65) && chance(s, 0.35)) {
        dropDeal(d.id);
        es.stats.exited = (es.stats.exited || 0) + 1;
        const item = es.items[d.entId]; if (item) item.relation = clamp(round1(item.relation - 8), 0, 100);
        applyRawEffects(s, { commercial: -0.8, mediaSelf: -1.0, fanTrust: -0.5, capital: -1.2 });
        const text = '外资撤资：' + d.entName + '在最新尽调后暂停「' + d.kindName + '」协议，撤回后续投入';
        pushHistory({ turn: s.turn, entId: d.entId, entName: d.entName, sector: d.sector, sectorName: d.sectorName, kind: d.kind, kindName: d.kindName, total: d.total, text: text, tone: 'neg', type: 'exit' });
        addNews(s, { source: 'pro', title: d.entName + '暂停合作：合规与舆情风险超出预期', summary: '外资合作方表示，国内足球领域的清廉与舆情风险难以评估，决定暂停履约并撤回后续投入。国际转播与海外渠道合作随之冻结。', tone: 'neg', tag: '企业投资' });
        info.risks.push({ type: 'foreign_exit', text: text, tone: 'neg' });
      }
    });
    // 5) 企业关系与投资意愿向目标值收敛
    ENTERPRISES.forEach(function (def) {
      const item = es.items[def.id]; if (!item) return;
      const fit = enterpriseSectorFit(s, def);
      const relTarget = clamp(round1(def.relation + fit * 0.55 + policyLevel(s, 'enterprise_invest') * 2), 15, 92);
      item.relation = clamp(round1(item.relation + (relTarget - item.relation) * 0.08), 0, 100);
      const wTarget = enterpriseTargetWilling(s, def, item.relation);
      const speed = item.willing < wTarget ? 0.32 : 0.22;
      item.willing = clamp(round1(item.willing + (wTarget - item.willing) * speed), 8, 96);
    });
    es.stats.lastTurn = s.turn;
    es.lastReport = { turn: s.turn, active: es.deals.length, expired: info.expired.length, risks: info.risks.length };
    info.active = es.deals.length;
    return info;
  }

  function getEnterprisesOverview(s) {
    const es = ensureEnterprisesState(s);
    const fin = getFinanceBreakdown(s);
    const entStream = fin.streams.filter(function (x) { return x.key === 'enterprise'; })[0] || { amount: 0, share: 0, detail: '' };
    const list = ENTERPRISES.map(function (def) {
      const item = es.items[def.id];
      const sectorDef = ENTERPRISE_SECTORS[def.sector] || { name: def.sector, color: '#666', soft: '#EEE', glyph: '企', desc: '', trait: '', risk: '' };
      const activeDeal = es.deals.filter(function (d) { return d.entId === def.id; })[0] || null;
      const deals = ENTERPRISE_DEAL_TYPES.map(function (dt) {
        const st = getEnterpriseDealState(s, def.id, dt.id);
        return { type: dt, ok: st.ok, reason: st.reason, preview: st.preview };
      });
      return { def: def, sectorDef: sectorDef, item: item, activeDeal: activeDeal, deals: deals };
    });
    const sectorMap = {};
    Object.keys(ENTERPRISE_SECTORS).forEach(function (k) { sectorMap[k] = { id: k, def: ENTERPRISE_SECTORS[k], count: 0, active: 0, invested: 0, relationSum: 0, willingSum: 0 }; });
    ENTERPRISES.forEach(function (def) {
      const sd = sectorMap[def.sector]; if (!sd) return;
      const it = es.items[def.id];
      sd.count += 1; sd.relationSum += it.relation; sd.willingSum += it.willing; sd.invested += it.totalInvested || 0;
      if (es.deals.some(function (d) { return d.entId === def.id; })) sd.active += 1;
    });
    const sectors = Object.keys(sectorMap).map(function (k) {
      const x = sectorMap[k];
      return { id: x.id, def: x.def, count: x.count, active: x.active, invested: round1(x.invested), avgRelation: x.count ? round1(x.relationSum / x.count) : 0, avgWilling: x.count ? round1(x.willingSum / x.count) : 0 };
    });
    const activePerStage = round1(es.deals.reduce(function (a, d) { return a + (d.perStage || 0); }, 0));
    const activeTotal = round1(es.deals.reduce(function (a, d) { return a + (d.total || 0); }, 0));
    const activeRemainingValue = round1(es.deals.reduce(function (a, d) { return a + (d.perStage || 0) * (d.remaining || 0); }, 0));
    const activeSectorSet = {};
    es.deals.forEach(function (d) { activeSectorSet[d.sector] = true; });
    return {
      list: list, sectors: sectors, deals: es.deals.slice(), history: es.history.slice(0, 12),
      news: (s.news || []).filter(function (n) { return n.tag === '企业投资'; }).slice(0, 6),
      stats: {
        totalInvested: es.stats.totalInvested || 0, totalDeals: es.stats.totalDeals || 0, activeCount: es.deals.length,
        activeTotal: activeTotal, activePerStage: activePerStage, activeRemainingValue: activeRemainingValue,
        avgRelation: round1(list.reduce(function (a, x) { return a + x.item.relation; }, 0) / Math.max(1, list.length)),
        avgWilling: round1(list.reduce(function (a, x) { return a + x.item.willing; }, 0) / Math.max(1, list.length)),
        activeSectors: Object.keys(activeSectorSet).length, expired: es.stats.expired || 0, exited: es.stats.exited || 0,
        income: entStream.amount, incomeShare: entStream.share, incomeDetail: entStream.detail
      }
    };
  }

  function checkPolicyReq(s, policy, slot) {
    const reasons = [];
    const ld = policy.levels[slot];
    if (slot > 0 && policyLevel(s, policy.id) < slot) reasons.push('需先完成上一级改革');
    if (ld.req) {
      Object.keys(ld.req).forEach(function (k) {
        if (policyLevel(s, k) < ld.req[k]) reasons.push('需先实施「' + POLICY_MAP[k].name + '」');
      });
    }
    if (ld.reqAny) {
      let ok = false;
      Object.keys(ld.reqAny).forEach(function (k) { if (policyLevel(s, k) >= ld.reqAny[k]) ok = true; });
      if (!ok) reasons.push('需先实施：' + Object.keys(ld.reqAny).map(function (k) { return '「' + POLICY_MAP[k].name + '」'; }).join(' 或 '));
    }
    return reasons;
  }

  function canBuyPolicy(s, id) {
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const policy = POLICY_MAP[id];
    if (!policy) return { ok: false, reason: '政策不存在' };
    const dep = getActiveDepartment(s);
    if (dep && dep.policies.indexOf(id) < 0) return { ok: false, reason: '你现在的职务是「' + dep.role + '」，只能推动与本职相关的政策：' + dep.policies.map(function (pid) { return POLICY_MAP[pid] ? POLICY_MAP[pid].name : pid; }).join('、') };
    const cur = policyLevel(s, id);
    if (cur >= policy.levels.length) return { ok: false, reason: '已满级' };
    const ld = policy.levels[cur];
    const cost = getPolicyCost(ld);
    const reasons = checkPolicyReq(s, policy, cur);
    if (s.ap < ld.ap) reasons.push('行动点不足（需要 ' + ld.ap + ' 点）');
    if (s.funds < cost) reasons.push('资金不足（需要 ' + cost + ' 亿元）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), level: cur + 1, cost: cost, ap: ld.ap, data: ld, policy: policy };
  }

  function runOnBuy(s, id, lvl) {
    if (id === 'club_governance' && lvl === 3) {
      getAllProClubs(s).forEach(function (c) { c.health = clamp(c.health + 6, 0, 100); });
      applyRawEffects(s, { local: 1 });
    }
    if (id === 'tv_rights' && lvl === 2) {
      getAllProClubs(s).forEach(function (c) { c.health = clamp(c.health + 3, 0, 100); });
    }
    if (id === 'foreign_stars' && lvl === 2) {
      const sorted = s.clubs.slice().sort(function (a, b) { return b.strength - a.strength; });
      sorted.forEach(function (c, i) { c.strength = clamp(c.strength + (i < 6 ? 2.0 : 0.4), 50, 86); });
      applyRawEffects(s, { leagueHealth: 1.5, commercial: 1.5, local: 1 });
    }
    if (id === 'naturalization' && lvl === 2) {
      const extra = [
        { id: 'p17', name: '陈瑞安', pos: '中场', age: 29, club: '上海潮汐（入籍）', ovr: 69, potential: 70, status: '归化', note: '非血缘归化，覆盖与对抗出色，已开始学习中文。' },
        { id: 'p18', name: '卢卡斯·陈', pos: '前锋', age: 27, club: '北京御林（入籍）', ovr: 71, potential: 73, status: '归化', note: '非血缘归化中锋，门前嗅觉敏锐，正在适应国家队体系。' }
      ];
      extra.forEach(function (p) {
        if (!s.players.some(function (x) { return x.id === p.id; })) s.players.push(clone(p));
      });
    }
  }

  function buyPolicy(s, id) {
    const chk = canBuyPolicy(s, id);
    if (!chk.ok) return { ok: false, reason: chk.reason };
    const policy = chk.policy, lvl = chk.level, ld = chk.data;
    s.funds = round1(s.funds - chk.cost);
    s.ap -= ld.ap;
    s.policies[id] = lvl;
    if (ld.factions) applyRawEffects(s, ld.factions);
    if (ld.instant) applyRawEffects(s, ld.instant);
    if (ld.onBuy) runOnBuy(s, id, lvl);
    clampAll(s);
    addNews(s, { source: lvl >= 2 ? 'pro' : 'official', title: '足协推出“' + ld.name + '”改革举措', summary: policy.name + '再进一步：' + policy.desc, tone: 'pos', tag: '政策' });
    const newAch = checkAchievements(s);
    return { ok: true, level: lvl, cost: chk.cost, policy: policy, levelData: ld, tokens: effectTokens(ld.factions || {}), newAchievements: newAch, message: '已实施「' + policy.name + ' · ' + ld.name + '」' };
  }

  /* ============================================================
   * 效果应用与边界
   * ============================================================ */
  function applyRawEffects(s, eff) {
    const tokens = [];
    if (!eff) return tokens;
    Object.keys(eff).forEach(function (k) {
      const v = eff[k];
      if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      if (k === 'funds') s.funds = round1(s.funds + v);
      else if (k === 'political') s.political = clamp(s.political + v, 0, 100);
      else if (k === 'risk') s.risk = clamp(s.risk + v, 0, 100);
      else if (has(FX_BOUNDS, k)) s.metrics[k] = clamp(s.metrics[k] + v, FX_BOUNDS[k][0], FX_BOUNDS[k][1]);
      else if (FACTION_IDS.indexOf(k) >= 0) s.factions[k] = clamp(s.factions[k] + v, 0, 100);
      else if (k === 'cityQuality') { if (s.city.phase > 0) s.city.quality = clamp(s.city.quality + v, 0, 100); }
      else if (k === 'cityAuthenticity') { if (s.city.phase > 0) s.city.authenticity = clamp(s.city.authenticity + v, 0, 100); }
      else if (k === 'cityBrand') s.city.brandBoost += v;
      else if (k === 'cityTourismMult') s.city.tourismMult = clamp(s.city.tourismMult + v, 0.5, 3.2);
      else if (k === 'cityJobsMult') s.city.jobsMult = clamp(s.city.jobsMult + v, 0.5, 3.2);
      else if (k === 'cityTaxMult') s.city.taxMult = clamp(s.city.taxMult + v, 0.5, 3.2);
      else if (k === 'cityDebt') s.city.debt = Math.max(0, round1(s.city.debt + v));
      else return;
      tokens.push(formatDelta(k, v));
    });
    if (s.funds < -999) s.funds = -999;
    return tokens;
  }

  function clampAll(s) {
    s.risk = clamp(s.risk, 0, 100);
    s.political = clamp(s.political, 0, 100);
    s.funds = round1(clamp(s.funds, -999, 99999));
    s.ap = clamp(s.ap, 0, 9);
    FACTION_IDS.forEach(function (f) { s.factions[f] = clamp(s.factions[f], 0, 100); });
    Object.keys(FX_BOUNDS).forEach(function (k) {
      const b = FX_BOUNDS[k];
      s.metrics[k] = clamp(round2(s.metrics[k]), b[0], b[1]);
    });
    s.metrics.youthPop = round1(s.metrics.youthPop);
    s.metrics.attendance = round2(s.metrics.attendance);
    const c = s.city;
    c.quality = clamp(round1(c.quality), 0, 100);
    c.authenticity = clamp(round1(c.authenticity), 0, 100);
    c.brand = clamp(round1(c.brand), 0, 100);
    c.brandBoost = round1(clamp(c.brandBoost, -100, 100));
    c.tourismMult = clamp(round2(c.tourismMult), 0.5, 3.2);
    c.jobsMult = clamp(round2(c.jobsMult), 0.5, 3.2);
    c.taxMult = clamp(round2(c.taxMult), 0.5, 3.2);
    c.debt = Math.max(0, round1(c.debt));
  }

  /* ============================================================
   * 排名与维度评分
   * ============================================================ */
  function getFifaRank(s) { return clamp(Math.round(88 - (s.metrics.seniorStrength - 52) * 1.7), 24, 110); }
  function getAsiaRank(s) {
    const x = s.metrics.seniorStrength;
    const table = [[82, 1], [78, 2], [74, 3], [70, 4], [66, 5], [63, 6], [60, 7], [57, 8], [55, 9], [53, 10]];
    for (let i = 0; i < table.length; i++) { if (x >= table[i][0]) return table[i][1]; }
    return clamp(11 + Math.floor((53 - x) / 2), 11, 20);
  }

  function getTeamStrength(s, team) {
    const m = s.metrics;
    let base = 50;
    if (team === 'senior') base = m.seniorStrength;
    else if (team === 'women') return m.womenStrength;
    else if (team === 'u23') base = 0.62 * m.youthStrength + 0.23 * m.seniorStrength + 0.15 * m.youthQuality;
    else if (team === 'u20') base = 0.8 * m.youthStrength + 0.2 * m.youthQuality;
    else if (team === 'u17') base = 0.72 * m.youthStrength + 0.16 * m.youthQuality + 0.12 * m.campusCoverage;
    if (['senior', 'u23', 'u20', 'u17'].indexOf(team) >= 0 && s.tactics && s.youth) {
      base += getTacticInfo(s, team).bonus * 0.6;
    }
    return clamp(base, 20, 100);
  }

  function getOverseasCount(s) {
    const lvl = policyLevel(s, 'study_abroad'); const q = s.metrics.youthQuality;
    const legionCount = (s.overseas && s.overseas.legion) ? s.overseas.legion.length : 0;
    let base = 2 + legionCount + Math.max(0, (q - 45) * 0.25);
    if (lvl >= 1) base += 22 + Math.max(0, (q - 36) * 0.35);
    if (lvl >= 2) base += 18;
    if (lvl >= 3) base += 35;
    return Math.max(0, Math.round(base));
  }

  function getScoreScale(v, a, b) { return clamp((v - a) / (b - a) * 100, 0, 100); }

  function nationalResultScore(s) {
    const arr = s.national.results || [];
    if (!arr.length) return 0;
    const map = { 6: 100, 5: 85, 4: 70, 3: 52, 2: 35, 1: 12 };
    let sw = 0, sum = 0;
    arr.forEach(function (r) {
      const w = r.team === 'senior' ? 2.2 : r.team === 'women' ? 1.3 : 1.0;
      sum += (map[r.tier] || 20) * w; sw += w;
    });
    return clamp(Math.round(sum / sw), 0, 100);
  }

  function getDimensionScores(s) {
    const m = s.metrics, f = s.factions, c = s.city;
    const youth = 0.35 * getScoreScale(m.youthPop, 5, 65) + 0.30 * getScoreScale(m.youthQuality, 25, 88) + 0.20 * getScoreScale(m.youthStrength, 33, 85) + 0.15 * getScoreScale(m.campusCoverage, 30, 80);
    const fifa = getFifaRank(s);
    const rs = nationalResultScore(s);
    const national = 0.42 * getScoreScale(m.seniorStrength, 42, 76) + 0.18 * getScoreScale(m.womenStrength, 48, 78) + 0.15 * getScoreScale(100 - fifa, 8, 48) + 0.25 * rs;
    const leagueGov = 0.36 * getScoreScale(m.leagueHealth, 32, 75) + 0.16 * getScoreScale(m.commercial, 30, 72) + 0.28 * getScoreScale(m.integrity, 34, 78) + 0.20 * getScoreScale(90 - s.risk, 40, 90);
    const eduBalance = 0.45 * getScoreScale(m.balance, 35, 75) + 0.25 * getScoreScale(f.edu, 32, 68) + 0.30 * getScoreScale(f.capital, 32, 68);
    let city = 0;
    if (c.phase === 1) city = 12;
    else if (c.phase === 2) city = 22;
    else if (c.phase >= 3) {
      const r = getCityRates(s); const b = getEffBrand(s);
      city = 0.25 * getScoreScale(r.tourism, 60, 420) + 0.20 * getScoreScale(r.jobs, 0.6, 4.0) + 0.20 * getScoreScale(r.tax, 1.5, 10) + 0.20 * getScoreScale(b, 40, 85) + 0.15 * getScoreScale(c.authenticity, 35, 75);
      if (c.phase >= 4) city = Math.min(100, city + 10);
    }
    const media = 0.30 * getScoreScale(m.mediaOfficial, 30, 85) + 0.30 * getScoreScale(m.mediaSelf, 25, 88) + 0.40 * getScoreScale(m.fanTrust, 28, 86);
    return { youth: round1(youth), national: round1(national), leagueGov: round1(leagueGov), eduBalance: round1(eduBalance), city: round1(city), media: round1(media) };
  }

  function getLegacyTitle(s, dims, total) {
    if (s.corruption && s.corruption.caught) return { title: '贪腐落马 · 警示结局', desc: '权力是人民赋予的，却被当成了寻租工具；再亮眼的成绩也掩盖不了权钱与权色交易的污点。' };
    if (s.corruption && s.corruption.score >= 3 && !s.flags.forcedOut) return { title: '带病提拔的争议者', desc: '账面成绩或许不俗，但权力寻租的蛛丝马迹始终如影随形，历史评价充满争议。' };
    if ((s.flags.forcedOut || total < 38)) return { title: '足坛过客', desc: '任期在争议与遗憾中结束，留下的问题比答案更多。' };
    if (dims.youth >= 75 && dims.national >= 70) return { title: '黄金一代缔造者', desc: '从操场到世界杯，你用一代人的时间完成了最难的闭环。' };
    if (dims.youth >= 72) return { title: '青训教父', desc: '胜负尚未完全兑现，但你为中国足球种下了真正可持续的根。' };
    if (dims.city >= 75 && dims.national < 62) return { title: '足球城操盘手', desc: '你把足球写进了城市产业与市民生活，只是国家队的比分还没跟上。' };
    if (dims.leagueGov >= 72 && s.metrics.integrity >= 68) return { title: '铁腕改革家', desc: '你用制度和纪律重塑了联赛的公信力，让足球重新值得被相信。' };
    if (dims.eduBalance >= 70 && dims.media >= 68) return { title: '体教融合设计师', desc: '你让踢球与读书不再互斥，也赢得媒体与家长的罕见共识。' };
    if (dims.national >= 72) return { title: '大赛破局者', desc: '你把国家队带到了久违的高度，但根基仍需时间检验。' };
    if (total >= 50) return { title: '争议改革者', desc: '有突破，也有妥协；历史会记住你推开的门，也会记住你没走完的路。' };
    return { title: '改革未竟', desc: '方向或许没有错，但节奏、同盟与运气都没有站在你这边。' };
  }

  function getTermGoals(s) {
    const m = s.metrics;
    const wc = Object.keys(s.flags.wcQualified || {}).filter(function (k) { return s.flags.wcQualified[k]; });
    const major = (s.national.results || []).some(function (r) { return r.tier >= 5; }) || wc.length > 0 || m.seniorStrength >= 63;
    const youthGood = (m.youthQuality >= 52 && (m.youthPop >= 18 || m.campusCoverage >= 52)) || ((s.youth.promoted || 0) >= 2) || (s.youth.exports || 0) >= 1;
    const leagueGood = m.leagueHealth >= 58 && m.integrity >= 55;
    const eduGood = m.balance >= 62 && m.coachQuality >= 48;
    const fameGood = m.commercial >= 55 || getOverseasCount(s) >= 16 || s.city.phase >= 3;
    const achGood = s.achievements.length >= 3;
    return [
      { key: 'national', label: '国字号突破', desc: '世界杯出线 / 亚洲杯四强级战绩 / 男足实力≥63', met: major, current: '男足实力 ' + Math.round(m.seniorStrength) + (wc.length ? ' · 世界杯已出线' : '') },
      { key: 'youth', label: '青训成果', desc: '青训质量≥52 且（注册青少年≥18万或校园覆盖≥52），或晋升／留洋输送≥2人', met: youthGood, current: '青训质量 ' + Math.round(m.youthQuality) + ' · 注册 ' + Math.round(m.youthPop * 10) / 10 + ' 万 · 晋升 ' + ((s.youth.promoted || 0) + (s.youth.exports || 0)) + ' 人' },
      { key: 'league', label: '联赛与清廉', desc: '联赛健康≥58 且 清廉指数≥55', met: leagueGood, current: '联赛健康 ' + Math.round(m.leagueHealth) + ' · 清廉 ' + Math.round(m.integrity) },
      { key: 'edu', label: '体教与教练', desc: '体教融合≥62 且 教练水平≥48', met: eduGood, current: '体教融合 ' + Math.round(m.balance) + ' · 教练水平 ' + Math.round(m.coachQuality) },
      { key: 'fame', label: '商业与城市', desc: '商业价值≥55，或海外军团≥16人，或足球城开园（三期）', met: fameGood, current: '商业 ' + Math.round(m.commercial) + ' · 海外 ' + getOverseasCount(s) + ' 人 · 足球城 ' + s.city.phase + ' 期' },
      { key: 'legacy', label: '改革里程碑', desc: '任内解锁至少 3 项里程碑成就', met: achGood, current: '里程碑 ' + s.achievements.length + ' 项' }
    ];
  }

  function evaluateTenure(s) {
    const c = ensureCareer(s);
    const dims = getDimensionScores(s);
    const weights = { youth: 0.22, national: 0.25, leagueGov: 0.19, eduBalance: 0.12, city: 0.10, media: 0.12 };
    let base = 0;
    Object.keys(weights).forEach(function (k) { base += dims[k] * weights[k]; });
    const bonus = Math.min(6, s.achievements.length * 0.8);
    const total = clamp(round1(base + bonus), 0, 100);
    const grade = total >= 86 ? 'S' : total >= 74 ? 'A' : total >= 62 ? 'B' : total >= 50 ? 'C' : total >= 38 ? 'D' : 'E';
    let minFaction = 100, minKey = FACTION_IDS[0];
    FACTION_IDS.forEach(function (f) { if (s.factions[f] < minFaction) { minFaction = s.factions[f]; minKey = f; } });
    const goals = getTermGoals(s);
    const goalsMet = goals.filter(function (g) { return g.met; }).length;
    const goalsRequired = 2;
    const reasons = [];
    if (total < 50) reasons.push('综合评分 ' + total + ' 未达到续任线 50');
    if (s.political < 35) reasons.push('政治资本 ' + Math.round(s.political) + ' 低于 35');
    if (minFaction < 20) reasons.push('「' + D.FACTIONS[minKey].name + '」关系仅 ' + Math.round(minFaction) + '，执委会失去信任');
    if (s.flags.forcedOut) reasons.push(s.flags.forcedOut);
    if (!s.flags.forcedOut && goalsMet < goalsRequired) reasons.push('任期成绩单仅达成 ' + goalsMet + ' / ' + goalsRequired + ' 项，未达到续任所需的 2 项成绩');
    const eligible = !s.flags.forcedOut && total >= 50 && s.political >= 35 && minFaction >= 20 && goalsMet >= goalsRequired;
    const startTurn = c.termStartTurn || 0;
    const endYear = 2026 + Math.floor(Math.max(0, s.turn) / 2) - 1;
    const termNum = c.termNumber || s.term || 1;
    return {
      term: termNum, termLabel: termNumberLabel(termNum), termStartTurn: startTurn, atTurn: s.turn,
      atLabel: endYear + ' 年终考核（' + termNumberLabel(termNum) + '）',
      total: total, base: round1(base), bonus: round1(bonus), grade: grade, dims: dims, weights: weights,
      goals: goals, goalsMet: goalsMet, goalsRequired: goalsRequired,
      eligible: eligible, canContinue: eligible, reasons: reasons, minFaction: Math.round(minFaction), minFactionKey: minKey,
      legacy: getLegacyTitle(s, dims, total), achievementsCount: s.achievements.length
    };
  }

  function recordEvaluation(s, ev) { s.termEvaluations.push(clone(ev)); s.lastEvaluation = ev; }

  /* ============================================================
   * 部门蛰伏、竞选承诺、接班人
   * ============================================================ */
  function getDepartmentRelation(s, depOrId) {
    const dep = typeof depOrId === 'string' ? DEPARTMENT_MAP[depOrId] : depOrId;
    if (!dep) return { ok: false, score: 0, evidence: [] };
    let score = 0; const evidence = [];
    dep.relationPolicies.forEach(function (id) {
      const lvl = policyLevel(s, id);
      if (lvl > 0) { score += lvl * 2; evidence.push((POLICY_MAP[id] ? POLICY_MAP[id].name : id) + ' Lv.' + lvl); }
    });
    dep.relationActions.forEach(function (id) {
      const n = (s.flags.actionsDone && s.flags.actionsDone[id]) || 0;
      if (n > 0) { score += Math.min(4, n); evidence.push((D.ACTIONS[id] ? D.ACTIONS[id].name : id) + (n > 1 ? ' ×' + n : '')); }
    });
    if (dep.relationExtra) {
      const ex = dep.relationExtra(s);
      if (ex) { score += ex.score || 1; if (ex.text) evidence.push(ex.text); }
    }
    return { ok: score > 0, score: score, evidence: evidence };
  }
  function getRelatedDepartments(s) {
    const out = [];
    DEPARTMENTS.forEach(function (dep) {
      const rel = getDepartmentRelation(s, dep);
      if (rel.ok) out.push({ department: dep, relation: rel });
    });
    return out;
  }
  function generateRival(s) {
    const prof = clone(RIVAL_PROFILES[Math.floor(nextRand(s) * RIVAL_PROFILES.length) % RIVAL_PROFILES.length]);
    prof.startTurn = s.turn; prof.endTurn = s.turn + TERM_LEN;
    prof.startYear = 2026 + Math.floor(s.turn / 2); prof.endYear = prof.startYear + 3;
    return prof;
  }
  function getDeptMetricValue(s, item) {
    if (item.get) return clamp(round1(item.get(s)), 0, 100);
    return clamp(round1(getSpecialMetric(s, item.key)), 0, 100);
  }
  function captureDeptBaseline(s, dep) {
    const levels = {};
    dep.policies.forEach(function (id) { levels[id] = policyLevel(s, id); });
    return {
      turn: s.turn, metrics: clone(s.metrics), risk: s.risk, political: s.political, cityPhase: s.city.phase,
      deptMetrics: dep.metrics.map(function (it) { return { key: it.key, label: it.label, value: getDeptMetricValue(s, it) }; }),
      policyLevels: levels, resolved: (s.fans && s.fans.stats ? s.fans.stats.resolved : 0)
    };
  }
  function evaluateDepartmentPeriod(s) {
    const c = ensureCareer(s);
    const dep = DEPARTMENT_MAP[c.departmentId] || DEPARTMENTS[0];
    const base = c.deptBaseline || captureDeptBaseline(s, dep);
    const rows = dep.metrics.map(function (it) {
      const after = getDeptMetricValue(s, it);
      const beforeItem = (base.deptMetrics || []).filter(function (x) { return x.key === it.key; })[0];
      const before = beforeItem ? beforeItem.value : round1(base.metrics ? (base.metrics[it.key] || 0) : 0);
      return { key: it.key, label: it.label, before: round1(before), after: after, delta: round1(after - before) };
    });
    const avgBefore = rows.length ? rows.reduce(function (a, x) { return a + x.before; }, 0) / rows.length : 0;
    const avgNow = rows.length ? rows.reduce(function (a, x) { return a + x.after; }, 0) / rows.length : 0;
    let policyGain = 0;
    dep.policies.forEach(function (id) { policyGain += Math.max(0, policyLevel(s, id) - ((base.policyLevels && base.policyLevels[id]) || 0)); });
    const deptScore = clamp(round1(avgNow * 0.6 + (avgNow - avgBefore) * 1.5 + policyGain * 4 + 6), 0, 100);
    const overallKeys = ['youthQuality', 'leagueHealth', 'integrity', 'commercial', 'fanTrust', 'seniorStrength', 'balance', 'coachQuality'];
    let dsum = 0;
    overallKeys.forEach(function (k) { dsum += (s.metrics[k] || 0) - ((base.metrics && base.metrics[k]) || 0); });
    const dAvg = dsum / overallKeys.length;
    const rivalApproval = clamp(round1(46 + dAvg * 0.9 + ((c.rival && c.rival.boost) || 0)), 22, 82);
    const rivalSummary = c.rival
      ? c.rival.name + '主政四年，' + (dAvg >= 3 ? '整体指标稳中有升，代理主席拥有一定政绩资本；' : dAvg >= -2 ? '整体表现中规中矩，舆论评价两极；' : '改革基本停滞，球迷与媒体不满情绪上升；') + '你分管的' + dep.name + '则交出了另一份答卷。'
      : '';
    const startTurn = c.deptStartTurn != null ? c.deptStartTurn : s.turn;
    const startYear = 2026 + Math.floor(startTurn / 2);
    const endYear = 2026 + Math.floor(s.turn / 2) - 1;
    const summary = '你在' + dep.name + '蛰伏四年：部门相关指标平均 ' + round1(avgNow) + '（' + ((avgNow - avgBefore) >= 0 ? '+' : '') + round1(avgNow - avgBefore) + '），推动本职政策 ' + policyGain + ' 级，部门评分 ' + round1(deptScore) + '。';
    return {
      deptId: dep.id, deptName: dep.name, role: dep.role, glyph: dep.glyph, color: dep.color, soft: dep.soft,
      deptScore: round1(deptScore), rivalApproval: rivalApproval, rival: c.rival ? clone(c.rival) : null,
      metricRows: rows, policyGain: policyGain, avgNow: round1(avgNow), avgBefore: round1(avgBefore), delta: round1(avgNow - avgBefore),
      summary: summary, rivalSummary: rivalSummary, startTurn: startTurn, endTurn: s.turn, startYear: startYear, endYear: endYear,
      resolvedDelta: (s.fans && s.fans.stats ? s.fans.stats.resolved : 0) - (base.resolved || 0)
    };
  }
  function getElectionPromises(s) {
    return ELECTION_PROMISES.map(function (p) {
      const blocAvg = p.blocs.reduce(function (a, f) { return a + (s.factions[f] || 50); }, 0) / p.blocs.length;
      const metricAvg = p.metrics.reduce(function (a, it) { return a + getSpecialMetric(s, it.key); }, 0) / p.metrics.length;
      const resonance = clamp(round1(blocAvg * 0.5 + metricAvg * 0.5), 0, 100);
      return {
        id: p.id, title: p.title, glyph: p.glyph, color: p.color, desc: p.desc,
        blocs: p.blocs.map(function (id) { return D.FACTIONS[id] ? D.FACTIONS[id].name : id; }),
        metrics: p.metrics.map(function (it) { return { label: it.label, value: Math.round(getSpecialMetric(s, it.key)) }; }),
        blocScore: round1(blocAvg), metricScore: round1(metricAvg), resonance: resonance
      };
    });
  }
  function continuePresident(s) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'president' || c.pendingDecision !== 'term_end') return { ok: false, reason: '当前不在任期续任节点' };
    const ev = c.lastTermResult || s.lastEvaluation;
    if (!ev || !ev.eligible) return { ok: false, reason: '任期考核未达标，无法继续担任主席' };
    if (s.flags.forcedOut) return { ok: false, reason: s.flags.forcedOut };
    const startYear = 2026 + Math.floor((c.termStartTurn || 0) / 2);
    c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: startYear, endYear: startYear + 3, outcome: '考核通过 · 继续担任主席', score: ev.total, grade: ev.grade, goalsMet: ev.goalsMet });
    c.termNumber += 1; s.term = c.termNumber; c.termStartTurn = s.turn; c.pendingDecision = null; c.lastTermResult = null; c.status = 'president';
    s.ap = 3; s.flags.actionUsage = {}; s.flags.reelected = true;
    applyRawEffects(s, { political: 4 });
    s.factions.bureau = clamp((s.factions.bureau || 50) + 2, 0, 100);
    s.factions.local = clamp((s.factions.local || 50) + 1, 0, 100);
    s.national.lastResults = [];
    s.events.pending = [];
    const nextStartYear = 2026 + Math.floor(s.turn / 2);
    addNews(s, { source: 'official', title: '足协主席考核通过，继续连任：' + termNumberLabel(c.termNumber) + '开启', summary: '执委会认可你在' + termNumberLabel(c.termNumber - 1) + '的成绩单，表决支持继续担任中国足协主席。新任期' + nextStartYear + '—' + (nextStartYear + 3) + '，改革进入新的四年。', tone: 'pos', tag: '时政' });
    generateEventsForTurn(s);
    clampAll(s);
    return { ok: true, term: c.termNumber, termLabel: termNumberLabel(c.termNumber), message: '考核通过，开启' + termNumberLabel(c.termNumber) + '（' + nextStartYear + '—' + (nextStartYear + 3) + '）' };
  }
  function enterDepartment(s, deptId) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'president' || c.pendingDecision !== 'term_end') return { ok: false, reason: '当前不在换届节点' };
    const ev = c.lastTermResult || s.lastEvaluation;
    if (ev && ev.eligible) return { ok: false, reason: '你已通过任期考核，可以直接续任主席' };
    if (s.flags.forcedOut) return { ok: false, reason: '你已被迫离开主席岗位，无法留任部门' };
    const dep = DEPARTMENT_MAP[deptId];
    if (!dep) return { ok: false, reason: '未知部门' };
    const rel = getDepartmentRelation(s, dep);
    if (!rel.ok) return { ok: false, reason: '该部门与你的改革轨迹没有直接关联，无法安排' };
    const startYear = 2026 + Math.floor((c.termStartTurn || 0) / 2);
    c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: startYear, endYear: startYear + 3, outcome: '考核未达标 · 转任' + dep.name, score: ev ? ev.total : 0, grade: ev ? ev.grade : '', goalsMet: ev ? ev.goalsMet : 0 });
    c.status = 'department'; c.departmentId = dep.id; c.deptStartTurn = s.turn; c.deptBaseline = captureDeptBaseline(s, dep);
    c.rival = generateRival(s); c.deptAttempts = (c.deptAttempts || 0) + 1; c.pendingDecision = null; c.lastTermResult = null; c.lastDeptResult = null; c.lastElection = null; c.promises = [];
    s.ap = 3; s.flags.actionUsage = {}; s.events.pending = [];
    addNews(s, { source: 'official', title: '足协完成换届：' + c.rival.name + '出任主席，你转任' + dep.name, summary: '执委会公布新一届领导班子：' + c.rival.name + '（' + c.rival.title + '）出任足协主席。' + c.rival.desc + ' 你将继续担任' + dep.role + '，' + dep.desc, tone: 'neu', tag: '时政' });
    generateEventsForTurn(s);
    clampAll(s);
    return { ok: true, message: '你转任' + dep.name + '（' + dep.role + '），进入蛰伏期；代理主席为' + c.rival.name, department: dep, rival: c.rival };
  }
  function runElection(s, promiseIds) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'department' || c.pendingDecision !== 'department_end') return { ok: false, reason: '当前不在足协换届选举阶段' };
    const ids = [];
    (promiseIds || []).forEach(function (id) { if (ELECTION_PROMISE_MAP[id] && ids.indexOf(id) < 0) ids.push(id); });
    if (ids.length < 2) return { ok: false, reason: '请选择 2 项竞选承诺后再提交' };
    const chosen = ids.slice(0, 2);
    const deptEval = c.lastDeptResult || evaluateDepartmentPeriod(s);
    const promos = getElectionPromises(s).filter(function (p) { return chosen.indexOf(p.id) >= 0; });
    const promiseAvg = promos.reduce(function (a, p) { return a + p.resonance; }, 0) / promos.length;
    let avgFaction = 0; FACTION_IDS.forEach(function (f) { avgFaction += s.factions[f] || 0; }); avgFaction /= FACTION_IDS.length;
    const support = round1(deptEval.deptScore * 0.32 + s.political * 0.12 + avgFaction * 0.16 + promiseAvg * 0.40);
    const rivalScore = round1(deptEval.rivalApproval);
    const probability = round2(clamp(0.5 + (support - rivalScore) / 55, 0.05, 0.93));
    const win = chance(s, probability);
    const result = {
      ok: true, win: win, support: support, rivalScore: rivalScore, probability: probability, promiseAvg: round1(promiseAvg),
      promises: promos, deptScore: deptEval.deptScore, rivalApproval: deptEval.rivalApproval,
      deptName: deptEval.deptName, role: deptEval.role, rival: c.rival ? clone(c.rival) : null, turn: s.turn, year: periodInfo(s.turn).year
    };
    if (win) {
      c.termsLog.push({ term: c.termNumber, role: '蛰伏期 · ' + deptEval.deptName, startTurn: deptEval.startTurn, endTurn: s.turn, startYear: deptEval.startYear, endYear: deptEval.endYear, outcome: '换届选举获胜 · 重返主席岗位', score: round1(support), grade: '—', goalsMet: 0 });
      c.termNumber += 1; s.term = c.termNumber; c.termStartTurn = s.turn; c.status = 'president'; c.departmentId = null; c.deptStartTurn = null; c.deptBaseline = null; c.rival = null; c.pendingDecision = null; c.lastDeptResult = null; c.lastTermResult = null; c.promises = chosen.slice(); c.lastElection = result;
      s.ap = 3; s.flags.actionUsage = {}; s.events.pending = []; s.national.lastResults = [];
      applyRawEffects(s, { political: 6, mediaSelf: 2, fanTrust: 2 });
      s.factions.bureau = clamp((s.factions.bureau || 50) + 2, 0, 100);
      s.factions.media = clamp((s.factions.media || 50) + 1, 0, 100);
      const nextStartYear = 2026 + Math.floor(s.turn / 2);
      addNews(s, { source: 'official', title: '足协换届：你携「' + promos.map(function (p) { return p.title; }).join('」「') + '」当选新一任主席', summary: '执委会投票结果公布，你以 ' + support + ' 对 ' + rivalScore + ' 的支持度击败代理主席' + (result.rival ? result.rival.name : '') + '，重返主席岗位。' + termNumberLabel(c.termNumber) + '（' + nextStartYear + '—' + (nextStartYear + 3) + '）正式开启。', tone: 'pos', tag: '时政' });
      generateEventsForTurn(s);
      clampAll(s);
      result.term = c.termNumber; result.termLabel = termNumberLabel(c.termNumber); result.returned = true;
      result.message = '你赢得换届选举，重返足协主席岗位，开启' + termNumberLabel(c.termNumber);
    } else {
      c.pendingDecision = 'election_lost'; c.lastElection = result; c.promises = [];
      addNews(s, { source: 'pro', title: '足协换届：代理主席' + (result.rival ? result.rival.name : '') + '赢得连任，你的竞选未能翻盘', summary: '投票结果显示你的支持度 ' + support + ' 低于对手 ' + rivalScore + '。你仍留在' + deptEval.deptName + '，未来是继续蛰伏、培养接班人还是退出第一线，需要作出选择。', tone: 'neu', tag: '时政' });
      clampAll(s);
      result.message = '竞选失利：支持度 ' + support + ' 对 ' + rivalScore + '，你未能重返主席岗位';
    }
    return result;
  }
  function stayInDepartment(s) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    if (c.status !== 'department' || c.pendingDecision !== 'election_lost') return { ok: false, reason: '当前无法继续留任部门' };
    const dep = DEPARTMENT_MAP[c.departmentId];
    if (!dep) return { ok: false, reason: '部门信息缺失' };
    const last = c.lastDeptResult || {};
    c.termsLog.push({ term: null, role: '蛰伏期 · ' + dep.name, startTurn: last.startTurn, endTurn: s.turn, startYear: last.startYear || (2026 + Math.floor(s.turn / 2) - 4), endYear: last.endYear || (2026 + Math.floor(s.turn / 2) - 1), outcome: '竞选失利 · 留任部门', score: c.lastElection ? c.lastElection.support : 0, grade: '—', goalsMet: 0 });
    c.deptAttempts = (c.deptAttempts || 0) + 1; c.deptStartTurn = s.turn; c.deptBaseline = captureDeptBaseline(s, dep); c.rival = generateRival(s);
    c.pendingDecision = null; c.lastDeptResult = null; c.lastElection = null; c.promises = [];
    s.ap = 3; s.flags.actionUsage = {}; s.events.pending = [];
    addNews(s, { source: 'official', title: '执委会宣布过渡安排：' + c.rival.name + '代理主席，你继续留任' + dep.name, summary: '新的四年周期开始。你选择继续留在' + dep.name + '深耕，等待下一个换届周期再次竞选足协主席。', tone: 'neu', tag: '时政' });
    generateEventsForTurn(s);
    clampAll(s);
    return { ok: true, message: '你继续留任' + dep.name + '，等待下一个换届周期' };
  }
  function scoreEffectsForSuccessor(eff, succ) {
    let sc = 0;
    Object.keys(eff || {}).forEach(function (k) {
      const v = eff[k]; if (typeof v !== 'number' || !isFinite(v) || Math.abs(v) < 1e-9) return;
      const focus = succ.focus || [];
      const isFocus = (focus.indexOf('youth') >= 0 && ['youthQuality', 'youthPop', 'campusCoverage', 'coachQuality'].indexOf(k) >= 0)
        || (focus.indexOf('national') >= 0 && ['seniorStrength', 'womenStrength', 'mediaOfficial'].indexOf(k) >= 0)
        || (focus.indexOf('league') >= 0 && ['leagueHealth', 'commercial', 'integrity', 'fanTrust', 'mediaSelf'].indexOf(k) >= 0)
        || (focus.indexOf('economy') >= 0 && ['commercial', 'fanTrust', 'womenStrength', 'balance'].indexOf(k) >= 0);
      if (k === 'risk') sc -= v * 0.55;
      else if (k === 'funds') sc += v * 0.4;
      else if (k === 'political') sc += v * 0.6;
      else if (FACTION_IDS.indexOf(k) >= 0) sc += v * 0.55;
      else if (has(FX_BOUNDS, k)) sc += v * (isFocus ? 1.25 : 0.75);
      else sc += v * 0.15;
    });
    return sc;
  }
  function startSuccessorEpilogue(s, successorId) {
    const c = ensureCareer(s);
    if (s.gameOver) return { ok: false, reason: '游戏已经结束' };
    const succ = SUCCESSOR_CANDIDATES.filter(function (x) { return x.id === successorId; })[0];
    if (!succ) return { ok: false, reason: '无效的接班人' };
    const before = clone(s.metrics); const startTurn = s.turn; const startYear = 2026 + Math.floor(s.turn / 2);
    if (c.status === 'president' && c.pendingDecision === 'term_end') {
      const ev = c.lastTermResult || s.lastEvaluation;
      c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: 2026 + Math.floor((c.termStartTurn || 0) / 2), endYear: startYear - 1, outcome: '考核通过 · 交棒给' + succ.name, score: ev ? ev.total : 0, grade: ev ? ev.grade : '', goalsMet: ev ? ev.goalsMet : 0 });
    } else if (c.status === 'department') {
      const de = c.lastDeptResult || evaluateDepartmentPeriod(s);
      c.termsLog.push({ term: null, role: '蛰伏期 · ' + (de ? de.deptName : '部门'), startTurn: c.deptStartTurn, endTurn: s.turn, startYear: de ? de.startYear : startYear - 4, endYear: startYear - 1, outcome: '交棒给接班人 ' + succ.name, score: de ? de.deptScore : 0, grade: '—', goalsMet: 0 });
    }
    c.status = 'president'; c.departmentId = null; c.deptStartTurn = null; c.deptBaseline = null; c.rival = null; c.pendingDecision = null; c.lastTermResult = null; c.lastDeptResult = null; c.lastElection = null; c.promises = [];
    c.termNumber += 1; s.term = c.termNumber; c.termStartTurn = s.turn;
    c.successor = { id: succ.id, name: succ.name, age: succ.age, title: succ.title, glyph: succ.glyph, color: succ.color, desc: succ.desc, promise: succ.promise, startTurn: startTurn, startYear: startYear, endYear: startYear + 3 };
    s.flags.epilogue = true; s.ap = 3; s.flags.actionUsage = {}; s.events.pending = [];
    const policiesBought = [];
    for (let step = 0; step < TERM_LEN; step++) {
      let guard = 0;
      while (s.events.pending && s.events.pending.length && guard++ < 12) {
        const evId = s.events.pending[0]; const ev = EVENT_MAP[evId];
        if (!ev) { s.events.pending.shift(); continue; }
        let best = 0, bestScore = -1e9;
        ev.choices.forEach(function (ch, idx) {
          let eff = {};
          try { eff = typeof ch.effects === 'function' ? (ch.effects(s) || {}) : (ch.effects || {}); } catch (err) { eff = {}; }
          const sc = scoreEffectsForSuccessor(eff, succ);
          if (sc > bestScore) { bestScore = sc; best = idx; }
        });
        const rr = resolveEventChoice(s, best);
        if (!rr || !rr.ok) { s.events.pending.shift(); }
      }
      if (s.events.pending && s.events.pending.length) s.events.pending = [];
      for (let pass = 0; pass < 2; pass++) {
        succ.policies.forEach(function (id) {
          if (s.ap > 0) {
            const st = canBuyPolicy(s, id);
            if (st.ok) { const r = buyPolicy(s, id); if (r && r.ok) policiesBought.push(id); }
          }
        });
      }
      const rep = advanceTurn(s);
      if (!rep) break;
    }
    s.flags.epilogue = false;
    if (s.events.pending) s.events.pending = [];
    const after = clone(s.metrics);
    const diffs = CHANGE_KEYS.map(function (k) {
      const b = before[k] || 0, a = after[k] || 0, d = a - b;
      if (Math.abs(d) < 0.05) return null;
      const f = formatDelta(k, d);
      return { key: k, label: f.label, delta: round2(d), text: f.text, css: f.good ? 'pos' : 'neg' };
    }).filter(Boolean);
    const evaluation = evaluateTenure(s); evaluation.eligible = false;
    const epilogue = {
      successor: clone(c.successor), startTurn: startTurn, endTurn: s.turn, startYear: startYear, endYear: startYear + 3,
      metricsBefore: before, metricsAfter: after, metricsDiff: diffs, policiesBought: policiesBought,
      evaluation: evaluation, achievements: s.achievements.length,
      summary: succ.name + '接任后延续了你的改革路线，完成了' + startYear + '—' + (startYear + 3) + '四年任期。'
    };
    c.termsLog.push({ term: c.termNumber, role: '接班人 ' + succ.name, startTurn: startTurn, endTurn: s.turn, startYear: startYear, endYear: startYear + 3, outcome: '延伸改革 · 完成四年任期', score: evaluation.total, grade: evaluation.grade, goalsMet: evaluation.goalsMet });
    c.successorEpilogue = epilogue; c.status = 'ended'; c.pendingDecision = null;
    const go = setGameOver(s, evaluation, { reason: '你选择把改革火种交给' + succ.name + '（' + succ.title + '）。TA完成了一个四年任期，把你的路线继续推向前进。', retired: true });
    go.successor = true; go.successorEpilogue = epilogue;
    return { ok: true, epilogue: epilogue, gameOver: go };
  }
  function exitFrontLine(s, reason) {
    const c = ensureCareer(s);
    if (s.gameOver) return s.gameOver;
    const startYear = 2026 + Math.floor(s.turn / 2);
    if (c.status === 'president' && c.pendingDecision === 'term_end') {
      const ev0 = c.lastTermResult || s.lastEvaluation;
      c.termsLog.push({ term: c.termNumber, role: '足协主席', startTurn: c.termStartTurn || 0, endTurn: s.turn, startYear: 2026 + Math.floor((c.termStartTurn || 0) / 2), endYear: startYear - 1, outcome: (s.flags.forcedOut ? '被迫离开主席岗位' : '考核未达标 · 退出第一线'), score: ev0 ? ev0.total : 0, grade: ev0 ? ev0.grade : '', goalsMet: ev0 ? ev0.goalsMet : 0 });
    } else if (c.status === 'department' && (c.pendingDecision === 'department_end' || c.pendingDecision === 'election_lost')) {
      const de = c.lastDeptResult || {};
      c.termsLog.push({ term: null, role: '蛰伏期 · ' + (de.deptName || ''), startTurn: c.deptStartTurn, endTurn: s.turn, startYear: de.startYear || (startYear - 4), endYear: de.endYear || (startYear - 1), outcome: c.pendingDecision === 'election_lost' ? '竞选失利后退出一线' : '对手任期结束后退出一线', score: de.deptScore || 0, grade: '—', goalsMet: 0 });
    }
    c.status = 'ended'; c.pendingDecision = null;
    const ev = evaluateTenure(s); ev.eligible = false;
    const msg = reason || '你选择退出足球一线，把未竟的事业留给后来者。';
    ev.reasons = [msg].concat(ev.reasons || []);
    const go = setGameOver(s, ev, { reason: msg, retired: true });
    go.exitFrontLine = true;
    return go;
  }
  function startSecondTerm(s) {
    const c = ensureCareer(s);
    if ((c.termNumber || 1) !== 1 || s.turn !== 8 || s.gameOver) return { ok: false, reason: '当前无法连任' };
    if (!c.pendingDecision) { const ev = evaluateTenure(s); c.lastTermResult = ev; s.lastEvaluation = ev; c.pendingDecision = 'term_end'; }
    return continuePresident(s);
  }
  function getSuccessorCandidates() { return clone(SUCCESSOR_CANDIDATES); }
  function getPendingTermDecision(s) { const c = ensureCareer(s); return c.pendingDecision; }

  /* ============================================================
   * 特别行动
   * ============================================================ */
  function getActionState(s, id) {
    const act = D.ACTIONS[id];
    if (!act) return { ok: false, reason: '未知行动' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && dep.actions.indexOf(id) < 0) reasons.push('你现在的职务是「' + dep.role + '」，只能执行本职相关行动：' + dep.actions.map(function (aid) { return D.ACTIONS[aid] ? D.ACTIONS[aid].name : aid; }).join('、'));
    if (s.flags.actionUsage && s.flags.actionUsage[id]) reasons.push('本阶段已执行');
    if (act.requiresCityPhase && s.city.phase < act.requiresCityPhase) {
      const map = { 1: '足球城尚未启动规划', 2: '足球城尚未开工建设', 3: '足球城尚未开园运营' };
      reasons.push(map[act.requiresCityPhase] || '条件未满足');
    }
    if (act.reqPolicy) {
      Object.keys(act.reqPolicy).forEach(function (k) {
        if (policyLevel(s, k) < act.reqPolicy[k]) reasons.push('需先实施「' + POLICY_MAP[k].name + '」');
      });
    }
    if (s.ap < act.ap) reasons.push('行动点不足');
    if (s.funds < act.cost) reasons.push('资金不足');
    return { ok: reasons.length === 0, reason: reasons.join('；') };
  }

  function ensureCoachShape(c, key) {
    const g = AGE_GROUP_MAP[key] || {};
    if (!c.key) c.key = key;
    if (!c.style || !TACTICS[c.style]) c.style = 'possession';
    if (!c.secondaryStyle || !TACTICS[c.secondaryStyle]) c.secondaryStyle = TACTIC_ORDER.filter(function (k) { return k !== c.style; })[0];
    if (!c.attrs) {
      const q = c.quality || 45;
      c.attrs = { tactical: clamp(q + 3, 20, 99), youthDev: clamp(q, 20, 99), communication: clamp(q, 20, 99), fitness: clamp(q - 2, 20, 99), gk: clamp(q - 8, 20, 99) };
    }
    if (!c.mastery) c.mastery = makeCoachMastery(c.style, c.secondaryStyle, c.quality || coachOverall(c));
    if (!c.staff) c.staff = { assistants: 2 + Math.floor((c.quality || 45) / 25), gk: 1, fitness: 1, analyst: (c.quality || 45) >= 48 ? 1 : 0 };
    if (!c.note) c.note = g.focus || '青训教练';
    c.quality = coachOverall(c);
    c.license = coachLicense(c.quality);
    return c;
  }
  function moveLicenseCounts(cs, rate) {
    if (!cs || !cs.license) return;
    const total = cs.total || 0;
    const q = cs._q || 45, cp = cs._cp || 0;
    const proShare = clamp(0.006 + cp * 0.006 + Math.max(0, q - 40) * 0.0006, 0.004, 0.055);
    const aShare = clamp(0.035 + cp * 0.026 + Math.max(0, q - 40) * 0.0022, 0.03, 0.17);
    const bShare = clamp(0.12 + cp * 0.045 + Math.max(0, q - 40) * 0.003, 0.1, 0.33);
    const cShare = clamp(0.32 + cp * 0.02 + Math.max(0, q - 40) * 0.002, 0.25, 0.44);
    const dShare = Math.max(0.12, 1 - proShare - aShare - bShare - cShare);
    const targets = { pro: total * proShare, a: total * aShare, b: total * bShare, c: total * cShare, d: total * dShare };
    ['pro', 'a', 'b', 'c', 'd'].forEach(function (k) { cs.license[k] = cs.license[k] + (targets[k] - cs.license[k]) * rate; });
    // 保证总和等于在册总数
    let sum = 0; ['pro', 'a', 'b', 'c'].forEach(function (k) { cs.license[k] = Math.max(0, Math.round(cs.license[k])); sum += cs.license[k]; });
    cs.license.d = Math.max(0, Math.round(total - sum));
  }
  function runCoachSeminar(s) {
    const y = s.youth; if (!y) return '';
    Object.keys(y.coaches).forEach(function (key) {
      const c = ensureCoachShape(y.coaches[key], key);
      c.attrs.tactical = clamp(c.attrs.tactical + 1.8, 20, 99);
      c.attrs.youthDev = clamp(c.attrs.youthDev + 1.6, 20, 99);
      c.attrs.communication = clamp(c.attrs.communication + 1.4, 20, 99);
      c.attrs.fitness = clamp(c.attrs.fitness + 0.9, 20, 99);
      c.attrs.gk = clamp(c.attrs.gk + 0.9, 20, 99);
      c.mastery[c.style] = clamp(c.mastery[c.style] + 1.5, 0, 100);
      if (c.secondaryStyle) c.mastery[c.secondaryStyle] = clamp(c.mastery[c.secondaryStyle] + 1, 0, 100);
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
    });
    const cs = y.coachSystem;
    if (cs) {
      cs._q = s.metrics.coachQuality; cs._cp = policyLevel(s, 'coach_pipeline');
      cs.lecturers = Math.round((cs.lecturers || 0) + 4);
      cs.actionGrads = (cs.actionGrads || 0) + 8;
      cs.graduates = (cs.graduates || 0) + 8;
      moveLicenseCounts(cs, 0.02);
    }
    return '六个年龄段主帅的五项能力与流派熟练度提升，教练体系持证结构上移';
  }
  function runCoachAbroad(s) {
    const y = s.youth; if (!y) return '';
    Object.keys(y.coaches).forEach(function (key) {
      const c = ensureCoachShape(y.coaches[key], key);
      c.mastery[c.style] = clamp(c.mastery[c.style] + 2, 0, 100);
      if (c.secondaryStyle) c.mastery[c.secondaryStyle] = clamp(c.mastery[c.secondaryStyle] + 4, 0, 100);
      const others = TACTIC_ORDER.filter(function (k) { return k !== c.style && k !== c.secondaryStyle; }).sort(function (a, b) { return c.mastery[a] - c.mastery[b]; });
      others.slice(0, 2).forEach(function (k) { c.mastery[k] = clamp(c.mastery[k] + 7, 0, 100); });
      c.attrs.tactical = clamp(c.attrs.tactical + 1.4, 20, 99);
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
    });
    const cs = y.coachSystem;
    if (cs) { cs._q = s.metrics.coachQuality; cs._cp = policyLevel(s, 'coach_pipeline'); cs.foreign = Math.round((cs.foreign || 0) + 2); cs.actionGrads = (cs.actionGrads || 0) + 5; cs.graduates = (cs.graduates || 0) + 5; moveLicenseCounts(cs, 0.015); }
    return '教练组拓展了第二、第三战术流派熟练度，外籍／留洋教练网络 +2';
  }

  /* ============================================================
   * 粉丝效应、娱乐女明星、夜店酒吧与球员磨难
   * ============================================================ */
  const INCIDENT_TYPES = {
    nightclub: { id: 'nightclub', name: '夜店酒吧', glyph: '夜', color: '#9A3B2F', soft: '#F6E8E4' },
    celebrity: { id: 'celebrity', name: '娱乐绯闻', glyph: '娱', color: '#8A3D70', soft: '#F5E7EF' },
    fans: { id: 'fans', name: '饭圈围堵', glyph: '粉', color: '#A8792B', soft: '#F5EEDF' },
    showbiz: { id: 'showbiz', name: '综艺邀约', glyph: '综', color: '#255C8A', soft: '#E7EFF6' },
    banquet: { id: 'banquet', name: '酒局应酬', glyph: '酒', color: '#5D478B', soft: '#EEEAF5' }
  };
  const INCIDENT_CHOICES = {
    nightclub: [
      { key: 'educate', label: '教育引导', desc: '联合家长、学校与心理老师约谈，调整作息并安排加练，给他一次改正机会。' },
      { key: 'punish', label: '停训罚款', desc: '按队规停训一轮并罚款、下放预备队反省，向外界明确纪律底线。' },
      { key: 'cover', label: '低调压下', desc: '俱乐部公关撤热搜，要求写检查后不再追责，避免影响接下来的比赛。' }
    ],
    celebrity: [
      { key: 'educate', label: '边界教育＋心理疏导', desc: '不粗暴干涉私生活，但明确训练比赛优先，安排心理老师帮他处理感情与舆论压力。' },
      { key: 'support', label: '公开力挺', desc: '俱乐部公开表示支持球员，呼吁外界不要过度解读，同时内部提醒专注球场。' },
      { key: 'ban', label: '禁止来往', desc: '以队规禁止与娱乐圈往来、没收手机并警告经纪人，再犯即停赛。' }
    ],
    fans: [
      { key: 'educate', label: '理性倡导', desc: '球员录制倡议视频，俱乐部联合学校与球迷会倡导文明追星，并安排一次公开训练。' },
      { key: 'guard', label: '加强安保', desc: '封闭训练基地、增加安保与证件管理，禁止任何私下围堵与签名。' },
      { key: 'fanops', label: '顺势运营粉丝经济', desc: '把流量变成生意：安排签名会与联名周边，俱乐部获取曝光与收入。' }
    ],
    showbiz: [
      { key: 'protect', label: '婉拒邀约', desc: '以赛程与训练为由谢绝综艺，让球员远离镜头、专注球场。' },
      { key: 'balance', label: '限定报备', desc: '只批准非训练日、短时长的公益或节目录制，由领队与经纪人全程把关。' },
      { key: 'approve', label: '放行捞金', desc: '批准高薪邀约、俱乐部抽取分成，球员利用录制间隙自行训练。' }
    ],
    banquet: [
      { key: 'refuse', label: '替他挡掉', desc: '管理层出面婉拒酒局，提醒赞助商球员赛前不得饮酒，并设置外出报备。' },
      { key: 'educate', label: '规范应酬', desc: '允许礼节性露面，但限制时长、不饮酒、提前离席，由领队陪同。' },
      { key: 'allow', label: '放任应酬', desc: '让球员自行应付酒局，换取赞助商好感与潜在资源。' }
    ]
  };

  function ensurePlayerFame(s) {
    if (!s) return;
    const y = s.youth;
    if (y && Array.isArray(y.players)) y.players.forEach(function (p, i) {
      if (typeof p.fame !== 'number' || !isFinite(p.fame)) p.fame = initialFame(p.ovr || 50, p.potential || 60, p.age || 14, 'youth');
      if (typeof p.discipline !== 'number' || !isFinite(p.discipline)) p.discipline = initialDiscipline(p.ovr || 50, p.potential || 60, p.age || 14, 'youth', i);
      p.fame = clamp(round1(p.fame), 0, 100); p.discipline = clamp(round1(p.discipline), 0, 100);
    });
    (s.players || []).forEach(function (p, i) {
      if (typeof p.fame !== 'number' || !isFinite(p.fame)) p.fame = clamp(round1(initialFame(p.ovr || 55, p.potential || 60, p.age || 24, 'senior') + (p.status === '新星' ? 8 : 0)), 5, 72);
      if (typeof p.discipline !== 'number' || !isFinite(p.discipline)) p.discipline = initialDiscipline(p.ovr || 55, p.potential || 60, p.age || 24, 'senior', i);
      p.fame = clamp(round1(p.fame), 0, 100); p.discipline = clamp(round1(p.discipline), 0, 100);
    });
    if (s.overseas && Array.isArray(s.overseas.legion)) s.overseas.legion.forEach(function (p, i) {
      if (typeof p.fame !== 'number' || !isFinite(p.fame)) p.fame = initialFame(p.ovr || 58, p.potential || 65, p.age || 22, 'legion');
      if (typeof p.discipline !== 'number' || !isFinite(p.discipline)) p.discipline = initialDiscipline(p.ovr || 58, p.potential || 65, p.age || 22, 'legion', i);
      p.fame = clamp(round1(p.fame), 0, 100); p.discipline = clamp(round1(p.discipline), 0, 100);
    });
  }
  function getEduStrength(s) {
    const m = s.metrics;
    let v = 0.45 * m.youthQuality + 0.25 * m.balance + 0.30 * m.coachQuality;
    if (policyLevel(s, 'dual_track') >= 1) v += 4;
    if (policyLevel(s, 'dual_track') >= 2) v += 3;
    if (policyLevel(s, 'campus_football') >= 2) v += 2;
    if (s.fans && s.fans.guard > 0) v += 6;
    return clamp(round1(v), 0, 100);
  }
  function getFanEconomy(s) {
    let sum = 0;
    if (s.youth && Array.isArray(s.youth.players)) s.youth.players.forEach(function (p) { sum += Math.max(0, p.fame || 0); });
    (s.players || []).forEach(function (p) { sum += Math.max(0, p.fame || 0) * 1.2; });
    if (s.overseas && Array.isArray(s.overseas.legion)) s.overseas.legion.forEach(function (p) { sum += Math.max(0, p.fame || 0) * 1.25; });
    return round1(Math.min(3.2, sum * 0.00055));
  }
  function calcFanRisk(p, kind, s) {
    const ageFactor = kind === 'youth' ? (p.age <= 18 ? 0.08 : 0.02) : 0;
    const agentRisk = (s && p.agentId) ? getAgentImpact(s, p, kind).risk : 0;
    return clamp((p.fame || 0) / 100 * 1.15 + 0.32 - (p.discipline || 55) / 100 * 0.85 + ageFactor + agentRisk, 0.03, 0.98);
  }
  function fanRiskLabel(risk) {
    return risk >= 0.55 ? { key: 'high', label: '高风险' } : risk >= 0.32 ? { key: 'mid', label: '需关注' } : { key: 'low', label: '稳定' };
  }
  function buildIncidentCopy(p, kind, type, team, identity) {
    const name = p.name, age = p.age, pos = p.pos;
    if (type === 'nightclub') return {
      title: '夜店风波：' + name + ' 深夜现身酒吧被拍',
      desc: name + '（' + age + ' 岁' + pos + '，' + team + '）在休赛日深夜被拍到出入市中心夜店，同行者中有娱乐女明星与多名网红。照片和短视频在社交平台疯传，球迷在评论区质问：“这就是我们的未来？”',
      news: '狗仔曝光' + name + '深夜现身夜店，同行有娱乐女明星；俱乐部暂未正面回应。'
    };
    if (type === 'celebrity') return {
      title: '绯闻刷屏：' + name + ' 与娱乐女明星恋情曝光',
      desc: '狗仔连续两晚拍到' + name + '与一位当红娱乐女明星约会，粉丝站连夜“控评”，也有人宣布脱粉。绯闻登上热搜，训练场外的长枪短炮越来越多，' + identity + '的专注力正被场外话题吞噬。',
      news: name + '与娱乐女明星绯闻冲上热搜，粉丝站分裂为“控评”与“脱粉”两派。'
    };
    if (type === 'fans') return {
      title: '饭圈围堵：' + name + ' 训练基地外被粉丝堵门',
      desc: '几十名粉丝举着灯牌守在' + team + '训练基地门口，只为看' + name + '一眼；有人翻越围栏偷拍，还有人因偶像没进首发而在网上围攻教练组。极端粉丝的“爱”正在干扰正常训练。',
      news: name + '训练基地外遭粉丝围堵，极端应援引发教练组不满。'
    };
    if (type === 'showbiz') return {
      title: '综艺邀约：' + name + ' 收到热门真人秀高薪邀请',
      desc: '一档热门综艺向' + name + '抛出高薪橄榄枝，经纪人希望趁“粉丝效应”加速变现；但录制档期与联赛、国字号集训撞车，俱乐部内部意见不一。',
      news: name + '收到热门综艺高薪邀约，录制档期与训练冲突引发讨论。'
    };
    return {
      title: '酒局应酬：' + name + ' 被拉入赞助商晚宴',
      desc: '赞助商在当地最贵的酒吧包场宴请，' + name + '被经纪人拉去“见世面”，席间有娱乐女明星与多位投资人，有人起哄让他“给面子”多喝几杯。',
      news: name + '被拍到出席赞助商酒吧晚宴，席间有娱乐女明星作陪。'
    };
  }
  function createIncidentRecord(s, fans, p, kind, type, opts) {
    const t = INCIDENT_TYPES[type] || INCIDENT_TYPES.nightclub;
    const identity = kind === 'youth' ? (p.age <= 15 ? 'U15 新星' : p.age <= 17 ? 'U17 新星' : 'U19 新星') : kind === 'legion' ? '留洋球员' : '成年队球星';
    let team = '国内俱乐部';
    if (kind === 'youth') team = p.clubName || '青训梯队';
    else if (kind === 'legion') { const l = LEAGUE_MAP[p.leagueId]; team = (l ? l.name : '海外联赛') + ' · ' + p.clubName; }
    else team = p.club || '国内俱乐部';
    const copy = buildIncidentCopy(p, kind, type, team, identity);
    const ag = getPlayerAgency(s, p);
    let desc = copy.desc;
    if (ag) {
      if (ag.shady || ag.greed >= 75) desc += ' 知情人士透露，其经纪人团队' + (ag.shady ? '（' + ag.name + '）' : '') + '在背后推波助澜，甚至提前联系了商业活动与娱乐资源。';
      else if (ag.prof >= 78) desc += ' 其经纪团队（' + ag.name + '）已第一时间介入，表示会配合俱乐部保护球员。';
    }
    const inc = {
      id: 'inc' + (fans.seq++), turn: s.turn, type: type, typeName: t.name, kind: kind,
      playerId: p.id, playerName: p.name, age: p.age, pos: p.pos, identity: identity, team: team,
      ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0),
      risk: Math.round(calcFanRisk(p, kind, s) * 100), title: copy.title, desc: desc,
      choices: (INCIDENT_CHOICES[type] || INCIDENT_CHOICES.nightclub).map(function (c) { return { key: c.key, label: c.label, desc: c.desc }; })
    };
    fans.pending.push(inc); fans.stats.generated = (fans.stats.generated || 0) + 1;
    if (!opts || !opts.silent) addNews(s, { source: 'self', title: inc.title, summary: copy.news, tone: 'neg', tag: '场外' });
    return inc;
  }
  function createFansState(s) {
    const st = { seq: 1, pending: [], lastResult: null, history: [], guard: 0, stats: { generated: 0, resolved: 0, scandals: 0, educated: 0 } };
    if (s) {
      if (!Array.isArray(s.news)) s.news = [];
      if (typeof s.newsSeq !== 'number') s.newsSeq = 0;
      ensurePlayerFame(s);
      const yCands = ((s.youth && s.youth.players) || []).filter(function (p) { return p.age >= 15 && p.potential >= 72; }).sort(function (a, b) { return b.potential - a.potential; });
      if (yCands.length) createIncidentRecord(s, st, yCands[0], 'youth', 'celebrity', { silent: false });
      else {
        const sCands = (s.players || []).slice().sort(function (a, b) { return b.ovr - a.ovr; });
        if (sCands.length) createIncidentRecord(s, st, sCands[0], 'senior', 'nightclub', { silent: false });
      }
    }
    return st;
  }
  function ensureFansState(s) {
    if (!s.fans) { s.fans = createFansState(s); return s.fans; }
    const f = s.fans;
    if (!Array.isArray(f.pending)) f.pending = [];
    if (!Array.isArray(f.history)) f.history = [];
    if (!f.stats) f.stats = { generated: 0, resolved: 0, scandals: 0, educated: 0 };
    ['generated', 'resolved', 'scandals', 'educated'].forEach(function (k) { if (typeof f.stats[k] !== 'number') f.stats[k] = 0; });
    if (typeof f.seq !== 'number') f.seq = 1 + f.pending.length + f.history.length;
    if (typeof f.guard !== 'number') f.guard = 0;
    f.pending = f.pending.filter(function (x) { return x && x.id && x.type && Array.isArray(x.choices) && x.choices.length; });
    ensurePlayerFame(s);
    return f;
  }
  function getIncidentCandidates(s) {
    ensurePlayerFame(s);
    const list = [];
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      if (p.age >= 15 && p.potential >= 72) list.push({ kind: 'youth', p: p, risk: calcFanRisk(p, 'youth', s) });
    });
    (s.players || []).forEach(function (p) {
      if (p.ovr >= 68 || (p.fame || 0) >= 32) list.push({ kind: 'senior', p: p, risk: calcFanRisk(p, 'senior', s) });
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      if (p.ovr >= 68 || p.potential >= 78 || (p.fame || 0) >= 32) list.push({ kind: 'legion', p: p, risk: calcFanRisk(p, 'legion', s) });
    });
    return list;
  }
  function pickIncidentType(s, kind, p) {
    const base = kind === 'youth'
      ? { nightclub: 0.34, celebrity: 0.28, fans: 0.18, showbiz: 0.12, banquet: 0.08 }
      : kind === 'legion'
        ? { nightclub: 0.26, celebrity: 0.22, fans: 0.18, showbiz: 0.16, banquet: 0.18 }
        : { nightclub: 0.30, celebrity: 0.24, fans: 0.14, showbiz: 0.14, banquet: 0.18 };
    if (p && p.agentId && AGENCY_MAP[p.agentId]) {
      const ag = AGENCY_MAP[p.agentId];
      const ind = getAgentIndustry(s);
      const suppressBad = ag.shady ? Math.max(0.25, 1 - ind.compliance / 140) : 1;
      const greedy = Math.max(0, (ag.greed - 50) / 100) * suppressBad;
      const prof = Math.max(0, (ag.prof - 65) / 100);
      base.nightclub = Math.max(0.04, base.nightclub + greedy * 0.12 - prof * 0.05);
      base.celebrity = Math.max(0.04, base.celebrity + (ag.entertainment ? 0.10 : 0) * suppressBad + greedy * 0.06);
      base.showbiz = Math.max(0.03, base.showbiz + ((ag.commercial - 60) / 100) * 0.12 * suppressBad);
      base.banquet = Math.max(0.03, base.banquet + (ag.entertainment ? 0.08 : 0) * suppressBad + greedy * 0.05);
      base.fans = Math.max(0.03, base.fans + ((ag.commercial - 60) / 100) * 0.05);
    }
    const keys = Object.keys(base);
    let sum = 0; keys.forEach(function (k) { sum += base[k]; });
    let r = nextRand(s) * sum, acc = 0;
    for (let i = 0; i < keys.length; i++) { acc += base[keys[i]]; if (r <= acc) return keys[i]; }
    return 'nightclub';
  }
  function spawnFanIncident(s, opts) {
    opts = opts || {};
    const fans = ensureFansState(s);
    if (fans.pending.length >= 3) return null;
    let cands = getIncidentCandidates(s);
    if (!cands.length) return null;
    const busy = {}; fans.pending.forEach(function (x) { busy[x.playerId] = 1; });
    const free = cands.filter(function (c) { return !busy[c.p.id]; });
    if (free.length) cands = free;
    let total = 0;
    cands.forEach(function (c) { c.w = Math.pow(Math.max(0.04, c.risk), 2) * (c.kind === 'youth' ? 1.15 : 1); total += c.w; });
    let r = nextRand(s) * total, chosen = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) { r -= cands[i].w; if (r <= 0) { chosen = cands[i]; break; } }
    const type = opts.type || pickIncidentType(s, chosen.kind, chosen.p);
    return createIncidentRecord(s, fans, chosen.p, chosen.kind, type);
  }
  function findFanPlayer(s, inc) {
    const all = []
      .concat((s.youth && s.youth.players) || [])
      .concat(s.players || [])
      .concat((s.overseas && s.overseas.legion) || []);
    for (let i = 0; i < all.length; i++) if (all[i].id === inc.playerId) return all[i];
    return null;
  }
  function updateFameDiscipline(s) {
    ensurePlayerFame(s);
    const m = s.metrics, fans = s.fans;
    const mediaPull = (m.mediaSelf + m.mediaOfficial) / 200, commPull = m.commercial / 100;
    const dual = policyLevel(s, 'dual_track');
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      const ageFactor = p.age >= 15 ? 1 : 0.4;
      const imp = p.agentId ? getAgentImpact(s, p, 'youth') : null;
      const targetFame = clamp((p.potential - 58) * 0.8 + (p.age >= 16 ? 5 : 0) + mediaPull * 8 + commPull * 6 + (p.ovr >= 68 ? 6 : 0) + s.turn * 0.35 + (imp ? imp.commercial : 0), 2, 92);
      p.fame = clamp(round1(p.fame + (targetFame - p.fame) * 0.12 * ageFactor), 0, 100);
      const targetDisc = clamp(44 + m.youthQuality * 0.25 + m.balance * 0.10 + m.coachQuality * 0.18 + dual * 4 + (fans && fans.guard > 0 ? 6 : 0) + (imp ? imp.discipline : 0), 20, 96);
      p.discipline = clamp(round1(p.discipline + (targetDisc - p.discipline) * 0.12 + randInt(s, -1, 1)), 15, 100);
    });
    const seniorTargetDisc = clamp(46 + m.leagueHealth * 0.14 + m.mediaSelf * 0.10 + m.coachQuality * 0.08 + dual * 3 + (fans && fans.guard > 0 ? 5 : 0), 28, 94);
    (s.players || []).forEach(function (p) {
      const star = p.ovr >= 72 || (p.fame || 0) >= 45;
      const imp = p.agentId ? getAgentImpact(s, p, 'senior') : null;
      const targetFame = clamp((p.ovr - 55) * 0.95 + (p.age <= 26 ? 5 : 0) + mediaPull * 10 + commPull * 8 + (p.status === '留洋' ? 6 : 0) + (star ? 5 : 0) + s.turn * 0.25 + (imp ? imp.commercial : 0), 4, 98);
      p.fame = clamp(round1(p.fame + (targetFame - p.fame) * 0.11), 0, 100);
      const discTarget = clamp(seniorTargetDisc + (imp ? imp.discipline : 0), 20, 96);
      p.discipline = clamp(round1(p.discipline + (discTarget - p.discipline) * 0.10 + randInt(s, -1, 1)), 15, 100);
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      const imp = p.agentId ? getAgentImpact(s, p, 'legion') : null;
      const targetFame = clamp((p.ovr - 55) * 0.95 + (p.age <= 26 ? 6 : 0) + mediaPull * 10 + commPull * 8 + 10 + s.turn * 0.25 + (imp ? imp.commercial : 0), 5, 98);
      p.fame = clamp(round1(p.fame + (targetFame - p.fame) * 0.11), 0, 100);
      const discTarget = clamp(seniorTargetDisc + 3 + (imp ? imp.discipline : 0), 20, 96);
      p.discipline = clamp(round1(p.discipline + (discTarget - p.discipline) * 0.10 + randInt(s, -1, 1)), 15, 100);
    });
  }
  function updateFansAndNightlifeAtEndTurn(s) {
    const fans = ensureFansState(s);
    if (fans.guard > 0) fans.guard = Math.max(0, fans.guard - 1);
    updateFameDiscipline(s);
    const info = { generated: [], guard: fans.guard, maxRisk: 0 };
    const cands = getIncidentCandidates(s);
    if (!cands.length) return info;
    let maxRisk = 0; cands.forEach(function (c) { if (c.risk > maxRisk) maxRisk = c.risk; });
    info.maxRisk = round2(maxRisk);
    const edu = getEduStrength(s);
    const baseChance = clamp(0.42 + maxRisk * 0.5 - edu * 0.0035 - (fans.guard > 0 ? 0.12 : 0), 0.12, 0.9);
    if (fans.pending.length < 3 && chance(s, baseChance)) { const inc = spawnFanIncident(s); if (inc) info.generated.push(inc); }
    const secondChance = clamp(0.10 + maxRisk * 0.25, 0.04, 0.45);
    if (fans.pending.length < 3 && chance(s, secondChance)) { const inc = spawnFanIncident(s); if (inc) info.generated.push(inc); }
    return info;
  }
  function getFansOverview(s) {
    const fans = ensureFansState(s);
    const all = [];
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      if (p.age < 15) return;
      all.push({ kind: 'youth', name: p.name, age: p.age, pos: p.pos, team: p.clubName || '青训梯队', ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0), risk: calcFanRisk(p, 'youth', s), style: p.style });
    });
    (s.players || []).forEach(function (p) {
      all.push({ kind: 'senior', name: p.name, age: p.age, pos: p.pos, team: p.club || '国内俱乐部', ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0), risk: calcFanRisk(p, 'senior', s), style: p.style });
    });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) {
      const l = LEAGUE_MAP[p.leagueId];
      all.push({ kind: 'legion', name: p.name, age: p.age, pos: p.pos, team: (l ? l.name : '海外') + ' · ' + p.clubName, ovr: round1(p.ovr), potential: round1(p.potential), fame: Math.round(p.fame || 0), discipline: Math.round(p.discipline || 0), risk: calcFanRisk(p, 'legion', s), style: p.style });
    });
    all.forEach(function (x) { x.riskLabel = fanRiskLabel(x.risk); });
    const byFame = all.slice().sort(function (a, b) { return b.fame - a.fame; });
    const topHeat = byFame.slice(0, 5);
    const heat = topHeat.length ? Math.round(topHeat.reduce(function (a, x) { return a + x.fame; }, 0) / topHeat.length) : 0;
    const avgFame = all.length ? round1(all.reduce(function (a, x) { return a + x.fame; }, 0) / all.length) : 0;
    const avgDiscipline = all.length ? round1(all.reduce(function (a, x) { return a + x.discipline; }, 0) / all.length) : 0;
    const highRisk = all.filter(function (x) { return x.risk >= 0.5 || (x.fame >= 45 && x.discipline < 55); }).length;
    return {
      summary: {
        income: getFanEconomy(s), heat: heat, avgFame: avgFame, avgDiscipline: avgDiscipline, highRisk: highRisk,
        pending: fans.pending.length, eduStrength: getEduStrength(s), guard: fans.guard || 0, stats: fans.stats || {}
      },
      youthList: all.filter(function (x) { return x.kind === 'youth'; }).sort(function (a, b) { return (b.fame * 0.55 + b.potential * 0.45) - (a.fame * 0.55 + a.potential * 0.45); }).slice(0, 8),
      seniorList: all.filter(function (x) { return x.kind !== 'youth'; }).sort(function (a, b) { return b.fame - a.fame; }).slice(0, 8),
      pending: fans.pending, lastResult: fans.lastResult, history: (fans.history || []).slice(0, 8)
    };
  }
  function applyPlayerIncidentDelta(p, delta) {
    const out = [];
    if (delta.fame) { p.fame = clamp(round1((p.fame || 0) + delta.fame), 0, 100); out.push('粉丝热度 ' + (delta.fame > 0 ? '+' : '') + round1(delta.fame)); }
    if (delta.discipline) { p.discipline = clamp(round1((p.discipline || 55) + delta.discipline), 10, 100); out.push('自律 ' + (delta.discipline > 0 ? '+' : '') + round1(delta.discipline)); }
    if (delta.ovr) { p.ovr = clamp(round1((p.ovr || 50) + delta.ovr), 20, 99); out.push('能力 ' + (delta.ovr > 0 ? '+' : '') + round1(delta.ovr)); }
    if (delta.potential) { p.potential = clamp(round1((p.potential || 60) + delta.potential), 30, 99); out.push('潜力 ' + (delta.potential > 0 ? '+' : '') + round1(delta.potential)); }
    if (p.potential < p.ovr) p.potential = p.ovr;
    return out;
  }
  function resolveIncidentOutcome(s, inc, p, choiceDef) {
    const key = choiceDef.key, type = inc.type, kind = inc.kind;
    const d = p.discipline || 55, edu = getEduStrength(s), guard = (s.fans && s.fans.guard) || 0;
    const r = nextRand(s);
    const pdelta = { fame: 0, discipline: 0, ovr: 0, potential: 0 };
    let eff = {}, tone = 'mid', text = '', newsTitle = '', short = '', scandal = false;
    const agForEdu = getPlayerAgency(s, p);
    let agentEduMod = 0;
    if (agForEdu) {
      const indE = getAgentIndustry(s);
      const shadyActiveE = agForEdu.shady && indE.compliance < 60;
      agentEduMod = (agForEdu.prof - 50) / 100 * 0.16 - (agForEdu.greed - 40) / 100 * 0.10 + (shadyActiveE ? -0.06 : 0);
    }
    const eduChance = clamp(0.28 + edu / 200 + d / 240 + guard * 0.06 + ((policyLevel(s, 'dual_track') >= 1 && kind === 'youth') ? 0.05 : 0) + agentEduMod, 0.15, 0.95);
    if (key === 'educate') {
      const good = r < eduChance;
      if (good) {
        pdelta.discipline = 8; pdelta.fame = type === 'celebrity' ? 2 : 0; if (kind === 'youth') pdelta.ovr = 0.2;
        eff = { fanTrust: 1.2, mediaOfficial: 1.5, mediaSelf: 0.5, youthQuality: kind === 'youth' ? 0.15 : 0 };
        tone = 'pos'; short = '教育奏效，自律提升';
        text = type === 'banquet'
          ? p.name + '接受了“只露面、不饮酒、早退席”的规范，领队全程陪同。俱乐部把一次酒局应酬变成了职业素养课，他的自律明显提升。'
          : type === 'celebrity'
            ? '心理老师与教练组没有粗暴干涉' + p.name + '的私生活，而是帮他划清训练、比赛与感情的边界。他主动减少约会频率，把注意力放回球场，自律明显提升。'
            : type === 'fans'
              ? p.name + '录制的理性追星倡议得到球迷会响应，俱乐部顺势开放了一次公开训练。极端围堵明显减少，他也学会了在关注中保持专注。'
              : p.name + '在约谈后主动承认问题，按时归队、加练态度积极。教育与信任起了作用，他的自律明显提升。';
      } else {
        pdelta.discipline = 2; eff = { mediaSelf: -1, fanTrust: -0.5 }; tone = 'mid'; short = '态度缓和，仍需跟踪';
        text = '约谈后' + p.name + '表面认错，但几天后又被发现迟到。教育并非一蹴而就，教练组决定继续跟踪，并请家长与学校配合。';
      }
    } else if (key === 'punish') {
      const compliant = r < clamp(0.45 + d / 170 + edu / 300, 0.35, 0.95);
      pdelta.discipline = 7; pdelta.fame = -3; if (kind === 'youth') pdelta.ovr = -0.15;
      eff = { mediaOfficial: 1.5, fanTrust: 1, mediaSelf: kind === 'youth' ? 0 : -0.5 }; tone = compliant ? 'pos' : 'mid';
      if (compliant) { short = '纪律立威，球员认罚'; text = p.name + '接受停训与罚款，公开道歉并在预备队完成反省。更衣室收到明确信号：天赋不是免死金牌。'; }
      else { pdelta.discipline -= 3; pdelta.ovr -= 0.2; eff.mediaSelf = -1.5; short = '纪律立住，但更衣室有怨气'; text = p.name + '嘴上接受处罚，私下却向经纪人抱怨“被针对”，更衣室气氛一度紧张。纪律底线立住了，但需要后续沟通。'; }
    } else if (key === 'cover') {
      const exposed = r < clamp(0.42 - edu / 300 + (100 - d) / 240, 0.15, 0.8);
      pdelta.discipline = -8; pdelta.fame = 3; eff = { fanTrust: -2.5, mediaSelf: -3.5, commercial: -1.2 }; tone = 'neg'; short = exposed ? '二次曝光，纵容反噬' : '暂时压下，隐患更大';
      if (exposed) {
        pdelta.discipline -= 3; if (kind === 'youth') pdelta.potential = -1;
        eff.fanTrust -= 2; eff.mediaSelf -= 3; eff.commercial -= 1; scandal = true;
        text = '俱乐部压下照片，但狗仔放出更完整的视频：' + p.name + '再次深夜现身夜店。护短被舆论视为纵容，球迷信任与商业形象双双受损，' + (kind === 'youth' ? '一颗新星的潜力正在被浪费。' : '职业态度遭到口诛笔伐。');
      } else {
        text = '俱乐部公关暂时压下了照片，' + p.name + '没有受到实质处罚。隐患被捂住了，但他的自律再下一个台阶，下一次风波只会更贵。';
      }
    } else if (key === 'support') {
      const good = r < clamp(0.35 + edu / 200 + (d >= 58 ? 0.15 : 0), 0.3, 0.9);
      pdelta.fame = 5; pdelta.discipline = good ? 4 : -3;
      if (good) { eff = { fanTrust: 1, mediaSelf: 1.5, commercial: 0.8 }; tone = 'pos'; short = '信任换来专注'; text = p.name + '感受到俱乐部的信任，主动减少场外应酬并把注意力放回球场。公开力挺换来了球迷与更衣室的好感。'; }
      else { eff = { mediaSelf: -2.5, fanTrust: -1.5 }; tone = 'neg'; short = '护短被舆论嘲讽'; text = '公开力挺被解读为“护短”，对手球迷和自媒体嘲讽俱乐部没有底线，' + p.name + '也在舆论漩涡中更加分心。'; }
    } else if (key === 'ban') {
      const rebound = r < clamp(0.35 - edu / 250 + (100 - d) / 260, 0.12, 0.65);
      pdelta.discipline = 5; pdelta.fame = -4; pdelta.ovr = -0.2; eff = { mediaOfficial: 0.8, fanTrust: -1, mediaSelf: -1.2 }; tone = 'mid'; short = rebound ? '强硬禁令引发反弹' : '暂时收心，方式生硬';
      if (rebound) {
        pdelta.discipline -= 6; pdelta.ovr = kind === 'youth' ? -0.4 : -0.2; if (kind === 'youth') pdelta.potential = -1;
        eff.mediaSelf -= 2; eff.fanTrust -= 1; text = '“禁止来往”的强硬队规引发反弹：' + p.name + '与俱乐部关系紧张，训练走神、状态下滑，娱乐八卦反而越炒越热。';
      } else {
        text = '队规下达后' + p.name + '暂时收心，删掉社交动态回到训练场；但“一刀切”的做法也引来部分球迷与媒体质疑。';
      }
    } else if (key === 'guard') {
      pdelta.discipline = 3; pdelta.fame = -1; eff = { fanTrust: -0.8, mediaOfficial: 1.2, commercial: -0.3 }; tone = 'mid'; short = '训练恢复安静，粉丝有些失落';
      text = '基地加强安保、封闭训练，围堵现象明显减少；' + p.name + '恢复了安静的训练环境，但部分粉丝因无法近距离互动而抱怨俱乐部“不近人情”。';
    } else if (key === 'fanops') {
      const backlash = r < clamp(0.35 + (100 - d) / 260, 0.2, 0.75);
      pdelta.fame = 9; pdelta.discipline = -4; if (kind === 'youth') pdelta.ovr = -0.2;
      eff = { funds: 0.6, commercial: 2.2, fanTrust: 1.2 }; tone = backlash ? 'mid' : 'pos'; short = backlash ? '流量变现，饭圈反噬' : '粉丝经济变现';
      if (backlash) { eff.fanTrust -= 2; eff.mediaSelf = -1.5; eff.commercial -= 0.5; text = '签名会与联名周边带来一波流量和收入，但极端粉丝的应援逐渐饭圈化，甚至干扰到' + p.name + '的训练与比赛，俱乐部口碑开始反噬。'; }
      else text = '俱乐部把粉丝热情引导成公开训练与公益活动，' + p.name + '的知名度与俱乐部商业收入一起上涨，' + (kind === 'youth' ? '但也要警惕过早商业化。' : '球迷黏性明显增强。');
    } else if (key === 'protect') {
      pdelta.discipline = 5; pdelta.fame = -2; eff = { commercial: -0.8, mediaOfficial: 1.5, fanTrust: 0.8 }; tone = 'pos'; short = '保护球员，赢得口碑';
      text = '俱乐部以赛程为由婉拒综艺，' + p.name + '把精力留在训练场；虽然少了一笔快钱，教练组和官媒都肯定了这种“保护球员”的态度。';
    } else if (key === 'balance') {
      const conflict = r < clamp(0.28 - edu / 400 + (100 - d) / 380, 0.08, 0.5);
      pdelta.fame = 4; pdelta.discipline = 1; eff = { commercial: 1.2, funds: 0.4, mediaOfficial: 0.5 }; tone = conflict ? 'mid' : 'pos'; short = conflict ? '录制与训练冲突' : '曝光训练两不误';
      if (conflict) { pdelta.discipline -= 2; pdelta.ovr = -0.3; eff.mediaSelf = -1.5; text = '限定录制仍与训练课冲突，' + p.name + '次日比赛状态低迷，俱乐部被质疑“嘴上说保护、身体很诚实”。'; }
      else text = '在领队与经纪人把关下，' + p.name + '只参加了半天的公益录制，既保持了曝光又没耽误训练，商业与竞技暂时取得平衡。';
    } else if (key === 'approve') {
      const backlash = r < clamp(0.4 - edu / 300 + (100 - d) / 250, 0.2, 0.8);
      pdelta.fame = 10; pdelta.discipline = -6; if (kind === 'youth') { pdelta.ovr = -0.4; pdelta.potential = -1; }
      eff = { funds: 1.2, commercial: 2.5 }; tone = backlash ? 'neg' : 'mid'; short = backlash ? '综艺捞金，训练受损' : '商业进账，隐患已生';
      if (backlash) { eff.fanTrust = -2.5; eff.mediaSelf = -2.5; scandal = true; text = '高薪邀约与俱乐部抽成落袋，但' + p.name + '在录制期间缺席训练、比赛状态下滑；照片曝光后，球迷痛批“把球员当摇钱树”，' + (kind === 'youth' ? '新星的成长被提前消费。' : '职业态度遭到质疑。'); }
      else text = '俱乐部分到一笔可观的出场分成，' + p.name + '也收获大量曝光；但频繁赶通告已让教练组开始担忧他的训练质量。';
    } else if (key === 'refuse') {
      pdelta.discipline = 4; eff = { capital: -1.2, commercial: -0.5, mediaOfficial: 1, fanTrust: 0.5 }; tone = 'pos'; short = '挡掉酒局，赢得球迷';
      text = '管理层替' + p.name + '挡掉了酒局并公开说明“赛前禁酒”，球员得以按时归队；赞助商虽有些不满，但球迷和官媒点赞了这次保护。';
    } else if (key === 'allow') {
      const leak = r < clamp(0.42 - edu / 350 + (100 - d) / 260, 0.18, 0.8);
      pdelta.discipline = -9; pdelta.fame = 3; eff = { funds: 0.5, commercial: 1, fanTrust: -1.5 }; tone = 'neg'; short = leak ? '酒局照片流出' : '酒桌换资源，队内不安';
      if (leak) {
        pdelta.ovr = -0.3; if (kind === 'youth') pdelta.potential = -1; eff.mediaSelf = -3; eff.fanTrust = -2; scandal = true;
        text = '酒局照片流出：' + p.name + '满脸通红、凌晨才离开酒吧。赞助商关系或许保住了，但球员自律与俱乐部形象一起崩塌，' + (kind === 'youth' ? '一颗新星的成长轨迹被蒙上阴影。' : '职业态度遭到口诛笔伐。');
      } else {
        text = p.name + '在酒局上应付得体，赞助商关系更近一步；但“靠酒桌换资源”的做法已在队内悄悄传导，教练组颇为不安。';
      }
    }
    return { tone: tone, text: text, short: short, newsTitle: newsTitle, pdelta: pdelta, eff: eff, scandal: scandal };
  }
  function resolveFanIncident(s, incidentId, choiceIdx) {
    const fans = ensureFansState(s);
    const idx = fans.pending.findIndex(function (x) { return x.id === incidentId; });
    if (idx < 0) return { ok: false, reason: '这条风波已经处理过了' };
    const inc = fans.pending[idx];
    const choiceDef = (INCIDENT_CHOICES[inc.type] || []).filter(function (c) { return c.key === (inc.choices[choiceIdx] && inc.choices[choiceIdx].key); })[0]
      || (INCIDENT_CHOICES[inc.type] || [])[choiceIdx];
    if (!choiceDef) return { ok: false, reason: '无效的处理方式' };
    const p = findFanPlayer(s, inc);
    if (!p) { fans.pending.splice(idx, 1); return { ok: true, message: '当事球员已离队，风波自动平息', result: null }; }
    ensurePlayerFame(s);
    const outcome = resolveIncidentOutcome(s, inc, p, choiceDef);
    const agOut = getPlayerAgency(s, p);
    if (agOut) {
      const indOut = getAgentIndustry(s);
      const shadyActive = agOut.shady && indOut.compliance < 60;
      const key = choiceDef.key;
      if (agOut.prof >= 75 && outcome.tone === 'pos' && ['educate', 'protect', 'refuse', 'guard', 'balance'].indexOf(key) >= 0) {
        outcome.pdelta.discipline = (outcome.pdelta.discipline || 0) + 2;
        outcome.text += ' ' + agOut.name + '的经纪人也主动配合俱乐部，为球员制定了长期成长计划。';
      } else if (shadyActive && (key === 'punish' || key === 'ban') && outcome.tone !== 'pos') {
        outcome.pdelta.discipline = (outcome.pdelta.discipline || 0) - 2;
        outcome.text += ' ' + agOut.name + '在背后怂恿球员对抗俱乐部，让纪律处罚更加棘手。';
      } else if (shadyActive) {
        outcome.text += ' 有消息称，' + agOut.name + '仍在幕后为球员联系商业活动与娱乐资源。';
      }
    }
    const pTokens = applyPlayerIncidentDelta(p, outcome.pdelta);
    const effTokens = applyRawEffects(s, outcome.eff).map(function (t) { return t.label + ' ' + t.text; });
    fans.pending.splice(idx, 1);
    const rec = {
      id: inc.id, turn: s.turn, playerId: inc.playerId, playerName: inc.playerName, kind: inc.kind, identity: inc.identity,
      type: inc.type, typeName: inc.typeName, title: inc.title, choice: choiceDef.label, tone: outcome.tone,
      text: outcome.text, short: outcome.short, tokens: pTokens.concat(effTokens), at: periodInfo(s.turn).short
    };
    fans.lastResult = rec;
    fans.history.unshift(rec); if (fans.history.length > 12) fans.history.length = 12;
    fans.stats.resolved = (fans.stats.resolved || 0) + 1;
    if (outcome.scandal) fans.stats.scandals = (fans.stats.scandals || 0) + 1;
    if (choiceDef.key === 'educate' && outcome.tone === 'pos') fans.stats.educated = (fans.stats.educated || 0) + 1;
    addNews(s, { source: outcome.tone === 'neg' ? 'self' : 'pro', title: (outcome.newsTitle || (inc.playerName + '场外风波后续：' + choiceDef.label + (outcome.tone === 'pos' ? '获好评' : outcome.tone === 'neg' ? '引发争议' : '效果待观察'))), summary: outcome.text, tone: outcome.tone === 'pos' ? 'pos' : outcome.tone === 'neg' ? 'neg' : 'neu', tag: '场外' });
    clampAll(s);
    return { ok: true, message: '已处理「' + inc.title + '」：' + choiceDef.label + ' —— ' + outcome.short, result: rec, newAchievements: checkAchievements(s) };
  }
  function runCharacterClass(s) {
    ensureFansState(s);
    ((s.youth && s.youth.players) || []).forEach(function (p) {
      p.discipline = clamp(round1((p.discipline || 55) + 6), 10, 100);
      if (p.age >= 15 && p.potential >= 72) p.fame = clamp(round1((p.fame || 0) + 1), 0, 100);
    });
    (s.players || []).forEach(function (p) { p.discipline = clamp(round1((p.discipline || 55) + 5), 10, 100); });
    ((s.overseas && s.overseas.legion) || []).forEach(function (p) { p.discipline = clamp(round1((p.discipline || 55) + 4), 10, 100); });
    s.fans.guard = Math.max(s.fans.guard || 0, 3);
    return '全体梯队球员与球星的职业素养提升，未来两个阶段场外风波概率下降';
  }

  function performAction(s, actionId) {
    const act = D.ACTIONS[actionId];
    if (!act) return { ok: false, reason: '未知行动' };
    const st = getActionState(s, actionId);
    if (!st.ok) return { ok: false, reason: st.reason };
    s.ap -= act.ap;
    s.funds = round1(s.funds - act.cost);
    const tokens = applyRawEffects(s, act.effects || {});
    let extra = '';
    s.flags.actionUsage[actionId] = true;
    if (!s.flags.actionsDone) s.flags.actionsDone = {};
    s.flags.actionsDone[actionId] = (s.flags.actionsDone[actionId] || 0) + 1;
    if (actionId === 'budget_apply') extra = runFinanceAction(s, actionId);
    if (actionId === 'agent_registry' || actionId === 'agent_transparency' || actionId === 'agent_crackdown' || actionId === 'agent_awards') extra = runAgentAction(s, actionId);
    if (actionId === 'investor_roadshow' || actionId === 'enterprise_service') extra = runEnterpriseAction(s, actionId);
    if (act.special === 'city_promo') {
      if (s.city.quality < 45 || getEffBrand(s) < 42) {
        applyRawEffects(s, { cityAuthenticity: -2, fanTrust: -1.5, mediaSelf: -4, cityBrand: -1 });
        extra = '运营品质不足，营销反噬口碑';
        addNews(s, { source: 'self', title: '城市营销翻车：宣传片里的“足球之城”，被本地人拆台', summary: '网友吐槽宣传片只拍球场与球星，却看不见社区赛事与日常使用者。“先把社区联赛排满，再谈城市名片。”', tone: 'neg', tag: '监督' });
      } else {
        extra = '城市品牌与客流提升';
        addNews(s, { source: 'self', title: '“足球之城”宣传片刷屏：这次评论区以好评为主', summary: '镜头里有球场、社区联赛、青训营和夜市，市民留言：“终于拍到了我们平时踢球的地方。”', tone: 'pos', tag: '足球城' });
      }
    }
    if (actionId === 'coach_seminar') extra = runCoachSeminar(s);
    if (actionId === 'coach_abroad') extra = runCoachAbroad(s);
    if (actionId === 'character_class') extra = runCharacterClass(s);
    if (act.news && act.special !== 'city_promo') addNews(s, act.news);
    clampAll(s);
    const newAch = checkAchievements(s);
    return { ok: true, message: '已执行「' + act.name + '」：资金 -' + act.cost + ' 亿元，行动点 -' + act.ap + (extra ? '；' + extra : ''), tokens: tokens, extra: extra, newAchievements: newAch };
  }

  /* ============================================================
   * 足球城
   * ============================================================ */
  function computeCityCosts(cityDef, model) {
    const total = Math.round(model.baseCost * cityDef.costMod * 2) / 2;
    const plan = Math.max(1, Math.round(total * 0.1 * 2) / 2);
    const start = Math.round(total * 0.55 * 2) / 2;
    const finish = round1(total - plan - start);
    return { total: total, plan: plan, start: start, finish: finish };
  }

  function previewCity(s, cityId, modelId) {
    const def = CITY_MAP[cityId], model = MODEL_MAP[modelId];
    if (!def || !model) return null;
    const costs = computeCityCosts(def, model);
    const q = clamp(50 + model.qualityMod, 0, 100);
    const a = clamp(50 + model.authenticityMod, 0, 100);
    const brand = clamp(def.brandBase + model.brandBonus + s.city.brandBoost, 0, 100);
    const qualityFactor = 0.55 + q / 140, brandFactor = 0.7 + brand / 240;
    const tourism = round1(model.baseTourism * def.tourismMod * s.city.tourismMult * qualityFactor * brandFactor);
    const jobs = round1(model.baseJobs * def.jobsMod * s.city.jobsMult * (0.65 + q / 170));
    const tax = round1(model.baseTax * def.taxMod * s.city.taxMult * (0.65 + q / 180) * (0.75 + brand / 220));
    return { def: def, model: model, costs: costs, initial: { quality: q, authenticity: a, brand: brand }, forecast: { tourism: tourism, jobs: jobs, tax: tax } };
  }

  function startCityPlanning(s, cityId, modelId) {
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'economy') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，足球城项目由产业与足球城办公室分管' };
    if (s.city.phase > 0) return { ok: false, reason: '足球城项目已经启动' };
    const pv = previewCity(s, cityId, modelId);
    if (!pv) return { ok: false, reason: '请选择城市与项目定位' };
    if (s.ap < 1) return { ok: false, reason: '行动点不足（需要 1 点）' };
    if (s.funds < pv.costs.plan) return { ok: false, reason: '资金不足（规划费需要 ' + pv.costs.plan + ' 亿元）' };
    s.ap -= 1;
    s.funds = round1(s.funds - pv.costs.plan);
    const c = s.city;
    c.selected = true; c.cityId = cityId; c.modelId = modelId; c.phase = 1; c.turnsInPhase = 0; c.opTurns = 0;
    c.quality = pv.initial.quality; c.authenticity = pv.initial.authenticity; c.brand = pv.initial.brand;
    c.totalCost = pv.costs.total; c.planCost = pv.costs.plan; c.startCost = pv.costs.start; c.finishCost = pv.costs.finish;
    c.invested = pv.costs.plan; c.openedTurn = null;
    applyRawEffects(s, pv.def.onSelect || {});
    clampAll(s);
    addNews(s, { source: 'official', title: pv.def.name + '启动“足球之城”规划：定位' + pv.model.name, summary: pv.def.name + '（' + pv.def.archetype + '）计划投资约 ' + pv.costs.total + ' 亿元建设足球城，其中规划费 ' + pv.costs.plan + ' 亿元，下一步将进入建设期。', tone: 'neu', tag: '足球城' });
    const newAch = checkAchievements(s);
    return { ok: true, message: pv.def.name + '足球城项目已启动规划，资金 -' + pv.costs.plan + ' 亿元，行动点 -1', tokens: effectTokens(pv.def.onSelect || {}), newAchievements: newAch };
  }

  function getBreakGroundState(s) {
    if (s.gameOver) return { ok: false, reason: '任期已经结束' };
    const dep = getActiveDepartment(s);
    if (dep && dep.id !== 'economy') return { ok: false, reason: '你现在的职务是「' + dep.role + '」，足球城项目由产业与足球城办公室分管' };
    if (s.city.phase !== 1) return { ok: false, reason: '' };
    const reasons = [];
    if (s.city.turnsInPhase < 1) reasons.push('需先推进 1 个阶段完成规划');
    if (s.ap < 1) reasons.push('行动点不足');
    if (s.funds < s.city.startCost) reasons.push('资金不足（先期工程款需要 ' + s.city.startCost + ' 亿元）');
    return { ok: reasons.length === 0, reason: reasons.join('；') };
  }

  function breakGroundCity(s) {
    const st = getBreakGroundState(s);
    if (s.city.phase !== 1) return { ok: false, reason: '当前不在规划阶段' };
    if (!st.ok) return { ok: false, reason: st.reason };
    s.ap -= 1;
    s.funds = round1(s.funds - s.city.startCost);
    s.city.invested = round1(s.city.invested + s.city.startCost);
    s.city.phase = 2; s.city.turnsInPhase = 0;
    applyRawEffects(s, { local: 2, mediaOfficial: 1, cityBrand: 1 });
    clampAll(s);
    const def = CITY_MAP[s.city.cityId];
    addNews(s, { source: 'official', title: def.name + '足球城正式开工：先期工程款 ' + s.city.startCost + ' 亿元已拨付', summary: '项目进入两年建设期，专业球场、青训营地与社区体育设施将陆续动工。', tone: 'neu', tag: '足球城' });
    const newAch = checkAchievements(s);
    return { ok: true, message: def.name + '足球城正式开工，资金 -' + s.city.startCost + ' 亿元，行动点 -1', newAchievements: newAch };
  }

  function updateCityAtEndTurn(s) {
    const c = s.city;
    const info = { phase: c.phase, opened: false, mature: false, backlash: false, note: '' };
    if (c.phase === 0) return info;
    if (c.phase === 1) {
      c.turnsInPhase += 1;
      info.note = '规划推进中';
      return info;
    }
    if (c.phase === 2) {
      c.turnsInPhase += 1;
      if (c.turnsInPhase >= 2) {
        const cost = c.finishCost;
        s.funds = round1(s.funds - cost);
        c.invested = round1(c.invested + cost);
        if (s.funds < 0) {
          c.debt = round1(c.debt + 2);
          c.quality = clamp(c.quality - 6, 0, 100);
          s.risk = clamp(s.risk + 3, 0, 100);
          addNews(s, { source: 'self', title: CITY_MAP[c.cityId].name + '足球城被曝拖欠工程款，部分配套停工', summary: '建设方称尾款未结清，开园时间一度推迟。足协回应称“正在协调资金”。', tone: 'neg', tag: '监督' });
          info.backlash = true;
        }
        c.phase = 3; c.turnsInPhase = 0; c.opTurns = 0; c.openedTurn = s.turn;
        applyRawEffects(s, { local: 4, mediaSelf: 2, cityBrand: 2 });
        addNews(s, { source: 'official', title: CITY_MAP[c.cityId].name + '足球城正式开园：定位“' + MODEL_MAP[c.modelId].name + '”', summary: '专业球场、青训营地与社区球场同步启用，首批赛事与文旅活动已经排期。运营成效如何，各界拭目以待。', tone: 'pos', tag: '足球城' });
        info.opened = true;
      } else {
        info.note = '建设中';
      }
      return info;
    }
    // 运营期
    c.opTurns += 1;
    const keyLvl = policyLevel(s, 'key_cities');
    const ntLvl = policyLevel(s, 'national_team');
    c.quality = clamp(c.quality - 0.6 + keyLvl * 0.35 + (ntLvl >= 3 ? 0.3 : 0) + (s.factions.local - 50) * 0.01 + (s.metrics.fanTrust - 50) * 0.01, 0, 100);
    c.authenticity = clamp(c.authenticity + (50 - c.authenticity) * 0.05, 0, 100);
    c.brand = clamp(c.brand + 0.5 + (c.quality / 100) * 1.1 + (s.metrics.mediaSelf - 50) * 0.015 + (c.phase >= 4 ? 0.6 : 0), 0, 100);
    if (c.phase === 3 && c.opTurns >= 4 && c.quality >= 66 && getEffBrand(s) >= 62 && c.authenticity >= 45) {
      c.phase = 4;
      applyRawEffects(s, { local: 5, mediaSelf: 4, mediaOfficial: 3, political: 3, fanTrust: 2, cityBrand: 3 });
      addNews(s, { source: 'official', title: CITY_MAP[c.cityId].name + '获评“足球之城”：从场馆到城市名片', summary: '开园以来累计接待游客约 ' + Math.round(c.tourismTotal) + ' 万人次，足球城正尝试把赛事流量转化为城市日常。专家提醒：运营才是真正的考验。', tone: 'pos', tag: '足球城' });
      info.mature = true;
    }
    if (c.authenticity < 35 && c.opTurns >= 2) {
      applyRawEffects(s, { mediaSelf: -2.5, fanTrust: -1.5, risk: 2.5, cityBrand: -1 });
      addNews(s, { source: 'self', title: CITY_MAP[c.cityId].name + '足球城被指“形象工程”：本地人不去，游客不来了', summary: '评论指出，商业配套挤走社区空间、票价偏高，球场在非赛时大量闲置。', tone: 'neg', tag: '监督' });
      c.authenticity = clamp(c.authenticity + 1, 0, 100);
      info.backlash = true;
    }
    const rates = getCityRates(s);
    c.lastRates = rates; c.tourismRate = rates.tourism; c.jobs = rates.jobs; c.taxRate = rates.tax;
    c.tourismTotal = round1(c.tourismTotal + rates.tourism * 0.5);
    c.taxTotal = round1(c.taxTotal + rates.tax * 0.5);
    info.rates = rates; info.phase = c.phase;
    return info;
  }

  /* ============================================================
   * 事件系统
   * ============================================================ */
  function eventIntro(ev, s) { return typeof ev.intro === 'function' ? ev.intro(s) : ev.intro; }
  function eventChoices(ev, s) {
    return ev.choices.map(function (ch) {
      const eff = typeof ch.effects === 'function' ? (ch.effects(s) || {}) : (ch.effects || {});
      return { label: ch.label, detail: ch.detail || '', effects: eff, tokens: effectTokens(eff), watch: ch.watch || null, schedule: ch.schedule || null };
    });
  }
  function canTriggerEvent(s, ev) {
    if (!ev || ev.special) return false;
    const seen = s.events.seen[ev.id];
    if (ev.once && seen && seen.count > 0) return false;
    const cd = ev.cooldown == null ? 3 : ev.cooldown;
    if (seen && s.turn - seen.lastTurn < cd) return false;
    if (typeof ev.when === 'function') {
      try { if (!ev.when(s)) return false; } catch (e) { return false; }
    }
    return true;
  }
  function canCrisis(s, id) {
    const ev = EVENT_MAP[id];
    if (!ev) return false;
    if (s.events.pending.indexOf(id) >= 0) return false;
    const seen = s.events.seen[id];
    const cd = ev.cooldown == null ? 2 : ev.cooldown;
    if (seen && s.turn - seen.lastTurn < cd) return false;
    return true;
  }
  function pickCrisis(s) {
    if (s.flags.investigationDue && s.events.pending.indexOf('crisis_investigation') < 0) {
      s.flags.investigationDue = false;
      return 'crisis_investigation';
    }
    const order = [
      ['crisis_deficit', s.funds < 0],
      ['crisis_bureau', s.political <= 28 || s.factions.bureau <= 26],
      ['crisis_edu', s.factions.edu <= 26],
      ['crisis_capital', s.factions.capital <= 26],
      ['crisis_local', s.factions.local <= 26],
      ['crisis_media', s.factions.media <= 26 || s.metrics.mediaSelf <= 26],
      ['crisis_players', s.factions.players <= 26],
      ['crisis_grassroots', s.factions.grassroots <= 26]
    ];
    for (let i = 0; i < order.length; i++) {
      if (order[i][1] && canCrisis(s, order[i][0])) return order[i][0];
    }
    return null;
  }
  function generateEventsForTurn(s) {
    const pending = [];
    function push(id) { if (id && pending.indexOf(id) < 0 && s.events.pending.indexOf(id) < 0) pending.push(id); }
    const keep = [];
    s.events.scheduled.forEach(function (item) {
      if (item.dueTurn <= s.turn) push(item.id); else keep.push(item);
    });
    s.events.scheduled = keep;
    if (s.turn === 0) pending.unshift('opening');
    else if (s.turn === 8) pending.unshift('second_term_opening');
    if (s.turn !== 0) {
      const cid = pickCrisis(s);
      if (cid && pending.indexOf(cid) < 0) pending.push(cid);
    }
    const target = 2;
    let guard = 0;
    while (pending.length < target && guard < 80) {
      guard++;
      const cands = D.EVENTS.filter(function (ev) { return !ev.special && pending.indexOf(ev.id) < 0 && canTriggerEvent(s, ev); });
      if (!cands.length) break;
      const chosen = pickWeighted(s, cands);
      pending.push(chosen.id);
    }
    s.events.pending = pending;
    return pending;
  }

  function upsertWatch(s, watch) {
    if (!watch) return;
    s.watchlist = s.watchlist.filter(function (w) { return w.key !== watch.key; });
    s.watchlist.push({ key: watch.key, text: watch.text, severity: watch.severity || 'mid', turn: s.turn, year: 2026 + Math.floor(Math.max(0, s.turn) / 2) });
  }
  function removeWatch(s, key) {
    s.watchlist = s.watchlist.filter(function (w) { return w.key !== key; });
  }

  function resolveEventChoice(s, choiceIndex) {
    if (!s.events.pending.length) return { ok: false, reason: '当前没有待办事件' };
    const evId = s.events.pending[0];
    const ev = EVENT_MAP[evId];
    const ch = ev && ev.choices[choiceIndex];
    if (!ev || !ch) return { ok: false, reason: '无效的选项' };
    const eff = typeof ch.effects === 'function' ? (ch.effects(s) || {}) : (ch.effects || {});
    const tokens = applyRawEffects(s, eff);
    if (ch.flags) {
      Object.keys(ch.flags).forEach(function (k) { s.flags[k] = ch.flags[k]; });
    }
    if (ch.watch) upsertWatch(s, ch.watch);
    if (ch.schedule) s.events.scheduled.push({ id: ch.schedule.id, dueTurn: s.turn + ch.schedule.delay });
    const newsItems = !ch.news ? [] : (Array.isArray(ch.news) ? ch.news : [ch.news]);
    newsItems.forEach(function (n) { addNews(s, n); });
    if (ev.clearsWatch) removeWatch(s, ev.clearsWatch);
    const prev = s.events.seen[evId];
    s.events.seen[evId] = { lastTurn: s.turn, count: (prev && prev.count ? prev.count : 0) + 1 };
    s.events.pending.shift();
    const outcome = typeof ch.outcome === 'function' ? ch.outcome(s) : (ch.outcome || '');
    s.events.log.unshift({ turn: s.turn, year: 2026 + Math.floor(s.turn / 2), half: s.turn % 2, id: evId, title: ev.title, category: ev.category || '', choice: ch.label, outcome: outcome });
    if (s.events.log.length > 50) s.events.log.length = 50;
    clampAll(s);
    const newAch = checkAchievements(s);
    return { ok: true, eventId: evId, title: ev.title, category: ev.category || '', choiceLabel: ch.label, outcome: outcome, tokens: tokens, schedule: ch.schedule || null, watch: ch.watch || null, newAchievements: newAch };
  }

  function shouldForceOut(s) {
    if (s.flags.forcedOut) return s.flags.forcedOut;
    if (s.political <= 4) return '政治资本耗尽，执委会通过不信任案，你被迫提前结束任期。';
    return null;
  }

  /* ============================================================
   * 联赛模拟
   * ============================================================ */
  function compareClubs(a, b) {
    if (b.points !== a.points) return b.points - a.points;
    const gda = a.gf - a.ga, gdb = b.gf - b.ga;
    if (gdb !== gda) return gdb - gda;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.strength - a.strength;
  }
  function sortClubsList(list) { return (list || []).slice().sort(compareClubs); }
  function sortedClubs(s) { return sortClubsList(s.clubs); }
  function roundRobinRounds(n) {
    let arr = [];
    for (let i = 0; i < n; i++) arr.push(i);
    const rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) pairs.push([arr[i], arr[n - 1 - i]]);
      rounds.push(pairs);
      arr = [arr[0], arr[n - 1]].concat(arr.slice(1, n - 1));
    }
    return rounds;
  }

  /* ============================================================
   * 国内联赛金字塔：中超 / 中甲 / 中乙 / 中冠 / 业余大区赛
   * ============================================================ */
  const NORTH_CITY_KEYS = ['北京', '天津', '石家庄', '太原', '呼和浩特', '保定', '唐山', '秦皇岛', '济南', '青岛', '淄博', '烟台', '潍坊', '沈阳', '大连', '长春', '哈尔滨', '吉林', '西安', '咸阳', '宝鸡', '榆林', '兰州', '银川', '西宁', '乌鲁木齐', '洛阳', '郑州', '开封', '邯郸', '大同'];
  function geoOf(city) {
    const c = String(city || '');
    for (let i = 0; i < NORTH_CITY_KEYS.length; i++) if (c.indexOf(NORTH_CITY_KEYS[i]) >= 0) return 'north';
    return 'south';
  }
  function makeDomesticClub(def, tier) {
    const o = clone(def);
    o.tier = tier; o.points = 0; o.played = 0; o.w = 0; o.d = 0; o.l = 0; o.gf = 0; o.ga = 0;
    if (typeof o.titles !== 'number') o.titles = 0;
    o.crisisFlag = false;
    return o;
  }
  function createDomesticState() {
    const cl1 = (D.CL1_CLUBS || []).map(function (d) { return makeDomesticClub(d, 2); });
    const cl2 = (D.CL2_CLUBS || []).map(function (d) { return makeDomesticClub(d, 3); });
    assignCl2Groups(null, cl2);
    const cmcl = (D.CMCL_CLUBS || []).map(function (d) { return makeDomesticClub(d, 4); });
    const amateur = []; const regions = [];
    (D.AMATEUR_REGIONS || []).forEach(function (rg) {
      const ids = [];
      rg.clubs.forEach(function (def) {
        const c = makeDomesticClub(def, 5);
        c.regionId = rg.id; c.regionName = rg.name;
        amateur.push(c); ids.push(c.id);
      });
      regions.push({ id: rg.id, name: rg.name, color: rg.color, clubIds: ids });
    });
    return {
      divisions: { cl1: cl1, cl2: cl2, cmcl: cmcl, amateur: amateur },
      regions: regions, cl2: { finalGroups: null, phase: 'groups' },
      history: { cl1: [], cl2: [], cmcl: [], amateur: [] },
      pendingMovements: null, lastSeasonSummary: null
    };
  }
  function getDivisionClubs(s, key) {
    if (key === 'csl') return s.clubs || [];
    if (!s.domestic || !s.domestic.divisions) return [];
    return s.domestic.divisions[key] || [];
  }
  function getAllProClubs(s) {
    return (s.clubs || []).concat(getDivisionClubs(s, 'cl1'), getDivisionClubs(s, 'cl2'), getDivisionClubs(s, 'cmcl'));
  }
  function getAmateurRegionClubs(s, regionId) {
    if (!s.domestic) return [];
    const rg = s.domestic.regions.filter(function (r) { return r.id === regionId; })[0];
    if (!rg) return [];
    const all = getDivisionClubs(s, 'amateur');
    return all.filter(function (c) { return rg.clubIds.indexOf(c.id) >= 0; });
  }
  function resetClubStats(c) { c.points = 0; c.played = 0; c.w = 0; c.d = 0; c.l = 0; c.gf = 0; c.ga = 0; }
  function playRoundRobin(s, clubs, reverse) {
    if (!clubs || clubs.length < 2 || clubs.length % 2 !== 0) return;
    const rounds = roundRobinRounds(clubs.length);
    rounds.forEach(function (pairs) {
      pairs.forEach(function (pair) {
        let hi = pair[0], ai = pair[1];
        if (reverse) { const tmp = hi; hi = ai; ai = tmp; }
        const home = clubs[hi], away = clubs[ai];
        const hs = home.strength + (home.health - 65) * 0.05, as = away.strength + (away.health - 65) * 0.05;
        let edge = 0;
        if (home.style && away.style) {
          if (styleBeats(home.style, away.style)) edge = 1.2;
          else if (styleBeats(away.style, home.style)) edge = -1.2;
        }
        const diff = hs - as + edge;
        const lh = clamp(1.3 + diff * 0.05 + 0.18, 0.25, 4.0);
        const la = clamp(1.05 - diff * 0.045, 0.2, 3.6);
        const hg = Math.min(9, poisson(s, lh)), ag = Math.min(9, poisson(s, la));
        home.gf += hg; home.ga += ag; away.gf += ag; away.ga += hg; home.played++; away.played++;
        if (hg > ag) { home.w++; home.points += 3; away.l++; }
        else if (hg < ag) { away.w++; away.points += 3; home.l++; }
        else { home.d++; away.d++; home.points++; away.points++; }
      });
    });
  }
  function assignCl2Groups(s, clubs) {
    const north = clubs.filter(function (c) { return geoOf(c.city) === 'north'; }).sort(function (a, b) { return b.strength - a.strength; });
    const south = clubs.filter(function (c) { return geoOf(c.city) !== 'north'; }).sort(function (a, b) { return b.strength - a.strength; });
    const half = Math.floor(clubs.length / 2);
    while (north.length > half) south.push(north.pop());
    while (south.length > half) north.push(south.pop());
    // 若某区仍超员/不足（迁移或特殊规模），按实力均衡补齐
    while (north.length < half && south.length > 0) { south.sort(function (a, b) { return a.strength - b.strength; }); north.push(south.shift()); }
    while (south.length < half && north.length > 0) { north.sort(function (a, b) { return a.strength - b.strength; }); south.push(north.shift()); }
    clubs.forEach(function (c) { c.cl2Group = north.indexOf(c) >= 0 ? 'north' : 'south'; });
    return { north: north, south: south };
  }
  function buildCl2FinalGroups(s, north, south, season) {
    const n = sortClubsList(north), so = sortClubsList(south);
    const fg = {
      season: season,
      championship: n.slice(0, 4).concat(so.slice(0, 4)).map(function (c) { return c.id; }),
      relegA: n.slice(4).map(function (c) { return c.id; }),
      relegB: so.slice(4).map(function (c) { return c.id; })
    };
    s.domestic.cl2.finalGroups = fg;
    return fg;
  }
  function simulateLowerDivisions(s, season, half) {
    const d = s.domestic;
    const summary = {};
    // 中甲：16 队双循环 30 轮
    const cl1 = d.divisions.cl1;
    if (half === 0) cl1.forEach(resetClubStats);
    playRoundRobin(s, cl1, half === 1);
    const cl1Sorted = sortClubsList(cl1);
    summary.cl1Leader = cl1Sorted[0] ? cl1Sorted[0].name : '';
    // 中乙：24 队，南北分区 → 争冠组 / 保级A组 / 保级B组
    const cl2 = d.divisions.cl2;
    if (half === 0) {
      cl2.forEach(resetClubStats);
      const gr = assignCl2Groups(s, cl2);
      playRoundRobin(s, gr.north, false); playRoundRobin(s, gr.south, false);
      const fg = buildCl2FinalGroups(s, gr.north, gr.south, season);
      const nTop = gr.north.slice().sort(compareClubs).slice(0, 4).map(function (c) { return c.name; });
      const sTop = gr.south.slice().sort(compareClubs).slice(0, 4).map(function (c) { return c.name; });
      addNews(s, { source: 'pro', title: '中乙分区赛收官：南北区前四会师争冠组', summary: '北区前四：' + nTop.join('、') + '；南区前四：' + sTop.join('、') + '。其余 16 队进入两个保级组，决赛阶段将带入第一阶段积分。', tone: 'neu', tag: '中乙' });
      summary.cl2 = { phase: 'groups', northLeader: sortClubsList(gr.north)[0].name, southLeader: sortClubsList(gr.south)[0].name };
    } else {
      let fg = d.cl2.finalGroups;
      if (!fg || fg.season !== season) {
        if (cl2.every(function (c) { return c.played === 0; })) {
          const gr0 = assignCl2Groups(s, cl2);
          playRoundRobin(s, gr0.north, false); playRoundRobin(s, gr0.south, false);
          fg = buildCl2FinalGroups(s, gr0.north, gr0.south, season);
        } else {
          fg = { season: season, championship: [], relegA: [], relegB: [] };
        }
      }
      const byId = {}; cl2.forEach(function (c) { byId[c.id] = c; });
      ['championship', 'relegA', 'relegB'].forEach(function (key) {
        const group = (fg[key] || []).map(function (id) { return byId[id]; }).filter(Boolean);
        playRoundRobin(s, group, false);
      });
      summary.cl2 = { phase: 'finals' };
    }
    // 中冠：16 队全国总决赛双循环
    const cmcl = d.divisions.cmcl;
    if (half === 0) cmcl.forEach(resetClubStats);
    playRoundRobin(s, cmcl, half === 1);
    summary.cmclLeader = sortClubsList(cmcl)[0] ? sortClubsList(cmcl)[0].name : '';
    // 业余联赛：六大赛区各 8 队，双循环 14 轮
    const am = d.divisions.amateur;
    if (half === 0) am.forEach(resetClubStats);
    d.regions.forEach(function (rg) {
      const list = getAmateurRegionClubs(s, rg.id);
      playRoundRobin(s, list, half === 1);
    });
    if (half === 0) {
      addNews(s, { source: 'pro', title: '中甲半程：' + summary.cl1Leader + '领跑；中冠半程：' + summary.cmclLeader + '领跑', summary: '中甲与中冠均进入下半程冲刺，业余联赛六大赛区冠军之争也渐入白热化。', tone: 'neu', tag: '联赛' });
    }
    return summary;
  }
  function processDomesticSeasonEnd(s, season) {
    const d = s.domestic;
    const pm = { season: season };
    const cslSorted = sortedClubs(s);
    pm.cslRelegated = cslSorted.slice(-2).map(function (c) { return c.id; });
    const cslRelegatedNames = cslSorted.slice(-2).map(function (c) { return c.name; });
    const cl1Sorted = sortClubsList(d.divisions.cl1);
    const cl1Champion = cl1Sorted[0];
    pm.cl1Promoted = cl1Sorted.slice(0, 2).map(function (c) { return c.id; });
    pm.cl1Relegated = cl1Sorted.slice(-2).map(function (c) { return c.id; });
    const cl2 = d.divisions.cl2; const fg = d.cl2.finalGroups;
    let champGroup = [], relegA = [], relegB = [];
    if (fg && fg.season === season) {
      const byId = {}; cl2.forEach(function (c) { byId[c.id] = c; });
      champGroup = sortClubsList((fg.championship || []).map(function (id) { return byId[id]; }).filter(Boolean));
      relegA = sortClubsList((fg.relegA || []).map(function (id) { return byId[id]; }).filter(Boolean));
      relegB = sortClubsList((fg.relegB || []).map(function (id) { return byId[id]; }).filter(Boolean));
    } else {
      const all = sortClubsList(cl2); champGroup = all.slice(0, 8); relegA = all.slice(8, 16); relegB = all.slice(16, 24);
    }
    pm.cl2Promoted = champGroup.slice(0, 2).map(function (c) { return c.id; });
    const cl2Pool = relegA.slice(-2).concat(relegB.slice(-2));
    const cmclSorted = sortClubsList(d.divisions.cmcl);
    const cmclTop = cmclSorted.slice(0, 3);
    const cmcl4 = cmclSorted[3];
    pm.cmclRelegated = cmclSorted.slice(-4).map(function (c) { return c.id; });
    const regionChamps = [];
    d.regions.forEach(function (rg) {
      const list = sortClubsList(getAmateurRegionClubs(s, rg.id));
      if (list[0]) regionChamps.push({ regionId: rg.id, regionName: rg.name, club: list[0] });
    });
    regionChamps.sort(function (a, b) { return compareClubs(a.club, b.club) || (b.club.strength - a.club.strength); });
    const amPromoted = regionChamps.slice(0, 4).map(function (x) { return x.club; });
    pm.amateurPromoted = amPromoted.map(function (c) { return c.id; });
    // 中冠第4名 vs U20联赛冠军附加赛
    let playoff = { opponent: 'U20联赛冠军', cmcl4: cmcl4 ? cmcl4.name : '—', winner: '—', score: '—', reprieved: null };
    let cmclPromoted = cmclTop.slice();
    let cl2RelegatedFinal = cl2Pool.slice();
    if (cmcl4) {
      const u20Power = 36 + s.metrics.youthStrength * 0.30 + (s.metrics.youthQuality - 40) * 0.08 + randInt(s, -4, 4);
      const cmcl4Power = cmcl4.strength + randInt(s, -3, 3) + (s.metrics.leagueHealth - 50) * 0.03;
      if (cmcl4Power >= u20Power) {
        cmclPromoted = cmclSorted.slice(0, 4); playoff.winner = cmcl4.name; playoff.score = '胜';
      } else {
        const poolSorted = sortClubsList(cl2Pool);
        const reprieved = poolSorted[0];
        cl2RelegatedFinal = poolSorted.slice(1);
        playoff.winner = 'U20联赛冠军'; playoff.score = '负'; playoff.reprieved = reprieved ? reprieved.name : null;
      }
    }
    pm.cmclPromoted = cmclPromoted.map(function (c) { return c.id; });
    pm.cl2Relegated = cl2RelegatedFinal.map(function (c) { return c.id; });
    d.pendingMovements = pm;
    const names = function (arr) { return arr.map(function (c) { return c.name; }); };
    const summary = {
      season: season,
      csl: { champion: cslSorted[0].name, runnerUp: cslSorted[1].name, relegated: cslRelegatedNames },
      cl1: { champion: cl1Champion.name, runnerUp: cl1Sorted[1].name, promoted: names(cl1Sorted.slice(0, 2)), relegated: names(cl1Sorted.slice(-2)) },
      cl2: { champion: champGroup[0] ? champGroup[0].name : '—', runnerUp: champGroup[1] ? champGroup[1].name : '—', promoted: names(champGroup.slice(0, 2)), relegated: names(cl2RelegatedFinal) },
      cmcl: { champion: cmclSorted[0].name, runnerUp: cmclSorted[1].name, promoted: names(cmclPromoted), relegated: names(cmclSorted.slice(-4)), playoff: playoff },
      amateur: { champions: regionChamps.map(function (x) { return { region: x.regionName, club: x.club.name }; }), promoted: names(amPromoted) }
    };
    d.lastSeasonSummary = summary;
    // 历史记录
    function pushHist(key, rec) { d.history[key].unshift(rec); if (d.history[key].length > 12) d.history[key].length = 12; }
    pushHist('cl1', { year: season, champion: summary.cl1.champion, runnerUp: summary.cl1.runnerUp, promoted: summary.cl1.promoted, relegated: summary.cl1.relegated });
    pushHist('cl2', { year: season, champion: summary.cl2.champion, runnerUp: summary.cl2.runnerUp, promoted: summary.cl2.promoted, relegated: summary.cl2.relegated });
    pushHist('cmcl', { year: season, champion: summary.cmcl.champion, runnerUp: summary.cmcl.runnerUp, promoted: summary.cmcl.promoted, relegated: summary.cmcl.relegated, playoff: playoff });
    pushHist('amateur', { year: season, champions: summary.amateur.champions, promoted: summary.amateur.promoted });
    // 新闻
    addNews(s, { source: 'pro', title: '中超大结局：' + summary.csl.champion + '夺冠，' + summary.csl.relegated.join('、') + '降入中甲', summary: '中超赛季收官：' + summary.csl.champion + '登顶，' + summary.csl.runnerUp + '获得亚军；' + summary.csl.relegated.join('、') + '排名末两位，下赛季征战中甲。', tone: 'neu', tag: '中超' });
    addNews(s, { source: 'official', title: '中甲大结局：' + summary.cl1.champion + '夺冠冲超，' + summary.cl1.relegated.join('、') + '降入中乙', summary: summary.cl1.promoted.join('、') + '获得中甲前两名，升入下赛季中超；' + summary.cl1.relegated.join('、') + '降入中乙。', tone: 'pos', tag: '中甲' });
    addNews(s, { source: 'official', title: '中乙大结局：' + summary.cl2.champion + '夺冠，' + summary.cl2.promoted.join('、') + '升入中甲', summary: '中乙争冠组战罢，' + summary.cl2.promoted.join('、') + '获得前两名升入中甲；' + (summary.cl2.relegated.length ? summary.cl2.relegated.join('、') + '降入中冠。' : '') + '本赛季中乙保级组竞争惨烈。', tone: 'pos', tag: '中乙' });
    addNews(s, { source: 'pro', title: '中冠大结局：' + summary.cmcl.champion + '夺冠，' + summary.cmcl.promoted.join('、') + '升入中乙', summary: '中冠全国总决赛收官：前三名直接升级；第4名' + summary.cmcl.playoff.cmcl4 + (summary.cmcl.playoff.score === '胜' ? '在附加赛中击败U20联赛冠军，拿到最后一张中乙门票。' : '在附加赛中不敌U20联赛冠军；按规定，中乙保级组成绩最好的降级队' + (summary.cmcl.playoff.reprieved || '—') + '获递补留级，中冠仅前三名升级。') + summary.cmcl.relegated.join('、') + '降入业余联赛。', tone: 'pos', tag: '中冠' });
    addNews(s, { source: 'self', title: '业余联赛大区赛收官：' + summary.amateur.champions.map(function (x) { return x.region + ' ' + x.club; }).join('、'), summary: '六大赛区冠军全部产生，' + summary.amateur.promoted.join('、') + '凭借赛区冠军积分排名前四，获得下赛季中冠资格。', tone: 'pos', tag: '业余联赛' });
    return summary;
  }
  function applyDomesticMovements(s) {
    const d = s.domestic; const pm = d.pendingMovements;
    if (!pm) return;
    const divisions = d.divisions;
    const pick = function (arr, ids) { return arr.filter(function (c) { return ids.indexOf(c.id) >= 0; }); };
    const relegatedCsl = pick(s.clubs, pm.cslRelegated);
    const promotedCl1 = pick(divisions.cl1, pm.cl1Promoted);
    const relegatedCl1 = pick(divisions.cl1, pm.cl1Relegated);
    const promotedCl2 = pick(divisions.cl2, pm.cl2Promoted);
    const relegatedCl2 = pick(divisions.cl2, pm.cl2Relegated);
    const promotedCmcl = pick(divisions.cmcl, pm.cmclPromoted);
    const relegatedCmcl = pick(divisions.cmcl, pm.cmclRelegated);
    const promotedAm = pick(divisions.amateur, pm.amateurPromoted);
    s.clubs = s.clubs.filter(function (c) { return pm.cslRelegated.indexOf(c.id) < 0; }).concat(promotedCl1);
    divisions.cl1 = divisions.cl1.filter(function (c) { return pm.cl1Promoted.indexOf(c.id) < 0 && pm.cl1Relegated.indexOf(c.id) < 0; }).concat(relegatedCsl, promotedCl2);
    divisions.cl2 = divisions.cl2.filter(function (c) { return pm.cl2Promoted.indexOf(c.id) < 0 && pm.cl2Relegated.indexOf(c.id) < 0; }).concat(relegatedCl1, promotedCmcl);
    divisions.cmcl = divisions.cmcl.filter(function (c) { return pm.cmclPromoted.indexOf(c.id) < 0 && pm.cmclRelegated.indexOf(c.id) < 0; }).concat(relegatedCl2, promotedAm);
    // 业余联赛：升级队离区，中冠降级队补入空位
    divisions.amateur = divisions.amateur.filter(function (c) { return pm.amateurPromoted.indexOf(c.id) < 0; });
    d.regions.forEach(function (rg) { rg.clubIds = rg.clubIds.filter(function (id) { return pm.amateurPromoted.indexOf(id) < 0; }); });
    relegatedCmcl.forEach(function (c) {
      const pref = geoOf(c.city) === 'north' ? ['north', 'northwest', 'central', 'east', 'southwest', 'south'] : ['south', 'east', 'southwest', 'central', 'northwest', 'north'];
      let target = null;
      for (let i = 0; i < pref.length; i++) { const rg = d.regions.filter(function (r) { return r.id === pref[i]; })[0]; if (rg && rg.clubIds.length < 8) { target = rg; break; } }
      if (!target) target = d.regions.filter(function (r) { return r.clubIds.length < 8; })[0];
      if (target) { target.clubIds.push(c.id); c.regionId = target.id; c.regionName = target.name; }
      divisions.amateur.push(c);
    });
    // 等级、实力与健康度调整
    s.clubs.forEach(function (c) { c.tier = 1; });
    divisions.cl1.forEach(function (c) { c.tier = 2; });
    divisions.cl2.forEach(function (c) { c.tier = 3; });
    divisions.cmcl.forEach(function (c) { c.tier = 4; });
    divisions.amateur.forEach(function (c) { c.tier = 5; });
    promotedCl1.forEach(function (c) {
      c.strength = clamp(round1(c.strength + 2.2), 42, 86); c.health = clamp(c.health + 5, 20, 100);
      if (!c.star) { const stars = ['马科斯·席尔瓦', '卢卡斯·佩雷拉', '伊万·彼得罗维奇', '奥马尔·哈桑', '拉斐尔·科斯塔', '丹尼尔·奥科耶', '费利佩·桑托斯', '布鲁诺·阿尔维斯']; c.star = stars[c.id.charCodeAt(c.id.length - 1) % stars.length]; c.alt1 = c.name + '·9号'; c.alt2 = c.name + '·10号'; }
    });
    promotedCl2.forEach(function (c) { c.strength = clamp(round1(c.strength + 2.0), 42, 86); c.health = clamp(c.health + 4, 20, 100); });
    promotedCmcl.forEach(function (c) { c.strength = clamp(round1(c.strength + 2.5), 40, 82); c.health = clamp(c.health + 6, 20, 100); });
    promotedAm.forEach(function (c) { c.strength = clamp(round1(c.strength + 2.0), 38, 78); c.health = clamp(c.health + 4, 20, 100); });
    relegatedCsl.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.5), 42, 86); c.health = clamp(c.health - 4, 15, 100); });
    relegatedCl1.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.2), 40, 84); c.health = clamp(c.health - 4, 15, 100); });
    relegatedCl2.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.5), 38, 82); c.health = clamp(c.health - 5, 15, 100); });
    relegatedCmcl.forEach(function (c) { c.strength = clamp(round1(c.strength - 1.5), 36, 78); c.health = clamp(c.health - 3, 15, 100); });
    // 新赛季重置
    getAllProClubs(s).forEach(resetClubStats);
    divisions.amateur.forEach(resetClubStats);
    assignCl2Groups(null, divisions.cl2);
    d.cl2.finalGroups = null; d.cl2.phase = 'groups';
    d.pendingMovements = null;
  }

  function simulateLeagueHalf(s) {
    const season = 2026 + Math.floor(s.turn / 2), half = s.turn % 2;
    let clubs = s.clubs;
    const pull = (s.metrics.leagueHealth - 48) * 0.1 + (s.metrics.commercial - 40) * 0.03 + (s.factions.capital - 50) * 0.06 + policyLevel(s, 'club_governance') * 0.8 - (s.factions.local < 40 ? 0.5 : 0);
    const lowerPull = (s.metrics.leagueHealth - 48) * 0.08 + (s.metrics.commercial - 45) * 0.02 + (s.factions.capital - 50) * 0.05 + (s.factions.local - 50) * 0.03 + policyLevel(s, 'club_governance') * 0.7 - 0.2;
    getAllProClubs(s).forEach(function (c) {
      const tier = c.tier || 1;
      c.health = clamp(c.health + (tier === 1 ? pull : lowerPull) + (c.health < 50 ? 0.3 : 0), 0, 100);
      if (tier === 1 && c.health < 28 && !c.crisisFlag) {
        c.crisisFlag = true;
        applyRawEffects(s, { leagueHealth: -1.5, mediaSelf: -1.5, players: -2, fanTrust: -1 });
        addNews(s, { source: 'self', title: c.name + '被曝欠薪，准入资格亮红灯', summary: '球员与工作人员称已数月未领到足额工资，俱乐部投资人仍未现身。', tone: 'neg', tag: '联赛' });
      }
      if (c.health > 45) c.crisisFlag = false;
    });
    if (half === 0) {
      if (s.domestic && s.domestic.pendingMovements) { applyDomesticMovements(s); clubs = s.clubs; }
      clubs.forEach(function (c) { c.points = 0; c.played = 0; c.w = 0; c.d = 0; c.l = 0; c.gf = 0; c.ga = 0; });
      s.league.season = season;
      s.league.scorers = {};
    }
    const rounds = roundRobinRounds(clubs.length);
    rounds.forEach(function (pairs) {
      pairs.forEach(function (pair) {
        let hi = pair[0], ai = pair[1];
        if (half === 1) { const tmp = hi; hi = ai; ai = tmp; }
        const home = clubs[hi], away = clubs[ai];
        const hs = home.strength + (home.health - 65) * 0.06, as = away.strength + (away.health - 65) * 0.06;
        let edge = 0;
        if (home.style && away.style) {
          if (styleBeats(home.style, away.style)) edge = 1.5;
          else if (styleBeats(away.style, home.style)) edge = -1.5;
        }
        const diff = hs - as + edge;
        const lh = clamp(1.35 + diff * 0.055 + 0.15, 0.25, 4.0);
        const la = clamp(1.1 - diff * 0.05, 0.2, 3.6);
        const hg = Math.min(9, poisson(s, lh)), ag = Math.min(9, poisson(s, la));
        home.gf += hg; home.ga += ag; away.gf += ag; away.ga += hg; home.played++; away.played++;
        if (hg > ag) { home.w++; home.points += 3; away.l++; }
        else if (hg < ag) { away.w++; away.points += 3; home.l++; }
        else { home.d++; away.d++; home.points++; away.points++; }
        const addGoals = function (club, goals) {
          if (goals <= 0) return;
          const starG = Math.round(goals * 0.68);
          s.league.scorers[club.star] = (s.league.scorers[club.star] || 0) + starG;
          let rest = goals - starG;
          if (rest > 0) {
            const g1 = Math.ceil(rest * 0.6), g2 = rest - g1;
            if (g1 > 0) s.league.scorers[club.alt1] = (s.league.scorers[club.alt1] || 0) + g1;
            if (g2 > 0) s.league.scorers[club.alt2] = (s.league.scorers[club.alt2] || 0) + g2;
          }
        };
        addGoals(home, hg); addGoals(away, ag);
      });
    });
    const sorted = sortedClubs(s);
    const topScorers = Object.keys(s.league.scorers).map(function (name) { return { name: name, goals: s.league.scorers[name] }; }).sort(function (a, b) { return b.goals - a.goals; }).slice(0, 8);
    const info = { season: season, half: half, leader: sorted[0].name, topScorers: topScorers, champion: null, championPoints: null, runnerUp: null, topScorer: null, topScorerGoals: null };
    if (half === 0) {
      addNews(s, { source: 'pro', title: '中超半程：' + sorted[0].name + '领跑，' + sorted[1].name + '紧随其后', summary: '半程战罢，' + sorted[0].name + '以 ' + sorted[0].points + ' 分排名第一；射手榜上，' + topScorers[0].name + '以 ' + topScorers[0].goals + ' 球领跑。', tone: sorted[0].points >= 35 ? 'pos' : 'neu', tag: '中超' });
    } else {
      const champ = sorted[0], runner = sorted[1];
      info.champion = champ.name; info.championPoints = champ.points; info.runnerUp = runner.name;
      info.topScorer = topScorers[0].name; info.topScorerGoals = topScorers[0].goals;
      champ.titles = (champ.titles || 0) + 1;
      s.league.history.unshift({ year: season, champion: champ.name, runnerUp: runner.name, topScorer: info.topScorer, topScorerGoals: info.topScorerGoals, championPoints: champ.points });
      if (s.league.history.length > 12) s.league.history.length = 12;
      addNews(s, { source: 'official', title: champ.name + '夺得' + season + '赛季中超冠军', summary: champ.name + '以 ' + champ.points + ' 分捧杯，' + runner.name + '获得亚军；' + info.topScorer + '以 ' + info.topScorerGoals + ' 球获得金靴。', tone: 'pos', tag: '中超' });
      addNews(s, { source: 'self', title: '冠军之夜：' + champ.city + '全城刷屏，球迷高喊“明年亚冠看我们的”', summary: '夺冠消息登上同城热搜，' + champ.name + '主场周边交通一度瘫痪。', tone: 'pos', tag: '中超' });
      applyRawEffects(s, { fanTrust: 2, mediaSelf: 2, leagueHealth: 0.8 });
      sorted.forEach(function (c, idx) {
        let d = 0;
        if (idx === 0) d = 1.1; else if (idx < 3) d = 0.45; else if (idx >= 15) d = -1.2; else if (idx >= 13) d = -0.8;
        c.strength = clamp(round1(c.strength + d + (nextRand(s) - 0.5) * 0.6), 50, 86);
      });
    }
    if (s.domestic) {
      info.lower = simulateLowerDivisions(s, season, half);
      if (half === 1) info.seasonEnd = processDomesticSeasonEnd(s, season);
    }
    return info;
  }

  /* ============================================================
   * 国家队赛历模拟
   * ============================================================ */
  const TIERS = {
    u17: [
      { min: 76, tier: 6, label: '冠军', detail: 'U17 国少登顶亚洲，创造历史。', headline: '历史性夺冠！U17 国少登顶亚洲之巅' },
      { min: 70, tier: 5, label: '亚军', detail: '决赛惜败，但已锁定 U17 世界杯资格。', headline: 'U17 国少闯入亚洲杯决赛，遗憾收获亚军' },
      { min: 63, tier: 4, label: '四强（晋级 U17 世界杯）', detail: '闯入四强，拿到 U17 世界杯入场券。', headline: '突破！U17 国少闯入亚洲杯四强，晋级世界杯' },
      { min: 56, tier: 3, label: '八强', detail: '止步八强，但踢出了内容。', headline: 'U17 国少止步亚洲杯八强，技术风格获认可' },
      { min: 48, tier: 2, label: '小组出线', detail: '小组第二出线，淘汰赛首轮出局。', headline: 'U17 国少小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛一胜难求，提前告别。', headline: 'U17 国少亚洲杯小组出局，差距仍在' }
    ],
    u20: [
      { min: 78, tier: 6, label: '冠军', detail: 'U20 国青登顶亚洲，点燃中国足球的希望。', headline: '奇迹之夜！U20 国青夺得亚洲杯冠军' },
      { min: 72, tier: 5, label: '亚军', detail: '决赛惜败，但已晋级 U20 世界杯。', headline: 'U20 国青闯入亚洲杯决赛，收获亚军' },
      { min: 65, tier: 4, label: '四强（晋级 U20 世界杯）', detail: '闯入四强，拿到 U20 世界杯入场券。', headline: '时隔多年！U20 国青闯入亚洲杯四强，晋级世青赛' },
      { min: 58, tier: 3, label: '八强', detail: '闯入八强，距世青赛只差一步。', headline: 'U20 国青止步亚洲杯八强，虽败犹荣' },
      { min: 50, tier: 2, label: '小组出线', detail: '小组出线，淘汰赛首轮出局。', headline: 'U20 国青小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛未能出线，继续交学费。', headline: 'U20 国青亚洲杯小组出局，青训欠账仍在' }
    ],
    u23: [
      { min: 76, tier: 6, label: '冠军', detail: 'U23 国奥登顶亚洲，创造队史。', headline: '黄金一代！U23 国奥夺得亚洲冠军' },
      { min: 70, tier: 5, label: '亚军', detail: '决赛惜败，但已拿到奥运/世界大赛资格。', headline: 'U23 国奥闯入决赛，创造队史最佳战绩' },
      { min: 64, tier: 4, label: '四强（晋级奥运/创造历史）', detail: '闯入四强，拿到奥运或世界大赛入场券。', headline: '突破！U23 国奥闯入亚洲杯四强' },
      { min: 57, tier: 3, label: '八强', detail: '闯入八强，距亚洲顶级还差一步。', headline: 'U23 国奥止步八强，比赛内容获肯定' },
      { min: 49, tier: 2, label: '小组出线', detail: '小组出线，淘汰赛首轮出局。', headline: 'U23 国奥小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛出局，与亚洲强队差距明显。', headline: 'U23 国奥小组出局，奥运梦碎' }
    ],
    asian_cup: [
      { min: 84, tier: 6, label: '冠军', detail: '中国男足登顶亚洲杯，创造历史。', headline: '亚洲之巅！中国男足夺得亚洲杯冠军' },
      { min: 78, tier: 5, label: '亚军', detail: '决赛惜败，但已创造队史最佳战绩之一。', headline: '中国男足闯入亚洲杯决赛，收获亚军' },
      { min: 72, tier: 4, label: '四强', detail: '闯入四强，追平队史亚洲杯最佳战绩。', headline: '中国男足闯入亚洲杯四强，举国沸腾' },
      { min: 66, tier: 3, label: '八强', detail: '闯入八强，完成赛前目标。', headline: '中国男足晋级亚洲杯八强，完成既定目标' },
      { min: 61, tier: 2, label: '16 强', detail: '小组出线，淘汰赛首轮出局。', headline: '中国男足亚洲杯小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛未能出线，舆论再度失望。', headline: '中国男足亚洲杯小组出局，舆论哗然' }
    ],
    women_afc: [
      { min: 82, tier: 6, label: '冠军', detail: '女足重夺亚洲杯冠军，铿锵玫瑰再度绽放。', headline: '铿锵玫瑰！中国女足重夺亚洲杯冠军' },
      { min: 76, tier: 5, label: '亚军', detail: '闯入决赛，收获亚军。', headline: '中国女足闯入亚洲杯决赛，收获亚军' },
      { min: 67, tier: 4, label: '四强', detail: '闯入四强，完成新老交替的关键一步。', headline: '中国女足晋级亚洲杯四强' },
      { min: 55, tier: 3, label: '八强', detail: '止步八强，整体表现中规中矩。', headline: '中国女足止步亚洲杯八强，重建仍在路上' },
      { min: -99, tier: 1, label: '小组出局', detail: '小组赛出局，女足陷入低谷。', headline: '中国女足亚洲杯小组出局，警钟敲响' }
    ],
    women_wc: [
      { min: 86, tier: 6, label: '冠军', detail: '中国女足夺得世界杯冠军，创造历史。', headline: '世界之巅！中国女足夺得世界杯冠军' },
      { min: 80, tier: 5, label: '亚军', detail: '闯入世界杯决赛，收获亚军。', headline: '中国女足闯入世界杯决赛，创造历史' },
      { min: 74, tier: 4, label: '四强', detail: '闯入世界杯四强，追平历史最佳。', headline: '中国女足闯入世界杯四强！' },
      { min: 66, tier: 3, label: '八强', detail: '闯入世界杯八强，表现赢得尊重。', headline: '中国女足晋级世界杯八强' },
      { min: 59, tier: 2, label: '小组出线', detail: '小组出线，淘汰赛首轮出局。', headline: '中国女足世界杯小组出线，淘汰赛首轮止步' },
      { min: -99, tier: 1, label: '小组出局', detail: '世界杯小组出局，差距明显。', headline: '中国女足世界杯小组出局，重建路长' }
    ],
    women_oly: [
      { min: 80, tier: 6, label: '冠军（晋级奥运）', detail: '女足登顶亚洲区预选赛，强势晋级奥运。', headline: '中国女足强势晋级奥运会' },
      { min: 74, tier: 5, label: '亚军（晋级奥运）', detail: '闯入决赛，拿到奥运资格。', headline: '中国女足闯入奥预赛决赛，晋级奥运' },
      { min: 68, tier: 4, label: '四强（晋级奥运）', detail: '闯入四强，拿到奥运入场券。', headline: '中国女足晋级奥运会！' },
      { min: 60, tier: 3, label: '八强', detail: '止步八强，无缘奥运。', headline: '中国女足止步奥预赛八强，无缘奥运' },
      { min: -99, tier: 1, label: '预选赛出局', detail: '预选赛阶段出局，女足面临重建。', headline: '中国女足奥预赛出局，重建迫在眉睫' }
    ],
    wc_finals: [
      { min: 86, tier: 6, label: '冠军', detail: '中国男足夺得世界杯冠军，童话照进现实。', headline: '世界冠军！中国男足捧起大力神杯' },
      { min: 80, tier: 5, label: '亚军', detail: '闯入世界杯决赛，收获亚军。', headline: '中国男足闯入世界杯决赛，创造历史' },
      { min: 74, tier: 4, label: '四强', detail: '闯入世界杯四强，创造亚洲足球历史。', headline: '奇迹！中国男足闯入世界杯四强' },
      { min: 68, tier: 3, label: '八强', detail: '闯入世界杯八强，举国欢庆。', headline: '中国男足晋级世界杯八强！' },
      { min: 62, tier: 2, label: '小组出线', detail: '世界杯小组出线，淘汰赛首轮出局。', headline: '中国男足世界杯小组出线，创造历史' },
      { min: -99, tier: 1, label: '小组出局', detail: '世界杯小组出局，但站上正赛已是突破。', headline: '中国男足世界杯小组出局，三场过后看清差距' }
    ]
  };

  const FX_BY_KIND = {
    friendly: [null,
      { mediaSelf: -2, fanTrust: -1.5, political: -0.5 },
      { mediaSelf: -1, fanTrust: -0.5 },
      { mediaSelf: 0.5, fanTrust: 0.5 },
      { mediaSelf: 1.5, fanTrust: 1.2, political: 0.5 },
      { mediaSelf: 2.5, fanTrust: 1.8, political: 1 },
      { mediaSelf: 3.5, fanTrust: 2.5, political: 1.5 }
    ],
    asian_cup: [null,
      { mediaSelf: -4.5, fanTrust: -3.5, mediaOfficial: -2, political: -2.5 },
      { mediaSelf: 0.5, fanTrust: 0.5, political: 0.5 },
      { mediaSelf: 2.5, fanTrust: 2.5, mediaOfficial: 1.2, political: 1.5, seniorStrength: 0.2 },
      { mediaSelf: 4.5, fanTrust: 4.5, mediaOfficial: 2.5, political: 3, seniorStrength: 0.35 },
      { mediaSelf: 7.5, fanTrust: 7, mediaOfficial: 4.5, political: 5.5, seniorStrength: 0.55 },
      { mediaSelf: 11, fanTrust: 10, mediaOfficial: 7, political: 8.5, seniorStrength: 0.8 }
    ],
    wcq_r36_pass: [null, null, { mediaSelf: 1.2, fanTrust: 1.2, political: 0.6 }, null, null, null, null],
    wcq_r36_out: [null, { mediaSelf: -6, fanTrust: -5, mediaOfficial: -2.5, political: -4, seniorStrength: -0.2 }, null, null, null, null, null],
    wcq_r18_half: [null, { mediaSelf: -2, fanTrust: -1.5, political: -1 }, { mediaSelf: 1, fanTrust: 1, political: 0.5 }, null, null, null, null],
    wcq_r18_direct: [null, null, null, null, null, null, { fanTrust: 12, mediaSelf: 12, mediaOfficial: 8, political: 10, seniorStrength: 0.8 }],
    wcq_r18_r4: [null, null, null, { fanTrust: 3, mediaSelf: 3, mediaOfficial: 1.5, political: 2.5 }, { fanTrust: 5.5, mediaSelf: 5.5, mediaOfficial: 3, political: 4.5 }, null, null],
    wcq_r18_out: [null, { fanTrust: -5, mediaSelf: -6, mediaOfficial: -2.5, political: -4, seniorStrength: -0.2 }, null, null, null, null, null],
    wcq_r4_qualify: [null, null, null, null, null, null, { fanTrust: 12, mediaSelf: 12, mediaOfficial: 8, political: 10, seniorStrength: 0.5 }],
    wcq_r4_playoff: [null, null, null, { fanTrust: 3.5, mediaSelf: 3, mediaOfficial: 1.5, political: 2.5 }, null, null, null],
    wcq_r4_out: [null, { fanTrust: -4, mediaSelf: -5, mediaOfficial: -2, political: -3.5 }, null, null, null, null, null],
    wcq_playoff_qualify: [null, null, null, null, null, null, { fanTrust: 13, mediaSelf: 13, mediaOfficial: 8, political: 11, seniorStrength: 0.5 }],
    wcq_playoff_out: [null, { fanTrust: -2, mediaSelf: -3.5, mediaOfficial: -1.5, political: -2 }, null, null, null, null, null],
    wc_finals: [null,
      { fanTrust: -2, mediaSelf: -3, mediaOfficial: -1, political: -1 },
      { fanTrust: 5, mediaSelf: 5, mediaOfficial: 4, political: 4, seniorStrength: 0.2 },
      { fanTrust: 7.5, mediaSelf: 7.5, mediaOfficial: 5, political: 5.5, seniorStrength: 0.4 },
      { fanTrust: 12, mediaSelf: 12, mediaOfficial: 8, political: 8.5, seniorStrength: 0.8 },
      { fanTrust: 15, mediaSelf: 15, mediaOfficial: 10, political: 12, seniorStrength: 1.0 },
      { fanTrust: 20, mediaSelf: 20, mediaOfficial: 15, political: 15, seniorStrength: 1.5 }
    ],
    u17: [null,
      { mediaSelf: -1.5, fanTrust: -0.5 },
      { mediaSelf: 1, youthQuality: 0.1 },
      { mediaSelf: 2, fanTrust: 1, youthStrength: 0.2, youthQuality: 0.2 },
      { mediaSelf: 4, fanTrust: 2, political: 1.5, youthStrength: 0.5, youthQuality: 0.3, youthPop: 0.1 },
      { mediaSelf: 5.5, fanTrust: 3, political: 2.5, youthStrength: 0.7, youthQuality: 0.4, youthPop: 0.1 },
      { mediaSelf: 7.5, fanTrust: 5, political: 4, youthStrength: 1.0, youthQuality: 0.5, youthPop: 0.2 }
    ],
    u20: [null,
      { mediaSelf: -1.8, fanTrust: -0.6 },
      { mediaSelf: 1.2, youthQuality: 0.1 },
      { mediaSelf: 2.5, fanTrust: 1.2, youthStrength: 0.25, youthQuality: 0.2 },
      { mediaSelf: 4.5, fanTrust: 2.2, political: 1.8, youthStrength: 0.55, youthQuality: 0.3, youthPop: 0.1 },
      { mediaSelf: 6, fanTrust: 3.2, political: 2.8, youthStrength: 0.8, youthQuality: 0.4, youthPop: 0.1 },
      { mediaSelf: 8.5, fanTrust: 5.5, political: 4.5, youthStrength: 1.1, youthQuality: 0.5, youthPop: 0.2 }
    ],
    u23: [null,
      { mediaSelf: -2, fanTrust: -0.8 },
      { mediaSelf: 1.2, youthQuality: 0.1 },
      { mediaSelf: 2.5, fanTrust: 1.2, youthStrength: 0.25, youthQuality: 0.2 },
      { mediaSelf: 5, fanTrust: 2.5, political: 2, youthStrength: 0.6, youthQuality: 0.3, youthPop: 0.1 },
      { mediaSelf: 6.5, fanTrust: 3.5, political: 3.2, youthStrength: 0.85, youthQuality: 0.4, youthPop: 0.1 },
      { mediaSelf: 9, fanTrust: 6, political: 5, youthStrength: 1.2, youthQuality: 0.5, youthPop: 0.2 }
    ],
    women_asia: [null,
      { mediaSelf: -2.5, fanTrust: -2, mediaOfficial: -1.5, political: -1.5, womenStrength: -0.15 },
      { mediaSelf: 0.8, fanTrust: 0.8 },
      { mediaSelf: 1.5, fanTrust: 1.5, mediaOfficial: 1, political: 1, womenStrength: 0.1 },
      { mediaSelf: 4, fanTrust: 3.5, mediaOfficial: 3, political: 3, womenStrength: 0.35 },
      { mediaSelf: 6, fanTrust: 5.5, mediaOfficial: 4.5, political: 4.5, womenStrength: 0.55 },
      { mediaSelf: 9, fanTrust: 8, mediaOfficial: 6.5, political: 7, womenStrength: 0.8 }
    ],
    women_wc: [null,
      { mediaSelf: -2.5, fanTrust: -2, mediaOfficial: -1, political: -1 },
      { mediaSelf: 2.5, fanTrust: 2.5, mediaOfficial: 2, political: 2, womenStrength: 0.15 },
      { mediaSelf: 4.5, fanTrust: 4, mediaOfficial: 3.5, political: 3.5, womenStrength: 0.35 },
      { mediaSelf: 7, fanTrust: 6, mediaOfficial: 5, political: 5.5, womenStrength: 0.55 },
      { mediaSelf: 10, fanTrust: 8.5, mediaOfficial: 7, political: 8, womenStrength: 0.8 },
      { mediaSelf: 14, fanTrust: 12, mediaOfficial: 10, political: 11, womenStrength: 1.2 }
    ],
    women_oly: [null,
      { mediaSelf: -2, fanTrust: -1.5, mediaOfficial: -0.5 },
      { mediaSelf: 1, fanTrust: 1 },
      { mediaSelf: 2, fanTrust: 1.5, womenStrength: 0.2 },
      { mediaSelf: 4, fanTrust: 3.5, mediaOfficial: 2.5, political: 3, womenStrength: 0.5 },
      { mediaSelf: 5.5, fanTrust: 4.5, mediaOfficial: 3.5, political: 4, womenStrength: 0.7 },
      { mediaSelf: 7.5, fanTrust: 6, mediaOfficial: 5.5, political: 6, womenStrength: 1.0 }
    ]
  };

  function applyCompFlags(s, cfg) {
    const code = cfg.code || '', tier = cfg.tier;
    if (code === 'asian_cup') {
      const v = tier >= 4 ? 4 : tier === 3 ? 2 : tier === 2 ? 1 : 0;
      s.flags.asianCupBest = Math.max(s.flags.asianCupBest || 0, v);
    }
    if ((code === 'u20_afc' || code === 'u23_afc' || code === 'u23_asian') && tier >= 4) {
      s.flags.youthWorldCount = (s.flags.youthWorldCount || 0) + 1;
    }
    if (code === 'women_wc') s.flags.womenWorldCupBest = Math.max(s.flags.womenWorldCupBest || 0, tier);
    if (code === 'women_afc') s.flags.womenAsiaBest = Math.max(s.flags.womenAsiaBest || 0, tier);
  }

  function recordComp(s, cfg) {
    const base = (FX_BY_KIND[cfg.kind] && FX_BY_KIND[cfg.kind][cfg.tier]) || {};
    const fx = clone(base);
    if (cfg.extraFx) Object.keys(cfg.extraFx).forEach(function (k) { fx[k] = round2((fx[k] || 0) + cfg.extraFx[k]); });
    applyRawEffects(s, fx);
    applyCompFlags(s, cfg);
    let tactic = null;
    if (['senior', 'u17', 'u20', 'u23'].indexOf(cfg.team) >= 0 && s.tactics && s.youth) {
      const ti = getTacticInfo(s, cfg.team);
      tactic = { style: ti.style, name: ti.styleName, bonus: ti.bonus };
    }
    const res = {
      id: (s.national.results.length + 1), turn: s.turn, year: 2026 + Math.floor(s.turn / 2), half: s.turn % 2,
      code: cfg.code || '', kind: cfg.kind || '', team: cfg.team, name: cfg.name, label: cfg.label, tier: cfg.tier,
      score: cfg.score == null ? null : round1(cfg.score), detail: cfg.detail || '暂无详细战报',
      headline: cfg.headline || (cfg.name + '：' + cfg.label),
      tone: cfg.tone || (cfg.tier >= 4 ? 'pos' : (cfg.tier === 1 ? 'neg' : 'neu')),
      tactic: tactic, fx: fx
    };
    if (typeof cfg.after === 'function') cfg.after(res);
    s.national.results.unshift(res);
    if (s.national.results.length > 60) s.national.results.length = 60;
    addNews(s, { source: 'match', title: res.headline, summary: res.detail + '（' + cfg.name + '：' + cfg.label + '）', tone: res.tone, tag: '国家队' });
    return res;
  }

  function runCup(s, cfg, tiers, bonus) {
    const strength = getTeamStrength(s, cfg.team);
    const score = strength + (bonus || 0) + randInt(s, -6, 6);
    let chosen = tiers[tiers.length - 1];
    for (let i = 0; i < tiers.length; i++) { if (score >= tiers[i].min) { chosen = tiers[i]; break; } }
    return recordComp(s, { code: cfg.code, kind: cfg.kind, team: cfg.team, name: cfg.name, label: chosen.label, tier: chosen.tier, score: score, detail: chosen.detail, headline: chosen.headline, after: cfg.after });
  }

  function runFriendly(s, cfg) {
    const team = cfg.team || 'senior';
    const strength = getTeamStrength(s, team);
    const perf = strength + randInt(s, -8, 8);
    const diff = perf - strength;
    let tier, label, detail;
    if (diff >= 4) { tier = 4; label = '取胜，表现获认可'; detail = '热身赛取得积极结果，球队磨合有所进步。'; }
    else if (diff >= -3) { tier = 3; label = '达到练兵目的'; detail = '结果平稳，教练组考察了新人，也暴露出一些配合问题。'; }
    else if (diff >= -7) { tier = 2; label = '一平一负，暴露问题'; detail = '比赛内容一般，舆论对用人和战术提出质疑。'; }
    else { tier = 1; label = '失利，舆论不满'; detail = '热身赛表现低迷，球队承受不小压力。'; }
    return recordComp(s, { code: 'friendly', kind: 'friendly', team: team, name: cfg.name, label: label, tier: tier, score: perf, detail: detail });
  }

  function wcqQualify(s, w, via) {
    w.stage = 'qualified'; w.qualified = true; w.via = via;
    if (w.cycle === 2030) s.flags.wc2030 = true; else if (w.cycle === 2034) s.flags.wc2034 = true;
    if (!s.flags.wcQualified) s.flags.wcQualified = {};
    s.flags.wcQualified[w.cycle] = true;
  }

  function simR36(s, w) {
    const score = getTeamStrength(s, 'senior') + randInt(s, -3, 3);
    if (score >= 48) {
      w.r36Passed = true; w.stage = 'r18'; w.exitAt = null;
      return recordComp(s, { code: 'wcq_r36', kind: 'wcq_r36_pass', team: 'senior', name: w.cycle + '世预赛36强赛', label: '晋级18强赛', tier: 2, score: score, detail: '两回合总比分过关，国足进入18强赛。', headline: '国足晋级' + w.cycle + '世预赛18强赛，硬仗才刚刚开始' });
    }
    w.r36Passed = false; w.stage = 'eliminated'; w.exitAt = 'r36';
    return recordComp(s, { code: 'wcq_r36', kind: 'wcq_r36_out', team: 'senior', name: w.cycle + '世预赛36强赛', label: '爆冷出局', tier: 1, score: score, detail: '面对亚洲二三档对手未能过关，提前告别世界杯。', headline: '重磅：国足36强赛爆冷出局，无缘' + w.cycle + '世界杯', tone: 'neg' });
  }
  function simR18Start(s, w) {
    const total = clamp(Math.round(2 + (getTeamStrength(s, 'senior') - 56) * 0.55 + randInt(s, -2, 3)), 0, 22);
    const half1 = clamp(Math.round(total * 0.45 + randInt(s, -1, 1)), 0, 12);
    w.r18Total = total; w.stage = 'r18'; w.points = half1;
    const promising = half1 >= 5;
    return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_half', team: 'senior', name: w.cycle + '世预赛18强赛（半程）', label: '半程 ' + half1 + ' 分', tier: promising ? 2 : 1, score: getTeamStrength(s, 'senior'), detail: promising ? '半程战罢，国足仍保留出线希望，下半程每场都是决战。' : '半程积分落后，出线只剩理论可能。', headline: promising ? '18强赛半程：国足积 ' + half1 + ' 分，保留出线希望' : '18强赛半程：国足仅积 ' + half1 + ' 分，出线告急' });
  }
  function simR18Finish(s, w) {
    const total = w.r18Total || 0; w.points = total;
    if (total >= 14) {
      wcqQualify(s, w, 'r18');
      return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_direct', team: 'senior', name: w.cycle + '世预赛18强赛', label: '小组前二（' + total + '分），直通世界杯', tier: 6, score: getTeamStrength(s, 'senior'), detail: '18强赛战罢，国足排名小组前二，直通世界杯正赛！', headline: '圆梦！国足直通' + w.cycle + '世界杯', after: function () { } });
    }
    if (total >= 8) {
      w.stage = 'r4';
      const tier = total >= 11 ? 4 : 3;
      return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_r4', team: 'senior', name: w.cycle + '世预赛18强赛', label: '小组第3/4名（' + total + '分），晋级第四阶段', tier: tier, score: getTeamStrength(s, 'senior'), detail: '国足拿到小组第3/4名，进入世预赛第四阶段，仍有晋级世界杯的希望。', headline: '还有机会！国足晋级世预赛第四阶段' });
    }
    w.stage = 'eliminated'; w.exitAt = 'r18';
    return recordComp(s, { code: 'wcq_r18', kind: 'wcq_r18_out', team: 'senior', name: w.cycle + '世预赛18强赛', label: '小组出局（' + total + '分）', tier: 1, score: getTeamStrength(s, 'senior'), detail: '18强赛战罢，国足排名小组后两位，无缘' + w.cycle + '世界杯。', headline: '18强赛出局！国足再次无缘世界杯', tone: 'neg' });
  }
  function simR4(s, w) {
    const score = getTeamStrength(s, 'senior') + randInt(s, -3, 4);
    if (score >= 73) {
      wcqQualify(s, w, 'r4');
      return recordComp(s, { code: 'wcq_r4', kind: 'wcq_r4_qualify', team: 'senior', name: w.cycle + '世预赛第四阶段', label: '突围成功，晋级世界杯', tier: 6, score: score, detail: '第四阶段小组头名，国足拿到世界杯入场券！', headline: '从第四阶段杀出！国足晋级' + w.cycle + '世界杯' });
    }
    if (score >= 67) {
      w.stage = 'playoff';
      return recordComp(s, { code: 'wcq_r4', kind: 'wcq_r4_playoff', team: 'senior', name: w.cycle + '世预赛第四阶段', label: '小组第二，晋级洲际附加赛', tier: 3, score: score, detail: '第四阶段拿到小组第二，国足进入洲际附加赛，继续为世界杯席位而战。', headline: '最后一搏！国足晋级世预赛洲际附加赛' });
    }
    w.stage = 'eliminated'; w.exitAt = 'r4';
    return recordComp(s, { code: 'wcq_r4', kind: 'wcq_r4_out', team: 'senior', name: w.cycle + '世预赛第四阶段', label: '小组第三，遗憾出局', tier: 1, score: score, detail: '第四阶段未能突围，国足止步于世界杯大门之外。', headline: '遗憾！国足止步世预赛第四阶段', tone: 'neg' });
  }
  function simPlayoff(s, w) {
    const score = getTeamStrength(s, 'senior') + randInt(s, -4, 5);
    if (score >= 71) {
      wcqQualify(s, w, 'playoff');
      return recordComp(s, { code: 'wcq_playoff', kind: 'wcq_playoff_qualify', team: 'senior', name: w.cycle + '世预赛洲际附加赛', label: '附加赛突围，晋级世界杯', tier: 6, score: score, detail: '洲际附加赛取胜，国足搭上世界杯末班车！', headline: '奇迹！国足附加赛突围，晋级' + w.cycle + '世界杯' });
    }
    w.stage = 'eliminated'; w.exitAt = 'playoff';
    return recordComp(s, { code: 'wcq_playoff', kind: 'wcq_playoff_out', team: 'senior', name: w.cycle + '世预赛洲际附加赛', label: '附加赛惜败，无缘世界杯', tier: 1, score: score, detail: '距离世界杯只差一步，国足在附加赛中惜败。', headline: '只差一步！国足附加赛惜败，无缘' + w.cycle + '世界杯', tone: 'neg' });
  }

  function simulateNationalTurn(s) {
    const res = [], w = s.national.wcq, t = s.turn;
    function add(r) { if (r) res.push(r); }
    if (t === 0) {
      add(simR36(s, w));
      add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
      add(runCup(s, { code: 'women_afc', team: 'women', name: '女足亚洲杯', kind: 'women_asia' }, TIERS.women_afc));
    } else if (t === 1) {
      add(runFriendly(s, { team: 'senior', name: '东亚杯' }));
      add(runCup(s, { code: 'u23_asian', team: 'u23', name: '亚运会男足', kind: 'u23' }, TIERS.u23));
    } else if (t === 2) {
      add(runCup(s, { code: 'asian_cup', team: 'senior', name: '2027亚洲杯', kind: 'asian_cup' }, TIERS.asian_cup));
      add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
    } else if (t === 3) {
      if (w.r36Passed) add(simR18Start(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      if (s.metrics.womenStrength >= 50) add(runCup(s, { code: 'women_wc', team: 'women', name: '2027女足世界杯', kind: 'women_wc' }, TIERS.women_wc));
      else add(recordComp(s, { code: 'women_wc', kind: 'women_wc', team: 'women', name: '2027女足世界杯', label: '未获参赛资格', tier: 1, score: s.metrics.womenStrength, detail: '女足在预选赛阶段折戟，无缘世界杯。', headline: '女足无缘2027世界杯，重建之路漫长', tone: 'neg' }));
    } else if (t === 4) {
      if (w.stage === 'r18') add(simR18Finish(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
    } else if (t === 5) {
      if (w.stage === 'r4') add(simR4(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      add(runCup(s, { code: 'u23_afc', team: 'u23', name: 'U23亚洲杯暨奥运预选赛', kind: 'u23' }, TIERS.u23));
      add(runCup(s, { code: 'women_oly', team: 'women', name: '奥运会女足预选赛', kind: 'women_oly' }, TIERS.women_oly));
    } else if (t === 6) {
      if (w.stage === 'playoff') add(simPlayoff(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
      add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
    } else if (t === 7) {
      add(runFriendly(s, { team: 'senior', name: w.qualified ? '世界杯前哨战（国际热身赛）' : '东亚杯 / 新周期热身' }));
      add(runFriendly(s, { team: 'women', name: '女足国际邀请赛' }));
    } else if (t >= 8) {
      const block = Math.floor(t / 8);
      const phase = t % 8;
      const blockStartYear = 2026 + 4 * block;
      if (phase === 0) {
        add(runFriendly(s, { team: 'senior', name: w.qualified ? (w.cycle + '世界杯备战热身赛') : '新周期国际热身赛' }));
        add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
      } else if (phase === 1) {
        if (w.qualified && !w.played) {
          add(runCup(s, { code: 'wc_finals', team: 'senior', name: w.cycle + '世界杯', kind: 'wc_finals' }, TIERS.wc_finals, 2));
          w.played = true; w.stage = 'done';
        } else {
          add(runFriendly(s, { team: 'senior', name: '新周期国际热身赛' }));
        }
        add(runCup(s, { code: 'u23_asian', team: 'u23', name: '亚运会男足', kind: 'u23' }, TIERS.u23));
      } else if (phase === 2) {
        add(runCup(s, { code: 'asian_cup', team: 'senior', name: (2027 + 4 * block) + '亚洲杯', kind: 'asian_cup' }, TIERS.asian_cup));
        add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
        add(runCup(s, { code: 'women_afc', team: 'women', name: '女足亚洲杯', kind: 'women_asia' }, TIERS.women_afc));
      } else if (phase === 3) {
        w.cycle = 2030 + 4 * block; w.stage = 'pre'; w.r36Passed = false; w.r18Total = 0; w.points = 0; w.qualified = false; w.played = false; w.via = null; w.exitAt = null;
        add(simR36(s, w));
        add(runCup(s, { code: 'women_wc', team: 'women', name: (2027 + 4 * block) + '女足世界杯', kind: 'women_wc' }, TIERS.women_wc));
      } else if (phase === 4) {
        if (w.r36Passed) add(simR18Start(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
        add(runCup(s, { code: 'u17_afc', team: 'u17', name: 'U17亚洲杯', kind: 'u17' }, TIERS.u17));
      } else if (phase === 5) {
        if (w.stage === 'r18') add(simR18Finish(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
        add(runCup(s, { code: 'u23_afc', team: 'u23', name: 'U23亚洲杯暨奥运预选赛', kind: 'u23' }, TIERS.u23));
        add(runCup(s, { code: 'women_oly', team: 'women', name: '奥运会女足预选赛', kind: 'women_oly' }, TIERS.women_oly));
      } else if (phase === 6) {
        if (w.stage === 'r4') add(simR4(s, w)); else add(runFriendly(s, { team: 'senior', name: '国际热身赛' }));
        add(runCup(s, { code: 'u20_afc', team: 'u20', name: 'U20亚洲杯', kind: 'u20' }, TIERS.u20));
      } else if (phase === 7) {
        if (w.stage === 'playoff') add(simPlayoff(s, w)); else add(runFriendly(s, { team: 'senior', name: w.qualified ? (w.cycle + '世界杯前哨战') : '东亚杯 / 新周期热身' }));
        add(runFriendly(s, { team: 'women', name: '女足国际邀请赛' }));
      }
    }
    s.national.lastResults = res;
    return res;
  }

  function updatePlayers(s) {
    const m = s.metrics;
    s.players.forEach(function (p) {
      if (s.half === 1) p.age += 1;
      if (p.age <= 23) {
        const growth = (p.potential - p.ovr) * 0.07 + (m.youthQuality - 45) * 0.012 + ((policyLevel(s, 'study_abroad') >= 1 && p.status === '留洋') ? 0.25 : 0) + (p.agentId ? getAgentImpact(s, p, 'senior').dev : 0);
        p.ovr = round1(clamp(p.ovr + growth, 40, p.potential + 2));
      } else if (p.age <= 29) {
        const g = (p.potential - p.ovr) * 0.015 + (m.leagueHealth - 50) * 0.008;
        p.ovr = round1(clamp(p.ovr + g, 40, 99));
      } else {
        p.ovr = round1(clamp(p.ovr - 0.25 + (m.seniorStrength - 52) * 0.005, 35, 99));
      }
    });
  }

  /* ============================================================
   * WCQ 视图辅助
   * ============================================================ */
  function getWcqView(s) {
    const w = s.national.wcq;
    const steps = [
      { key: 'r36', name: '36强赛' }, { key: 'r18', name: '18强赛' }, { key: 'r4', name: '第四阶段' },
      { key: 'playoff', name: '附加赛' }, { key: 'wc', name: '世界杯' }
    ];
    let label = '', active = 0, qualified = w.qualified, failedAt = w.exitAt;
    if (w.stage === 'done') { label = '世界杯正赛已完赛'; active = 5; }
    else if (w.stage === 'qualified') { label = '已晋级世界杯' + (w.played ? '（正赛已完赛）' : ''); active = 5; }
    else if (w.stage === 'r4') { label = '第四阶段进行中'; active = 2; }
    else if (w.stage === 'playoff') { label = '洲际附加赛进行中'; active = 3; }
    else if (w.stage === 'r18') { label = '18强赛进行中 · 半程 ' + w.points + ' 分'; active = 1; }
    else if (w.stage === 'eliminated') { label = '已出局'; active = -1; }
    else { label = '备战中'; active = 0; }
    const via = w.via;
    const stepStates = steps.map(function (st, i) {
      if (qualified) {
        const viaIdx = via === 'r18' ? 1 : via === 'r4' ? 2 : 3;
        if (i <= viaIdx) return 'done';
        if (i === 4) return (w.played || w.stage === 'done') ? 'done' : 'active';
        return 'skip';
      }
      if (failedAt) {
        const failIdx = { r36: 0, r18: 1, r4: 2, playoff: 3 }[failedAt];
        if (i < failIdx) return 'done';
        if (i === failIdx) return 'failed';
        return 'pending';
      }
      if (i < active) return 'done';
      if (i === active) return 'active';
      return 'pending';
    });
    return { cycle: w.cycle, stage: w.stage, qualified: qualified, played: w.played, via: via, points: w.points, r18Total: w.r18Total, r36Passed: w.r36Passed, label: label, steps: steps.map(function (st, i) { return { key: st.key, name: st.name, state: stepStates[i] }; }) };
  }

  /* ============================================================
   * 成就
   * ============================================================ */
  function checkAchievements(s) {
    const newly = [];
    D.ACHIEVEMENTS.forEach(function (a) {
      if (s.achievements.some(function (x) { return x.id === a.id; })) return;
      let ok = false;
      try { ok = !!a.check(s); } catch (e) { ok = false; }
      if (ok) {
        const rec = { id: a.id, name: a.name, desc: a.desc, turn: s.turn, year: 2026 + Math.floor(Math.max(0, s.turn) / 2), half: Math.max(0, s.turn) % 2 };
        s.achievements.push(rec);
        newly.push({ id: a.id, name: a.name, desc: a.desc });
        addNews(s, { source: 'official', title: '里程碑：' + a.name, summary: a.desc + '。足协发布海报庆祝，球迷在评论区刷屏。', tone: 'pos', tag: '里程碑' });
      }
    });
    return newly;
  }

  /* ============================================================
   * 媒体生成
   * ============================================================ */
  function generateMedia(s, ctx) {
    const out = []; const m = s.metrics;
    function add(item) {
      if (s.news.slice(0, 16).some(function (n) { return n.title === item.title; })) return;
      out.push(addNews(s, item));
    }
    const results = ctx.results || [];
    const seniorRes = results.filter(function (r) { return r.team === 'senior'; });
    const youthRes = results.filter(function (r) { return r.team !== 'senior' && r.team !== 'women'; });
    const majorKinds = ['asian_cup', 'wcq_r36', 'wcq_r18', 'wcq_r4', 'wcq_playoff', 'wc_finals'];
    const isMajor = function (r) { return majorKinds.indexOf(r.kind) === 0; };
    const worstSenior = seniorRes.filter(isMajor).sort(function (a, b) { return a.tier - b.tier; })[0];
    const bestSenior = seniorRes.slice().sort(function (a, b) { return b.tier - a.tier; })[0];
    // 官方媒体
    if (worstSenior && worstSenior.tier === 1) {
      add({ source: 'official', title: '评论：' + worstSenior.name + '失利之后，改革更需要定力', summary: '官方媒体指出，比分暴露的是青训与联赛的长期欠账，不能因一场失利否定方向，也不能用“交学费”回避问题。', tone: 'neg', tag: '评论' });
    } else if (m.integrity >= 65 && s.risk <= 40) {
      add({ source: 'official', title: '官方媒体：足球领域政治生态持续向好', summary: '报道肯定足协在准入、裁判与青训资金监管上的整改成效，同时提醒“防止问题反弹”。', tone: 'pos', tag: '监督' });
    } else if (m.balance >= 62) {
      add({ source: 'official', title: '体教融合观察：踢球与读书，正在回到同一张课表', summary: '多所特色校与职业梯队开展“双师课堂”，家长最关心的升学通道有了更清晰的细则。', tone: 'pos', tag: '体教融合' });
    } else if (m.youthPop >= 20) {
      add({ source: 'official', title: '注册青少年球员回升，校园足球重燃热度', summary: '最新统计显示，注册青少年球员数量较上任之初明显增长，但基层教练与场地不足仍是短板。', tone: 'pos', tag: '青训' });
    } else if (m.mediaOfficial < 45) {
      add({ source: 'official', title: '评论：足球改革不能停在文件与口号之间', summary: '官方媒体批评部分改革举措“重部署、轻落实”，要求把青训与联赛的难点逐项拆解。', tone: 'neg', tag: '评论' });
    } else {
      add({ source: 'official', title: '足协部署下一阶段重点工作：稳联赛、抓青训、强监管', summary: '会议强调统筹发展与安全，既要尊重足球规律，也要回应群众关切。', tone: 'neu', tag: '时政' });
    }
    // 专业媒体
    if (ctx.cityInfo && ctx.cityInfo.opened) {
      add({ source: 'pro', title: '深度｜足球城开园：一场关于城市运营的长跑开始了', summary: '场馆只是起点。游客、就业与税收能否兑现，取决于未来两年的运营细节与社区参与。', tone: 'neu', tag: '深度' });
    } else if (ctx.cityInfo && ctx.cityInfo.mature) {
      add({ source: 'pro', title: '足球城样本：当一座城市决定把足球写进产业规划', summary: '从球场到社区、从青训到文旅，足球城开始产生可量化的就业与税收，但债务与同质化竞争仍待观察。', tone: 'pos', tag: '深度' });
    } else if (ctx.leagueInfo && ctx.leagueInfo.champion) {
      add({ source: 'pro', title: '中超赛季综述：冠军之外，联赛仍在寻找真正的竞争力', summary: ctx.leagueInfo.champion + '夺冠，但欠薪、外援依赖与青训出场时间仍是绕不开的话题。', tone: 'neu', tag: '战术板' });
    } else if (m.youthQuality >= 60) {
      add({ source: 'pro', title: '深度｜从选材到留洋：中国青训开始出现“产品线”', summary: '球探数据库、周末主客场联赛与留洋回流条款逐步衔接，专家提醒：别用下一批孩子的成绩去证明这一批改革。', tone: 'pos', tag: '深度' });
    } else if (s.policies.club_governance && s.factions.capital < 42) {
      add({ source: 'pro', title: '准入收紧之后：俱乐部投资人的耐心还剩多少？', summary: '多家俱乐部抱怨政策“一刀切”，但财务专家指出，没有约束的投入只会制造下一轮欠薪潮。', tone: 'neu', tag: '产业' });
    } else {
      add({ source: 'pro', title: '技术观察：国字号与青训的“风格断层”仍在', summary: '从 U17 到国家队，球队在由守转攻时的处理方式差异明显，统一技术大纲的必要性再次被提及。', tone: 'neu', tag: '技术' });
    }
    // 自媒体 1
    if (bestSenior && bestSenior.tier >= 4) {
      add({ source: 'self', title: '热搜第一！' + bestSenior.name + bestSenior.label + '，球迷：这次可以吹一年', summary: '赛后相关话题阅读量破亿，多地酒吧延长营业，网友开始认真讨论“能不能去世界杯”。', tone: 'pos', tag: '热搜' });
    } else if (worstSenior && worstSenior.tier === 1) {
      add({ source: 'self', title: '又扎心了！' + worstSenior.name + worstSenior.label + '，评论区大型破防现场', summary: '“从失望到习惯”的评论获赞最高，也有球迷把矛头指向青训与联赛：换教练解决不了根上的问题。', tone: 'neg', tag: '热搜' });
    } else if (youthRes.some(function (r) { return r.tier >= 4; })) {
      add({ source: 'self', title: '这批小孩有点东西！国少/国青表现刷屏，网友喊话：千万别拔苗助长', summary: '青训比赛片段在短视频平台热传，球迷一边兴奋，一边担心他们过早被商业与舆论包围。', tone: 'pos', tag: '热搜' });
    } else if (s.risk >= 65) {
      add({ source: 'self', title: '懂球的都懂：足协这摊子水，比想象中深', summary: '匿名帖梳理了近期项目审批与赞助合作中的“巧合”，点名要求足协公开账本。', tone: 'neg', tag: '监督' });
    } else if (m.fanTrust < 42) {
      add({ source: 'self', title: '心凉了？中超看台空座变多，球迷组织：不是不爱，是累了', summary: '票价、开球时间与球队成绩叠加，让不少死忠选择“用脚投票”。', tone: 'neg', tag: '看台' });
    } else {
      add({ source: 'self', title: '球迷热议：如果只能保留一项改革，你选青训、联赛还是反腐？', summary: '投票结果显示，青训与反腐几乎并列第一，评论区吵成一片：“没有清廉，钱都进不了操场。”', tone: 'neu', tag: '热议' });
    }
    // 自媒体 2
    if (s.city.phase >= 3) {
      const def = CITY_MAP[s.city.cityId];
      if (s.city.quality < 52) add({ source: 'self', title: '本地人吐槽' + def.name + '足球城：球场很气派，就是没人气', summary: '“白天没人，晚上没灯，周末没比赛”的短视频播放量破百万，评论区喊话运营方：先把社区联赛排满。', tone: 'neg', tag: '监督' });
      else if (s.city.authenticity < 42) add({ source: 'self', title: def.name + '足球城，别成了“地产城”', summary: '网友对比规划图与实景图，质疑商业地产挤占公共球场，呼吁公开项目收益与成本。', tone: 'neg', tag: '监督' });
      else if (s.news.slice(0, 10).some(function (n) { return n.title.indexOf(def.name + '足球城周末实录') >= 0; })) add({ source: 'self', title: def.name + '足球城“回头客”调查：本地人开始把球场当公园', summary: '随机采访的 20 位市民中，超过一半表示每个月至少会来一次；也有人提醒，别让商业活动把公共空间越挤越小。', tone: 'pos', tag: '足球城' });
      else add({ source: 'self', title: def.name + '足球城周末实录：球场、夜市和青训营，终于有了点生活气', summary: '本地博主探店视频获赞不少，评论区最集中的建议是：多留点免费场地给孩子。', tone: 'pos', tag: '足球城' });
    } else if (s.risk >= 55) {
      add({ source: 'self', title: '足协廉政风险拉响警报？这几个细节值得细品', summary: '从宴席合影到项目招标时间线，自媒体逐条梳理“巧合”，要求纪检部门介入。', tone: 'neg', tag: '监督' });
    } else if (m.balance < 40) {
      add({ source: 'self', title: '家长群吵翻了：踢球到底还有没有出路？', summary: '一边是俱乐部催着集训，一边是学校催着补课，体教“两张皮”让家长无所适从。', tone: 'neg', tag: '体教' });
    } else if (m.attendance >= 2.8) {
      add({ source: 'self', title: '中超球市回暖：周末去球场，成了年轻人的新社交', summary: '多座城市主场接近满座，球迷周边与球场餐饮生意明显变好。', tone: 'pos', tag: '看台' });
    } else {
      add({ source: 'self', title: '老球迷的忠告：别急着开香槟，也别急着骂街', summary: '一篇长文理性盘点本届足协的得与失，评论区难得出现了少见的耐心。', tone: 'neu', tag: '热议' });
    }
    return out;
  }

  /* ============================================================
   * 青训梯队成长与海外联赛互动
   * ============================================================ */
  const OVERSEAS_COSTS = { coop: 1.5, business: 3.5, export: 2 };

  function addYouthProspect(s, opts) {
    opts = opts || {};
    const y = s.youth;
    const age = opts.age || (nextRand(s) < 0.5 ? 13 : 15);
    let club = opts.clubId ? CLUB_MAP[opts.clubId] : null;
    if (!club && opts.style) {
      const match = (s.clubs || []).filter(function (c) { return c.style === opts.style; });
      if (match.length) club = match[randInt(s, 0, match.length - 1)];
    }
    if (!club) {
      const weighted = [];
      (s.clubs || []).forEach(function (c) { const w = Math.max(1, c.academyTier || 2); for (let i = 0; i < w; i++) weighted.push(c); });
      club = weighted[randInt(s, 0, weighted.length - 1)] || D.CLUBS[0];
    }
    const style = opts.style || club.style || 'possession';
    const pos = opts.pos || POSITIONS[randInt(s, 0, POSITIONS.length - 1)];
    const tierBonus = (club.academyTier || 2) - 1;
    const g = ageToGroup(age);
    const coach = y.coaches[g] || y.coaches.u19;
    const cq = coach ? coach.quality : 44;
    const ovr = clamp(round1(35 + tierBonus * 1.5 + (age - 8) * 1.5 + (s.metrics.youthQuality - 40) * 0.12 + randInt(s, -2, 3)), 33, 68);
    const potential = clamp(round1(ovr + randInt(s, 10, 22) + tierBonus * 2.4 + Math.max(0, cq - 42) * 0.18 + (age <= 11 ? 1.5 : 0) + (s.metrics.youthPop >= 30 ? 1 : 0)), 55, 90);
    const p = {
      id: 'y' + (++y.seq), name: genPlayerName(s), age: age, pos: pos, clubId: club.id, clubName: club.name + '青训学院',
      style: style, ovr: ovr, potential: potential, status: '梯队', trait: ageTrait(pos, style), intakeTurn: s.turn,
      fame: initialFame(ovr, potential, age, 'youth'), discipline: initialDiscipline(ovr, potential, age, 'youth', y.seq)
    };
    y.players.push(p);
    return p;
  }

  function updateCoachSystem(s, y) {
    const cp = policyLevel(s, 'coach_pipeline'), tech = policyLevel(s, 'technical_style'), campus = policyLevel(s, 'campus_football');
    const cs = y.coachSystem || (y.coachSystem = createInitialCoachSystem());
    cs._q = s.metrics.coachQuality; cs._cp = cp;
    const targetTotal = clamp(12000 + s.metrics.campusCoverage * 110 + s.metrics.youthPop * 150 + cp * 2600 + campus * 600 + tech * 500 + (s.factions.edu - 50) * 40 + (s.metrics.youthQuality - 40) * 60, 8000, 120000);
    cs.total = Math.round((cs.total || targetTotal) + (targetTotal - (cs.total || targetTotal)) * 0.08);
    const prevHigh = cs.license.b + cs.license.a + cs.license.pro;
    moveLicenseCounts(cs, 0.10);
    const newHigh = cs.license.b + cs.license.a + cs.license.pro;
    cs.graduates = (cs.actionGrads || 0) + Math.max(0, Math.round(newHigh - prevHigh));
    cs.actionGrads = 0;
    const targetLect = Math.round(80 + cp * 110 + s.metrics.coachQuality * 1.8 + tech * 20);
    cs.lecturers = Math.round((cs.lecturers || 0) + (targetLect - (cs.lecturers || 0)) * 0.12);
    let euroCoop = 0;
    D.OVERSEAS_LEAGUES.forEach(function (l) { if ((l.region === '欧洲五大' || l.region === '欧洲跳板') && getLeagueRelation(s, l.id) >= 55) euroCoop++; });
    const targetForeign = Math.round(8 + policyLevel(s, 'study_abroad') * 15 + euroCoop * 2);
    cs.foreign = Math.round((cs.foreign || 0) + (targetForeign - (cs.foreign || 0)) * 0.12);
    const w = {
      press: 0.16 + tech * 0.012, possession: 0.22 + tech * 0.015 + cp * 0.006, total: 0.06 + cp * 0.008,
      direct: Math.max(0.07, 0.13 - tech * 0.004), counter: 0.15, wings: 0.13, catenaccio: 0.06, vertical: 0.05 + tech * 0.01 + cp * 0.004
    };
    let sum = 0; TACTIC_ORDER.forEach(function (k) { sum += w[k] || 0; });
    const mix = {};
    TACTIC_ORDER.forEach(function (k) { mix[k] = Math.round((w[k] || 0) / sum * 1000) / 1000; });
    cs.styleMix = mix;
  }

  function updateYouthAtEndTurn(s) {
    const y = s.youth;
    if (!y) return { promoted: [], intake: 0, topProspect: null };
    const cp = policyLevel(s, 'coach_pipeline'), camp = policyLevel(s, 'campus_football'), tech = policyLevel(s, 'technical_style'), dual = policyLevel(s, 'dual_track');
    // 1) 各年龄段主教练成长：五项能力 + 流派熟练度
    Object.keys(y.coaches).forEach(function (k) {
      const c = ensureCoachShape(y.coaches[k], k);
      const early = (k === 'u9' || k === 'u11' || k === 'u13');
      const baseTarget = 30 + s.metrics.coachQuality * 0.5 + cp * 3.2 + (early ? camp * 0.8 : tech * 0.8);
      const targets = {
        tactical: clamp(baseTarget + 6, 30, 96), youthDev: clamp(baseTarget + 2, 30, 96), communication: clamp(baseTarget + 1, 30, 96),
        fitness: clamp(baseTarget - 3, 30, 92), gk: clamp(baseTarget - 8, 28, 90)
      };
      ['tactical', 'youthDev', 'communication', 'fitness', 'gk'].forEach(function (a) {
        c.attrs[a] = clamp(round1(c.attrs[a] + (targets[a] - c.attrs[a]) * 0.16), 20, 99);
      });
      c.quality = coachOverall(c); c.license = coachLicense(c.quality);
      const primaryTarget = clamp(72 + cp * 4 + (c.quality - 45) * 0.5 + (early ? 4 : 0), 60, 96);
      const secondaryTarget = clamp(56 + cp * 3 + (c.quality - 45) * 0.3, 50, 84);
      TACTIC_ORDER.forEach(function (sk) {
        let target = 32 + cp * 1.2 + Math.max(0, c.quality - 45) * 0.15;
        if (sk === c.style) target = primaryTarget; else if (sk === c.secondaryStyle) target = secondaryTarget;
        const rate = (sk === c.style || sk === c.secondaryStyle) ? 0.12 : 0.045;
        c.mastery[sk] = round1(clamp(c.mastery[sk] + (target - c.mastery[sk]) * rate, 20, 100));
      });
      if (c.staff) { c.staff.assistants = 2 + Math.floor(c.quality / 25); c.staff.analyst = c.quality >= 48 ? Math.max(1, c.staff.analyst || 1) : (c.staff.analyst || 0); }
    });
    // 2) 教练培养体系整体演进
    updateCoachSystem(s, y);
    // 3) 梯队球员成长（受主帅育才/战术能力与流派匹配影响）
    y.players.forEach(function (p) {
      if (s.half === 1) p.age += 1;
      const g = ageToGroup(p.age);
      const coach = y.coaches[g] || y.coaches.u19;
      const chosen = s.tactics.age[g];
      let growth = (p.potential - p.ovr) * 0.05 + (coach.quality - 45) * 0.006 + ((coach.attrs.youthDev || 45) - 45) * 0.01 + (s.metrics.youthQuality - 48) * 0.009;
      if (p.agentId) growth += getAgentImpact(s, p, 'youth').dev;
      if (p.style === chosen) growth += 0.16;
      if (p.style === coach.style) growth += 0.08;
      if (dual >= 1) growth += 0.04;
      if (tech >= 2 && (p.style === 'possession' || p.style === 'vertical' || p.style === 'total')) growth += 0.05;
      if (cp >= 2 && (p.style === 'press' || p.style === 'vertical')) growth += 0.04;
      p.ovr = round1(clamp(p.ovr + growth, 34, p.potential + 1));
    });
    // 4) 晋升：U19 达标者进入一线队与国家队考察名单
    const promote = y.players.filter(function (p) { return p.age >= 19 && p.age <= 22 && (p.ovr >= 68 || (p.potential >= 79 && p.ovr >= 64)); }).sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 2);
    const info = { promoted: [], intake: 0, topProspect: null };
    promote.forEach(function (p) {
      y.players = y.players.filter(function (x) { return x.id !== p.id; });
      const club = CLUB_MAP[p.clubId];
      const np = {
        id: p.id, name: p.name, pos: p.pos, age: p.age, club: club ? club.name : p.clubName, ovr: p.ovr, potential: p.potential,
        status: '青训晋升', style: p.style, note: '由' + (club ? club.name + '青训学院' : '青训体系') + '培养，主打风格：' + styleName(p.style) + '。',
        agentId: p.agentId || null,
        fame: p.fame != null ? p.fame : initialFame(p.ovr, p.potential, p.age, 'senior'),
        discipline: p.discipline != null ? p.discipline : initialDiscipline(p.ovr, p.potential, p.age, 'senior', 0)
      };
      s.players.push(np); y.promoted++; info.promoted.push(np.name);
      addNews(s, { source: 'pro', title: '青训成果：' + p.name + '升入一线队，进入国家队考察名单', summary: '这名 ' + p.age + ' 岁' + p.pos + '出自' + (club ? club.name + '青训学院' : '青训体系') + '，本赛季在梯队表现突出，已成为国字号与俱乐部关注的新星。', tone: 'pos', tag: '青训' });
    });
    y.players = y.players.filter(function (p) { return p.age <= 22; });
    // 5) 新苗补充：优先补满六个年龄段（每段至少 6 人），青训人口越高名额越多
    const bandCounts = {};
    AGE_GROUPS.forEach(function (g) { bandCounts[g.key] = y.players.filter(function (p) { return ageToGroup(p.age) === g.key; }).length; });
    const styleCounts = {}; TACTIC_ORDER.forEach(function (k) { styleCounts[k] = y.players.filter(function (p) { return p.style === k; }).length; });
    const pickStyle = function () {
      const low = TACTIC_ORDER.filter(function (k) { return styleCounts[k] < 3; }).sort(function (a, b) { return styleCounts[a] - styleCounts[b]; });
      if (!low.length) return null;
      styleCounts[low[0]]++;
      return low[0];
    };
    let intake = 0;
    AGE_GROUPS.forEach(function (g) {
      let missing = Math.max(0, 6 - bandCounts[g.key]);
      for (let i = 0; i < missing && intake < 3; i++) { addYouthProspect(s, { age: g.min + (i % 2), style: pickStyle() }); intake++; bandCounts[g.key]++; }
    });
    if (intake < 3 && s.metrics.youthPop >= 24 && y.players.length < 66) {
      const low = AGE_GROUPS.slice().sort(function (a, b) { return bandCounts[a.key] - bandCounts[b.key]; })[0];
      addYouthProspect(s, { age: low.min, style: pickStyle() }); intake++;
    }
    if (intake < 3 && s.metrics.youthPop >= 42 && y.players.length < 72) {
      const low = AGE_GROUPS.slice().sort(function (a, b) { return bandCounts[a.key] - bandCounts[b.key]; })[0];
      addYouthProspect(s, { age: low.min + 1, style: pickStyle() }); intake++;
    }
    y.intake += intake; info.intake = intake;
    const cands = y.players.slice().sort(function (a, b) { return b.potential - a.potential; });
    info.topProspect = cands[0] ? { name: cands[0].name, age: cands[0].age, potential: cands[0].potential, style: cands[0].style } : null;
    return info;
  }

  function getBestExportCandidate(s, leagueId) {
    const league = LEAGUE_MAP[leagueId];
    if (!league || !s.youth) return null;
    const cands = [];
    (s.youth.players || []).forEach(function (p) {
      if (p.age < 16 || p.age > 22) return;
      cands.push({ src: 'youth', id: p.id, name: p.name, age: p.age, pos: p.pos, style: p.style, ovr: p.ovr, potential: p.potential, clubName: p.clubName, fame: p.fame, discipline: p.discipline, agentId: p.agentId || null, score: p.potential + (p.style === league.style ? 4 : 0) + (p.age <= 19 ? 2 : 0) + (p.age <= 17 ? 1 : 0) });
    });
    (s.players || []).forEach(function (p) {
      if (p.age < 16 || p.age > 22) return;
      cands.push({ src: 'senior', id: p.id, name: p.name, age: p.age, pos: p.pos, style: p.style || 'possession', ovr: p.ovr, potential: p.potential, clubName: p.club, fame: p.fame, discipline: p.discipline, agentId: p.agentId || null, score: p.potential + (p.style === league.style ? 4 : 0) + 1 });
    });
    if (!cands.length) return null;
    cands.sort(function (a, b) { return b.score - a.score; });
    return cands[0];
  }

  function getOverseasActionState(s, leagueId, kind) {
    const league = LEAGUE_MAP[leagueId];
    if (!league) return { ok: false, reason: '未知联赛' };
    const cost = OVERSEAS_COSTS[kind];
    if (!cost) return { ok: false, reason: '未知操作' };
    const reasons = [];
    if (s.gameOver) reasons.push('任期已经结束');
    const dep = getActiveDepartment(s);
    if (dep && ['youth', 'national'].indexOf(dep.id) < 0) reasons.push('你现在的职务是「' + dep.role + '」，海外交流事务不在你的职责范围内');
    const key = kind + '_' + leagueId;
    if (s.flags.actionUsage && s.flags.actionUsage[key]) reasons.push('本阶段已执行');
    const rel = getLeagueRelation(s, leagueId);
    let cand = null;
    if (kind === 'coop') { if (rel >= 100) reasons.push('合作关系已满'); }
    else if (kind === 'business') { if (rel < 20) reasons.push('关系不足 20，需先深化合作'); }
    else if (kind === 'export') {
      if (rel < league.exportReq) reasons.push('关系需达到 ' + league.exportReq + '（当前 ' + Math.round(rel) + '）');
      cand = getBestExportCandidate(s, leagueId);
      if (!cand) reasons.push('暂无 16—22 岁可输送的新星');
    }
    if (s.ap < 1) reasons.push('行动点不足');
    if (s.funds < cost) reasons.push('资金不足（需要 ' + cost + ' 亿元）');
    return { ok: reasons.length === 0, reason: reasons.join('；'), cost: cost, ap: 1, candidate: cand, relation: rel };
  }

  function performOverseasAction(s, leagueId, kind) {
    const league = LEAGUE_MAP[leagueId];
    if (!league) return { ok: false, reason: '未知联赛' };
    const st = getOverseasActionState(s, leagueId, kind);
    if (!st.ok) return { ok: false, reason: st.reason };
    if (!s.overseas) s.overseas = createOverseasState();
    const relObj = s.overseas.leagues[leagueId];
    const cost = OVERSEAS_COSTS[kind];
    if (kind === 'coop') {
      s.ap -= 1; s.funds = round1(s.funds - cost);
      relObj.relation = clamp(relObj.relation + 10, 0, 100);
      applyRawEffects(s, { youthQuality: 0.2, coachQuality: 0.5, mediaSelf: 1 });
      s.flags.actionUsage['coop_' + leagueId] = true;
      addNews(s, { source: 'official', title: '足协与' + league.name + '达成青训与教练合作', summary: '双方将互派青训教练、共享球探数据，并为年轻球员建立试训与交流通道。对华关系提升至 ' + Math.round(relObj.relation) + '。', tone: 'pos', tag: '留洋' });
      clampAll(s);
      return { ok: true, message: '与' + league.name + '深化合作：关系 +10，青训质量 +0.2，教练水平 +0.5', newAchievements: checkAchievements(s) };
    }
    if (kind === 'business') {
      const revenue = round1(league.commercial * 0.058 + getLeagueRelation(s, leagueId) * 0.012);
      s.ap -= 1; s.funds = round1(s.funds - cost + revenue);
      relObj.relation = clamp(relObj.relation + 4, 0, 100);
      applyRawEffects(s, { commercial: 1.2, mediaSelf: 2, fanTrust: 1 });
      s.flags.actionUsage['biz_' + leagueId] = true;
      addNews(s, { source: 'pro', title: '海外商业赛落地：' + league.name + '球队来华，足协入账约 ' + revenue + ' 亿元', summary: '季前赛、转播合作与球迷活动打包签约，海外联赛商业价值开始反哺中国足球市场。', tone: 'pos', tag: '商业' });
      clampAll(s);
      return { ok: true, message: '与' + league.name + '举办商业赛事：收入 +' + revenue + ' 亿，支出 ' + cost + ' 亿，净变化 +' + round1(revenue - cost) + ' 亿；关系 +4', newAchievements: checkAchievements(s) };
    }
    if (kind === 'export') {
      const cand = st.candidate;
      if (!cand) return { ok: false, reason: '暂无可输送的新星' };
      s.ap -= 1; s.funds = round1(s.funds - cost);
      if (cand.src === 'youth') {
        s.youth.players = s.youth.players.filter(function (p) { return p.id !== cand.id; });
        s.youth.exports = (s.youth.exports || 0) + 1;
      } else {
        s.players = s.players.filter(function (p) { return p.id !== cand.id; });
        s.overseas.exports = (s.overseas.exports || 0) + 1;
      }
      const entry = {
        id: cand.id, name: cand.name, age: cand.age, pos: cand.pos, style: cand.style, ovr: cand.ovr, potential: cand.potential,
        leagueId: leagueId, clubName: league.country + '俱乐部', status: legionStatus(cand.ovr, league), sinceTurn: s.turn, apps: 0, goals: 0, source: cand.src === 'youth' ? '青训选送' : '国内球员',
        agentId: cand.agentId || null,
        fame: cand.fame != null ? cand.fame : initialFame(cand.ovr, cand.potential, cand.age, 'legion'),
        discipline: cand.discipline != null ? cand.discipline : initialDiscipline(cand.ovr, cand.potential, cand.age, 'legion', 0)
      };
      s.overseas.legion.push(entry);
      relObj.relation = clamp(relObj.relation + 4, 0, 100);
      applyRawEffects(s, { commercial: 1, mediaSelf: 2, youthQuality: 0.15, fanTrust: 1 });
      s.national.overseasCount = getOverseasCount(s);
      s.flags.actionUsage['export_' + leagueId] = true;
      addNews(s, { source: 'pro', title: '官宣：' + cand.name + '加盟' + league.name + '，开启留洋之路', summary: cand.name + '（' + cand.age + ' 岁，' + cand.pos + '，' + styleName(cand.style) + '）将征战' + league.fullName + '，初始定位“' + entry.status + '”。', tone: 'pos', tag: '留洋' });
      clampAll(s);
      return { ok: true, message: '已选送 ' + cand.name + ' 至 ' + league.name + '（初始定位：' + entry.status + '）', candidate: entry, newAchievements: checkAchievements(s) };
    }
    return { ok: false, reason: '未知操作' };
  }

  function updateOverseasAtEndTurn(s) {
    if (!s.overseas) return;
    const order = { '梯队': 0, '轮换': 1, '主力': 2, '核心': 3 };
    s.overseas.legion.forEach(function (p) {
      if (s.half === 1) p.age += 1;
      const l = LEAGUE_MAP[p.leagueId]; if (!l) return;
      const rel = getLeagueRelation(s, p.leagueId);
      let growth;
      if (p.age <= 23) growth = (p.potential - p.ovr) * 0.055 + (l.devRate - 1) * 0.55 + rel * 0.0012;
      else if (p.age <= 29) growth = (p.potential - p.ovr) * 0.015 + (l.devRate - 1) * 0.2;
      else growth = -0.25 + (l.devRate - 1) * 0.2;
      if (p.status === '梯队' && p.age <= 21) growth += 0.15;
      if (p.status === '核心') growth += 0.08;
      if (p.age <= 29 && p.agentId) growth += getAgentImpact(s, p, 'legion').overseas;
      p.ovr = round1(clamp(p.ovr + growth, 35, 96));
      const oldStatus = p.status;
      p.status = legionStatus(p.ovr, l);
      if (order[p.status] > order[oldStatus] && p.sinceTurn !== s.turn) {
        addNews(s, { source: 'pro', title: '留洋观察：' + p.name + '在' + l.name + '升任' + p.status, summary: '凭借近期表现，' + p.name + '在' + l.fullName + '的队内定位提升为“' + p.status + '”，国家队教练组已将其列入重点考察名单。', tone: 'pos', tag: '留洋' });
      }
      // 二级联赛跳板：赛季末（下半年阶段）表现达标者升入对应顶级联赛
      if (s.half === 1 && l.parentId) {
        const parent = LEAGUE_MAP[l.parentId];
        if (parent && (p.status === '核心' || p.status === '主力') && p.ovr >= parent.level - 22) {
          p.leagueId = parent.id; p.clubName = parent.country + '俱乐部';
          p.ovr = round1(clamp(p.ovr + 0.4, 35, 96));
          p.status = legionStatus(p.ovr, parent);
          addNews(s, { source: 'pro', title: '留洋跃迁：' + p.name + '从' + l.fullName + '升入' + parent.fullName, summary: '凭借在' + l.fullName + '的' + oldStatus + '表现，' + p.name + '获得' + parent.name + '球队青睐，下赛季将征战更高一级联赛（定位：' + p.status + '）。', tone: 'pos', tag: '留洋' });
        }
      }
      const w = p.status === '核心' ? 1 : p.status === '主力' ? 0.8 : p.status === '轮换' ? 0.55 : 0.3;
      p.apps = (p.apps || 0) + Math.round(w * 9 + nextRand(s) * 3);
      if (['前锋', '边锋', '前腰'].indexOf(p.pos) >= 0) p.goals = (p.goals || 0) + Math.round(w * Math.max(0.4, (p.ovr - 55) / 18) * nextRand(s) * 3);
      else if (['中场', '后腰'].indexOf(p.pos) >= 0) p.goals = (p.goals || 0) + Math.round(w * nextRand(s) * 1.4);
    });
  }

  function migrateState(s) {
    if (!s || !s.metrics) return s;
    if (!s.flags) s.flags = {};
    if (!s.flags.actionUsage) s.flags.actionUsage = {};
    const hadTactics = !!(s.tactics && s.tactics.age && s.tactics.age.u15);
    if (!s.tactics || !s.tactics.age) s.tactics = createEmptyTactics();
    if (!s.clubs) s.clubs = createInitialClubs();
    s.clubs.forEach(function (c) {
      if (!c.tier) c.tier = 1;
      const def = CLUB_MAP[c.id];
      if (def) { if (def.style) c.style = def.style; if (!c.academyTier) c.academyTier = def.academyTier; }
    });
    (s.players || []).forEach(function (p) {
      const def = D.PLAYERS.filter(function (x) { return x.id === p.id; })[0];
      if (def && def.style) p.style = def.style;
      else if (!p.style) p.style = TACTIC_ORDER[(parseInt(String(p.id).replace(/\D/g, ''), 10) || 3) % TACTIC_ORDER.length];
    });
    if (!s.overseas) s.overseas = createOverseasState();
    if (!s.overseas.leagues) s.overseas.leagues = {};
    D.OVERSEAS_LEAGUES.forEach(function (l) { if (!s.overseas.leagues[l.id]) s.overseas.leagues[l.id] = { relation: l.initialRelation }; });
    if (!Array.isArray(s.overseas.legion)) s.overseas.legion = [];
    const legIds = {}; s.overseas.legion.forEach(function (p) { legIds[p.id] = 1; });
    s.players = (s.players || []).filter(function (p) { return !legIds[p.id]; });
    D.PLAYERS.filter(function (x) { return x.league; }).forEach(function (x) {
      if (!legIds[x.id]) {
        const lg = LEAGUE_MAP[x.league];
        if (lg) { s.overseas.legion.push({ id: x.id, name: x.name, age: x.age, pos: x.pos, style: x.style || 'possession', ovr: x.ovr, potential: x.potential, leagueId: x.league, clubName: x.club, status: legionStatus(x.ovr, lg), sinceTurn: -1, apps: 0, goals: 0, source: '初始留洋' }); legIds[x.id] = 1; }
      }
      s.players = s.players.filter(function (p) { return p.id !== x.id; });
      s.overseas.legion.forEach(function (p) { if (p.id === x.id && x.style) p.style = x.style; });
    });
    if (!s.youth) {
      s.youth = createYouthState(s);
    } else {
      if (!Array.isArray(s.youth.players)) s.youth.players = [];
      if (!s.youth.coaches) s.youth.coaches = {};
      const seedCoaches = createInitialCoaches();
      AGE_GROUPS.forEach(function (g) {
        if (!s.youth.coaches[g.key]) s.youth.coaches[g.key] = seedCoaches[g.key];
        else ensureCoachShape(s.youth.coaches[g.key], g.key);
      });
      if (typeof s.youth.seq !== 'number') s.youth.seq = 1000 + s.youth.players.length;
      if (!s.youth.coachSystem) s.youth.coachSystem = createInitialCoachSystem();
      // 旧存档补齐新增的 U9 / U11 启蒙梯队新苗
      ['u9', 'u11'].forEach(function (gk) {
        const has = s.youth.players.some(function (p) { return ageToGroup(p.age) === gk; });
        if (!has) { const g = AGE_GROUP_MAP[gk]; for (let i = 0; i < 6; i++) addYouthProspect(s, { age: g.min + (i % 2) }); }
      });
      // 玩家已有战术选择时只补新增年龄段的默认流派，不覆盖旧选择
      AGE_GROUPS.forEach(function (g) {
        if (!s.tactics.age[g.key]) s.tactics.age[g.key] = pickDefaultStyle(s, g.key, s.youth.coaches[g.key]);
      });
    }
    if (!hadTactics) {
      applyDefaultAgeTactics(s);
      applyDefaultSeniorTactic(s);
    } else if (!s.tactics.senior || !TACTICS[s.tactics.senior]) {
      applyDefaultSeniorTactic(s);
    }
    if (!s.domestic) {
      s.domestic = createDomesticState();
    } else {
      if (!s.domestic.divisions) s.domestic.divisions = createDomesticState().divisions;
      ['cl1', 'cl2', 'cmcl', 'amateur'].forEach(function (k) { if (!Array.isArray(s.domestic.divisions[k])) s.domestic.divisions[k] = createDomesticState().divisions[k]; });
      if (!Array.isArray(s.domestic.regions)) s.domestic.regions = createDomesticState().regions;
      if (!s.domestic.cl2) s.domestic.cl2 = { finalGroups: null, phase: 'groups' };
      if (!s.domestic.history) s.domestic.history = { cl1: [], cl2: [], cmcl: [], amateur: [] };
      ['cl1', 'cl2', 'cmcl', 'amateur'].forEach(function (k) { if (!Array.isArray(s.domestic.history[k])) s.domestic.history[k] = []; });
    }
    s.domestic.divisions.cl1.forEach(function (c) { c.tier = 2; });
    s.domestic.divisions.cl2.forEach(function (c) { c.tier = 3; });
    s.domestic.divisions.cmcl.forEach(function (c) { c.tier = 4; });
    s.domestic.divisions.amateur.forEach(function (c) { c.tier = 5; });
    if (!s.national) s.national = { results: [], lastResults: [], wcq: createEmptyWcq(), overseasCount: 8 };
    s.national.overseasCount = getOverseasCount(s);
    ensureAgentsState(s);
    ensureCorruptionState(s);
    ensureEnterprisesState(s);
    if (!s.flags.corruptionUsage) s.flags.corruptionUsage = {};
    ensurePlayerFame(s);
    if (!s.fans) s.fans = createFansState(s); else ensureFansState(s);
    if (!s.flags.actionsDone) {
      s.flags.actionsDone = {};
      Object.keys(s.flags.actionUsage || {}).forEach(function (k) { if (D.ACTIONS[k] && s.flags.actionUsage[k]) s.flags.actionsDone[k] = 1; });
    }
    if (!s.flags.wcQualified) {
      s.flags.wcQualified = {};
      if (s.flags.wc2030) s.flags.wcQualified[2030] = true;
      if (s.flags.wc2034) s.flags.wcQualified[2034] = true;
    }
    const hadCareer = !!s.career;
    if (!hadCareer) {
      s.career = createCareerState(s);
      const block = Math.floor(Math.max(0, s.turn || 0) / 8);
      s.career.termNumber = s.term || 1;
      s.career.termStartTurn = block * 8;
      if (s.gameOver) {
        s.career.status = 'ended';
      } else if (s.turn > 0 && s.turn % 8 === 0 && s.lastEvaluation && s.lastEvaluation.atTurn === s.turn) {
        s.career.lastTermResult = s.lastEvaluation;
        s.career.pendingDecision = 'term_end';
        s.career.termStartTurn = Math.max(0, (block - 1) * 8);
      }
    } else {
      ensureCareer(s);
      if (s.gameOver) { s.career.status = 'ended'; s.career.pendingDecision = null; }
    }
    clampAll(s);
    return s;
  }

  /* ============================================================
   * 阶段推进
   * ============================================================ */
  const DYNAMIC_KEYS = ['leagueHealth', 'commercial', 'attendance', 'integrity', 'mediaOfficial', 'mediaSelf', 'fanTrust', 'balance'];

  function applyTurnDynamics(s) {
    const m = s.metrics, f = s.factions;
    const agg = aggregatePolicyEffects(s);

    // 1) 直接累加的指标与城市系数（政策持续效果）
    const TARGET_KEYS = ['youthPop', 'youthQuality', 'youthStrength', 'seniorStrength', 'womenStrength'];
    const direct = {};
    Object.keys(agg).forEach(function (k) { if (DYNAMIC_KEYS.indexOf(k) < 0 && TARGET_KEYS.indexOf(k) < 0) direct[k] = agg[k]; });
    applyRawEffects(s, direct);

    // 2) 慢变量：向由投入强度、青训基础与联赛环境共同决定的目标水平收敛
    const targetPop = 9 + (m.campusCoverage / 100) * 10 + (agg.youthPop || 0) * 7.2 + (m.youthQuality - 30) * 0.12;
    m.youthPop += (targetPop - m.youthPop) * 0.15;
    const targetQ = 30 + (agg.youthQuality || 0) * 5.5 + (m.coachQuality - 35) * 0.28 + (m.campusCoverage - 40) * 0.10 + (m.youthPop - 12) * 0.08;
    m.youthQuality += (targetQ - m.youthQuality) * 0.16;
    const targetYS = 28 + (agg.youthStrength || 0) * 6.5 + (m.youthQuality - 35) * 0.5 + (m.youthPop - 12) * 0.12 + (m.campusCoverage - 40) * 0.08;
    m.youthStrength += (targetYS - m.youthStrength) * 0.16;
    const targetSenior = 42 + (agg.seniorStrength || 0) * 9.0 + (m.youthStrength - 30) * 0.75 + (m.leagueHealth - 45) * 0.10 + getLegionPower(s);
    m.seniorStrength += (targetSenior - m.seniorStrength) * 0.16;
    const targetWomen = 52 + (agg.womenStrength || 0) * 8.0 + (m.youthQuality - 40) * 0.25 + (m.campusCoverage - 40) * 0.06 + (m.leagueHealth - 45) * 0.08;
    m.womenStrength += (targetWomen - m.womenStrength) * 0.16;

    // 3) 制度与舆情类指标：向“均衡目标”收敛，避免线性叠加失控
    const targetL = 40 + (agg.leagueHealth || 0) * 1.15 + (m.commercial - 45) * 0.12 + (m.attendance - 2.1) * 1.5 - Math.max(0, s.risk - 35) * 0.10 + (m.fanTrust - 45) * 0.06;
    m.leagueHealth += (targetL - m.leagueHealth) * 0.22;

    const targetI = 46 + (agg.integrity || 0) * 3.0 - Math.max(0, s.risk - 35) * 0.10;
    m.integrity += (targetI - m.integrity) * 0.18;

    const targetC = 38 + (agg.commercial || 0) * 1.6 + (m.leagueHealth - 45) * 0.15 + (m.attendance - 2.2) * 3.0 + (m.mediaSelf - 45) * 0.08;
    m.commercial += (targetC - m.commercial) * 0.22;

    const targetAtt = 1.9 + (agg.attendance || 0) * 3.0 + (m.commercial - 40) * 0.012 + (m.fanTrust - 45) * 0.008 + (m.leagueHealth - 50) * 0.010;
    m.attendance += (targetAtt - m.attendance) * 0.20;

    const targetO = 50 + (agg.mediaOfficial || 0) * 3.0 + (m.integrity - 50) * 0.15 + (s.political - 50) * 0.08 + (m.seniorStrength - 52) * 0.25 + (m.balance - 50) * 0.10;
    m.mediaOfficial += (targetO - m.mediaOfficial) * 0.20;

    const targetS = 43 + (agg.mediaSelf || 0) * 1.8 + (m.fanTrust - 45) * 0.15 + (m.leagueHealth - 50) * 0.08 + (m.seniorStrength - 50) * 0.35 - Math.max(0, s.risk - 45) * 0.15;
    m.mediaSelf += (targetS - m.mediaSelf) * 0.28;

    const targetF = 40 + (agg.fanTrust || 0) * 1.1 + (m.mediaSelf - 45) * 0.25 + (m.leagueHealth - 45) * 0.15 + (m.seniorStrength - 50) * 0.45 + (m.integrity - 45) * 0.15;
    m.fanTrust += (targetF - m.fanTrust) * 0.22;

    let targetB = 46 + (agg.balance || 0) * 1.4 + (f.edu - 45) * 0.18 + (f.capital - 45) * 0.18 + (m.campusCoverage - 40) * 0.05;
    const mn = Math.min(f.edu, f.capital);
    if (mn < 45) targetB -= (45 - mn) * 0.5;
    m.balance += (targetB - m.balance) * 0.22;

    // 4) 风险自然衰减与派系/政治资本漂移
    s.risk += -(0.6 + 0.45 * policyLevel(s, 'anti_corruption'));
    FACTION_IDS.forEach(function (fid) {
      const rate = f[fid] < 28 ? 0.015 : 0.03;
      f[fid] += (50 - f[fid]) * rate;
    });
    s.political += (f.bureau - 50) * 0.03 + (f.local - 50) * 0.025 + (f.edu - 50) * 0.012 + (f.media - 50) * 0.012;
    clampAll(s);
  }

  const CHANGE_KEYS = ['seniorStrength', 'youthPop', 'youthQuality', 'youthStrength', 'womenStrength', 'leagueHealth', 'commercial', 'attendance', 'integrity', 'mediaOfficial', 'mediaSelf', 'fanTrust', 'balance', 'political', 'risk', 'funds'];
  function captureBefore(s) {
    const o = clone(s.metrics); o.funds = s.funds; o.political = s.political; o.risk = s.risk;
    return o;
  }
  function buildChanges(before, s) {
    const cur = clone(s.metrics); cur.funds = s.funds; cur.political = s.political; cur.risk = s.risk;
    return CHANGE_KEYS.map(function (k) {
      const b = before[k], a = cur[k], d = a - b;
      if (Math.abs(d) < 1e-9) return null;
      const f = formatDelta(k, d);
      return { key: k, label: f.label, delta: round2(d), text: f.text, css: f.good ? 'pos' : 'neg', before: b, after: a };
    }).filter(Boolean);
  }

  function advanceTurn(s) {
    if (s.gameOver) return null;
    const career = ensureCareer(s);
    if (career.pendingDecision) return null;
    if (s.events.pending.length) return null;
    const fromTurn = s.turn;
    const before = captureBefore(s);
    const report = { fromTurn: fromTurn, results: [], news: [], warnings: [], newAchievements: [], termEnd: false };

    // 1. 财政结算
    const income = getIncome(s), upkeep = getUpkeep(s);
    s.funds = round1(s.funds + income - upkeep);

    // 2. 政策持续效果 + 基础趋势 + 均衡收敛
    applyTurnDynamics(s);

    // 3. 青训梯队与海外球员成长
    const academyInfo = updateYouthAtEndTurn(s);
    updateOverseasAtEndTurn(s);
    s.national.overseasCount = getOverseasCount(s);
    report.academy = academyInfo;
    report.overseasSummary = getOverseasSummary(s);

    // 4. 足球城
    const cityInfo = updateCityAtEndTurn(s);
    report.city = cityInfo;

    // 5. 联赛
    const leagueInfo = simulateLeagueHalf(s);
    report.league = leagueInfo;

    // 6. 国家队
    const results = simulateNationalTurn(s);
    report.results = results;

    // 7. 球员成长与留洋人数
    updatePlayers(s);
    s.national.overseasCount = getOverseasCount(s);

    // 7.2 经纪人行业：合规、行业活力与球员代理切换
    report.agents = updateAgentsAtEndTurn(s);

    // 7.5 粉丝效应、娱乐绯闻与夜店酒吧：更新关注度与自律，生成场外风波
    report.fans = updateFansAndNightlifeAtEndTurn(s);

    // 7.7 企业投资与产业招商：长期协议履约、到期与行业风险
    report.enterprises = updateEnterprisesAtEndTurn(s);
    if (report.enterprises.risks && report.enterprises.risks.length) {
      report.enterprises.risks.forEach(function (r) { report.warnings.push(r.text); });
    }

    // 8. 廉政风险：腐败线索调查 / 常规纪检
    ensureCorruptionState(s);
    if (s.corruption.acts.length) {
      const caughtGo = checkCorruptionAtEndTurn(s);
      if (caughtGo) {
        report.corruptionEnd = { acts: s.corruption.acts.length, totalGain: s.corruption.totalGain, reason: caughtGo.reason, ending: caughtGo.corruptionEnding };
        report.warnings.push('东窗事发：' + (caughtGo.reason || '你因严重违纪违法被立案审查调查。'));
      }
    }
    if (!s.gameOver && s.risk >= 75) {
      const p = (s.risk - 65) / 100;
      if (chance(s, p)) {
        s.flags.investigationDue = true;
        s.metrics.mediaSelf = clamp(s.metrics.mediaSelf - 2, 0, 100);
        addNews(s, { source: 'self', title: '多个信源称足协相关项目被纪检部门调阅', summary: '截至发稿，官方尚未通报。知情人士称，调查涉及赛事审批与青训资金流向。', tone: 'neg', tag: '监督' });
        report.warnings.push('廉政风险触发：纪检部门已关注相关项目，下一阶段可能立案调查。');
      }
    }

    // 9. 赤字惩罚
    if (s.funds < 0) {
      applyRawEffects(s, { political: -2, capital: -2, risk: 2, mediaOfficial: -1 });
      addNews(s, { source: 'pro', title: '足协预算出现赤字，多项支出被迫延后', summary: '联赛分红与青训补贴的支付节奏受到影响，业内担忧改革可持续性。', tone: 'neg', tag: '财政' });
      report.warnings.push('足协账户出现赤字：政治资本、资本关系下降，廉政风险上升。');
    }

    clampAll(s);

    // 10. 媒体报道
    report.news = generateMedia(s, { results: results, leagueInfo: leagueInfo, cityInfo: cityInfo, income: income, upkeep: upkeep });

    // 11. 成就
    report.newAchievements = checkAchievements(s);

    // 12. 历史快照
    const pInfo = periodInfo(fromTurn);
    s.history.push(makeSnapshot(s, pInfo.short, fromTurn));

    // 13. 简报数据
    report.changes = buildChanges(before, s);
    report.income = income; report.upkeep = upkeep; report.net = round1(income - upkeep); report.fundsAfter = round1(s.funds);
    report.from = pInfo;
    report.season = leagueInfo.season; report.half = leagueInfo.half;

    // 14. 推进阶段与任期节点
    s.turn = fromTurn + 1; s.year = 2026 + Math.floor(s.turn / 2); s.half = s.turn % 2;
    s.ap = 3; s.flags.actionUsage = {}; s.flags.corruptionUsage = {};
    report.toTurn = s.turn;
    const c = ensureCareer(s);
    const stagesDone = c.status === 'department' ? s.turn - (c.deptStartTurn != null ? c.deptStartTurn : s.turn) : s.turn - (c.termStartTurn || 0);
    if (s.gameOver) {
      s.events.pending = [];
      report.toLabel = '接受组织审查';
    } else if (!s.flags.epilogue && stagesDone >= TERM_LEN) {
      report.termEnd = true;
      s.events.pending = [];
      if (c.status === 'department') {
        report.departmentEnd = true;
        const deptEval = evaluateDepartmentPeriod(s);
        c.lastDeptResult = deptEval;
        c.pendingDecision = 'department_end';
        report.department = deptEval;
        report.toLabel = '对手任期结束 · 足协换届选举';
      } else {
        const evaluation = evaluateTenure(s);
        recordEvaluation(s, evaluation);
        c.lastTermResult = evaluation;
        c.pendingDecision = 'term_end';
        report.tenure = evaluation;
        report.toLabel = termNumberLabel(c.termNumber || s.term || 1) + '考核';
      }
    } else {
      report.toLabel = periodInfo(s.turn).label;
      generateEventsForTurn(s);
    }
    clampAll(s);
    s.lastReport = report;
    s.reports.push({ fromTurn: fromTurn, from: pInfo, income: income, upkeep: upkeep, net: report.net, fundsAfter: report.fundsAfter, results: results.map(function (r) { return { name: r.name, label: r.label, tier: r.tier, team: r.team }; }), warnings: report.warnings.slice() });
    if (s.reports.length > 20) s.reports.shift();
    return report;
  }

  function forceGameOver(s, reason) {
    const c = ensureCareer(s);
    c.status = 'ended'; c.pendingDecision = null;
    const evaluation = evaluateTenure(s);
    evaluation.eligible = false;
    if (reason) evaluation.reasons = [reason].concat(evaluation.reasons || []);
    s.flags.forcedOut = reason || '提前结束任期';
    evaluation.legacy = getLegacyTitle(s, evaluation.dims, evaluation.total);
    recordEvaluation(s, evaluation);
    s.gameOver = { evaluation: evaluation, reason: reason || '提前结束任期', retired: false, forced: true, atTurn: s.turn };
    return s.gameOver;
  }

  function setGameOver(s, evaluation, opts) {
    opts = opts || {};
    const c = ensureCareer(s);
    c.status = 'ended'; c.pendingDecision = null;
    const ev = evaluation || evaluateTenure(s);
    s.gameOver = { evaluation: ev, reason: opts.reason || '任期圆满结束', retired: !!opts.retired, forced: false, atTurn: s.turn };
    return s.gameOver;
  }

  /* ============================================================
   * 导出
   * ============================================================ */
  global.CFR_ENGINE = {
    // 初始化与基础
    createInitialState: createInitialState,
    periodInfo: periodInfo,
    getFifaRank: getFifaRank, getAsiaRank: getAsiaRank, getTeamStrength: getTeamStrength,
    getOverseasCount: getOverseasCount,
    // 政策
    policyLevel: policyLevel, aggregatePolicyEffects: aggregatePolicyEffects,
    checkPolicyReq: checkPolicyReq, canBuyPolicy: canBuyPolicy, buyPolicy: buyPolicy,
    getIncome: getIncome, getUpkeep: getUpkeep, getNet: getNet, getPolicyUpkeep: getPolicyUpkeep, getPolicyCost: getPolicyCost,
    // 行动
    getActionState: getActionState, performAction: performAction,
    // 城市
    previewCity: previewCity, startCityPlanning: startCityPlanning, getBreakGroundState: getBreakGroundState,
    breakGroundCity: breakGroundCity, getCityRates: getCityRates, getEffBrand: getEffBrand,
    // 事件
    eventIntro: eventIntro, eventChoices: eventChoices, resolveEventChoice: resolveEventChoice,
    generateEventsForTurn: generateEventsForTurn, shouldForceOut: shouldForceOut,
    // 效果与评分
    applyRawEffects: applyRawEffects, formatDelta: formatDelta, effectTokens: effectTokens, summarizeEffects: summarizeEffects,
    getDimensionScores: getDimensionScores, evaluateTenure: evaluateTenure, checkAchievements: checkAchievements,
    // 财务、预算与腐败警示
    getFinanceBreakdown: getFinanceBreakdown, getUpkeepBreakdown: getUpkeepBreakdown, calcBudgetGrant: calcBudgetGrant,
    getCorruptionRisk: getCorruptionRisk, getCorruptionActState: getCorruptionActState, commitCorruption: commitCorruption,
    CORRUPTION_ACTS: CORRUPTION_ACTS, triggerCorruptionEnding: triggerCorruptionEnding,
    // 企业投资与产业招商
    getEnterprisesOverview: getEnterprisesOverview, getEnterpriseDealState: getEnterpriseDealState, signEnterpriseDeal: signEnterpriseDeal,
    getEnterpriseIncome: getEnterpriseIncome, getEnterpriseIncomeDetail: getEnterpriseIncomeDetail, ensureEnterprisesState: ensureEnterprisesState,
    ENTERPRISE_SECTORS: ENTERPRISE_SECTORS, ENTERPRISE_DEAL_TYPES: ENTERPRISE_DEAL_TYPES, ENTERPRISES: ENTERPRISES, VICE_SOURCES: VICE_SOURCES,
    // 任期、部门蛰伏、竞选与接班人
    termNumberLabel: termNumberLabel, getTermInfo: getTermInfo, getActiveDepartment: getActiveDepartment, getTermGoals: getTermGoals,
    DEPARTMENTS: DEPARTMENTS, DEPARTMENT_MAP: DEPARTMENT_MAP, getDepartmentRelation: getDepartmentRelation, getRelatedDepartments: getRelatedDepartments,
    continuePresident: continuePresident, enterDepartment: enterDepartment, evaluateDepartmentPeriod: evaluateDepartmentPeriod,
    getElectionPromises: getElectionPromises, runElection: runElection, stayInDepartment: stayInDepartment,
    getSuccessorCandidates: getSuccessorCandidates, startSuccessorEpilogue: startSuccessorEpilogue, exitFrontLine: exitFrontLine,
    ELECTION_PROMISES: ELECTION_PROMISES, SUCCESSOR_CANDIDATES: SUCCESSOR_CANDIDATES, TERM_LEN: TERM_LEN,
    // 青训梯队、教练、战术与海外联赛
    styleName: styleName, ageToGroup: ageToGroup, getStyleCounts: getStyleCounts, getTacticInfo: getTacticInfo,
    setAgeStyle: setAgeStyle, setSeniorStyle: setSeniorStyle, getNationalPool: getNationalPool,
    getCoachMastery: getCoachMastery, coachLicense: coachLicense, applyDefaultSeniorTactic: applyDefaultSeniorTactic,
    // 粉丝效应、绯闻、夜店与球员磨难
    getFansOverview: getFansOverview, resolveFanIncident: resolveFanIncident, ensureFansState: ensureFansState, spawnFanIncident: spawnFanIncident,
    getFanEconomy: getFanEconomy, getEduStrength: getEduStrength, calcFanRisk: calcFanRisk, fanRiskLabel: fanRiskLabel, INCIDENT_TYPES: INCIDENT_TYPES,
    // 经纪人行业
    AGENCIES: AGENCIES, AGENCY_MAP: AGENCY_MAP, ensureAgentsState: ensureAgentsState, getAgentsOverview: getAgentsOverview, getAgentIndustry: getAgentIndustry,
    getAgencyState: getAgencyState, getPlayerAgency: getPlayerAgency, getAgentImpact: getAgentImpact,
    getOverseasSummary: getOverseasSummary, getOverseasActionState: getOverseasActionState, performOverseasAction: performOverseasAction,
    getBestExportCandidate: getBestExportCandidate, getLeagueRelation: getLeagueRelation, migrateState: migrateState, getOverseasCountNow: getOverseasCount,
    // 国内联赛金字塔
    getDivisionClubs: getDivisionClubs, getAmateurRegionClubs: getAmateurRegionClubs, getAllProClubs: getAllProClubs, sortClubsList: sortClubsList,
    DOMESTIC_DIVISIONS: D.DOMESTIC_DIVISIONS,
    // 推进
    advanceTurn: advanceTurn, startSecondTerm: startSecondTerm, forceGameOver: forceGameOver, setGameOver: setGameOver,
    getWcqView: getWcqView, nationalResultScore: nationalResultScore, sortedClubs: sortedClubs,
    // 常量映射
    POLICY_MAP: POLICY_MAP, CITY_MAP: CITY_MAP, MODEL_MAP: MODEL_MAP, EVENT_MAP: EVENT_MAP, ACH_MAP: ACH_MAP,
    CLUB_MAP: CLUB_MAP, LEAGUE_MAP: LEAGUE_MAP, TACTICS: TACTICS, TACTIC_ORDER: TACTIC_ORDER, AGE_GROUPS: AGE_GROUPS, AGE_GROUP_MAP: AGE_GROUP_MAP,
    OVERSEAS_COSTS: OVERSEAS_COSTS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CFR_ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
