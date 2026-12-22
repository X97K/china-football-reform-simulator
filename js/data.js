/* 中国足球改革模拟器 · 数据层
 * 所有人物、俱乐部、媒体、城市均为虚构，仅用于机制叙事。
 */
(function (global) {
  'use strict';

  const PL = function (s, id) { return s.policies[id] || 0; };

  /* ============================================================
   * 基础配置
   * ============================================================ */
  const DOMAINS = {
    youth: { id: 'youth', name: '青训与体教', glyph: '青', color: '#2F7D5B', soft: '#E7F1EB', desc: '把足球放回操场，把天赋留在体系里。决定十年后的国家队。' },
    league: { id: 'league', name: '职业联赛', glyph: '联', color: '#255C8A', soft: '#E7EFF6', desc: '联赛是国家队的土壤，也是资本、城市与球迷的博弈场。' },
    governance: { id: 'governance', name: '治理与反腐', glyph: '治', color: '#9A3B2F', soft: '#F6E8E4', desc: '没有公信力，就没有改革。清廉是足球最昂贵的基建。' },
    economy: { id: 'economy', name: '经济与城市', glyph: '城', color: '#A8792B', soft: '#F5EEDF', desc: '让足球成为城市产业、就业与税收的新引擎，而不是一次性政绩。' },
    national: { id: 'national', name: '国家队与技术', glyph: '国', color: '#5D478B', soft: '#EEEAF5', desc: '统一风格、保障大赛、善用归化，把青训成果兑现为比分。' }
  };

  const FACTIONS = {
    bureau: { id: 'bureau', name: '铁腕纪律派', short: '纪律', glyph: '纪', desc: '体育行政与纪检力量，强调纪律、程序、反腐与国家队保障；被绕过或触碰既得利益时会消极执行。' },
    edu: { id: 'edu', name: '体教融合派', short: '体教', glyph: '教', desc: '教育系统与校园足球力量，掌握学籍、课时与升学，强调体教融合与青少年文化教育。' },
    local: { id: 'local', name: '地方实干派', short: '地方', glyph: '城', desc: '地方政府与地方足协力量，关注城市足球、足球城项目、地方配套与县域社会足球。' },
    capital: { id: 'capital', name: '市场经营派', short: '市场', glyph: '市', desc: '俱乐部、投资人与商业资本，强调市场经营、赞助、转播与俱乐部财务可持续。' },
    grassroots: { id: 'grassroots', name: '青年治军派', short: '青年', glyph: '青', desc: '基层青训、足校与青训教练群体，强调青训体系、梯队纪律、基层教练待遇与青年球员作风。' },
    media: { id: 'media', name: '演讲动员派', short: '演讲', glyph: '讲', desc: '媒体、自媒体与球迷公众，关注舆论监督、发布会表现、球迷文化与足球社会动员。' },
    players: { id: 'players', name: '战术革新派', short: '战术', glyph: '战', desc: '球员、教练与技战术研究人员，强调技术路线、数据科技、留洋与国家队战术现代化。' }
  };
  const FACTION_IDS = Object.keys(FACTIONS);

  const DIFFICULTIES = {
    trial: {
      id: 'trial', name: '改革试验田', label: '轻松', seal: '试',
      desc: '初始资金 110 亿、政治资本 68、廉政风险 22。各派系愿意给新主席更多耐心，适合先熟悉规则。',
      funds: 110, political: 68, risk: 22,
      factions: { bureau: 58, edu: 51, local: 55, capital: 53, grassroots: 38, media: 50, players: 52 }
    },
    standard: {
      id: 'standard', name: '真实任期', label: '推荐', seal: '真',
      desc: '初始资金 90 亿、政治资本 60、廉政风险 30。派系各有算盘，成绩与生存都要兼顾。',
      funds: 90, political: 60, risk: 30,
      factions: { bureau: 55, edu: 46, local: 50, capital: 48, grassroots: 34, media: 46, players: 48 }
    },
    hard: {
      id: 'hard', name: '深水区', label: '硬核', seal: '深',
      desc: '初始资金 72 亿、政治资本 50、廉政风险 40。教育与资本阵营更警惕，任何冒进都可能触发反弹。',
      funds: 72, political: 50, risk: 40,
      factions: { bureau: 52, edu: 40, local: 45, capital: 42, grassroots: 32, media: 42, players: 44 }
    }
  };

  const INITIAL_METRICS = {
    youthPop: 12.0,        // 注册青少年球员（万）
    youthQuality: 36,      // 青训质量
    youthStrength: 43,     // 国字号青年队实力
    campusCoverage: 42,    // 校园足球覆盖
    coachQuality: 34,      // 教练员水平
    leagueHealth: 43,      // 联赛健康度
    seniorStrength: 52,    // 男足国家队实力
    womenStrength: 58,     // 女足国家队实力
    integrity: 47,         // 清廉指数
    mediaOfficial: 52,     // 官方媒体评价
    mediaSelf: 42,         // 自媒体口碑
    fanTrust: 45,          // 球迷信任
    balance: 47,           // 体教融合度
    commercial: 40,        // 联赛商业价值
    attendance: 2.1        // 场均上座（万人）
  };

  /* ============================================================
   * 改革政策：18 项 × 3 级 = 54 个改革台阶
   * effects 为每阶段持续效果；instant 为实施时一次性效果；
   * factions 为实施时派系反应；income / upkeep 单位：亿元/阶段。
   * ============================================================ */
  const POLICIES = [
    /* ---------- 青训与体教 ---------- */
    {
      id: 'campus_football', domain: 'youth', glyph: '校', name: '校园足球扩面',
      refs: ['教育部校园足球特色学校', '日本校园部活动', '英格兰社区足球'],
      desc: '把足球真正放回操场：特色校、课时、师资与升学通道，决定青训人口的基本盘。',
      levels: [
        {
          name: '特色校扩面', cost: 6, ap: 1, upkeep: 2,
          effects: { campusCoverage: 5, youthPop: 0.9, balance: 2, youthQuality: 0.8 },
          factions: { edu: 4, grassroots: 2, media: 1 }
        },
        {
          name: '校际联赛与升学通道', cost: 11, ap: 1, upkeep: 3,
          effects: { campusCoverage: 5, youthPop: 1.2, youthQuality: 1.2, youthStrength: 0.5, balance: 2.5 },
          factions: { edu: 2, grassroots: 3, capital: 1 }
        },
        {
          name: '中考选考与综合评价', cost: 16, ap: 1, upkeep: 4,
          effects: { campusCoverage: 6, youthPop: 1.6, youthQuality: 1.5, balance: 1.5, mediaSelf: 0.5, risk: 0.15 },
          instant: { risk: 2, mediaSelf: 1 },
          factions: { edu: -2, grassroots: 3, media: 1 }
        }
      ]
    },
    {
      id: 'dual_track', domain: 'youth', glyph: '梯', name: '俱乐部梯队与校园双轨',
      refs: ['中国职业俱乐部梯队准入', '日本 J 联赛地域密着', '法国青训学院'],
      desc: '校园提供基数，俱乐部梯队负责精英。双轨并行、互相承认，才是日本与欧洲的共同答案。',
      levels: [
        {
          name: '俱乐部梯队准入', cost: 7, ap: 1, upkeep: 2,
          effects: { youthQuality: 2, youthStrength: 0.9, youthPop: 0.5, balance: 1 },
          factions: { capital: -3, grassroots: 2, edu: 1, players: 1 }
        },
        {
          name: '大区青训中心与精英联赛', cost: 12, ap: 1, upkeep: 3, req: { campus_football: 1 },
          effects: { youthQuality: 2.5, youthStrength: 1.3, youthPop: 0.6, campusCoverage: 1 },
          factions: { capital: -2, grassroots: 3, edu: 2, local: 1 }
        },
        {
          name: '青训补偿与联合机制', cost: 14, ap: 1, upkeep: 2, income: 1.5,
          effects: { youthQuality: 2.5, youthStrength: 1.6, commercial: 1, youthPop: 0.3 },
          factions: { capital: 4, grassroots: 4, players: 2 }
        }
      ]
    },
    {
      id: 'coach_pipeline', domain: 'youth', glyph: '师', name: '教练员培养体系',
      refs: ['德国足协教练教育', '法国联邦青训', '英足总教练认证'],
      desc: '没有好教练，再多的球场也只是空地。退役球员转教练、外籍青训总监、分级认证缺一不可。',
      levels: [
        {
          name: '千名教练海外轮训', cost: 5, ap: 1, upkeep: 1,
          effects: { coachQuality: 5, youthQuality: 0.8 },
          factions: { grassroots: 3, bureau: 1 }
        },
        {
          name: '退役球员转教练与外籍青训总监', cost: 9, ap: 1, upkeep: 2,
          effects: { coachQuality: 4.5, youthQuality: 1.4, youthStrength: 0.4 },
          factions: { grassroots: 3, capital: 1, players: 2 }
        },
        {
          name: '国家教练学院与分级认证', cost: 13, ap: 1, upkeep: 2, req: { technical_style: 1 },
          effects: { coachQuality: 5, youthQuality: 1.6, youthStrength: 0.6 },
          factions: { grassroots: 2, bureau: 2, media: 1 }
        }
      ]
    },
    {
      id: 'study_abroad', domain: 'youth', glyph: '洋', name: '留洋与海外青训',
      refs: ['日本旅欧球员路径', '韩国孙兴慜模式', '法国克莱枫丹'],
      desc: '把最好的苗子送到高水平联赛，也要给他们留好回家的路。留洋不是目的，成长才是。',
      levels: [
        {
          name: '欧洲青训合作站', cost: 7, ap: 1, upkeep: 2,
          effects: { youthQuality: 1.2, youthStrength: 0.8, seniorStrength: 0.12, mediaSelf: 0.8 },
          factions: { media: 2, capital: 1, grassroots: 1 }
        },
        {
          name: '留洋基金与回流条款', cost: 11, ap: 1, upkeep: 2,
          effects: { youthQuality: 1.5, youthStrength: 1.2, seniorStrength: 0.2, mediaSelf: 0.5, risk: 0.25 },
          factions: { media: 2, capital: 2, players: 1 }
        },
        {
          name: '欧洲卫星俱乐部与 U21 海外联赛', cost: 18, ap: 1, upkeep: 3, req: { technical_style: 1 },
          effects: { youthQuality: 1.8, youthStrength: 1.5, seniorStrength: 0.28, commercial: 1, mediaSelf: 1, risk: 0.35 },
          factions: { media: 2, capital: 2, bureau: -1 }
        }
      ]
    },
    {
      id: 'youth_league', domain: 'youth', glyph: '赛', name: '全国青少年联赛',
      refs: ['中国青少年足球联赛', '日本高元宫杯', '西班牙荣誉青年联赛'],
      desc: '体育与教育系统各办一套赛事，是过去最大的内耗。把 U13—U19 放进同一个周末联赛。',
      levels: [
        {
          name: '中青赛一体化', cost: 6, ap: 1, upkeep: 2, reqAny: { campus_football: 1, dual_track: 1 },
          effects: { youthPop: 0.7, youthQuality: 1.2, youthStrength: 0.9, balance: 2.5, mediaSelf: 0.8 },
          factions: { edu: 2, grassroots: 2, bureau: -1, media: 1 }
        },
        {
          name: '周末主客场与球探数据平台', cost: 11, ap: 1, upkeep: 2,
          effects: { youthQuality: 2, youthStrength: 1.3, youthPop: 0.5, commercial: 0.8 },
          factions: { capital: 2, media: 1, grassroots: 1 }
        },
        {
          name: '“青春中超”全国总决赛', cost: 15, ap: 1, upkeep: 3, income: 1,
          effects: { youthQuality: 2, youthStrength: 1.4, youthPop: 0.6, commercial: 1.5, mediaSelf: 1.2 },
          factions: { media: 3, capital: 2, local: 1 }
        }
      ]
    },

    /* ---------- 职业联赛 ---------- */
    {
      id: 'club_governance', domain: 'league', glyph: '治', name: '俱乐部治理与准入',
      refs: ['中国足协俱乐部准入', '德国 50+1 规则', '西甲 LCPD 财务控制'],
      desc: '欠薪、暴雷、中性名争议……联赛的信用是一张一张欠条撕碎的，也必须一条一条补回来。',
      levels: [
        {
          name: '准入与欠薪清零', cost: 4, ap: 1, upkeep: 1,
          effects: { leagueHealth: 3, integrity: 0.6, fanTrust: 2 },
          instant: { fanTrust: 2, integrity: 1 },
          factions: { capital: -3, players: 3, media: 2, local: -1 }
        },
        {
          name: '财务公平与工资帽', cost: 9, ap: 1, upkeep: 1,
          effects: { leagueHealth: 2.5, commercial: 0.8, integrity: 0.6, fanTrust: 1 },
          factions: { capital: -2, players: 2, media: 1 }
        },
        {
          name: '股权多元化：国资 + 民企 + 会员', cost: 15, ap: 1, upkeep: 2,
          effects: { leagueHealth: 3, commercial: 1, political: 0.4, fanTrust: 1 },
          instant: { capital: 2, local: 2 },
          factions: { capital: 2, local: 3, media: 1, players: 1 },
          onBuy: 'club_equity'
        }
      ]
    },
    {
      id: 'tv_rights', domain: 'league', glyph: '播', name: '转播权与商业开发',
      refs: ['英超集体出售转播权', '西甲集体谈判', 'MLS 全国转播合同'],
      desc: '把零散的地方版权打包成全国产品，用集体谈判换取议价权，再按成绩与青训反哺俱乐部。',
      levels: [
        {
          name: '转播权统一打包', cost: 5, ap: 1, upkeep: 1, income: 1.5,
          effects: { leagueHealth: 2, commercial: 1.5 },
          factions: { capital: 2, local: 1, media: 1 }
        },
        {
          name: '联赛商业公司与战略投资', cost: 11, ap: 1, upkeep: 2, income: 3,
          effects: { leagueHealth: 2, commercial: 1.5, mediaSelf: 0.8, risk: 0.25 },
          instant: { risk: 2 },
          factions: { capital: 3, bureau: 1 },
          onBuy: 'club_equity_light'
        },
        {
          name: '亚洲第一版权包与流媒体', cost: 17, ap: 1, upkeep: 3, income: 4,
          effects: { leagueHealth: 2.5, commercial: 2, mediaSelf: 0.8, attendance: 0.08, risk: 0.25 },
          instant: { risk: 2, commercial: 2 },
          factions: { capital: 3, media: 2, local: 1 }
        }
      ]
    },
    {
      id: 'fan_culture', domain: 'league', glyph: '迷', name: '球迷文化与社区足球',
      refs: ['英格兰足球基金会', '德国会员制球迷文化', '日本地域密着'],
      desc: '足球不是周末九十分钟的电视节目，而是一座城市共同呼吸的方式。',
      levels: [
        {
          name: '球场开放与社区联赛', cost: 4, ap: 1, upkeep: 1,
          effects: { fanTrust: 3, mediaSelf: 1, balance: 1, youthPop: 0.3, attendance: 0.04 },
          factions: { media: 2, local: 2, grassroots: 2 }
        },
        {
          name: '会员制与球迷董事试点', cost: 8, ap: 1, upkeep: 1,
          effects: { fanTrust: 3, leagueHealth: 1.2, attendance: 0.08 },
          factions: { capital: -2, media: 2, grassroots: 2 }
        },
        {
          name: '城市足球文化季', cost: 12, ap: 1, upkeep: 2,
          effects: { fanTrust: 2.5, mediaSelf: 1.5, attendance: 0.1, commercial: 1, cityBrand: 1.5 },
          factions: { local: 3, media: 2, capital: 1 }
        }
      ]
    },
    {
      id: 'foreign_stars', domain: 'league', glyph: '星', name: '外援与球星战略',
      refs: ['沙特 PIF 球星战略', '中超金元时代', 'J 联赛渐进开放', 'MLS 指定球员规则'],
      desc: '巨星能带来上座率、版权与城市流量，也可能吹大泡沫、挤压本土球员。如何取舍，是主席的必修课。',
      levels: [
        {
          name: '外援“5 上 4”与工资帽', cost: 4, ap: 1, upkeep: 0,
          effects: { leagueHealth: 1.5, commercial: 0.8, youthQuality: 0.3, attendance: 0.04 },
          factions: { capital: -1, grassroots: 1, players: 1 }
        },
        {
          name: '巨星引进计划（海湾模式）', cost: 16, ap: 1, upkeep: 5, income: 3.5,
          effects: { leagueHealth: 2, commercial: 2.5, attendance: 0.18, mediaSelf: 1, risk: 0.7, youthQuality: -0.3 },
          instant: { risk: 4, capital: 3, grassroots: -2, mediaSelf: 3, attendance: 0.2 },
          factions: { capital: 5, media: 1, local: 1, grassroots: -3, players: -1 },
          onBuy: 'foreign_stars'
        },
        {
          name: '亚冠精英化与亚洲外援', cost: 11, ap: 1, upkeep: 2, income: 2,
          effects: { leagueHealth: 2, commercial: 1.2, attendance: 0.08, seniorStrength: 0.08 },
          factions: { capital: 2, media: 1, grassroots: 1 }
        }
      ]
    },
    {
      id: 'agent_governance', domain: 'league', glyph: '纪', name: '经纪人行业治理',
      refs: ['国际足联球员经纪人条例', '英格兰足球经纪人监管', '日本 J 联赛经纪人备案', '中国足协经纪人管理规定'],
      desc: '经纪人是球员与市场之间的桥梁，也可能把天才带进夜店、假合同与过早商业化。足协既要立规矩，也不能把行业管死——自由度与信任太低，商业与留洋通道都会反噬。',
      levels: [
        {
          name: '经纪人注册与持证备案', cost: 3, ap: 1, upkeep: 1,
          effects: { integrity: 0.8, commercial: 0.5, mediaOfficial: 0.6 },
          instant: { mediaOfficial: 1, integrity: 1 },
          factions: { media: 2, players: 2, capital: -1 }
        },
        {
          name: '佣金透明与青训补偿', cost: 7, ap: 1, upkeep: 1,
          effects: { integrity: 1, commercial: 0.6, youthQuality: 0.3, fanTrust: 0.8 },
          instant: { youthQuality: 0.5, fanTrust: 1 },
          factions: { grassroots: 2, edu: 1, players: 2, capital: -1 }
        },
        {
          name: '行业自律公约与联合惩戒', cost: 11, ap: 1, upkeep: 2,
          effects: { integrity: 1.2, commercial: 0.5, mediaOfficial: 0.8, balance: 0.4 },
          instant: { integrity: 2, fanTrust: 1, mediaOfficial: 1 },
          factions: { media: 2, bureau: 1, players: 1, capital: -1 }
        }
      ]
    },

    /* ---------- 治理与反腐 ---------- */
    {
      id: 'anti_corruption', domain: 'governance', glyph: '廉', name: '反赌扫黑与纪检常态化',
      refs: ['中国足坛反赌扫黑', '意大利电话门司法介入', '英格兰独立监管机构'],
      desc: '运动式风暴只能治标；联合专班、财务透明、举报人保护与独立监督，才能让权力有所敬畏。',
      levels: [
        {
          name: '反赌扫黑联合专班', cost: 5, ap: 1, upkeep: 2,
          effects: { integrity: 2.2, risk: -4, mediaOfficial: 0.6, fanTrust: 1.5, leagueHealth: 0.6 },
          instant: { risk: -3, mediaOfficial: 2, fanTrust: 2 },
          factions: { bureau: -1, local: -2, capital: -2, media: 2 }
        },
        {
          name: '财务透明与举报人保护', cost: 9, ap: 1, upkeep: 2,
          effects: { integrity: 2.2, risk: -4, leagueHealth: 1, mediaOfficial: 0.6, mediaSelf: 0.6 },
          factions: { capital: -2, local: -1, media: 2, players: 1 }
        },
        {
          name: '独立廉政专员与球迷监督委员会', cost: 14, ap: 1, upkeep: 2,
          effects: { integrity: 2.5, risk: -4.5, fanTrust: 2, mediaOfficial: 0.7, mediaSelf: 0.8 },
          instant: { fanTrust: 2 },
          factions: { bureau: -3, local: -2, capital: -1, media: 3, grassroots: 1 }
        }
      ]
    },
    {
      id: 'referee_reform', domain: 'governance', glyph: '哨', name: '裁判职业化与赛风赛纪',
      refs: ['英超 PGMOL', '西甲技术裁判委员会', '德甲 VAR 体系'],
      desc: '裁判是联赛公信力的最后一道防线。职业合同、公开评议、VAR 录音，都是把“黑箱”打开的方式。',
      levels: [
        {
          name: '裁判职业合同与公开评议', cost: 4, ap: 1, upkeep: 2,
          effects: { integrity: 1.2, fanTrust: 1.5, leagueHealth: 0.8, mediaSelf: 0.5 },
          factions: { bureau: -1, players: 1, media: 1 }
        },
        {
          name: 'VAR 全覆盖与判罚录音公开', cost: 8, ap: 1, upkeep: 2,
          effects: { integrity: 1.2, leagueHealth: 1.2, fanTrust: 1.5, mediaSelf: 0.8, risk: 0.15 },
          instant: { risk: 1 },
          factions: { media: 2, bureau: -1 }
        },
        {
          name: '区域裁判外派与亚足联联合培养', cost: 11, ap: 1, upkeep: 2,
          effects: { integrity: 1.2, mediaOfficial: 0.6, commercial: 0.6, fanTrust: 0.8 },
          factions: { bureau: 1, media: 1 }
        }
      ]
    },
    {
      id: 'youth_protection', domain: 'governance', glyph: '保', name: '球员保障与反兴奋剂',
      refs: ['FIFA 未成年球员保护', '法国青训“双轨教育”', '英格兰青训球员关怀'],
      desc: '球员不是耗材。义务教育、欠薪保障、心理健康、经纪人与反兴奋剂教育，决定一个体系的底线。',
      levels: [
        {
          name: '义务教育与文化课教师进梯队', cost: 5, ap: 1, upkeep: 2,
          effects: { balance: 2.5, youthQuality: 0.6, mediaSelf: 0.8, fanTrust: 0.6 },
          factions: { edu: 3, grassroots: 2, players: 1 }
        },
        {
          name: '球员工会与欠薪保障基金', cost: 8, ap: 1, upkeep: 2,
          effects: { fanTrust: 1.8, integrity: 0.8, leagueHealth: 1, mediaOfficial: 0.4, balance: 0.8 },
          instant: { players: 2 },
          factions: { players: 4, capital: -2, media: 1 }
        },
        {
          name: '心理、经纪人与反兴奋剂教育', cost: 9, ap: 1, upkeep: 1.5,
          effects: { risk: -2, integrity: 1.2, youthQuality: 0.6, mediaSelf: 0.8 },
          instant: { risk: -2 },
          factions: { players: 3, media: 1, grassroots: 1 }
        }
      ]
    },

    /* ---------- 经济与城市 ---------- */
    {
      id: 'key_cities', domain: 'economy', glyph: '城', name: '全国足球重点城市',
      refs: ['全国足球发展重点城市', '卡塔尔 Aspire 体育城', '英格兰足球城市群'],
      desc: '不撒胡椒面：选择有基础、有意愿的城市重点突破，配建青训中心、女足梯队与社区球场。',
      levels: [
        {
          name: '8 个重点城市与社区球场', cost: 6, ap: 1, upkeep: 2,
          effects: { campusCoverage: 2, youthPop: 0.5, balance: 1, cityBrand: 1 },
          factions: { bureau: 1, local: 3, grassroots: 1 }
        },
        {
          name: '重点城市青训中心与女足梯队', cost: 11, ap: 1, upkeep: 3,
          effects: { youthQuality: 1.2, womenStrength: 0.4, youthPop: 0.5, campusCoverage: 1 },
          factions: { local: 2, edu: 1, grassroots: 1 }
        },
        {
          name: '国际足球学院与城市评估', cost: 15, ap: 1, upkeep: 2, income: 1,
          effects: { youthQuality: 1.6, cityBrand: 2, commercial: 0.8, mediaOfficial: 0.5 },
          factions: { local: 3, media: 1, bureau: 1, capital: 1 }
        }
      ]
    },
    {
      id: 'industry_sponsor', domain: 'economy', glyph: '商', name: '产业资本与赞助治理',
      refs: ['英超赞助审查', '西甲关联交易审查', '中超金元退潮'],
      desc: '企业愿意为足球掏钱是好事，但钱不能买走规则。白名单、利益冲突披露，再把流量引向城市消费。',
      levels: [
        {
          name: '赞助商白名单与利益冲突披露', cost: 4, ap: 1, upkeep: 1, income: 0.5,
          effects: { integrity: 1.2, commercial: 0.8 },
          factions: { capital: -1, media: 1, bureau: 1 }
        },
        {
          name: '城市足球消费季与文旅联动', cost: 8, ap: 1, upkeep: 2, income: 1.5,
          effects: { commercial: 1, cityBrand: 1.5, cityTourismMult: 0.05, cityJobsMult: 0.02 },
          factions: { local: 2, media: 1, capital: 1 }
        },
        {
          name: '足球产业园与国际赛事引进', cost: 16, ap: 1, upkeep: 3, income: 3,
          effects: { commercial: 1.5, cityBrand: 2, cityTourismMult: 0.08, cityTaxMult: 0.06, mediaSelf: 0.8, risk: 0.3 },
          instant: { risk: 2 },
          factions: { local: 3, capital: 2, media: 1 }
        }
      ]
    },
    {
      id: 'enterprise_invest', domain: 'economy', glyph: '企', name: '体育产业招商与企业投资',
      refs: ['体育强国建设纲要', '英超赞助审查', '沙特 PIF 俱乐部私有化', '德国 50+1'],
      desc: '足球不能只靠财政输血。用项目库、股权改革与退出机制，把房地产、电商、科技、能源、国企、外资与民企的长期资本引进来，同时守住规则边界。',
      levels: [
        {
          name: '体育产业招商目录与项目库', cost: 5, ap: 1, upkeep: 1, income: 0.5,
          effects: { commercial: 0.8, mediaOfficial: 0.4, integrity: 0.2 },
          factions: { local: 1, capital: 1, bureau: 1 }
        },
        {
          name: '俱乐部股权多元化与混合所有制', cost: 11, ap: 1, upkeep: 2, income: 1.2,
          effects: { leagueHealth: 1.2, commercial: 0.8, integrity: 0.3 },
          factions: { capital: 1, local: 1, media: 1 }
        },
        {
          name: '体育产业基金与投资者退出机制', cost: 16, ap: 1, upkeep: 3, income: 2.5,
          effects: { commercial: 1.5, leagueHealth: 0.6, cityBrand: 1.5, cityTaxMult: 0.03 },
          factions: { capital: 2, local: 2, media: 1, bureau: 1 }
        }
      ]
    },
    {
      id: 'women_football', domain: 'economy', glyph: '女', name: '女足振兴计划',
      refs: ['美国 Title IX 校园体育', '英格兰女足超级联赛', '日本抚子计划'],
      desc: '女足是中国足球少有的精神资产。校园女足、职业化薪酬与留洋大赛，缺一环都难持续。',
      levels: [
        {
          name: '女足特色校与 U13—U18 联赛', cost: 5, ap: 1, upkeep: 2,
          effects: { womenStrength: 1.2, youthPop: 0.3, campusCoverage: 1, mediaSelf: 0.8, balance: 0.8 },
          factions: { edu: 2, media: 1, grassroots: 1 }
        },
        {
          name: '女足俱乐部职业化与薪酬保障', cost: 9, ap: 1, upkeep: 2,
          effects: { womenStrength: 1.3, leagueHealth: 0.6, fanTrust: 1.2, mediaOfficial: 0.5 },
          factions: { players: 2, capital: 1, media: 1 }
        },
        {
          name: '女足留洋与大赛争光计划', cost: 13, ap: 1, upkeep: 2, income: 0.5,
          effects: { womenStrength: 1.6, mediaSelf: 1.2, mediaOfficial: 0.6, youthPop: 0.3 },
          factions: { media: 2, grassroots: 1, bureau: 1 }
        }
      ]
    },

    /* ---------- 国家队与技术 ---------- */
    {
      id: 'technical_style', domain: 'national', glyph: '技', name: '技术路线与青训大纲',
      refs: ['日本足协“日本之路”', '西班牙传控体系', '德国 2000 年后青训大纲', '比利时双轨青训'],
      desc: '今天学巴西、明天学德国，是最大的浪费。统一 U8—U18 的技术语言，让国字号与青训踢同一种足球。',
      levels: [
        {
          name: '统一技术大纲与球探数据库', cost: 5, ap: 1, upkeep: 1,
          effects: { youthQuality: 1.2, youthStrength: 0.5, coachQuality: 1, mediaOfficial: 0.4 },
          factions: { bureau: 1, grassroots: 1, edu: 1 }
        },
        {
          name: '外籍技术总监与国字号统一打法', cost: 9, ap: 1, upkeep: 2,
          effects: { youthQuality: 1.2, youthStrength: 0.6, seniorStrength: 0.3, coachQuality: 1, mediaSelf: 0.4 },
          factions: { bureau: 1, grassroots: -1, players: 1 }
        },
        {
          name: '国家足球学院与海外球员数据库', cost: 13, ap: 1, upkeep: 2, req: { coach_pipeline: 1 },
          effects: { youthQuality: 1.5, youthStrength: 0.8, seniorStrength: 0.45, mediaOfficial: 0.5 },
          factions: { grassroots: 1, media: 2, bureau: 1 }
        }
      ]
    },
    {
      id: 'naturalization', domain: 'national', glyph: '归', name: '归化与血缘球员',
      refs: ['卡塔尔 Aspire 归化', '日本混血与归化', '2019 国足归化试验', 'FIFA 会籍规则'],
      desc: '归化是捷径，也是照妖镜。血缘认同、位置需求、文化融入与青训联动，决定它是补药还是止痛片。',
      levels: [
        {
          name: '血缘球员寻访与青训归化', cost: 4, ap: 1, upkeep: 1,
          effects: { seniorStrength: 0.15, youthStrength: 0.2, mediaSelf: 0.4 },
          instant: { seniorStrength: 0.5 },
          factions: { grassroots: 1, bureau: 1, media: 1 }
        },
        {
          name: '重点位置非血缘归化', cost: 10, ap: 1, upkeep: 2,
          effects: { seniorStrength: 0.22, youthQuality: -0.2, mediaSelf: -0.3, risk: 0.3 },
          instant: { seniorStrength: 3, mediaSelf: -2, fanTrust: -1.5, risk: 2 },
          factions: { grassroots: -3, bureau: 2, capital: 2, media: -1 },
          onBuy: 'naturalization'
        },
        {
          name: '归化球员文化融入与青训联动', cost: 8, ap: 1, upkeep: 1,
          effects: { seniorStrength: 0.25, youthQuality: 0.5, mediaSelf: 0.8, balance: 0.5 },
          instant: { mediaSelf: 2, seniorStrength: 0.5 },
          factions: { grassroots: 1, media: 1, players: 1 }
        }
      ]
    },
    {
      id: 'national_team', domain: 'national', glyph: '国', name: '国家队保障体系',
      refs: ['日本旅欧球员保障', '韩国国家队技术分析', '英格兰 St George’s Park', '德国国家队学院'],
      desc: '国家队不是临时拼盘。基地、数据、高质量热身、旅欧保障，以及一座圣乔治公园式的国家足球中心。',
      levels: [
        {
          name: '训练基地与数据分析团队', cost: 6, ap: 1, upkeep: 2,
          effects: { seniorStrength: 0.4, mediaOfficial: 0.5 },
          factions: { bureau: 1, players: 1, media: 1 }
        },
        {
          name: '高质量热身与旅欧保障', cost: 8, ap: 1, upkeep: 2,
          effects: { seniorStrength: 0.5, youthStrength: 0.2, mediaSelf: 0.4, commercial: 0.5 },
          factions: { players: 2, media: 1, capital: 1 }
        },
        {
          name: '圣乔治公园式国家足球中心', cost: 14, ap: 1, upkeep: 3, req: { key_cities: 1 },
          effects: { seniorStrength: 0.6, youthStrength: 0.4, youthQuality: 0.5, cityBrand: 1.5, mediaOfficial: 0.5 },
          instant: { seniorStrength: 0.5, local: 2 },
          factions: { bureau: 1, local: 2, media: 1 }
        }
      ]
    }
  ];

  /* ============================================================
   * 足球城：候选城市与项目定位
   * ============================================================ */
  const CITIES = [
    {
      id: 'lanhai', name: '澜港市', archetype: '滨海旅游城市', glyph: '澜', color: '#1E6B8A',
      desc: '年接待游客超千万，港口与滨海度假带成熟。足球城可借势文旅，但用地成本高，淡季空置风险也最大。',
      tourismMod: 1.25, jobsMod: 0.95, taxMod: 1.05, costMod: 1.15,
      brandBase: 45, traits: ['文旅流量强', '用地成本高', '淡季运营难'], onSelect: { local: 2, capital: 2 }
    },
    {
      id: 'zhuchuan', name: '铸川市', archetype: '工业转型城市', glyph: '铸', color: '#8A5A2B',
      desc: '老工业基地，城市更新需求迫切，土地与建设成本低。足球能带动就业与品牌重塑，但旅游基础偏弱。',
      tourismMod: 0.85, jobsMod: 1.25, taxMod: 1.0, costMod: 0.85,
      brandBase: 30, traits: ['建设成本低', '就业带动强', '文旅底子弱'], onSelect: { local: 4, grassroots: 2 }
    },
    {
      id: 'jiangzhou', name: '江州市', archetype: '内陆枢纽城市', glyph: '江', color: '#2B6B5A',
      desc: '人口千万、高校密集、交通便利。文体消费均衡，适合“足球 + 教育 + 会展”的复合模式。',
      tourismMod: 1.0, jobsMod: 1.1, taxMod: 1.1, costMod: 1.0,
      brandBase: 38, traits: ['高校资源多', '交通枢纽', '模式均衡'], onSelect: { edu: 2, local: 2 }
    },
    {
      id: 'yunling', name: '云岭市', archetype: '西南山地城市', glyph: '云', color: '#4C6B3C',
      desc: '足球氛围火热、青训苗子多，但财政与交通条件有限。适合低成本、强社区、强青训的特色路径。',
      tourismMod: 1.05, jobsMod: 0.9, taxMod: 0.9, costMod: 0.8,
      brandBase: 32, traits: ['青训苗子多', '财政有限', '社区氛围浓'], onSelect: { grassroots: 4, local: 2, youthQuality: 1 }
    }
  ];

  const CITY_MODELS = [
    {
      id: 'academy', name: '青训基地型', glyph: '训', tag: '稳扎稳打',
      desc: '以国家青训中心、国际足球学院和四季训练营为核心，配套少量酒店与商业。游客规模有限，但青训与城市品质收益稳定。',
      baseTourism: 70, baseJobs: 0.9, baseTax: 2.4, brandBonus: 8, baseCost: 20,
      qualityMod: 4, authenticityMod: 6, riskNote: '回收期长，流量天花板较低'
    },
    {
      id: 'tourism', name: '赛事文旅型', glyph: '赛', tag: '高风险高回报',
      desc: '六万人专业球场 + 足球主题乐园 + 商业街区，承办国际赛事与音乐节。流量与税收天花板高，但投资大、对运营能力要求极高，容易沦为闲置场馆。',
      baseTourism: 190, baseJobs: 1.35, baseTax: 4.2, brandBonus: 14, baseCost: 34,
      qualityMod: -2, authenticityMod: -4, riskNote: '重建设轻运营会触发“形象工程”反噬'
    },
    {
      id: 'community', name: '全民足球型', glyph: '民', tag: '口碑稳健',
      desc: '社区球场、校园联赛、足球博物馆与青训营地串联全城，重在使用率与市民参与，投资适中，口碑稳健。',
      baseTourism: 110, baseJobs: 1.1, baseTax: 2.9, brandBonus: 10, baseCost: 25,
      qualityMod: 2, authenticityMod: 4, riskNote: '需要持续运营投入，流量增长较慢'
    }
  ];

  /* ============================================================
   * 中超 16 家虚构俱乐部与球员
   * ============================================================ */
  /* ============================================================
   * 战术风格与海外联赛
   * ============================================================ */
  // 八大战术流派：按循环相克排序，每种流派克制其后两位，并被前两位克制
  // 参考：Tiki-Taka/位置打法、Gegenpressing/反抢、Low Block & Counter、Wing Play、
  // Direct/Route One、Total Football、Catenaccio、Vertical/快速转换
  const TACTIC_ORDER = ['press', 'possession', 'total', 'direct', 'counter', 'wings', 'catenaccio', 'vertical'];
  const TACTICS = {
    press: {
      id: 'press', name: '高位压迫', glyph: '压', color: '#B63A2B', soft: '#F6E5E0', beats: ['possession', 'total'],
      desc: '丢球后立即在前场反抢、压缩持球空间（Gegenpressing / Counter-pressing），用整体跑动与强度迫使对手出错。',
      needs: ['中场', '边锋', '前锋', '右后卫'], risk: '体能消耗极大，身后空间怕长传与快速垂直反击', origin: '德国 / 奥地利高位压迫与反抢传统'
    },
    possession: {
      id: 'possession', name: '传控', glyph: '控', color: '#1F6B52', soft: '#E5EEE8', beats: ['total', 'direct'],
      desc: '以短传、三角站位与位置轮转掌控球权（Tiki-Taka / Positional Play），用耐心和节奏变化寻找肋部空当。',
      needs: ['前腰', '后腰', '中场', '门将'], risk: '怕高强度压迫与快速垂直打击，控球率高不等于威胁大', origin: '西班牙 / 巴塞罗那式传控与位置打法'
    },
    total: {
      id: 'total', name: '全攻全守', glyph: '全', color: '#C07A1E', soft: '#F7ECD9', beats: ['direct', 'counter'],
      desc: '全员参与进攻与防守，位置不断互换、以集体流动创造空间（Total Football），对多位置能力与战术智商要求极高。',
      needs: ['中场', '边锋', '中卫', '前锋'], risk: '对球员全能性要求极高，一旦默契不足容易被针对', origin: '荷兰全攻全守与阿贾克斯青训传统'
    },
    direct: {
      id: 'direct', name: '长传冲吊', glyph: '冲', color: '#A8792B', soft: '#F5EEDF', beats: ['counter', 'wings'],
      desc: '中后场直接找支点中锋，围绕二点球、定位球与身体对抗做文章（Direct / Route One），用最少的传递完成推进。',
      needs: ['中锋', '中卫', '后腰', '门将'], risk: '场面被动，对支点中锋与二点球保护依赖极高', origin: '英格兰传统直接打法'
    },
    counter: {
      id: 'counter', name: '防守反击', glyph: '反', color: '#255C8A', soft: '#E7EFF6', beats: ['wings', 'catenaccio'],
      desc: '主动让出球权、保持低位紧凑阵型（Low Block），夺回球权后用两三脚直传让速度型前锋冲击身后。',
      needs: ['边锋', '前锋', '中卫', '门将'], risk: '控球率低，先丢球后破密集防守办法有限', origin: '意大利 / 葡萄牙式低位防守与快速反击'
    },
    wings: {
      id: 'wings', name: '两翼齐飞', glyph: '翼', color: '#5D478B', soft: '#EEEAF5', beats: ['catenaccio', 'vertical'],
      desc: '用边锋拉开宽度、边后卫叠瓦套上，以边路二打一和高质量传中制造机会（Wing Play / Wide Overloads）。',
      needs: ['边锋', '左后卫', '右后卫', '前锋'], risk: '中场容易失控，边后卫压上后身后空当大', origin: '传统英式边路与荷兰边锋体系'
    },
    catenaccio: {
      id: 'catenaccio', name: '链式防守', glyph: '链', color: '#4B5D57', soft: '#E8EEEB', beats: ['vertical', 'press'],
      desc: '清道夫拖后保护、后卫线人盯人锁死核心，以极低失球率为基础等待一击致命的反击（Catenaccio，意为“门闩”）。',
      needs: ['中卫', '门将', '后腰', '前锋'], risk: '观赏性低、过度保守，面对边路冲击与持续传中易被撕开', origin: '意大利链式防守传统'
    },
    vertical: {
      id: 'vertical', name: '垂直快攻', glyph: '垂', color: '#0E7490', soft: '#E2F0F4', beats: ['press', 'possession'],
      desc: '夺回球权后数秒内完成纵向直插，用快速传切、直塞与前插打对手立足未稳（Vertical / Quick Transition）。',
      needs: ['前腰', '前锋', '边锋', '中场'], risk: '容错率低，需要极强体能与前场默契，阵地战办法有限', origin: '现代德式 / 奥地利式垂直快攻'
    }
  };
  const STYLE_BEATS = {};
  TACTIC_ORDER.forEach(function (k, i) { STYLE_BEATS[k] = TACTIC_ORDER[(i + 1) % TACTIC_ORDER.length]; });

  // 海外联赛：level 为竞技水准，commercial 为商业开发度，devRate 为球员成长系数
  // style 为该联赛最偏好的战术风格，exportReq 为“选送新星”所需的关系门槛
  const OVERSEAS_LEAGUES = [
    { id: 'eng', name: '英格兰联赛', fullName: '英超 / 英冠', country: '英格兰', region: '欧洲五大', flag: '英', level: 94, commercial: 95, devRate: 1.20, style: 'press', exportReq: 52, initialRelation: 46, color: '#3A2C6B', note: '节奏最快、对抗最强、商业价值最高；劳工证与竞争压力也最大。' },
    { id: 'esp', name: '西班牙联赛', fullName: '西甲', country: '西班牙', region: '欧洲五大', flag: '西', level: 91, commercial: 88, devRate: 1.16, style: 'possession', exportReq: 52, initialRelation: 44, color: '#B4512B', note: '技术流与传控足球的圣地，中场球员最理想的成长环境。' },
    { id: 'ger', name: '德国联赛', fullName: '德甲', country: '德国', region: '欧洲五大', flag: '德', level: 89, commercial: 85, devRate: 1.16, style: 'press', exportReq: 49, initialRelation: 43, color: '#C0392B', note: '高强度压迫、年轻球员机会多、俱乐部青训体系成熟。' },
    { id: 'ita', name: '意大利联赛', fullName: '意甲', country: '意大利', region: '欧洲五大', flag: '意', level: 88, commercial: 82, devRate: 1.12, style: 'counter', exportReq: 48, initialRelation: 40, color: '#1F5C8A', note: '战术纪律与防守艺术见长，适合后卫与战术型中场。' },
    { id: 'fra', name: '法国联赛', fullName: '法甲', country: '法国', region: '欧洲五大', flag: '法', level: 86, commercial: 78, devRate: 1.15, style: 'wings', exportReq: 46, initialRelation: 39, color: '#2D3E8B', note: '非洲与欧洲人才的熔炉，边路速度型球员的跳板。' },
    { id: 'ned', name: '荷兰联赛', fullName: '荷甲', country: '荷兰', region: '欧洲跳板', flag: '荷', level: 80, commercial: 68, devRate: 1.18, style: 'possession', exportReq: 34, initialRelation: 46, color: '#D97706', note: '全攻全守与技术培养的传统强校，年轻球员最容易获得出场时间。' },
    { id: 'por', name: '葡萄牙联赛', fullName: '葡超', country: '葡萄牙', region: '欧洲跳板', flag: '葡', level: 80, commercial: 67, devRate: 1.18, style: 'counter', exportReq: 34, initialRelation: 46, color: '#8B2E2E', note: '南美与非洲球员进入五大联赛的中转站，重视技术与反击。' },
    { id: 'bel', name: '比利时联赛', fullName: '比甲', country: '比利时', region: '欧洲跳板', flag: '比', level: 76, commercial: 60, devRate: 1.12, style: 'wings', exportReq: 30, initialRelation: 42, color: '#6B5B2A', note: '规模不大但青训出口效率极高，适合 18—21 岁球员起步。' },
    { id: 'mls', name: '美国大联盟', fullName: 'MLS', country: '美国 / 加拿大', region: '北美', flag: '美', level: 78, commercial: 80, devRate: 1.02, style: 'press', exportReq: 30, initialRelation: 32, color: '#1E6B8A', note: '薪资体系规范、商业开发成熟，Homegrown 机制给年轻人机会。' },
    { id: 'j1', name: '日本 J1 联赛', fullName: 'J1 League', country: '日本', region: '东亚', flag: '日', level: 76, commercial: 70, devRate: 1.08, style: 'possession', exportReq: 24, initialRelation: 42, color: '#B4212C', note: '地域密着与技术流风格，适合作为留洋第一站或回流平台。' },
    { id: 'k1', name: '韩国 K1 联赛', fullName: 'K League 1', country: '韩国', region: '东亚', flag: '韩', level: 74, commercial: 62, devRate: 1.06, style: 'press', exportReq: 24, initialRelation: 38, color: '#255C8A', note: '跑动与对抗强度高，球员纪律性强，是大学生与梯队球员的试炼场。' },
    { id: 'ksa', name: '沙特联赛', fullName: '沙特职业联赛', country: '沙特', region: '西亚', flag: '沙', level: 82, commercial: 86, devRate: 1.05, style: 'direct', exportReq: 34, initialRelation: 34, color: '#2F7D5B', note: '主权基金与巨星战略推高关注度，薪资高、强度大，但本土前锋空间被挤压。' },
    { id: 'bra', name: '巴西联赛', fullName: '巴甲', country: '巴西', region: '南美', flag: '巴', level: 84, commercial: 72, devRate: 1.15, style: 'wings', exportReq: 34, initialRelation: 36, color: '#2E7D32', note: '技术天赋与一对一能力的世界工厂，球员流动性极高。' },
    { id: 'arg', name: '阿根廷联赛', fullName: '阿甲', country: '阿根廷', region: '南美', flag: '阿', level: 82, commercial: 64, devRate: 1.14, style: 'counter', exportReq: 34, initialRelation: 30, color: '#4C9BD6', note: '会员制俱乐部与“人才出口”传统，战术强度与情绪张力拉满。' }
  ];

  // 二级联赛：作为“跳板联赛”，门槛更低，赛季末表现达标可升入对应顶级联赛
  (function () {
    const second = [
      { id: 'eng2', name: '英格兰次级联赛', fullName: '英冠', country: '英格兰', region: '欧洲五大', flag: '英', level: 85, commercial: 80, devRate: 1.16, style: 'press', exportReq: 40, initialRelation: 48, parentId: 'eng', color: '#4A3A7C', note: '英冠节奏快、对抗强、赛程密集，是登陆英超最直接的跳板。' },
      { id: 'esp2', name: '西班牙次级联赛', fullName: '西乙', country: '西班牙', region: '欧洲五大', flag: '西', level: 80, commercial: 68, devRate: 1.12, style: 'possession', exportReq: 38, initialRelation: 46, parentId: 'esp', color: '#C46A3D', note: '技术流与战术纪律并重，适合年轻中场与出球后卫积累比赛经验。' },
      { id: 'ger2', name: '德国次级联赛', fullName: '德乙', country: '德国', region: '欧洲五大', flag: '德', level: 81, commercial: 72, devRate: 1.14, style: 'press', exportReq: 38, initialRelation: 45, parentId: 'ger', color: '#B34A3F', note: '上座率高、对抗激烈，年轻球员只要站稳主力就容易被德甲球队关注。' },
      { id: 'ita2', name: '意大利次级联赛', fullName: '意乙', country: '意大利', region: '欧洲五大', flag: '意', level: 78, commercial: 64, devRate: 1.10, style: 'counter', exportReq: 36, initialRelation: 42, parentId: 'ita', color: '#2C6A96', note: '战术复杂度高、防守要求严格，是后卫与后腰的磨刀石。' },
      { id: 'fra2', name: '法国次级联赛', fullName: '法乙', country: '法国', region: '欧洲五大', flag: '法', level: 77, commercial: 60, devRate: 1.12, style: 'wings', exportReq: 36, initialRelation: 42, parentId: 'fra', color: '#3C4E9E', note: '身体对抗与速度要求高，适合边路球员作为登陆法甲的第一站。' },
      { id: 'ned2', name: '荷兰次级联赛', fullName: '荷乙', country: '荷兰', region: '欧洲跳板', flag: '荷', level: 72, commercial: 50, devRate: 1.12, style: 'possession', exportReq: 26, initialRelation: 46, parentId: 'ned', color: '#E08A22', note: '年轻球员出场机会多，全攻全守的土壤适合技术型球员起步。' },
      { id: 'por2', name: '葡萄牙次级联赛', fullName: '葡甲', country: '葡萄牙', region: '欧洲跳板', flag: '葡', level: 73, commercial: 52, devRate: 1.10, style: 'counter', exportReq: 26, initialRelation: 46, parentId: 'por', color: '#A03A3A', note: '葡超球探常年蹲守，表现突出者常在赛季末直接升入葡超。' },
      { id: 'bel2', name: '比利时次级联赛', fullName: '比乙', country: '比利时', region: '欧洲跳板', flag: '比', level: 70, commercial: 46, devRate: 1.06, style: 'wings', exportReq: 24, initialRelation: 44, parentId: 'bel', color: '#84733C', note: '门槛友好，是 18—20 岁球员适应欧洲节奏的缓冲带。' },
      { id: 'mls2', name: 'MLS Next Pro', fullName: 'MLS 后备联赛', country: '美国 / 加拿大', region: '北美', flag: '美', level: 68, commercial: 54, devRate: 1.06, style: 'press', exportReq: 24, initialRelation: 34, parentId: 'mls', color: '#2A7B98', note: 'MLS 球队的后备与青年联赛，强调运动能力与比赛节奏。' },
      { id: 'j2', name: '日本 J2 联赛', fullName: 'J2 League', country: '日本', region: '东亚', flag: '日', level: 70, commercial: 56, devRate: 1.05, style: 'possession', exportReq: 20, initialRelation: 42, parentId: 'j1', color: '#C43A3A', note: '技术流与地域密着，适合作为留洋第一站或回流前的过渡。' },
      { id: 'k2', name: '韩国 K2 联赛', fullName: 'K League 2', country: '韩国', region: '东亚', flag: '韩', level: 68, commercial: 50, devRate: 1.04, style: 'press', exportReq: 20, initialRelation: 38, parentId: 'k1', color: '#356A96', note: '跑动与纪律要求高，年轻球员容易获得稳定出场时间。' },
      { id: 'ksa2', name: '沙特甲级联赛', fullName: '沙特 First Division', country: '沙特', region: '西亚', flag: '沙', level: 72, commercial: 58, devRate: 1.02, style: 'direct', exportReq: 28, initialRelation: 36, parentId: 'ksa', color: '#3C8C6B', note: '沙特联赛体系的金字塔底座，资金投入增长快，但战术风格偏直接。' },
      { id: 'bra2', name: '巴西次级联赛', fullName: '巴乙', country: '巴西', region: '南美', flag: '巴', level: 76, commercial: 58, devRate: 1.10, style: 'wings', exportReq: 28, initialRelation: 36, parentId: 'bra', color: '#3E9142', note: '比赛密度大、对抗强，适合技术型攻击手打磨一对一能力。' },
      { id: 'arg2', name: '阿根廷次级联赛', fullName: '阿乙', country: '阿根廷', region: '南美', flag: '阿', level: 74, commercial: 50, devRate: 1.08, style: 'counter', exportReq: 28, initialRelation: 32, parentId: 'arg', color: '#63A8DB', note: '竞争残酷、情绪浓烈，能在阿乙站稳脚跟的球员往往适应力极强。' }
    ];
    second.forEach(function (l) { l.tier = 2; OVERSEAS_LEAGUES.push(l); });
    OVERSEAS_LEAGUES.forEach(function (l) { if (!l.tier) l.tier = 1; });
  })();

  /* ============================================================
   * 国内联赛金字塔：中超 / 中甲 / 中乙 / 中冠 / 大区业余联赛
   * 赛制参考 2025—2026 赛季中国足协四级联赛与中冠规程：
   * 中超 16 队升2降2；中甲 16 队升2降2；中乙 24 队分南北区，
   * 第一阶段后进入争冠组与两个保级组，升2降4；中冠 16 队
   * 前3名直接升入中乙，第4名与 U20 联赛冠军打附加赛，后4名
   * 降入业余联赛；业余联赛分六大赛区，前4名升入中冠。
   * （2028 中甲扩军至 18 队的计划在游戏内简化为固定 16 队。）
   * ============================================================ */
  const DOMESTIC_DIVISIONS = {
    csl: { key: 'csl', tier: 1, name: '中超联赛', short: '中超', full: '中国足球协会超级联赛', teams: 16, up: 0, down: 2, color: '#9A3B2F', note: '顶级职业联赛 · 16 队双循环 30 轮 · 后 2 名降入中甲' },
    cl1: { key: 'cl1', tier: 2, name: '中甲联赛', short: '中甲', full: '中国足球协会甲级联赛', teams: 16, up: 2, down: 2, color: '#255C8A', note: '第二级别职业联赛 · 16 队双循环 30 轮 · 前 2 名升中超，后 2 名降中乙' },
    cl2: { key: 'cl2', tier: 3, name: '中乙联赛', short: '中乙', full: '中国足球协会乙级联赛', teams: 24, up: 2, down: 4, color: '#2F7D5B', note: '第三级别职业联赛 · 24 队南北分区 → 争冠组 / 保级组 · 升 2 降 4' },
    cmcl: { key: 'cmcl', tier: 4, name: '中冠联赛', short: '中冠', full: '中国足球协会会员协会冠军联赛', teams: 16, up: 3.5, down: 4, color: '#A8792B', note: '第四级别半职业/业余最高级别 · 16 队全国总决赛 · 前 3 名升中乙，第 4 名打附加赛，后 4 名降入业余' },
    amateur: { key: 'amateur', tier: 5, name: '业余联赛', short: '业余', full: '大区业余足球联赛', teams: 48, up: 4, down: 0, color: '#6A7871', note: '第五级别业余联赛体系 · 六大赛区各 8 队 · 赛区冠军按成绩前 4 名升入中冠' }
  };

  function _lowerClub(id, name, short, city, strength, health, color, style, academyTier) {
    return { id: id, name: name, short: short, city: city, strength: strength, health: health, color: color, style: style, academyTier: academyTier };
  }

  const CL1_CLUBS = [
    _lowerClub('c1_01', '苏州运河', '吴', '苏州', 61, 74, '#1F7A6B', 'possession', 2),
    _lowerClub('c1_02', '石家庄燕赵', '石', '石家庄', 60, 70, '#8C3B32', 'direct', 2),
    _lowerClub('c1_03', '昆山鹿城', '昆', '昆山', 59, 72, '#2B5C8A', 'possession', 2),
    _lowerClub('c1_04', '南通江海', '通', '南通', 59, 68, '#3A6B4A', 'wings', 1),
    _lowerClub('c1_05', '绍兴越州', '越', '绍兴', 58, 66, '#5D478B', 'total', 2),
    _lowerClub('c1_06', '泰州凤城', '泰', '泰州', 57, 64, '#A8792B', 'catenaccio', 1),
    _lowerClub('c1_07', '温州瓯江', '瓯', '温州', 56, 66, '#1E6B8A', 'wings', 1),
    _lowerClub('c1_08', '泉州刺桐', '泉', '泉州', 56, 64, '#B4512B', 'counter', 1),
    _lowerClub('c1_09', '珠海湾区', '珠', '珠海', 55, 68, '#0D7A72', 'press', 2),
    _lowerClub('c1_10', '惠州西湖', '惠', '惠州', 55, 63, '#4C6B3C', 'direct', 1),
    _lowerClub('c1_11', '常州龙城', '常', '常州', 55, 67, '#B0762A', 'vertical', 2),
    _lowerClub('c1_12', '扬州广陵', '扬', '扬州', 54, 65, '#7C3AED', 'possession', 1),
    _lowerClub('c1_13', '徐州彭城', '徐', '徐州', 54, 67, '#9A3412', 'direct', 2),
    _lowerClub('c1_14', '洛阳龙门', '洛', '洛阳', 53, 63, '#B91C1C', 'direct', 1),
    _lowerClub('c1_15', '柳州柳江', '柳', '柳州', 52, 64, '#15803D', 'counter', 1),
    _lowerClub('c1_16', '海口椰城', '琼', '海口', 52, 69, '#0369A1', 'wings', 2)
  ];

  const CL2_CLUBS = [
    _lowerClub('c2_01', '广西邕城', '邕', '南宁', 55, 64, '#2F7D5B', 'wings', 2),
    _lowerClub('c2_02', '无锡太湖', '锡', '无锡', 56, 66, '#255C8A', 'possession', 2),
    _lowerClub('c2_03', '兰州陇原', '陇', '兰州', 52, 60, '#A8792B', 'direct', 1),
    _lowerClub('c2_04', '昆明滇池', '滇', '昆明', 54, 63, '#1F7A6B', 'possession', 2),
    _lowerClub('c2_05', '贵阳黔山', '黔', '贵阳', 51, 58, '#4C6B3C', 'counter', 1),
    _lowerClub('c2_06', '长沙湘江', '湘', '长沙', 55, 64, '#B63A2B', 'press', 2),
    _lowerClub('c2_07', '南昌赣江', '赣', '南昌', 52, 60, '#8C3B32', 'counter', 1),
    _lowerClub('c2_08', '合肥徽州', '徽', '合肥', 53, 61, '#5D478B', 'direct', 1),
    _lowerClub('c2_09', '福州闽江', '榕', '福州', 52, 60, '#1E6B8A', 'wings', 1),
    _lowerClub('c2_10', '厦门鹭岛', '鹭', '厦门', 54, 64, '#0D7A72', 'possession', 2),
    _lowerClub('c2_11', '济南泉城', '济', '济南', 56, 66, '#B0762A', 'direct', 2),
    _lowerClub('c2_12', '淄博齐风', '齐', '淄博', 52, 59, '#9A3412', 'press', 1),
    _lowerClub('c2_13', '烟台海风', '烟', '烟台', 51, 60, '#0369A1', 'wings', 1),
    _lowerClub('c2_14', '保定直隶', '保', '保定', 51, 58, '#7C3AED', 'counter', 1),
    _lowerClub('c2_15', '邯郸赵都', '赵', '邯郸', 50, 58, '#B91C1C', 'direct', 1),
    _lowerClub('c2_16', '太原晋阳', '并', '太原', 53, 61, '#6B5B2A', 'press', 1),
    _lowerClub('c2_17', '大同云冈', '同', '大同', 50, 57, '#8A5A2B', 'direct', 1),
    _lowerClub('c2_18', '呼和浩特青城', '呼', '呼和浩特', 51, 59, '#15803D', 'counter', 1),
    _lowerClub('c2_19', '银川塞上', '银', '银川', 50, 57, '#B45309', 'direct', 1),
    _lowerClub('c2_20', '西宁高原', '湟', '西宁', 50, 57, '#0E7490', 'press', 1),
    _lowerClub('c2_21', '乌鲁木齐天山', '乌', '乌鲁木齐', 52, 60, '#9A3B2F', 'counter', 1),
    _lowerClub('c2_22', '哈尔滨冰城', '哈', '哈尔滨', 53, 61, '#1C5FA8', 'press', 2),
    _lowerClub('c2_23', '沈阳盛京', '沈', '沈阳', 56, 65, '#B4212C', 'direct', 3),
    _lowerClub('c2_24', '吉林江城', '吉', '吉林', 52, 60, '#4338CA', 'wings', 1)
  ];

  const CMCL_CLUBS = [
    _lowerClub('c4_01', '南京秦淮', '陵', '南京', 49, 58, '#8C3B32', 'possession', 1),
    _lowerClub('c4_02', '杭州西湖', '湖', '杭州', 50, 59, '#15803D', 'possession', 1),
    _lowerClub('c4_03', '宁波甬江', '甬', '宁波', 49, 57, '#1E6B8A', 'wings', 1),
    _lowerClub('c4_04', '青岛栈桥', '桥', '青岛', 50, 58, '#0369A1', 'direct', 1),
    _lowerClub('c4_05', '郑州商都', '商', '郑州', 49, 57, '#B45309', 'direct', 1),
    _lowerClub('c4_06', '武汉汉口', '楚', '武汉', 49, 58, '#B63A2B', 'counter', 1),
    _lowerClub('c4_07', '成都天府', '府', '成都', 50, 59, '#0F766E', 'possession', 1),
    _lowerClub('c4_08', '重庆两江', '巴', '重庆', 49, 57, '#BE123C', 'wings', 1),
    _lowerClub('c4_09', '西安曲江', '曲', '西安', 49, 57, '#9A3412', 'direct', 1),
    _lowerClub('c4_10', '深圳南山', '南', '深圳', 50, 59, '#0D9488', 'press', 1),
    _lowerClub('c4_11', '广州珠江', '广', '广州', 49, 57, '#7C3AED', 'possession', 1),
    _lowerClub('c4_12', '天津海河', '海', '天津', 49, 57, '#4338CA', 'counter', 1),
    _lowerClub('c4_13', '大连东港', '东', '大连', 49, 57, '#1E40AF', 'direct', 1),
    _lowerClub('c4_14', '石家庄正定', '正', '石家庄', 48, 56, '#9A3B2F', 'press', 1),
    _lowerClub('c4_15', '拉萨圣城', '藏', '拉萨', 46, 55, '#A8792B', 'direct', 1),
    _lowerClub('c4_16', '三亚天涯', '涯', '三亚', 47, 56, '#1E6B8A', 'wings', 1)
  ];

  const AMATEUR_REGION_DEFS = [
    { id: 'north', name: '华北赛区', cities: ['北京', '天津', '石家庄', '太原', '呼和浩特', '保定', '唐山', '秦皇岛'], color: '#9A3B2F' },
    { id: 'east', name: '华东赛区', cities: ['上海', '南京', '杭州', '苏州', '青岛', '济南', '合肥', '福州'], color: '#255C8A' },
    { id: 'south', name: '华南赛区', cities: ['广州', '深圳', '厦门', '南宁', '海口', '珠海', '佛山', '东莞'], color: '#2F7D5B' },
    { id: 'central', name: '华中赛区', cities: ['武汉', '长沙', '郑州', '南昌', '洛阳', '宜昌', '襄阳', '岳阳'], color: '#A8792B' },
    { id: 'southwest', name: '西南赛区', cities: ['成都', '重庆', '昆明', '贵阳', '绵阳', '乐山', '大理', '遵义'], color: '#5D478B' },
    { id: 'northwest', name: '西北赛区', cities: ['西安', '兰州', '银川', '西宁', '乌鲁木齐', '宝鸡', '咸阳', '榆林'], color: '#1E6B8A' }
  ];
  const AMATEUR_SUFFIX = ['联', '竞技', '之星', '火焰', '雄狮', '海风', '老友', '青年'];
  const AMATEUR_COLORS = ['#4C6B3C', '#A8792B', '#B63A2B', '#255C8A', '#2F7D5B', '#5D478B', '#0E7490', '#8A5A2B'];
  const AMATEUR_STYLES = TACTIC_ORDER.slice();
  const AMATEUR_REGIONS = AMATEUR_REGION_DEFS.map(function (rg, ri) {
    return {
      id: rg.id, name: rg.name, color: rg.color,
      clubs: rg.cities.map(function (city, ci) {
        const idx = ri * 8 + ci;
        const strength = Math.round((46.5 - ri * 0.35 - ci * 0.45) * 10) / 10;
        return _lowerClub('am_' + rg.id + '_' + (ci + 1), city + AMATEUR_SUFFIX[ci], city.slice(0, 1), city, strength, 56 + ((ci * 3 + ri) % 7), AMATEUR_COLORS[(ci + ri) % AMATEUR_COLORS.length], AMATEUR_STYLES[(ci + ri * 2) % AMATEUR_STYLES.length], 1);
      })
    };
  });

  const CLUBS = [
    { id: 'bj', name: '北京御林', short: '京', city: '北京', strength: 74, health: 82, color: '#B4212C', star: '卡洛斯·门多萨', alt1: '赵一鸣', alt2: '高远', style: 'possession', academyTier: 3 },
    { id: 'sh', name: '上海潮汐', short: '沪', city: '上海', strength: 73, health: 85, color: '#1C5FA8', star: '卢卡斯·佩雷拉', alt1: '徐嘉树', alt2: '周子昂', style: 'press', academyTier: 3 },
    { id: 'sd', name: '山东齐鲁', short: '鲁', city: '济南', strength: 71, health: 80, color: '#D97706', star: '伊万·彼得罗维奇', alt1: '吴骁', alt2: '孙博文', style: 'direct', academyTier: 3 },
    { id: 'cd', name: '成都锦城', short: '蓉', city: '成都', strength: 69, health: 76, color: '#0F766E', star: '马科斯·席尔瓦', alt1: '张屹', alt2: '彭宇', style: 'counter', academyTier: 2 },
    { id: 'gz', name: '广州南粤', short: '穗', city: '广州', strength: 67, health: 58, color: '#7C3AED', star: '穆罕默德·萨利姆', alt1: '何牧', alt2: '梁家俊', style: 'wings', academyTier: 2 },
    { id: 'qd', name: '青岛海岬', short: '青', city: '青岛', strength: 66, health: 72, color: '#0369A1', star: '金敏俊', alt1: '陈墨', alt2: '于海洋', style: 'press', academyTier: 2 },
    { id: 'dl', name: '大连星湾', short: '连', city: '大连', strength: 64, health: 64, color: '#1E40AF', star: '奥马尔·哈桑', alt1: '王梓谦', alt2: '刘畅', style: 'direct', academyTier: 3 },
    { id: 'zj', name: '浙江钱塘', short: '浙', city: '杭州', strength: 64, health: 78, color: '#15803D', star: '拉斐尔·科斯塔', alt1: '郑凯', alt2: '沈一帆', style: 'total', academyTier: 2 },
    { id: 'wh', name: '武汉江城', short: '汉', city: '武汉', strength: 62, health: 68, color: '#B45309', star: '阿德里安·罗萨', alt1: '刘俊贤', alt2: '熊飞', style: 'counter', academyTier: 2 },
    { id: 'tj', name: '天津津卫', short: '津', city: '天津', strength: 61, health: 64, color: '#4338CA', star: '塞尔吉奥·洛佩斯', alt1: '李浩然', alt2: '杨子豪', style: 'catenaccio', academyTier: 1 },
    { id: 'hn', name: '河南中原', short: '豫', city: '郑州', strength: 60, health: 66, color: '#B91C1C', star: '丹尼尔·奥科耶', alt1: '马腾', alt2: '周嘉豪', style: 'direct', academyTier: 2 },
    { id: 'cc', name: '长春北国', short: '春', city: '长春', strength: 59, health: 60, color: '#0E7490', star: '维克托·约万', alt1: '关昊', alt2: '杜明宇', style: 'counter', academyTier: 1 },
    { id: 'sx', name: '陕西长安', short: '秦', city: '西安', strength: 58, health: 62, color: '#9A3412', star: '阿卜杜勒·卡里姆', alt1: '张宇辰', alt2: '贺子轩', style: 'wings', academyTier: 1 },
    { id: 'sz', name: '深圳鹏城', short: '深', city: '深圳', strength: 58, health: 70, color: '#0D9488', star: '布鲁诺·阿尔维斯', alt1: '韦朗', alt2: '陈家乐', style: 'vertical', academyTier: 2 },
    { id: 'cq', name: '重庆山城', short: '渝', city: '重庆', strength: 57, health: 58, color: '#BE123C', star: '费利佩·桑托斯', alt1: '黄海峰', alt2: '罗浩', style: 'press', academyTier: 1 },
    { id: 'js', name: '江苏金陵', short: '苏', city: '南京', strength: 56, health: 63, color: '#4F46E5', star: '马蒂亚斯·克鲁格', alt1: '张凌峰', alt2: '周天宇', style: 'possession', academyTier: 2 }
  ];

  const PLAYERS = [
    { id: 'p01', name: '韩峥', pos: '门将', age: 32, club: '上海潮汐', ovr: 69, potential: 70, status: '本土', style: 'catenaccio', note: '反应稳健的老将，出击范围偏小。' },
    { id: 'p02', name: '陆远', pos: '门将', age: 24, club: '成都锦城', ovr: 65, potential: 76, status: '新星', style: 'possession', note: '身高臂长，脚下出球仍需打磨。' },
    { id: 'p03', name: '蒋岳', pos: '中卫', age: 30, club: '英格兰·沃特福德式球队', ovr: 72, potential: 74, status: '留洋', style: 'catenaccio', league: 'eng', note: '国足后防核心，高空球与指挥能力突出。' },
    { id: 'p04', name: '朱辰', pos: '中卫', age: 23, club: '葡萄牙·吉马良斯式球队', ovr: 67, potential: 79, status: '留洋', style: 'total', league: 'por', note: '出球中卫，留洋第二年开始进入轮换。' },
    { id: 'p05', name: '吴骁', pos: '右后卫', age: 26, club: '山东齐鲁', ovr: 67, potential: 71, status: '本土', style: 'wings', note: '体能充沛，传中稳定性一般。' },
    { id: 'p06', name: '何牧', pos: '左后卫', age: 28, club: '广州南粤', ovr: 65, potential: 67, status: '本土', style: 'wings', note: '攻强守弱，定位球脚法不错。' },
    { id: 'p07', name: '李向', pos: '左后卫', age: 18, club: '比利时·圣图尔登式球队', ovr: 63, potential: 80, status: '留洋', style: 'wings', league: 'bel', note: '留洋小将，身体素质出色但对抗经验不足。' },
    { id: 'p08', name: '林致远', pos: '后腰', age: 27, club: '荷兰·阿尔克马尔式球队', ovr: 73, potential: 77, status: '留洋', style: 'possession', league: 'ned', note: '国足中场核心，覆盖面积大、节奏掌控成熟。' },
    { id: 'p09', name: '徐嘉树', pos: '中场', age: 26, club: '上海潮汐', ovr: 69, potential: 73, status: '本土', style: 'press', note: 'B2B 中场，后插上得分能力突出。' },
    { id: 'p10', name: '高远', pos: '前腰', age: 29, club: '北京御林', ovr: 68, potential: 69, status: '本土', style: 'possession', note: '技术细腻，但高强度比赛体能下降明显。' },
    { id: 'p11', name: '陈墨', pos: '前腰', age: 21, club: '青岛海岬', ovr: 65, potential: 81, status: '新星', style: 'vertical', note: '左脚任意球出色、纵向直塞极具穿透力，被视为下一代中场核心。' },
    { id: 'p12', name: '周艾伦', pos: '中场', age: 24, club: '德国·菲尔特式球队', ovr: 69, potential: 77, status: '归化候选', style: 'press', league: 'ger', note: '中德混血，可胜任中前卫与边前卫，血缘归化重点目标。' },
    { id: 'p13', name: '张屹', pos: '中锋', age: 31, club: '成都锦城', ovr: 70, potential: 71, status: '本土', style: 'direct', note: '禁区支点，国家队历史射手榜前列。' },
    { id: 'p14', name: '韦朗', pos: '边锋', age: 28, club: '深圳鹏城', ovr: 68, potential: 70, status: '本土', style: 'counter', note: '速度型边锋，状态起伏较大。' },
    { id: 'p15', name: '王梓谦', pos: '边锋', age: 20, club: '大连星湾', ovr: 65, potential: 83, status: '新星', style: 'wings', note: '青训出品，爆发力与盘带极具想象力，备受舆论关注。' },
    { id: 'p16', name: '艾力·吐尔逊', pos: '前锋', age: 22, club: '葡萄牙·法马利康式球队', ovr: 66, potential: 79, status: '留洋', style: 'counter', league: 'por', note: '新疆青训出品，身体强壮、冲击力强。' }
  ];

  /* ============================================================
   * 媒体渠道与主席特别行动
   * ============================================================ */
  const MEDIA_CHANNELS = {
    official: { id: 'official', name: '官方媒体', short: '官方', color: '#9A3B2F', desc: '通稿、评论与内参。措辞克制，但信号强烈。' },
    pro: { id: 'pro', name: '专业体育媒体', short: '专业', color: '#255C8A', desc: '战术复盘、深度调查与行业分析。' },
    self: { id: 'self', name: '自媒体与球迷社区', short: '自媒体', color: '#A8792B', desc: '情绪放大器，也是反腐与假球线索的第一现场。' },
    match: { id: 'match', name: '赛场速递', short: '赛场', color: '#2F7D5B', desc: '国家队与联赛赛果。' }
  };

  const ACTIONS = {
    edu_meeting: {
      id: 'edu_meeting', name: '体教联席会议', ap: 1, cost: 1.5, once: true, section: 'youth', glyph: '会',
      desc: '把教育部、体育局、校长代表与俱乐部请到一张桌子前，解决学籍、赛历与升学的具体堵点。',
      effects: { edu: 6, grassroots: 3, capital: 1, balance: 4, campusCoverage: 1 },
      news: { source: 'official', title: '体教两部门召开联席会议，承诺打通青训球员升学通道', summary: '会议明确建立赛历协调与学籍互认机制，基层教练与家长代表受邀旁听。', tone: 'pos', tag: '体教融合' }
    },
    coach_seminar: {
      id: 'coach_seminar', name: '青训教练研修营', ap: 1, cost: 2, once: true, section: 'youth', glyph: '研',
      desc: '把六个年龄段主帅与骨干教练集中起来，围绕战术分析、育才方法、沟通激励、体能负荷与门将训练开展研修，并计入继续教育学时。',
      effects: { coachQuality: 3, youthQuality: 0.2, grassroots: 1, mediaOfficial: 0.5 },
      news: { source: 'official', title: '足协青训教练研修营开营：六个年龄段主帅集中“回炉”', summary: '研修课程覆盖位置打法、压迫与反抢、低位防守、青训负荷管理与沟通激励，考核合格者将获得继续教育学分。', tone: 'pos', tag: '教练培养' }
    },
    coach_abroad: {
      id: 'coach_abroad', name: '外派教练赴欧研修', ap: 1, cost: 3, once: true, section: 'youth', glyph: '留', reqPolicy: { study_abroad: 1 },
      desc: '依托留洋合作网络，把各年龄段主帅分批派往欧洲俱乐部青训学院跟队学习，接触不同的战术流派与训练方法。',
      effects: { coachQuality: 2.2, youthQuality: 0.15, mediaSelf: 1 },
      news: { source: 'pro', title: '青训主帅赴欧跟队学习：从训练场到录像室的全流程浸入', summary: '教练组将分别前往荷甲、葡超、德乙等合作俱乐部，学习不同战术体系的青训转化方法，回国后需提交战术报告并组织分享。', tone: 'pos', tag: '教练培养' }
    },
    character_class: {
      id: 'character_class', name: '新星德育与心理课堂', ap: 1, cost: 1.5, once: true, section: 'youth', glyph: '德',
      desc: '把各梯队新星与成年队球星集中起来，邀请心理老师、退役球员与法律顾问讲授职业素养、媒体应对、情感边界与酒局风险，并建立长期跟踪档案。',
      effects: { youthQuality: 0.4, balance: 1.5, edu: 2, grassroots: 1, mediaOfficial: 0.5 },
      news: { source: 'official', title: '足协开设“新星德育与心理课堂”：先学会做人，再谈成为球星', summary: '课程覆盖夜店与酒精风险、娱乐绯闻应对、饭圈边界、理财与法律常识；家长、学校与俱乐部需共同签署球员成长跟踪表。', tone: 'pos', tag: '场外教育' }
    },
    investor_roadshow: {
      id: 'investor_roadshow', name: '举办体育产业招商大会', ap: 1, cost: 1.5, once: true, section: 'enterprise', glyph: '招',
      desc: '邀请房地产、电商、科技、能源、国企、外资与民营企业家到会，发布足球招商项目与政策清单，集中提升各类企业的投资意愿与关系。',
      effects: { commercial: 0.8, mediaOfficial: 0.6, local: 1.5, capital: 2, mediaSelf: 0.4 },
      special: 'enterprise_action'
    },
    enterprise_service: {
      id: 'enterprise_service', name: '重点企业恳谈与服务', ap: 1, cost: 0.5, once: true, section: 'enterprise', glyph: '谈',
      desc: '对关系偏冷或正在观望的企业一对一走访，协调注册、税务、场地、青训补偿与舆情应对等堵点，修复关系、降低撤资风险。',
      effects: { capital: 1.2, local: 0.8, integrity: 0.3, commercial: 0.3 },
      special: 'enterprise_action'
    },
    budget_apply: {
      id: 'budget_apply', name: '申报财政专项资金', ap: 1, cost: 0.5, once: true, section: 'finance', glyph: '专',
      desc: '向财政部、国家体育总局申报青少年足球、校园足球与女足发展专项资金，按要求提交绩效目标与预算执行计划。拨款金额取决于青训人口、校园覆盖、青训质量、女足实力与相关政策。',
      effects: { mediaOfficial: 0.6, balance: 0.2, integrity: 0.2 }
    },
    agent_registry: {
      id: 'agent_registry', name: '经纪人注册与合规培训', ap: 1, cost: 1.5, once: true, section: 'agents', glyph: '培',
      desc: '建立经纪人与经纪公司注册档案，组织合同、税务、青训补偿与球员保护培训，把行业纳入可追踪的规则体系。',
      effects: { mediaOfficial: 1, integrity: 1, commercial: 0.4 },
      news: { source: 'official', title: '足协启动经纪人注册与合规培训：持证上岗、合同留痕', summary: '首期培训覆盖转会合同、青训补偿、税务与球员权益保护；完成备案的经纪人将进入公开名录。', tone: 'pos', tag: '经纪行业' }
    },
    agent_transparency: {
      id: 'agent_transparency', name: '佣金与合同透明审查', ap: 1, cost: 2, once: true, section: 'agents', glyph: '透',
      desc: '抽查转会佣金、阴阳合同与青训补偿流向，要求关键条款备案。能保护球员和俱乐部，但会增加经纪行业的合规成本。',
      effects: { integrity: 1.2, fanTrust: 0.8, commercial: -0.2, capital: -1 },
      news: { source: 'pro', title: '足协抽查转会佣金与合同：阴阳合同与青训补偿成重点', summary: '多家经纪公司被要求补充备案材料。业内担忧检查过密会增加交易成本，但也有人认为这能挤掉灰色中介。', tone: 'neu', tag: '经纪行业' }
    },
    agent_crackdown: {
      id: 'agent_crackdown', name: '打击黑经纪与阴阳合同', ap: 1, cost: 2.5, once: true, section: 'agents', glyph: '打', reqPolicy: { agent_governance: 1 },
      desc: '联合公安、税务与足协纪律部门专项整治无证黑经纪、阴阳合同、诱骗未成年球员与赌球链条。力度很大，但过度高压可能逼走优质经纪资源。',
      effects: { integrity: 1.5, mediaOfficial: 1, risk: -1, fanTrust: 1, commercial: -0.4, capital: -1 },
      news: { source: 'official', title: '足协联合多部门整治黑经纪：重点打击阴阳合同与诱骗留洋', summary: '专项整治公布举报渠道，多名无证中介被约谈。官方强调“规范不是打压”，但经纪行业已感受到寒意。', tone: 'neu', tag: '经纪行业' }
    },
    agent_awards: {
      id: 'agent_awards', name: '行业自律公约与年度表彰', ap: 1, cost: 1, once: true, section: 'agents', glyph: '奖',
      desc: '与头部经纪公司签署自律公约，表彰重视青训与球员长期发展的经纪团队，用声誉激励替代一味高压，修复行业信任与商业活力。',
      effects: { mediaSelf: 1, commercial: 0.8, capital: 1, fanTrust: 0.5 },
      news: { source: 'pro', title: '足协与经纪公司签署自律公约：表彰“长期主义”经纪人', summary: '公约提出不诱导未成年球员过早商业化、不参与赌球与阴阳合同；多家头部公司表示愿意配合，但希望监管保持边界。', tone: 'pos', tag: '经纪行业' }
    },
    press_conference: {
      id: 'press_conference', name: '主席新闻发布会', ap: 1, cost: 0.5, once: true, section: 'media', glyph: '发',
      desc: '主动站到镜头前，回应外界关切，公布下一阶段改革清单。',
      effects: { mediaOfficial: 4, mediaSelf: 3, fanTrust: 2, political: 1 },
      news: { source: 'official', title: '足协主席出席发布会：改革没有回头路，欢迎媒体监督', summary: '发布会持续一小时，主席就青训、联赛与廉政问题回答了十余个提问。', tone: 'pos', tag: '发布会' }
    },
    audit_release: {
      id: 'audit_release', name: '公开财务审计', ap: 1, cost: 2, once: true, section: 'governance', glyph: '审',
      reqPolicy: { anti_corruption: 1 },
      desc: '把足协与联赛公司的账本摊在阳光下，主动接受媒体与球迷审视。会得罪一部分人，但能换来信任。',
      effects: { integrity: 3, risk: -8, mediaOfficial: 3, mediaSelf: 2, bureau: -2, capital: -2, local: -2 },
      news: { source: 'pro', title: '足协公开年度财务审计：青训投入占比首次披露', summary: '审计报告列出联赛公司关联交易与青训专项资金流向，多位评论员认为“开了个好头”。', tone: 'pos', tag: '监督' }
    },
    discipline_talk: {
      id: 'discipline_talk', name: '廉政约谈', ap: 1, cost: 1, once: true, section: 'governance', glyph: '谈',
      desc: '针对重点项目、准入审批与赛事运营人员开展一对一廉政谈话，敲山震虎。',
      effects: { risk: -7, integrity: 1, bureau: -2, local: -1, capital: -1 },
      news: { source: 'self', title: '足协启动新一轮廉政约谈，多个业务部门被“打招呼”', summary: '有内部人士称，本轮谈话直指准入审查、青训补贴与赛事外包等敏感环节。', tone: 'neu', tag: '廉政' }
    },
    fan_open_day: {
      id: 'fan_open_day', name: '球迷开放日', ap: 1, cost: 1, once: true, section: 'media', glyph: '开',
      desc: '开放国家队训练基地与足协办公区，让球迷、队医和青训教练直接对话。',
      effects: { mediaSelf: 4, fanTrust: 4, players: 2, grassroots: 1 },
      news: { source: 'self', title: '国家队基地开放日刷屏：球迷当面问“为什么总踢不出配合”', summary: '球员与教练组没有回避尖锐提问，一段青训小球员与国脚斗牛的视频登上热搜。', tone: 'pos', tag: '球迷' }
    },
    club_dialogue: {
      id: 'club_dialogue', name: '俱乐部恳谈会', ap: 1, cost: 1, once: true, section: 'league', glyph: '谈',
      desc: '与 16 家俱乐部投资人、总经理和队长面对面，把经营困难摆上桌面，换取改革共识。',
      effects: { capital: 4, players: 2, local: 1, leagueHealth: 1.5 },
      news: { source: 'pro', title: '足协与俱乐部恳谈四小时：工资帽与股权改革被摆上桌面', summary: '多家俱乐部表示愿意在财务透明前提下继续投入，但要求政策保持稳定。', tone: 'pos', tag: '联赛' }
    },
    city_community: {
      id: 'city_community', name: '社区球场共建', ap: 1, cost: 1.5, once: true, section: 'city', glyph: '社',
      requiresCityPhase: 1,
      desc: '把足球城周边的学校球场、社区球场纳入共建计划，周末免费开放，青训教练进社区。',
      effects: { cityQuality: 5, cityAuthenticity: 5, cityBrand: 1, youthPop: 0.25, mediaSelf: 2, local: 2 },
      news: { source: 'self', title: '足球城社区球场周末免费开放，附近大爷大妈也来“蹭场”', summary: '首批开放 18 片社区球场，周边学校与青训机构联合排课，市民评价“比剪彩实在”。', tone: 'pos', tag: '足球城' }
    },
    city_youth: {
      id: 'city_youth', name: '国家青训营地', ap: 1, cost: 4, once: true, section: 'city', glyph: '营',
      requiresCityPhase: 2,
      desc: '在足球城落地国家青训营地与教练培训中心，引入国际青训课程，承接全国青少年冬夏令营。',
      effects: { cityQuality: 5, cityAuthenticity: 5, cityBrand: 2, youthQuality: 1.5, youthPop: 0.3, grassroots: 2, mediaSelf: 1 },
      news: { source: 'official', title: '国家青训营地在足球城揭牌，首批 300 名小球员入驻', summary: '营地配备运动科学实验室与文化课教室，尝试把“踢球”和“读书”放回同一屋檐下。', tone: 'pos', tag: '青训' }
    },
    city_event: {
      id: 'city_event', name: '足球文旅季', ap: 1, cost: 4, once: true, section: 'city', glyph: '季',
      requiresCityPhase: 3,
      desc: '举办国际足球邀请赛、球迷嘉年华与城市足球文旅季，拉动酒店、餐饮与周边消费。',
      effects: { cityTourismMult: 0.08, cityJobsMult: 0.015, cityBrand: 5, mediaSelf: 3, risk: 1.5, cityAuthenticity: -1.5, funds: 1.5 },
      news: { source: 'self', title: '足球文旅季开幕：球场外比球场内还热闹', summary: '主题市集、青训体验营和退役球星表演赛吸引大批游客，周边酒店入住率明显上升。', tone: 'pos', tag: '足球城' }
    },
    city_invest: {
      id: 'city_invest', name: '招商与配套开发', ap: 1, cost: 3, once: true, section: 'city', glyph: '招',
      requiresCityPhase: 3,
      desc: '引入体育用品、赛事运营、酒店与文创企业，完善足球城商业配套，扩大税基与就业。',
      effects: { cityJobsMult: 0.06, cityTaxMult: 0.07, funds: 4, local: 2, capital: 2, cityAuthenticity: -4, cityQuality: -1.5 },
      news: { source: 'pro', title: '足球城签约一批体育产业项目，招商回款超预期', summary: '签约项目涵盖装备制造、赛事转播与体育培训；也有声音提醒，商业地产不能挤走社区球场。', tone: 'neu', tag: '足球城' }
    },
    city_promo: {
      id: 'city_promo', name: '城市品牌营销', ap: 1, cost: 3, once: true, section: 'city', glyph: '宣',
      requiresCityPhase: 3,
      desc: '投放城市形象片、邀请球星与旅行博主打卡，把“足球之城”推向全国。',
      effects: { cityTourismMult: 0.1, cityBrand: 4, mediaSelf: 2 },
      special: 'city_promo',
      news: { source: 'self', title: '“足球之城”宣传片上线，评论区却吵成两派', summary: '支持者认为城市终于有了年轻名片，质疑者追问：除了球场，普通人能享受到什么？', tone: 'neu', tag: '足球城' }
    }
  };

  /* ============================================================
   * 权色围猎来源：娱乐圈、网红公司、酒吧夜店（均为虚构）
   * ============================================================ */
  const VICE_SOURCES = {
    entertainment: {
      id: 'entertainment', name: '娱乐圈', glyph: '娱', color: '#8A3D70', soft: '#F5E7EF',
      desc: '影视公司、明星经纪与综艺资源方：手握女明星、新人演员、代言与综艺曝光。',
      risk: '权色交易、饭局选角与资源置换，一旦曝光会重创足协与赞助商形象。',
      entities: [
        { id: 'xingyao', name: '星耀传媒', desc: '影视投资与明星经纪公司，手握综艺、代言与剧组资源' },
        { id: 'huanxing', name: '幻星娱乐', desc: '偶像选秀与演唱会运营商，擅长安排“饭局资源”' }
      ]
    },
    mcn: {
      id: 'mcn', name: '网红公司', glyph: '网', color: '#B4412B', soft: '#FBEAE6',
      desc: 'MCN 与直播公会：旗下主播、网红与饭圈流量，擅长刷榜、控评、直播带货与“商务陪伴”。',
      risk: '流量操控与利益输送：刷榜控评、虚假带货与网红“陪伴”会把足协拖进舆论风暴。',
      entities: [
        { id: 'relang', name: '热浪互娱', desc: '头部 MCN，旗下主播与网红数千人，擅长刷榜、控评与直播带货' },
        { id: 'yinli', name: '引力文化', desc: '短视频与直播公会，手握流量投放与品牌合作资源' }
      ]
    },
    nightlife: {
      id: 'nightlife', name: '酒吧夜店', glyph: '夜', color: '#5D478B', soft: '#EEEAF5',
      desc: '连锁酒吧、夜店与演出场所老板：掌握私人包厢、酒水、演出与“陪酒公关”资源。',
      risk: '夜店招待与权色交易：包厢、陪酒、干股与免单，往往也是球员夜生活与赌球链条的温床。',
      entities: [
        { id: 'yese', name: '夜色集团', desc: '跨城连锁酒吧与夜店老板，掌握私人包厢、酒水与演出资源' },
        { id: 'buyecheng', name: '不夜城文化', desc: '夜店、Livehouse 与派对品牌运营商，常为球星与明星提供“私密招待”' }
      ]
    }
  };

  /* ============================================================
   * 企业投资与产业招商
   * 7 大行业 × 2 家虚构企业；deal 偏好、体量、初始关系与意愿均为虚构模拟值。
   * ============================================================ */
  const ENTERPRISE_SECTORS = {
    realestate: {
      id: 'realestate', name: '房地产', glyph: '房', color: '#9C5A1E', soft: '#F6EDE2',
      desc: '资金体量大、动作快，但高度依赖土地与政策周期，容易把足球投资变成地产配套。',
      trait: '重土地与项目配套：俱乐部注资、足球城与场馆投资意愿高；政策收紧或舆情质疑时最先收缩。',
      risk: '以地换建、项目捆绑：一旦被质疑“借足球圈地”，会反噬清廉指数、城市真实性与口碑。'
    },
    ecommerce: {
      id: 'ecommerce', name: '电商', glyph: '电', color: '#B4412B', soft: '#FBEAE6',
      desc: '看重流量、曝光与粉丝转化，愿意为冠名、赛事与球星营销买单。',
      trait: '重商业曝光与粉丝转化：冠名赞助与海外合作意愿高；对舆情与粉丝信任变化非常敏感。',
      risk: '流量反噬与过度商业化：营销过密会挤压球员与球迷体验，热度退潮时预算说撤就撤。'
    },
    tech: {
      id: 'tech', name: '科技', glyph: '科', color: '#255C8A', soft: '#E7EFF6',
      desc: '偏好智慧场馆、数据与青训科技，合作周期长，重视品牌与技术场景。',
      trait: '重技术场景与长期数据：青训共建、海外合作与赞助意愿高；决策理性，看重可持续回报。',
      risk: '投入周期长、短期政绩不显；若只签框架不落地，容易沦为发布会上的“战略合作”。'
    },
    energy: {
      id: 'energy', name: '能源', glyph: '能', color: '#8A6D1F', soft: '#F5EEDF',
      desc: '现金流雄厚、与地方政府关系紧密，偏爱长期冠名与大型项目。',
      trait: '现金流雄厚、与地方政府关系紧密：冠名赞助与足球城投资意愿高；看重政治方向与稳定。',
      risk: '与地方项目深度绑定：项目审批、环保或安全舆情一旦失控，容易牵连足协。'
    },
    soe: {
      id: 'soe', name: '国企', glyph: '国', color: '#9A3B2F', soft: '#F6E8E4',
      desc: '讲政治、重稳定，承担社会责任与城市项目，但决策链长、回报要求低。',
      trait: '重社会责任与城市项目：青训共建、足球城与场馆投资意愿高；决策稳健但流程较慢。',
      risk: '决策周期长、市场化程度低；过度依赖国企兜底，会削弱联赛与俱乐部的自我造血能力。'
    },
    foreign: {
      id: 'foreign', name: '外资', glyph: '外', color: '#5D478B', soft: '#EEEAF5',
      desc: '带来国际品牌、转播与海外资源，但高度敏感于政策稳定性、清廉与风险。',
      trait: '重品牌、转播与海外资源：海外合作、俱乐部股权与赞助意愿高；对政策反复与腐败舆情极其敏感。',
      risk: '政策或合规风险升高时，可能暂停履约、提前撤资并带走国际渠道与转播资源。'
    },
    private: {
      id: 'private', name: '民营私企', glyph: '民', color: '#0E7490', soft: '#E2F0F4',
      desc: '机制灵活、创始人热爱足球，但资金实力与抗风险能力有限，易受联赛环境冲击。',
      trait: '机制灵活、重俱乐部与青训：赞助、俱乐部注资与青训共建意愿高；对联赛健康与融资环境敏感。',
      risk: '资金链脆弱：联赛下行或行业周期转冷时，可能欠薪、中断注资甚至退出，留下俱乐部与球员。'
    }
  };

  const ENTERPRISE_DEAL_TYPES = [
    {
      id: 'sponsor', name: '冠名与赞助', short: '赞助', glyph: '赞', color: '#A8792B', soft: '#F5EEDF', reqWilling: 30, stages: 4, base: 4.5,
      desc: '国家队、联赛或赛事冠名与商业赞助。签约即到账首期赞助费，合同期内每阶段贡献稳定收入，并提升商业价值、媒体口碑与球迷信任。'
    },
    {
      id: 'club', name: '俱乐部注资与股权', short: '注资', glyph: '资', color: '#255C8A', soft: '#E7EFF6', reqWilling: 38, stages: 4, base: 7,
      desc: '企业向职业俱乐部注资、入股或清偿欠薪。直接改善俱乐部健康度与联赛信心，足协获得青训补偿与注册分成；若企业资金链断裂，可能留下欠薪与退出风险。'
    },
    {
      id: 'youth', name: '青训与校园共建', short: '青训', glyph: '青', color: '#1F6B52', soft: '#E7F1EB', reqWilling: 36, stages: 4, base: 5,
      desc: '企业出资共建梯队、校园足球、教练培训或青训基地。投入周期长、短期政绩不显，但持续抬升青训人口、质量与教练水平，是最扎实的长期政绩。'
    },
    {
      id: 'city', name: '足球城与场馆投资', short: '城市', glyph: '城', color: '#5D478B', soft: '#EEEAF5', reqWilling: 42, stages: 6, base: 9.5,
      desc: '企业参与足球城、训练基地或专业场馆的建设与运营。需先启动足球城项目或实施全国足球重点城市政策；对城市品牌、就业、税收与债务影响显著，也最容易出现“以地换建”质疑。'
    },
    {
      id: 'overseas', name: '留洋与海外合作', short: '海外', glyph: '洋', color: '#0E7490', soft: '#E2F0F4', reqWilling: 45, stages: 4, base: 4.5,
      desc: '企业赞助留洋基金、海外青训合作或国际赛事。需先实施留洋与海外青训、外援与球星战略，或企业投资政策达到 Lv.2；能提升国际口碑、海外关系与商业价值。'
    }
  ];

  const ENTERPRISES = [
    /* ---------- 房地产 ---------- */
    {
      id: 'hengfa', name: '恒发控股', glyph: '恒', short: '恒发', sector: 'realestate', hq: '深圳', scaleLabel: '华南地产龙头', scale: 1.55,
      relation: 46, willingBase: 50, tag: '城市开发型',
      prefer: { sponsor: 0.9, club: 1.2, youth: 0.85, city: 1.35, overseas: 0.7 },
      demand: '土地配套与城市更新项目', riskNote: '以地换建质疑；政策收紧或销售下行时最先收缩',
      desc: '从旧改与商业地产起家，习惯用大项目思维做足球：愿意投足球城与俱乐部，但也最会把“赞助”谈成“配套用地”。'
    },
    {
      id: 'yuanzhou', name: '远洲置业', glyph: '远', short: '远洲', sector: 'realestate', hq: '杭州', scaleLabel: '文旅地产集团', scale: 1.25,
      relation: 42, willingBase: 46, tag: '文旅地产型',
      prefer: { sponsor: 0.95, club: 1.05, youth: 0.9, city: 1.3, overseas: 0.75 },
      demand: '文旅小镇与足球主题社区', riskNote: '项目捆绑、去化压力；资金紧张时削减投入',
      desc: '擅长把球场、酒店与住宅打包成“足球小镇”。账算得很精：球场的草皮可以贵，但周边的地一定要便宜。'
    },
    /* ---------- 电商 ---------- */
    {
      id: 'yunjin', name: '云集电商', glyph: '云', short: '云集', sector: 'ecommerce', hq: '上海', scaleLabel: '综合电商平台', scale: 1.5,
      relation: 50, willingBase: 56, tag: '流量营销型',
      prefer: { sponsor: 1.3, club: 0.85, youth: 0.8, city: 0.85, overseas: 1.1 },
      demand: '流量曝光、赛事 IP 与球星带货', riskNote: '舆情与粉丝反噬；过度商业化消耗球员',
      desc: '拥有数亿活跃用户，擅长把一场比赛变成一场购物节。它愿意为曝光付大钱，也要求镜头里必须有它的名字。'
    },
    {
      id: 'shangou', name: '闪购优选', glyph: '闪', short: '闪购', sector: 'ecommerce', hq: '广州', scaleLabel: '直播电商新贵', scale: 1.0,
      relation: 45, willingBase: 50, tag: '流量营销型',
      prefer: { sponsor: 1.25, club: 0.8, youth: 0.75, city: 0.8, overseas: 0.9 },
      demand: '热点话题与粉丝经济', riskNote: '投机性强、合同波动大；热点退潮就撤',
      desc: '靠直播与短视频起家，出手快、热度高、耐心短。今天可以包下整座球场做直播，明天也可能因为舆情撤掉所有预算。'
    },
    /* ---------- 科技 ---------- */
    {
      id: 'xingchen', name: '星辰科技', glyph: '星', short: '星辰', sector: 'tech', hq: '北京', scaleLabel: '云计算与智能硬件巨头', scale: 1.65,
      relation: 52, willingBase: 54, tag: '技术生态型',
      prefer: { sponsor: 1.1, club: 0.9, youth: 1.2, city: 1.0, overseas: 1.05 },
      demand: '智慧场馆、数据与品牌科技感', riskNote: '回报周期长；只签框架难落地',
      desc: '做云、做芯片、也做智慧城市。它更愿意投“可展示的技术场景”：智慧球场、AI 选材、运动数据平台。'
    },
    {
      id: 'zhilian', name: '智联出行', glyph: '智', short: '智联', sector: 'tech', hq: '合肥', scaleLabel: '智能电动汽车企业', scale: 1.35,
      relation: 46, willingBase: 52, tag: '技术生态型',
      prefer: { sponsor: 1.15, club: 0.95, youth: 1.15, city: 1.05, overseas: 0.95 },
      demand: '品牌向上与青训科技合作', riskNote: '行业价格战传导；预算随销量波动',
      desc: '从电池到自动驾驶，喜欢用体育讲“年轻与速度”的故事。对青训数据和海外合作有真实兴趣，但预算会随行业周期起伏。'
    },
    /* ---------- 能源 ---------- */
    {
      id: 'huaqi', name: '华启能源', glyph: '华', short: '华启', sector: 'energy', hq: '北京', scaleLabel: '综合能源央企', scale: 1.85,
      relation: 55, willingBase: 56, tag: '战略资源型',
      prefer: { sponsor: 1.2, club: 0.95, youth: 0.9, city: 1.2, overseas: 0.9 },
      demand: '长期冠名与地方能源项目协同', riskNote: '项目捆绑与环保舆情；决策受政策周期影响',
      desc: '油气、电力与新能源全面布局，现金流深厚。愿意长期冠名国家队与足球城，但每个项目都要和地方政府、产业规划放在一张桌上谈。'
    },
    {
      id: 'lanhai', name: '蓝海绿能', glyph: '蓝', short: '蓝海', sector: 'energy', hq: '苏州', scaleLabel: '风电光伏龙头', scale: 1.4,
      relation: 48, willingBase: 52, tag: '战略资源型',
      prefer: { sponsor: 1.1, club: 0.85, youth: 1.0, city: 1.15, overseas: 1.0 },
      demand: '绿色品牌与城市低碳场景', riskNote: '补贴退坡、产能过剩时收缩开支',
      desc: '把风机和光伏板卖到全球，也在寻找能讲“绿色未来”的体育场景。对青训和城市低碳项目有兴趣，但不会为情怀无限买单。'
    },
    /* ---------- 国企 ---------- */
    {
      id: 'zhongjia', name: '中建体旅', glyph: '中', short: '中建', sector: 'soe', hq: '北京', scaleLabel: '央企文旅建设集团', scale: 1.75,
      relation: 58, willingBase: 55, tag: '政策协同型',
      prefer: { sponsor: 1.0, club: 0.9, youth: 1.05, city: 1.3, overseas: 0.85 },
      demand: '城市更新、场馆建设与社会责任', riskNote: '流程长、见效慢；易变成“完成任务”',
      desc: '承建过无数体育场馆与城市地标。讲政治、讲责任，也讲流程：一个合作从立项到打款，可能要开很多次会。'
    },
    {
      id: 'shenglan', name: '盛兰城投', glyph: '盛', short: '盛兰', sector: 'soe', hq: '成都', scaleLabel: '地方城投集团', scale: 1.2,
      relation: 54, willingBase: 50, tag: '政策协同型',
      prefer: { sponsor: 0.9, club: 1.0, youth: 1.0, city: 1.35, overseas: 0.7 },
      demand: '地方足球城、场馆与城市名片', riskNote: '地方债务约束；项目回报依赖财政',
      desc: '地方政府的“钱袋子”和“建设队”。愿意为城市足球城和俱乐部兜底，但自身也背着债务，花钱要看财政脸色。'
    },
    /* ---------- 外资 ---------- */
    {
      id: 'northstar', name: '北辰体育资本', glyph: '北', short: '北辰', sector: 'foreign', hq: '伦敦', scaleLabel: '欧洲体育投资机构', scale: 1.3,
      relation: 44, willingBase: 50, tag: '国际资本型',
      prefer: { sponsor: 0.95, club: 1.25, youth: 1.05, city: 0.85, overseas: 1.35 },
      demand: '俱乐部股权、国际转播与青训出口', riskNote: '对政策反复、腐败与财务不透明高度敏感',
      desc: '管理着欧洲与中东的体育资产，看重俱乐部股权、青训出口与国际转播。它带来真金白银，也带来一套严苛的尽调清单。'
    },
    {
      id: 'pacific', name: '环太平洋体育', glyph: '太', short: '太体', sector: 'foreign', hq: '新加坡', scaleLabel: '跨国消费与赛事集团', scale: 1.45,
      relation: 46, willingBase: 52, tag: '国际资本型',
      prefer: { sponsor: 1.2, club: 0.95, youth: 1.0, city: 0.9, overseas: 1.25 },
      demand: '国际赛事、品牌授权与亚洲市场', riskNote: '合规与舆情风险高；随时可转向其他市场',
      desc: '在亚太运营赛事、媒体版权与消费品。愿意把国际赛事和品牌带进中国，但前提是规则稳定、账目清楚、舆情可控。'
    },
    /* ---------- 民营私企 ---------- */
    {
      id: 'jiangnan', name: '江南制造', glyph: '江', short: '江南', sector: 'private', hq: '宁波', scaleLabel: '精密制造民企', scale: 1.1,
      relation: 50, willingBase: 54, tag: '实业情怀型',
      prefer: { sponsor: 1.0, club: 1.1, youth: 1.15, city: 0.85, overseas: 0.95 },
      demand: '家乡俱乐部、青训与制造业品牌升级', riskNote: '资金链与行业周期风险；下行时收缩赞助',
      desc: '从乡镇工厂做到全球供应链，创始人真心爱球。愿意长期陪一支家乡球队，但企业的现金流经不起金元式的烧钱。'
    },
    {
      id: 'qingfeng', name: '清风饮品', glyph: '清', short: '清风', sector: 'private', hq: '泉州', scaleLabel: '区域消费品牌', scale: 0.95,
      relation: 48, willingBase: 58, tag: '实业情怀型',
      prefer: { sponsor: 1.25, club: 0.95, youth: 1.1, city: 0.85, overseas: 0.85 },
      demand: '大众曝光、校园足球与年轻消费者', riskNote: '体量有限、跟风投放；热度过去就退潮',
      desc: '一瓶饮料卖遍全国，最懂年轻人。赞助校园足球和草根赛事很积极，但预算有限，也容易被更大的流量热点带走。'
    }
  ];

  /* ============================================================
   * 荣誉成就
   * ============================================================ */
  const ACHIEVEMENTS = [
    { id: 'youth_300k', name: '三十万绿茵少年', desc: '注册青少年球员达到 30 万人', check: function (s) { return s.metrics.youthPop >= 30; } },
    { id: 'youth_500k', name: '五十万人的基座', desc: '注册青少年球员达到 50 万人', check: function (s) { return s.metrics.youthPop >= 50; } },
    { id: 'youth_quality_65', name: '青训流水线', desc: '青训质量达到 65', check: function (s) { return s.metrics.youthQuality >= 65; } },
    { id: 'balance_70', name: '体教融合典范', desc: '体教融合度达到 70，且教育系统与资本阵营关系均不低于 55', check: function (s) { return s.metrics.balance >= 70 && s.factions.edu >= 55 && s.factions.capital >= 55; } },
    { id: 'clean_75', name: '清廉足协', desc: '清廉指数达到 75，廉政风险低于 35', check: function (s) { return s.metrics.integrity >= 75 && s.risk < 35; } },
    { id: 'overseas_100', name: '百人留洋', desc: '留洋与海外青训体系成型，留洋球员达到 100 人', check: function (s) { return s.national.overseasCount >= 100; } },
    { id: 'wc_qualify', name: '圆梦世界杯', desc: '中国男足晋级 2030 或 2034 年世界杯', check: function (s) { return !!(s.flags.wc2030 || s.flags.wc2034); } },
    { id: 'asian_cup_semi', name: '亚洲杯四强', desc: '男足国家队闯入亚洲杯四强', check: function (s) { return (s.flags.asianCupBest || 0) >= 4; } },
    { id: 'youth_world', name: '世青赛的灯光', desc: 'U20 或 U23 国字号闯入世界大赛（U20 亚洲杯四强 / U23 亚洲杯四强 / 奥运会）', check: function (s) { return (s.flags.youthWorldCount || 0) >= 1; } },
    { id: 'women_glory', name: '铿锵玫瑰', desc: '女足闯入亚洲杯决赛或世界杯八强', check: function (s) { return (s.flags.womenWorldCupBest || 0) >= 3 || (s.flags.womenAsiaBest || 0) >= 5; } },
    { id: 'league_65', name: '亚洲第一联赛', desc: '联赛健康度达到 65，商业价值达到 60', check: function (s) { return s.metrics.leagueHealth >= 65 && s.metrics.commercial >= 60; } },
    { id: 'attendance_3', name: '三万人的人浪', desc: '中超场均上座达到 3 万人', check: function (s) { return s.metrics.attendance >= 3.0; } },
    { id: 'city_mature', name: '足球之城', desc: '任一座足球城项目进入成熟运营阶段', check: function (s) { var l = s.cities && s.cities.length ? s.cities : (s.city ? [s.city] : []); return l.some(function (c) { return c && c.phase >= 4; }); } },
    { id: 'city_people', name: '人民的足球城', desc: '任一座足球城运营品质 ≥ 65，且城市真实性 ≥ 65', check: function (s) { var l = s.cities && s.cities.length ? s.cities : (s.city ? [s.city] : []); return l.some(function (c) { return c && c.phase >= 3 && c.quality >= 65 && c.authenticity >= 65; }); } },
    { id: 'academy_depth', name: '人才井喷', desc: 'U15—U19 青训梯队中潜力 ≥ 75 的新星达到 10 人', check: function (s) { return s.youth && s.youth.players && s.youth.players.filter(function (p) { return p.age >= 15 && p.age <= 20 && p.potential >= 75; }).length >= 10; } },
    { id: 'tactics_full', name: '五路并进', desc: 'U15—U19 青训梯队中，五种战术风格各自至少有 2 名潜力 ≥ 75 的新星', check: function (s) { if (!s.youth) return false; return TACTIC_ORDER.every(function (st) { return s.youth.players.filter(function (p) { return p.age >= 15 && p.age <= 20 && p.potential >= 75 && p.style === st; }).length >= 2; }); } },
    { id: 'overseas_five', name: '五大联赛火种', desc: '五大联赛同时有至少 5 名中国球员（含梯队与轮换）', check: function (s) { if (!s.overseas) return false; return s.overseas.legion.filter(function (p) { var lg = OVERSEAS_LEAGUES.filter(function (x) { return x.id === p.leagueId; })[0]; return lg && lg.region === '欧洲五大'; }).length >= 5; } },
    { id: 'enterprise_30', name: '产业招商破局', desc: '累计引入企业投资达到 30 亿元', check: function (s) { return !!(s.enterprises && s.enterprises.stats && s.enterprises.stats.totalInvested >= 30); } },
    { id: 'enterprise_100', name: '体育产业生态', desc: '累计引入企业投资达到 100 亿元，且已合作 6 个行业', check: function (s) { if (!s.enterprises || !s.enterprises.stats || s.enterprises.stats.totalInvested < 100) return false; var sec = {}; (s.enterprises.history || []).forEach(function (h) { if (h.sector) sec[h.sector] = true; }); return Object.keys(sec).length >= 6; } }
  ];

  /* ============================================================
   * 事件库
   * 说明：weight 为随机权重；once 表示一局一次；cooldown 单位为阶段。
   * choices.effects 支持对象或函数 (state) => 对象。
   * ============================================================ */
  const EVENTS = [
    /* ---------- 开幕 / 连任 ---------- */
    {
      id: 'opening', title: '就职第一把火', source: '组织任命', category: '开局', glyph: '任', special: true,
      intro: '2026 年春，你走进足协主席办公室。桌上摆着三份文件：一份是青训人口连续下滑的统计简报，一份是俱乐部投资人联名信，还有一份是纪检部门转来的信访线索。门外，记者的话筒已经架好。\n\n任期四年，八个个阶段。第一把火往哪里烧，所有人都在看。',
      choices: [
        {
          label: '先抓青训与校园', detail: '宣布“十年树木”计划，把资源压向特色校与青训人口。',
          effects: { edu: 4, grassroots: 4, balance: 3, youthPop: 0.5, mediaSelf: 2, capital: -1 },
          outcome: '你选择从操场开始。教育系统与基层教练率先释放善意，投资人则私下嘀咕：“又是慢功夫。”'
        },
        {
          label: '先稳联赛与资本', detail: '与俱乐部投资人座谈，承诺政策稳定，先把联赛的基本盘托住。',
          effects: { capital: 6, players: 2, local: 2, leagueHealth: 1.5, mediaSelf: 1, grassroots: -1 },
          outcome: '恳谈会开到深夜。资本给了你面子，但你也清楚：他们真正想要的是确定性，而不只是口号。'
        },
        {
          label: '先立规矩', detail: '公开表态“反腐无禁区”，冻结一批争议审批，重树公信力。',
          effects: { integrity: 2, risk: -5, mediaOfficial: 3, fanTrust: 3, bureau: -2, local: -2, capital: -2 },
          outcome: '发布会的短视频刷屏了。掌声来自看台，寒意则传到了某些办公室。'
        }
      ]
    },
    {
      id: 'second_term_opening', title: '连任后的第一份答卷', source: '组织任命', category: '开局', glyph: '续', special: true,
      intro: '2030 年，你获得连任。熟悉的面孔、熟悉的走廊，但所有人都知道，第二任期不再有“新官上任”的缓冲期。\n\n世界杯周期就在眼前，足球城与青训投入也到了要交账的时候。',
      choices: [
        {
          label: '乘势冲击世界杯', detail: '把国家队保障与大赛备战提到最高优先级。',
          effects: { seniorStrength: 0.8, fanTrust: 2, mediaSelf: 1, political: 2, youthQuality: -0.3 },
          outcome: '你要求所有部门为世预赛让路。聚光灯很亮，风险也很集中。'
        },
        {
          label: '继续夯实青训与体教', detail: '把第一任期没做完的慢功夫做深。',
          effects: { youthQuality: 1.2, balance: 2, edu: 3, grassroots: 2, capital: -1 },
          outcome: '你没有改弦更张，而是把螺丝又拧紧了一圈。'
        },
        {
          label: '推动足球城与产业', detail: '让足球城和体育产业成为第二任期的经济引擎。',
          effects: { local: 3, capital: 3, cityBrand: 2, funds: 2, mediaSelf: 1 },
          outcome: '地方与资本迅速靠拢，你也得时刻提醒自己：政绩工程与城市名片之间，只隔着一层运营。'
        }
      ]
    },

    /* ---------- 治理、腐败、权色交易 ---------- */
    {
      id: 'lunch_hint', title: '宴席上的暗示', source: '内部线报', category: '治理', glyph: '宴', cooldown: 99, once: true,
      when: function (s) { return s.turn >= 2 && (s.city.phase >= 1 || PL(s, 'key_cities') >= 1 || PL(s, 'club_governance') >= 1 || PL(s, 'industry_sponsor') >= 1); },
      intro: '一次看似普通的商务晚宴。酒过三巡，某俱乐部投资人压低声音：只要你在准入审查和用地配套上“高抬贵手”，他愿意以“青训赞助”的名义追加一笔资金，还可以安排“无法拒绝的私人答谢”——话说到一半，他意味深长地看了一眼手机。\n\n你听懂了。这是利益输送，也是权色交易的试探。',
      choices: [
        {
          label: '当场拒绝，将线索移交纪检', detail: '不留余地，让规矩替你说话。',
          effects: { integrity: 3, risk: -2, political: 2, capital: -3, mediaOfficial: 2 },
          outcome: '你放下酒杯，起身离席。第二天，线索被原封不动地转交纪检部门。资本圈很快知道了你的态度。'
        },
        {
          label: '收下赞助，不碰“私人安排”', detail: '钱进青训专户，红线看似没踩——真的吗？',
          effects: { funds: 6, capital: 4, risk: 9, integrity: -2, mediaOfficial: 0 },
          watch: { key: 'lunch_hint', text: '宴席赞助：收下投资人 6 亿“青训赞助”，资金性质交代不清；匿名举报与偷拍视频风险将在后续阶段显现。', severity: 'high' },
          schedule: { id: 'lunch_leak', delay: 2 },
          outcome: '你只收了赞助，没有接“安排”。但对方递来的转账备注是“咨询费”，这张牌，从此握在了别人手里。'
        },
        {
          label: '默许“私人安排”', detail: '钱、人、关系一并收下，把柄也一并收下。',
          effects: { funds: 9, capital: 6, local: 2, risk: 17, integrity: -6, political: 1 },
          watch: { key: 'lunch_hint', text: '宴席风波：收受高额“青训赞助”并默许不当私人安排；偷拍视频与举报材料随时可能曝光。', severity: 'high' },
          schedule: { id: 'lunch_leak', delay: 2 },
          outcome: '那一晚之后，你得到了 9 亿资金和一个“靠得住”的盟友。但每次手机响起陌生号码，你都会心头一紧。'
        }
      ]
    },
    {
      id: 'lunch_leak', title: '匿名举报信与偷拍视频', source: '纪检通报', category: '治理', glyph: '举', special: true, clearsWatch: 'lunch_hint', cooldown: 99,
      intro: '纪检部门收到匿名举报：某俱乐部投资人以“青训赞助”名义向足协输送利益，并附上一段在宴席包厢外偷拍的视频。视频没有露骨的画面，但那句“私人答谢”和你的沉默，足够让所有人浮想联翩。\n\n自媒体已经开始倒计时：“今晚八点，放瓜。”',
      choices: [
        {
          label: '主动向纪检说明情况', detail: '抢在舆论爆炸前交代清楚，争取从轻处理。',
          effects: { risk: -12, political: -5, integrity: 1, mediaSelf: -2, mediaOfficial: -1, capital: -3 },
          outcome: '你连夜写出情况说明，承认“边界意识不强”。纪检部门予以诫勉谈话，舆论虽然嘲讽了几天，但风暴没有继续升级。'
        },
        {
          label: '高价公关删帖', detail: '花钱买太平，把视频压下去。',
          effects: { funds: -7, risk: 6, mediaSelf: -5, integrity: -3, mediaOfficial: -2 },
          watch: { key: 'lunch_coverup', text: '删帖掩盖：曾高价委托公关公司删除举报视频，相关转账记录存在被二次曝光的风险。', severity: 'mid' },
          outcome: '视频暂时下架了，但“越删越真”的截图已经传遍全网。更糟的是，你留下了一笔说不清的公关支出。'
        },
        {
          label: '否认到底，反指对手造谣', detail: '把水搅浑，赌对方没有完整证据。',
          effects: { mediaSelf: -6, fanTrust: -4, risk: 6, political: -2, integrity: -2 },
          outcome: '你的律师函发得很快，但网友逐帧分析视频背景的速度更快。公信力又被撕掉一块。'
        }
      ]
    },
    {
      id: 'self_media_rumor', title: '自媒体爆料“亲属承揽采购”', source: '自媒体爆料', category: '媒体', glyph: '爆', cooldown: 5, weight: 1.1,
      when: function (s) { return s.turn >= 2; },
      intro: '一个百万粉足球博主发布长文，称你“亲属名下的体育器材公司承揽了足协青训采购项目”，配图是几张模糊的工商信息截图。话题迅速登上热搜，官方媒体尚未表态，评论区已经给你定了罪。',
      choices: [
        {
          label: '公开采购与亲属从业情况', detail: '用完整证据链回应，并起诉造谣者。',
          effects: function (s) {
            if (s.risk > 55) {
              return { mediaOfficial: 2, mediaSelf: -3, fanTrust: -2, risk: 3, integrity: 1 };
            }
            return { mediaOfficial: 3, mediaSelf: 2, fanTrust: 2, integrity: 1, political: 1 };
          },
          outcome: function (s) {
            return s.risk > 55
              ? '你公开了采购合同与亲属从业证明，但网友很快扒出另一个关联项目，质疑声反而更大。“越辟谣越黑”的剧本，你亲自演了一遍。'
              : '采购合同、招标记录与亲属社保信息被一次性公开，造谣博主删帖道歉。评论区风向逆转：“这次足协倒是硬气。”';
          },
          news: { source: 'pro', title: '足协公开青训采购全流程，博主删帖致歉', summary: '第三方审计机构证实招标程序合规，但围绕足球领域透明度的讨论仍在继续。', tone: 'pos', tag: '监督' }
        },
        {
          label: '冷处理，等热度过去', detail: '不回应、不扩大，让下一个热搜盖过去。',
          effects: { mediaSelf: -2, fanTrust: -1 },
          outcome: '三天后热搜被明星八卦盖过。但截图仍在流传，每逢足协出事就会被重新翻出来。'
        },
        {
          label: '动用关系删帖封号', detail: '让平台“处理一下”，最快，也最贵。',
          effects: { funds: -2, mediaSelf: -4, fanTrust: -2, risk: 3, integrity: -1, mediaOfficial: -1 },
          outcome: '博主的账号消失了，但“足协删帖”本身成了新的热搜。更多人开始相信：无风不起浪。'
        }
      ]
    },
    {
      id: 'official_media_review', title: '央媒内参点名“真问题”', source: '官方媒体内参', category: '媒体', glyph: '参', cooldown: 5, weight: 1.1,
      when: function (s) { return s.turn >= 2; },
      intro: '一份央媒内参摆上案头：《中国足球改革的真问题》。文章肯定了你上任以来的方向，却点名批评“部门协同不足、基层被表格压垮、部分项目重开工轻运营”。内参没有公开发表，但批示已经转到了你的桌上。',
      choices: [
        {
          label: '公开回应，列出整改清单', detail: '把批评变成改革抓手，接受媒体跟踪。',
          effects: { mediaOfficial: 4, mediaSelf: 3, fanTrust: 2, political: 1, balance: 2 },
          outcome: '你召开专题会，逐条回应内参提出的问题，并邀请记者三个月后“回头看”。官方媒体给出了难得的正面评价。'
        },
        {
          label: '内部学习，低调整改', detail: '不公开对抗，也不给外界留下把柄。',
          effects: { mediaOfficial: 2, bureau: 1, mediaSelf: -1, balance: 1 },
          outcome: '文件在系统内层层转发，整改在会议室里推进。没有掌声，也没有新的麻烦。'
        },
        {
          label: '找人“沟通”，压下内参', detail: '让文章停在内部，别让事情闹大。',
          effects: { funds: -2, mediaOfficial: 1, mediaSelf: -3, risk: 3, integrity: -1 },
          outcome: '内参没有公开，但“足协公关央媒”的传言不胫而走。有些信任，一旦用来交换，就再也买不回来。'
        }
      ]
    },

    /* ---------- 青训、教育、资本博弈 ---------- */
    {
      id: 'club_exit_threat', title: '俱乐部以退出相要挟', source: '俱乐部联名信', category: '联赛', glyph: '退', cooldown: 4, weight: 1.2,
      when: function (s) { return s.turn >= 0; },
      intro: '两家房地产背景的俱乐部联合发来公开信：如果继续严格执行准入、中性名与限薪政策，他们将“不得不考虑退出联赛”。信的末尾，还“善意”提醒你：联赛不能没有投资人。',
      choices: [
        {
          label: '坚守规则，公开财务底牌', detail: '把欠薪与关联交易情况摆到桌面上。',
          effects: { capital: -5, local: -2, mediaOfficial: 3, mediaSelf: 3, fanTrust: 3, leagueHealth: 1, integrity: 1 },
          outcome: '你把两家俱乐部的欠薪明细和关联交易一并公开。舆论一边倒地支持“按规矩办”，投资人悻悻收回了退出威胁。'
        },
        {
          label: '给过渡期，支持股权重组', detail: '原则不让，节奏放缓，帮俱乐部找新股东。',
          effects: { funds: -4, capital: 5, local: 2, leagueHealth: 1, risk: 2, integrity: -1, mediaSelf: -1 },
          outcome: '你给了两年过渡期，并牵线地方国资接洽。俱乐部留了下来，但“足协偏心资本”的议论也开始出现。'
        },
        {
          label: '全面让步，稳定压倒一切', detail: '暂缓执行部分条款，先留住投资人。',
          effects: { capital: 7, local: 3, leagueHealth: -2, fanTrust: -4, mediaSelf: -4, integrity: -2, risk: 3 },
          outcome: '公开信撤回了，联赛暂时稳住了。但球迷很快发现，所谓“最严准入”又成了一张废纸。'
        }
      ]
    },
    {
      id: 'edu_capital_clash', title: '学籍与赛历之争', source: '家长来信', category: '体教', glyph: '争', cooldown: 4, weight: 1.2,
      when: function (s) { return s.turn >= 1 && (PL(s, 'dual_track') >= 1 || PL(s, 'campus_football') >= 2 || PL(s, 'youth_league') >= 1); },
      intro: 'U15 全国联赛的周末赛程，撞上了多地中考模拟与学校补课。教育部门要求“学业优先、周末不得跨市参赛”，俱乐部则反问：“不比赛怎么成才？”家长群分裂成两派，一篇《我的孩子到底在为谁踢球》的文章刷屏。',
      choices: [
        {
          label: '召开联席会议，错峰赛历与学分互认', detail: '把冲突变成制度设计。',
          effects: { funds: -2, balance: 5, edu: 4, capital: 2, youthPop: 0.3, mediaSelf: 2, fanTrust: 1 },
          outcome: '双方坐到了同一张桌前：联赛改到周六上午，文化课采用双师课堂，参赛球员的体育与综合素质学分互认。争执没有消失，但有了出口。'
        },
        {
          label: '支持教育部门“学业优先”', detail: '先保住升学，再谈精英。',
          effects: { edu: 6, capital: -4, balance: 2, youthPop: -0.2, youthQuality: -0.2, grassroots: -1 },
          outcome: '你公开表态支持教育部门。校园秩序稳定了，但几家俱乐部梯队周末只能自己约热身赛，精英通道进一步收窄。'
        },
        {
          label: '支持俱乐部“精英优先”', detail: '尖子生就该多比赛、多出去。',
          effects: { capital: 6, edu: -6, balance: -4, youthQuality: 0.4, youthPop: 0.1, mediaSelf: -1, grassroots: 1 },
          outcome: '精英梯队获得了跨省参赛的绿灯。但“踢球耽误中考”的焦虑在家长群蔓延，教育局的配合明显冷淡下来。'
        }
      ]
    },
    {
      id: 'exam_football', title: '中考足球的“应试化”', source: '官方媒体调查', category: '体教', glyph: '考', cooldown: 99, once: true,
      when: function (s) { return PL(s, 'campus_football') >= 3; },
      intro: '足球纳入中考选考后，校外“足球应试班”一夜爆满：不练对抗、不踢比赛，只反复练绕杆射门。官方媒体调查点名：“当足球变成新的奥数，改革就变了味。”家长焦虑，学校喊冤，培训机构却赚得盆满钵满。',
      choices: [
        {
          label: '规范培训班，统一过程性测评', detail: '把“一考定音”改成联赛参与 + 技能 + 体质综合评价。',
          effects: { funds: -2, mediaOfficial: 3, fanTrust: 2, edu: 2, capital: -2, balance: 2, youthQuality: 0.3 },
          outcome: '新方案把“参加校队与社区联赛”纳入评价，应试班热度明显下降。虽然执行成本不低，但至少孩子重新开始踢比赛了。'
        },
        {
          label: '扩大足球分值，乘势扩面', detail: '用考试指挥棒逼学校和家长重视。',
          effects: { edu: -3, mediaSelf: -3, youthPop: 0.6, grassroots: 3, risk: 2, balance: -1 },
          outcome: '足球分值提高后，特色校数量又涨了一截。但“应试足球”的批评更响了，部分家长开始联名要求取消。'
        },
        {
          label: '暂缓改革，回到兴趣导向', detail: '先不碰中考，避免刺激焦虑。',
          effects: { mediaSelf: 1, edu: 2, youthPop: -0.3, youthQuality: -0.5, grassroots: -3, balance: -1 },
          outcome: '足球退出中考选考，争议迅速平息，特色校的课时也跟着“缩水”。有些门，推开容易，关上更容易。'
        }
      ]
    },
    {
      id: 'school_formalism', title: '绿茵场上的摆拍', source: '自媒体调查', category: '体教', glyph: '拍', cooldown: 5, weight: 1.1,
      when: function (s) { return s.turn >= 2 && PL(s, 'campus_football') >= 1; },
      intro: '一位教育博主暗访多地“足球特色校”：为迎接检查，学校从体校租来球员，让学生穿上统一球衣在操场摆拍；检查组一走，足球就锁回器材室。视频里，崭新的足球还带着塑料膜。',
      choices: [
        {
          label: '第三方抽查，摘牌与经费挂钩', detail: '不看台账，看孩子会不会踢。',
          effects: { funds: -1, mediaOfficial: 2, mediaSelf: 3, fanTrust: 2, edu: -2, campusCoverage: -2, youthQuality: 0.4, balance: 1 },
          outcome: '首批 37 所“挂牌不办事”的特色校被摘牌，经费转投真正开课的学校。数字暂时降了，水分也被挤掉了一些。'
        },
        {
          label: '增加检查指标与台账', detail: '用更厚的材料证明落实。',
          effects: { bureau: 2, edu: -2, youthQuality: -0.2, mediaSelf: -2, balance: -2, campusCoverage: 1 },
          outcome: '台账从三本变成七本。老师们熬夜补材料，孩子们依旧在教室里上“足球理论课”。'
        },
        {
          label: '否认问题，宣传典型经验', detail: '把批评定性为“个别现象”。',
          effects: { mediaSelf: -4, fanTrust: -2, edu: 1, risk: 2, integrity: -1 },
          outcome: '通稿里的校园足球依旧热火朝天，但那条暗访视频被转发了十万次。'
        }
      ]
    },
    {
      id: 'teacher_burden', title: '体育教师成了“表格员”', source: '教师来信', category: '体教', glyph: '师', cooldown: 5, weight: 1,
      when: function (s) { return s.turn >= 2 && PL(s, 'campus_football') >= 2; },
      intro: '一封 300 名体育教师的联名信写道：足球进校园后，教案、迎检、训练队、比赛报名全压在身上，课后训练补助却迟迟不到位。信里有一句话刺痛了你：“我们不怕带孩子踢球，怕的是踢完球还要补 20 张表。”',
      choices: [
        {
          label: '设立教师补贴与减负清单', detail: '真金白银 + 砍掉重复台账。',
          effects: { funds: -2, edu: 5, grassroots: 2, balance: 3, campusCoverage: 2, mediaSelf: 1 },
          outcome: '课后训练纳入绩效，重复表格被砍掉三分之二。教师群里第一次出现了“这届足协还行”的评价。'
        },
        {
          label: '发文要求“切实落实”', detail: '文件转下去，责任压给地方。',
          effects: { edu: -2, balance: -1, campusCoverage: 1, mediaSelf: -1 },
          outcome: '文件层层转发，补贴依旧“正在走流程”。操场上还在训练，办公室的灯也亮得更晚了。'
        },
        {
          label: '暂停扩面，先把质量做扎实', detail: '少建几所特色校，让现有老师喘口气。',
          effects: { edu: 2, campusCoverage: -1, youthQuality: 0.3, mediaSelf: 2, balance: 1, youthPop: -0.1 },
          outcome: '新增特色校按下暂停键，资源转向教师培训和现有学校提质。数字不那么好看了，但课堂更实在了。'
        }
      ]
    },
    {
      id: 'age_fraud', title: '骨龄造假的“黑产”', source: '赛事举报', category: '青训', glyph: '龄', cooldown: 5, weight: 1,
      when: function (s) { return s.turn >= 2 && (PL(s, 'dual_track') >= 1 || PL(s, 'youth_league') >= 1) && s.metrics.youthPop >= 14; },
      intro: '全国 U15 锦标赛开赛前，骨龄检测刷下一整支传统足校的首发阵容：多名球员实际年龄比报名大 2—3 岁，牵出改户口、买出生证明的灰色产业链。那位带出过不少国脚的足校校长，在办公室里抽了一整包烟。',
      choices: [
        {
          label: '全面骨龄检测，终身禁赛造假者', detail: '刮骨疗毒，哪怕得罪传统足校。',
          effects: { funds: -2, integrity: 2, youthQuality: 0.4, grassroots: -3, mediaOfficial: 2, mediaSelf: 1 },
          outcome: '12 名涉案教练与经纪人被终身禁足，3 所足校取消参赛资格。传统足校骂声一片，但家长和认真搞青训的人拍手称快。'
        },
        {
          label: '取消成绩，要求内部整改', detail: '处理个案，不扩大打击面。',
          effects: { integrity: 1, mediaSelf: 1, grassroots: -1, youthQuality: 0.1 },
          outcome: '涉事球队被取消成绩，足校写了整改报告。风波暂时平息，圈内人却都看懂了：造假的成本并不高。'
        },
        {
          label: '压下不报，保护“青训成果”', detail: '别让一颗老鼠屎坏了一锅粥。',
          effects: { mediaSelf: -3, integrity: -2, risk: 4, fanTrust: -2, grassroots: -1, youthQuality: -0.2 },
          outcome: '比赛照常进行，冠军奖杯发了出去。但举报材料被转给了自媒体，标题刺眼：《谁在纵容“超龄国少”》。'
        }
      ]
    },
    {
      id: 'institution_fees', title: '“交钱就能进梯队”？', source: '家长投诉', category: '青训', glyph: '费', cooldown: 5, weight: 1,
      when: function (s) { return s.turn >= 2 && (PL(s, 'dual_track') >= 1 || PL(s, 'campus_football') >= 2 || PL(s, 'youth_league') >= 1) && s.metrics.youthPop >= 16; },
      intro: '多位家长投诉：某“名校青训合作机构”收取 20 万—50 万不等的“输送费”，承诺交钱就能进职业俱乐部梯队。机构负责人辩称这是“培养成本分摊”，但收据上写的是“赛事服务费”，钱却转进了个人账户。',
      choices: [
        {
          label: '建立白名单与收费公示，严查输送费', detail: '把青训黑市赶回阳光下。',
          effects: { funds: -1, integrity: 2, mediaOfficial: 2, fanTrust: 2, mediaSelf: 2, grassroots: -2, youthPop: 0.2 },
          outcome: '首批 9 家机构被清出白名单，收费项目必须公示。真正靠天赋踢球的孩子，终于少了一道“门票”。'
        },
        {
          label: '责令机构自查', detail: '给行业留点面子。',
          effects: { mediaSelf: -1, risk: 2, youthPop: -0.2, integrity: -1, grassroots: -1 },
          outcome: '机构退回了部分费用，换了个名字继续招生。家长们心里都明白：这门生意没有停。'
        },
        {
          label: '“收编”为官方指定机构', detail: '把灰色地带纳入管理，顺便收点管理费。',
          effects: { funds: 4, risk: 5, integrity: -2, mediaSelf: -3, fanTrust: -2, grassroots: -3 },
          outcome: '机构挂上了“官方合作”的牌子，收费更高了。自媒体直接点题：《足协收编“输送费”，换了个马甲继续收？》'
        }
      ]
    },
    {
      id: 'overseas_homesick', title: '留洋小将想家了', source: '经纪人爆料', category: '青训', glyph: '洋', cooldown: 4, weight: 1,
      when: function (s) { return PL(s, 'study_abroad') >= 1; },
      intro: '18 岁的留洋小将李向在比利时连续三个月无缘大名单。语言不通、饮食不惯，经纪团队鼓动他回国拿高薪，球员在社媒发了一句“想家了”，配图是空荡荡的替补席。评论区吵成一片：有人说“回来吧”，也有人骂他“没出息”。',
      choices: [
        {
          label: '安排语言与心理支持，与俱乐部沟通', detail: '留洋不是丢出去就不管了。',
          effects: { funds: -1, youthQuality: 0.3, youthStrength: 0.3, players: 2, mediaSelf: 2 },
          outcome: '足协为留洋球员配备了语言老师与心理顾问，并派技术官员赴欧与俱乐部沟通。李向重新进入轮换名单，虽然只是替补登场 15 分钟。'
        },
        {
          label: '尊重个人选择，允许回流', detail: '路是自己选的，回来也不丢人。',
          effects: { youthQuality: -0.1, players: 1, mediaSelf: 0.5, youthStrength: -0.1 },
          outcome: '李向回国加盟了一支中超球队，拿到主力位置。留洋计划少了一个名字，但没有人再骂他“逃兵”。'
        },
        {
          label: '严禁回流，要求必须在欧洲坚持', detail: '开弓没有回头箭。',
          effects: { players: -2, youthStrength: 0.1, mediaSelf: -2, risk: 2, youthQuality: -0.1 },
          outcome: '一纸“留洋球员回流需审批”的通知引发争议。李向留在了比利时，但经纪团队开始私下接触其他协会。'
        }
      ]
    },
    {
      id: 'coach_clash', title: '外教与本土教练的路线之争', source: '教练委员会', category: '国家队', glyph: '术', cooldown: 5, weight: 1,
      when: function (s) { return PL(s, 'technical_style') >= 2 || PL(s, 'coach_pipeline') >= 1; },
      intro: '外籍技术总监要求 U15 国少改打地面传控，连续两场大比分失利后，几位本土老教练联名上书：“中国孩子不适合这套，长传冲吊才是我们的传统。”训练场上，孩子们一脸茫然。',
      choices: [
        {
          label: '坚定支持技术路线，公开技术报告', detail: '输球可以，走回头路不行。',
          effects: { mediaOfficial: 2, youthQuality: 0.4, youthStrength: 0.2, grassroots: -2, mediaSelf: -1, players: 1 },
          outcome: '你公开了技术报告与选材标准，承认短期战绩会难看。外教留任，但本土教练的怨气并未消散。'
        },
        {
          label: '组织本土教练与外教联合教研', detail: '不站队，让两套经验互相磨合。',
          effects: { funds: -1, grassroots: 3, coachQuality: 0.3, youthQuality: 0.2, mediaSelf: 2, balance: 1 },
          outcome: '联合教研组每周碰头，外教讲原则，本土教练讲现实。训练内容不再非此即彼，孩子们也少受了一些折腾。'
        },
        {
          label: '妥协，改回长传冲吊', detail: '先赢几场，稳住人心。',
          effects: { grassroots: 4, youthQuality: -0.4, youthStrength: -0.2, mediaSelf: 1, coachQuality: -0.2 },
          outcome: 'U15 赢下了下一场邀请赛，老教练们很满意。只是技术总监在会议上沉默了很久，随后递交了辞呈。'
        }
      ]
    },
    {
      id: 'women_funding', title: '女足配套投入的争论', source: '俱乐部来信', category: '女足', glyph: '女', cooldown: 5, weight: 1,
      when: function (s) { return PL(s, 'women_football') >= 1; },
      intro: '女足联赛关注度刚刚有了起色，几家俱乐部却联名抱怨：足协要求俱乐部必须配套女足梯队，却不给转播分成，也不补贴差旅。有投资人放话：“再这样下去，女足队只能解散。”',
      choices: [
        {
          label: '设立女足发展基金与转播保底', detail: '用真金白银为女足职业化兜底。',
          effects: { funds: -3, womenStrength: 0.4, capital: 3, mediaOfficial: 2, fanTrust: 1, mediaSelf: 1 },
          outcome: '女足发展基金成立，联赛转播有了保底分成。俱乐部虽然嫌钱少，但至少看到了足协的态度。'
        },
        {
          label: '强调社会责任，要求俱乐部履行义务', detail: '女足是共同事业，不能只算经济账。',
          effects: { capital: -4, womenStrength: 0.1, mediaSelf: -1, political: 1 },
          outcome: '你在会上讲了“铿锵玫瑰”的故事，台下投资人低头看手机。两家俱乐部随后悄悄缩减了女足预算。'
        },
        {
          label: '削减女足投入，优先保男足', detail: '资源有限，先出成绩。',
          effects: { womenStrength: -0.5, capital: 2, mediaSelf: -3, fanTrust: -2, mediaOfficial: -2 },
          outcome: '女足联赛缩编，几支球队解散。官方媒体发表评论：《别让“铿锵玫瑰”只活在回忆里》。'
        }
      ]
    },

    /* ---------- 假球、赌球、兴奋剂、球星风波 ---------- */
    {
      id: 'match_fix', title: '保级战最后十分钟', source: '自媒体逐帧分析', category: '联赛', glyph: '假', cooldown: 5, weight: 1.15,
      when: function (s) { return s.turn >= 2; },
      intro: '中甲保级生死战，某队最后十分钟连丢三球：门将离奇脱手、后卫回传乌龙、前锋单刀踢空。赛后，一段逐帧分析视频冲上热搜，标题只有四个字：“演都不演”。涉事俱乐部连夜发声明称“问心无愧”。',
      choices: [
        {
          label: '联合公安彻查，公开处罚结果', detail: '不管牵涉到谁，一查到底。',
          effects: { funds: -2, integrity: 3, risk: -2, fanTrust: 3, mediaOfficial: 3, mediaSelf: 2, leagueHealth: 1, local: -2, capital: -3, players: -1 },
          outcome: '公安介入后，两名球员与一名中间人很快交代了收钱放水的事实。俱乐部被降级，涉案者终身禁足。舆论评价：这次总算没有“罚酒三杯”。'
        },
        {
          label: '足协内部轻罚，尽快翻篇', detail: '联赛经不起再一场大地震。',
          effects: { fanTrust: -3, mediaSelf: -4, integrity: -1, risk: 4, capital: 2, leagueHealth: -0.5 },
          watch: { key: 'match_fix', text: '假球疑云：中甲保级战异常失误仅作内部轻罚，自媒体与公安机关仍在征集线索。', severity: 'mid' },
          outcome: '足协开出“通报批评 + 罚款”的罚单，球迷嘲讽“罚酒三杯”。更多所谓“内部消息”开始在网上流传。'
        },
        {
          label: '公开力挺球员，斥责“阴谋论”', detail: '没有证据就别乱说。',
          effects: { mediaSelf: -5, fanTrust: -3, mediaOfficial: -1, integrity: -2, risk: 5, players: 1 },
          outcome: '你的强硬表态没能压住质疑，反而让逐帧视频播放量破了千万。纪检部门也注意到这起“舆情事件”。'
        }
      ]
    },
    {
      id: 'betting_youth', title: '地下赌盘伸向青训', source: '公安通报', category: '青训', glyph: '赌', cooldown: 99, once: true,
      when: function (s) { return s.turn >= 2; },
      intro: '警方破获一个跨境网络赌盘，令人震惊的是，被操纵的比赛不是中超，而是青少年邀请赛：一名青训教练被曝收取“好处费”，让主力门将下半场“状态不佳”，赌资流水高达数千万。',
      choices: [
        {
          label: '全国青训赛风整顿，强制反赌教育', detail: '把毒瘤挡在孩子的球场之外。',
          effects: { funds: -2, integrity: 2, risk: -2, mediaOfficial: 2, fanTrust: 1, grassroots: -2, youthQuality: 0.2, mediaSelf: 1 },
          outcome: '足协与公安建立青训赛事异常投注监测，所有青训教练重新签署反赌承诺书。基层虽有抱怨“又被折腾”，但风气明显收紧。'
        },
        {
          label: '切割为个案，保护青训声誉', detail: '别因为一颗老鼠屎，吓跑家长。',
          effects: { mediaSelf: -2, integrity: -1, risk: 3, fanTrust: -1, grassroots: -1 },
          outcome: '通报里只写了“某青训机构个别人员”，没有点名。但家长群里早已传开：“听说U15的比赛也能买。”'
        },
        {
          label: '借机清理“问题足校”', detail: '趁势整顿一批不规范机构。',
          effects: { integrity: 1, youthPop: -0.5, youthQuality: 0.3, mediaSelf: 1, grassroots: -4, local: -2 },
          outcome: '一批没有资质的“野鸡足校”被关停，青训人口短期下滑。整治有效，但基层与地方的怨气也不小。'
        }
      ]
    },
    {
      id: 'doping_star', title: '国脚药检阳性', source: '反兴奋剂中心', category: '国家队', glyph: '药', cooldown: 99, once: true,
      when: function (s) { return s.turn >= 2; },
      intro: '国家队主力中场徐嘉树在赛外药检中呈违禁成分阳性。其团队坚称是误服了含违禁成分的减肥补剂，并出示了网购记录。距离下一场关键比赛只剩两周，舆论场已经分成“误服派”和“严惩派”。',
      choices: [
        {
          label: '公开配合调查，B 瓶复检 + 临时禁赛', detail: '程序正义优先，哪怕损失主力。',
          effects: { integrity: 2, mediaOfficial: 2, mediaSelf: -1, seniorStrength: -0.6, fanTrust: -1, players: 1, risk: -1 },
          outcome: 'B 瓶检测结果仍为阳性。徐嘉树被临时禁赛，错过了关键战。但反兴奋剂机构与媒体都认可足协“没有护短”。'
        },
        {
          label: '以“误服”为由力保参赛', detail: '国家队不能没有他。',
          effects: { political: -2, mediaSelf: -4, fanTrust: -2, risk: 4, integrity: -2, mediaOfficial: -1, seniorStrength: 0.2 },
          outcome: '你动用关系争取到“暂缓执行”，徐嘉树得以出场。但“足协包庇药罐子”的标签，从此粘在了国家队身上。'
        },
        {
          label: '借机开展全行业反兴奋剂教育', detail: '把危机变成制度补丁。',
          effects: { funds: -1.5, integrity: 1, risk: -2, players: 2, mediaSelf: 1, seniorStrength: -0.4 },
          outcome: '足协宣布徐嘉树临时禁赛，同时启动覆盖三级联赛与青训梯队的反兴奋剂教育。处罚不轻，但舆论认可了整改态度。'
        }
      ]
    },
    {
      id: 'doping_youth', title: '青训梯队的“聪明药”', source: '家长举报', category: '青训', glyph: '剂', cooldown: 99, once: true,
      when: function (s) { return s.turn >= 3; },
      intro: '一名 U19 梯队球员因药检异常被禁赛。调查发现，他长期服用某款“助眠软糖”，成分表里藏着未标注的违禁物质；警方通报还提到，部分年轻球员在聚会中吸食“笑气”等成瘾性物质，再靠补剂掩盖身体反应。顺藤摸瓜，校园周边多家文具店都在向体育生售卖类似“补剂”。',
      choices: [
        {
          label: '联合市场监管排查，进校做科普', detail: '堵住灰色补剂链，也教会孩子说“不”。',
          effects: { funds: -1, integrity: 1, mediaOfficial: 2, fanTrust: 1, youthQuality: 0.2, risk: -1, players: 1 },
          outcome: '三款“助眠软糖”被下架，涉案商家被立案，成瘾性物质线索移交公安。足协与反兴奋剂中心联合开发的科普课，成为青训营地的必修课。'
        },
        {
          label: '低调处理，避免家长恐慌', detail: '内部禁赛，不对外通报。',
          effects: { mediaSelf: -2, risk: 2, youthQuality: -0.1, integrity: -1 },
          outcome: '事情没有上热搜，但球员家长在群里互相提醒：“别让孩子碰任何补剂。”信任的裂缝已经出现。'
        },
        {
          label: '重罚球员，开除出队', detail: '杀一儆百。',
          effects: { players: -2, grassroots: -1, mediaSelf: 1, youthQuality: -0.1, integrity: 0 },
          outcome: '年轻人被开除出队，职业生涯几乎终结。后来调查显示，他确实不知道软糖里有违禁成分。'
        }
      ]
    },
    {
      id: 'star_romance', title: '新星恋情风波', source: '娱乐自媒体', category: '国家队', glyph: '恋', cooldown: 99, once: true,
      when: function (s) { return s.turn >= 1; },
      intro: '20 岁的国青新星王梓谦与一位网红女友的恋情被狗仔曝光。本来只是私事，但“训练日深夜直播”“比赛前夜飞赴异地庆生”的细节接连被扒出，粉丝与黑粉在评论区混战。俱乐部教练抱怨：“这孩子最近心思不在球场上。”',
      choices: [
        {
          label: '保护隐私，安排心理与媒体课程', detail: '年轻人可以恋爱，但要学会与聚光灯共处。',
          effects: { mediaSelf: 2, fanTrust: 2, players: 3, youthStrength: 0.2, balance: 1 },
          outcome: '足协没有处罚王梓谦，而是请来心理老师与资深记者，给他补上“如何面对镜头”的一课。下一轮联赛，他用一个进球回应了所有声音。'
        },
        {
          label: '俱乐部内部罚款，公开检讨', detail: '纪律就是纪律，不管你是谁。',
          effects: { mediaSelf: -2, fanTrust: -1, players: -1, mediaOfficial: 1, grassroots: 1, youthStrength: -0.1 },
          outcome: '王梓谦在队内做了检讨，封面新闻称“足协整风动真格”。但球员私下觉得委屈：谈恋爱也算违纪？'
        },
        {
          label: '顺势包装成商业 CP', detail: '流量就是价值，趁热变现。',
          effects: { funds: 3, commercial: 1, mediaSelf: 2, capital: 2, players: -2, risk: 1, youthStrength: -0.2 },
          outcome: '情侣代言、直播连线、综艺邀约接踵而至。商业收入涨了，但接下来三轮联赛，王梓谦的跑动数据明显下滑。'
        }
      ]
    },
    {
      id: 'star_nightclub', title: '国脚夜店风波', source: '自媒体首发', category: '国家队', glyph: '夜', cooldown: 5, weight: 1,
      when: function (s) { return s.turn >= 2 && s.metrics.seniorStrength >= 49; },
      intro: '关键比赛前夜，国脚韦朗被拍到现身某夜店，视频由自媒体首发，三小时后登上热搜第一。官方媒体随后发表评论：《职业球员的自律，也是国家队实力的一部分》。教练组紧急开会，考虑是否临时换人。',
      choices: [
        {
          label: '公开道歉，队内停赛 + 罚款', detail: '不管主力不主力，纪律面前一视同仁。',
          effects: { mediaOfficial: 2, fanTrust: 1, players: -1, seniorStrength: -0.3, mediaSelf: 1 },
          outcome: '韦朗在镜头前鞠躬道歉，被队内停赛一场。虽然进攻少了一个爆点，但“国家队治军从严”的评价占了上风。'
        },
        {
          label: '力挺球员：比赛前夜是私人时间', detail: '只要场上拼，场下不必上纲上线。',
          effects: { mediaSelf: -2, fanTrust: -2, players: 2, mediaOfficial: -1, seniorStrength: 0.1 },
          outcome: '你公开表示“不干涉球员私人时间”，更衣室很感动，但官方媒体的评论员文章第二天的标题是：《纵容，也是一种失职》。'
        },
        {
          label: '冷处理，将视频定性为“恶意剪辑”', detail: '不回应细节，等风波自己过去。',
          effects: { mediaSelf: -3, fanTrust: -2, risk: 1, mediaOfficial: -1 },
          outcome: '足协发了一则简短声明，称视频“存在恶意剪辑”。但完整版很快流出，声明显得苍白无力。'
        }
      ]
    },

    /* ---------- 资本、赞助、足球城 ---------- */
    {
      id: 'sponsor_offer', title: '车企的 8 亿冠名', source: '商务合作', category: '资本', glyph: '赞', cooldown: 5, weight: 1.1,
      when: function (s) { return s.turn >= 1; },
      intro: '某新能源车企提出每年 8 亿元，打包冠名国家队与中超联赛。条件很诱人，也很直接：除了商业权益，还希望获得足球城周边 200 亩“配套用地”和地方政府的新能源补贴。车企老板笑着说：“体育营销嘛，要算大账。”',
      choices: [
        {
          label: '只签纯商业赞助，拒绝用地捆绑', detail: '钱可以要，手不能伸过界。',
          effects: { funds: 6, capital: 3, commercial: 1, mediaSelf: 1, local: -1 },
          outcome: '你把赞助合同与用地诉求彻底切开，8 亿冠名照单全收，但谢绝了任何“配套用地”的附加条款。车企虽然略有失望，仍签下了合同。'
        },
        {
          label: '打包用地与政策优惠', detail: '一笔合作，多方共赢——至少看起来是。',
          effects: { funds: 9, capital: 5, local: 2, risk: 6, integrity: -2, mediaSelf: -1 },
          watch: { key: 'sponsor_land', text: '赞助换地：车企 8 亿冠名同时获得足球城周边 200 亩配套用地，存在利益输送质疑。', severity: 'mid' },
          outcome: '合同签得很漂亮：8 亿冠名 + 200 亩配套用地。但消息灵通的财经记者已经开始查这块地的拿地价格。'
        },
        {
          label: '公开招标，设置廉洁条款', detail: '不拒绝资本，但让资本按规矩竞价。',
          effects: { funds: 3, commercial: 1, capital: 1, mediaOfficial: 2, integrity: 1, risk: -1 },
          outcome: '公开招标吸引了三家品牌，最终成交价 5 亿，附带“廉洁条款”与违约追责机制。钱少了一点，但程序无懈可击。'
        }
      ]
    },
    {
      id: 'inspection_praise', title: '巡视组的肯定', source: '纪检通报', category: '治理', glyph: '巡', cooldown: 6, weight: 1,
      when: function (s) { return s.turn >= 3 && s.metrics.integrity >= 62 && s.risk <= 38; },
      intro: '巡视组向足协反馈意见：经过一段时间的整改，足球领域政治生态明显好转，准入、裁判与青训资金管理逐步规范。反馈意见里也留了一句提醒：“防止问题反弹，关键在制度常态化。”',
      choices: [
        {
          label: '公开整改清单，乘势推进深水区', detail: '把肯定当成继续改革的背书。',
          effects: { political: 4, mediaOfficial: 4, integrity: 1, bureau: 1, fanTrust: 2 },
          outcome: '足协全文公开整改清单，并宣布启动下一轮深水区改革。官方媒体称这是“足球领域政治生态修复的标志性节点”。'
        },
        {
          label: '低调处理，闷声干活', detail: '不宣传，不立flag。',
          effects: { political: 2, bureau: 2, mediaOfficial: 1 },
          outcome: '你把反馈意见锁进抽屉，只在内部会上作了传达。没有鲜花和掌声，但也没有新的靶子。'
        },
        {
          label: '借势清洗“不听话的人”', detail: '把巡视肯定当成尚方宝剑。',
          effects: { political: 1, bureau: -4, local: -1, mediaSelf: -2, risk: 2 },
          outcome: '几名曾公开质疑你的干部被调离岗位。短期阻力小了，但“借反腐搞清洗”的说法在系统内悄悄传开。'
        }
      ]
    },
    {
      id: 'real_estate_city', title: '地产商的“足球小镇”', source: '招商推介', category: '城市', glyph: '地', cooldown: 4, weight: 1.2,
      when: function (s) { return s.city.phase >= 1; },
      intro: '某地产集团带着效果图登门：愿意“赞助”足球城建设，条件是拿下周边 500 亩住宅用地，配套开发“足球主题社区”。沙盘上，球场只占一个小角，大片区域是排屋和商场。对方说：“没有地产反哺，足球城怎么算得过账？”',
      choices: [
        {
          label: '公开招拍挂，青训设施与地产分离', detail: '地归地，球归球。',
          effects: { funds: -1, capital: -2, local: -1, mediaOfficial: 2, integrity: 1, cityQuality: 2, cityAuthenticity: 3, cityBrand: 1 },
          outcome: '住宅用地被单独招拍挂，足球城设施由足协与地方平台公司另筹资金建设。地产商骂你“不懂变通”，但规划图上的球场没有再缩水。'
        },
        {
          label: '以地换建，快速推进', detail: '让他赚钱，让他出钱，项目先跑起来。',
          effects: { funds: 6, capital: 4, local: 3, cityQuality: -3, cityAuthenticity: -6, risk: 5, integrity: -1, mediaSelf: -2, cityBrand: 1 },
          watch: { key: 'city_land_deal', text: '以地换建：地产商以“赞助足球城”名义低价获取 500 亩住宅用地，存在国有资产流失与利益输送质疑。', severity: 'mid' },
          outcome: '项目资金立刻宽裕了，住宅楼盘先于球场开盘，海报上写满“足球新城”。至于球场，要等二期。'
        },
        {
          label: '拒绝开发商，申请专项债与运营分成', detail: '慢一点，但把资产握在自己手里。',
          effects: { funds: -3, local: 1, capital: -1, mediaSelf: 1, cityAuthenticity: 2, cityQuality: 1, cityDebt: 2 },
          outcome: '你婉拒了地产商，转而申请体育产业专项债，并引入专业运营团队。资金紧了一点，但至少不用看开发商的脸色。'
        }
      ]
    },
    {
      id: 'city_land', title: '征地拆迁风波', source: '本地自媒体直播', category: '城市', glyph: '迁', cooldown: 99, once: true,
      when: function (s) { return s.city.phase === 1 || s.city.phase === 2; },
      intro: '足球城核心区要征用一片老厂区与部分居民院。补偿方案还没谈拢，本地自媒体已经架起手机直播：老居民举着“我们要家园，不要政绩”的纸牌，直播间在线人数突破十万。项目工期一天天逼近。',
      choices: [
        {
          label: '提高补偿，保留社区球场与居民共建', detail: '把“他们的地被征走”变成“他们也能用球场”。',
          effects: { funds: -4, cityAuthenticity: 6, local: 2, mediaSelf: 2, fanTrust: 1, cityQuality: 2, mediaOfficial: 1 },
          outcome: '补偿标准上调，新建球场向原住民提供免费时段，并设居民监督小组。直播间的弹幕从“滚出去”慢慢变成了“这还差不多”。'
        },
        {
          label: '依法推进，公开听证与评估', detail: '程序走完，该建还得建。',
          effects: { funds: -2, local: 1, mediaOfficial: 1, mediaSelf: -1, cityAuthenticity: 1, risk: -1 },
          outcome: '两场听证会开下来，大部分住户签了协议。项目没有停工，但“足协强拆”的标签仍在本地论坛流传。'
        },
        {
          label: '强拆快干，工期不能耽误', detail: '政绩工程等不起。',
          effects: { funds: 3, cityAuthenticity: -9, local: -2, mediaSelf: -5, fanTrust: -3, risk: 4, cityQuality: -2, cityBrand: -2 },
          watch: { key: 'city_land', text: '征地冲突：足球城核心区征地采取强制手段，居民维权视频广泛传播，存在信访与舆情升级风险。', severity: 'high' },
          outcome: '推土机连夜进场，征地任务“圆满完成”。但直播回放被转发了数百万次，市里的信访件也开始堆高。'
        }
      ]
    },
    {
      id: 'city_idle', title: '空荡荡的六万人球场', source: '自媒体航拍', category: '城市', glyph: '空', cooldown: 4, weight: 1.2,
      when: function (s) { return s.city.phase >= 3 && s.city.quality < 58; },
      intro: '工作日白天的航拍视频里，六万人的专业球场空无一人，草皮被遮阳布盖着，看台座椅上落了灰。旁边商业街大半店铺关门，只有保安在门口刷手机。视频配文：“足球城，还是足球‘空城’？”维护费每月数百万的消息，让评论区彻底炸锅。',
      choices: [
        {
          label: '引入社区赛事、演唱会与青训营地', detail: '把场馆真正用起来，而不是只等服务大赛。',
          effects: { funds: -2, cityQuality: 5, cityAuthenticity: 4, mediaSelf: 2, fanTrust: 1, cityBrand: 1 },
          outcome: '球场周末排满了社区联赛与校园比赛，演唱会与展会也填进了工作日的档期。上座率谈不上火爆，但灯终于亮起来了。'
        },
        {
          label: '削减维护预算，关闭部分看台', detail: '省下的都是真金白银。',
          effects: { funds: 1, cityQuality: -4, mediaSelf: -2, local: -2 },
          outcome: '维护人员裁掉了一半，草皮质量开始下滑。下一次航拍视频的标题是：《足球城开始“省电”了》。'
        },
        {
          label: '甩锅运营方，宣传“赛事经济”', detail: '发通稿、办发布会，把场面撑住。',
          effects: { funds: -1, cityBrand: 1, mediaSelf: -3, fanTrust: -2, cityAuthenticity: -2, risk: 1 },
          outcome: '通稿里的“赛事经济成效显著”没人信。网友翻出航拍视频逐条对比：“数据会说话，球场不会。”'
        }
      ]
    },
    {
      id: 'city_boom', title: '足球城的夏天', source: '城市观察', category: '城市', glyph: '旺', cooldown: 5, weight: 1.1,
      when: function (s) { return s.city.phase >= 3 && s.city.quality >= 60 && s.city.authenticity >= 48; },
      intro: '暑期，足球城迎来第一波真正意义上的客流高峰：青训邀请赛、球迷音乐节和足球博物馆排起长队，周边酒店一房难求。夜市摊主对着镜头说：“比五一还旺，一晚上卖了平时一周的串。”地方政府的电话也打了过来，语气比平时客气了许多。',
      choices: [
        {
          label: '扩大社区共享与青训营地', detail: '把流量变成城市日常，而不是一次性狂欢。',
          effects: { funds: -2, cityQuality: 3, cityAuthenticity: 3, cityTourismMult: 0.05, local: 2, mediaSelf: 2, youthPop: 0.3 },
          outcome: '新增的社区球场与夜间训练营向本地居民和外地小球员同时开放。游客多了，市民也没有被挤出去。'
        },
        {
          label: '趁热提价，加速变现', detail: '流量不等人，先把钱赚了。',
          effects: { funds: 3, cityTaxMult: 0.05, cityAuthenticity: -4, local: 1, capital: 2, mediaSelf: -1, fanTrust: -1 },
          outcome: '门票、酒店与停车费齐涨，财政收入好看了。但社交媒体上开始出现“足球城割韭菜”的帖子，本地人也不再带朋友去了。'
        },
        {
          label: '借势申办国际大赛', detail: '用一场大赛，把城市品牌再推高一个台阶。',
          effects: { funds: -4, cityBrand: 4, cityTourismMult: 0.08, mediaSelf: 2, local: 2, risk: 2, cityDebt: 1 },
          outcome: '你正式递交了国际青年足球邀请赛的申办报告。城市很兴奋，但预算表上的数字也跟着涨了一截。'
        }
      ]
    },

    /* ---------- 球迷、媒体与其他 ---------- */
    {
      id: 'fan_protest', title: '看台上的十分钟空场', source: '球迷组织公开信', category: '媒体', glyph: '抗', cooldown: 5, weight: 1,
      when: function (s) { return s.turn >= 2 && (s.metrics.fanTrust < 44 || PL(s, 'club_governance') >= 2); },
      intro: '多地球迷组织联合发布公开信，抗议票价上涨、开球时间反复调整与 VAR 判罚争议，号召在下一轮中超开球后集体空场十分钟。公开信写道：“我们不是足协的客户，是足球的股东。”',
      choices: [
        {
          label: '与球迷代表对话，设立球迷顾问委员会', detail: '把抗议者请进会议室。',
          effects: { funds: -1, fanTrust: 4, mediaSelf: 3, balance: 1, mediaOfficial: 1, leagueHealth: 0.5 },
          outcome: '你与 12 位球迷代表谈了两个小时，答应设立球迷顾问委员会参与赛程与票价听证。空场行动在最后一刻取消。'
        },
        {
          label: '增加安保，警告组织者', detail: '秩序优先，不能被看台绑架。',
          effects: { fanTrust: -4, mediaSelf: -4, political: -1, risk: 1, bureau: 1 },
          outcome: '看台空了十分钟，转播镜头扫过一片沉默的座椅。第二天的评论标题是：《足协赢了秩序，输了人心》。'
        },
        {
          label: '免费送票 + 灯光秀公关', detail: '用热闹把不满盖过去。',
          effects: { funds: -2, fanTrust: 2, mediaSelf: 1, commercial: 0.5, balance: 0, cityBrand: 1 },
          outcome: '灯光秀很漂亮，免费票也坐满了看台。但球迷关心的票价机制与开球时间，仍然没有答案。'
        }
      ]
    },

    /* ---------- 危机事件 ---------- */
    {
      id: 'crisis_investigation', title: '纪检监察立案调查', source: '纪检通报', category: '危机', glyph: '查', special: true, cooldown: 3,
      intro: '廉政风险终于爆雷。纪检监察机关通报：足协多名中层干部及关联赛事公司人员涉嫌严重违纪违法，正在接受审查调查。你的名字出现在“负有领导责任”的表述里。办公楼下，长枪短炮已经架好。',
      choices: [
        {
          label: '主动配合，公开整改', detail: '承认问题，切割个案，争取保留职位。',
          effects: { risk: -26, integrity: 2, political: -8, mediaSelf: -4, mediaOfficial: -3, capital: -4, local: -2, bureau: 1 },
          outcome: '你主动向调查组说明情况，并在全系统启动整改。三名中层被带走，你保住了位置，但政治资本遭受重创。'
        },
        {
          label: '找人斡旋，低调处理', detail: '动用关系把影响压到最小。',
          effects: { funds: -8, risk: -14, political: -5, integrity: -4, mediaSelf: -3, capital: -2 },
          watch: { key: 'crisis_coverup', text: '立案调查期间涉嫌找人斡旋、干扰调查，一旦被查实将面临更严厉的党纪政务处分。', severity: 'high' },
          outcome: '你托了几层关系，调查范围被“控制”在几名中层。但斡旋本身也留下了新的把柄，风险并未真正消失。'
        },
        {
          label: '公开反击，称被“政治迫害”', detail: '把水搅浑，赌上级不敢把事情闹大。',
          effects: { risk: -4, political: -11, mediaSelf: -6, fanTrust: -5, integrity: -3, bureau: -4 },
          outcome: '你的“政治迫害”论调引发轩然大波，官方媒体罕见地点名批评。执委会连夜开会，要求你“配合组织调查”。'
        }
      ]
    },
    {
      id: 'crisis_deficit', title: '足协账上没钱了', source: '财务部紧急报告', category: '危机', glyph: '赤', special: true, cooldown: 2,
      intro: '财务部送来一份红色预警：足协账户出现赤字，联赛分红、青训补贴与国家队保障经费都面临拖欠。赞助商开始观望，俱乐部与基层足校的电话一个接一个。',
      choices: [
        {
          label: '压缩行政开支，暂停低效项目', detail: '过紧日子，先把现金流拉回来。',
          effects: { funds: 6, bureau: -2, local: -1, leagueHealth: -1, mediaOfficial: 1, political: 0 },
          outcome: '足协砍掉了一批论坛、考察与外包项目，行政经费压缩 20%。日子紧巴，但账面上暂时止住了血。'
        },
        {
          label: '申请财政兜底与体育产业专项债', detail: '找地方与上级要钱，把问题往后推一推。',
          effects: { funds: 8, cityDebt: 4, local: 2, risk: 2, integrity: -1, mediaSelf: -1, political: -1 },
          outcome: '专项债批了下来，账户暂时宽裕。但债务是要还的，财经媒体已经开始计算“足球城与足协的真实负债率”。'
        },
        {
          label: '拖欠青训补贴与联赛分红', detail: '先保国家队和足协运转，苦一苦基层。',
          effects: { funds: 5, grassroots: -4, capital: -3, players: -2, mediaSelf: -3, fanTrust: -2, integrity: -1 },
          outcome: '青训补贴延迟发放，两家俱乐部公开催讨分红。基层教练在朋友圈写道：“改革改到最后，先欠的是我们的钱。”'
        }
      ]
    },
    {
      id: 'crisis_bureau', title: '执委会收回主导权', source: '足协执委会', category: '危机', glyph: '权', special: true, cooldown: 3,
      intro: '足协执委会召开临时会议，多名委员联名提出：近期改革“步子过大、程序不足”，要求收回主席的部分审批权限，重大事项须经执委会集体表决。会议通知发到你手机上时，距离开始只剩半小时。',
      choices: [
        {
          label: '主动沟通，争取温和派支持', detail: '把分歧摆到桌面上，用改革成绩换空间。',
          effects: { political: -3, bureau: 5, local: 1, mediaOfficial: 1, risk: -1 },
          outcome: '你在会上作了两小时汇报，承认程序有疏漏，也展示了青训与联赛的数据。执委会收回了罢免动议，但增设了监督小组。'
        },
        {
          label: '请体育总局协调，稳住局面', detail: '找上级撑腰，压住反对声音。',
          effects: { political: -5, bureau: -4, local: -1, mediaSelf: -1, risk: 1 },
          outcome: '总局出面打了招呼，执委会暂时作罢。但“靠上级压人”的标签，让你在系统内更加孤立。'
        },
        {
          label: '公开改革成绩单，诉诸舆论', detail: '让公众来评理。',
          effects: { mediaSelf: 3, fanTrust: 2, mediaOfficial: 1, bureau: -6, political: -2 },
          outcome: '你把改革数据做成长图发到网上，球迷一边倒地支持你。执委会暂时退让，但行政系统的配合度降到了冰点。'
        }
      ]
    },
    {
      id: 'crisis_edu', title: '教育系统“叫停”校园联赛', source: '教育部通知', category: '危机', glyph: '教', special: true, cooldown: 3,
      intro: '多地教育局下发通知：因“影响教学秩序、增加师生负担”，暂停辖区内周末校园足球联赛，部分特色校的足球课也被改回自习。校长们私下说：“不是我们不想搞，是上面打了招呼。”',
      choices: [
        {
          label: '主动上门沟通，调整赛历与课时', detail: '先把对方的顾虑解决掉，再谈理想。',
          effects: { funds: -2, edu: 7, balance: 3, grassroots: -1, mediaSelf: 1 },
          outcome: '你带着修订后的赛历与减负方案拜访教育部门，承诺联赛不占用文化课、不摊派台账。一周后，停赛通知被撤回。'
        },
        {
          label: '强硬表态：校园足球是中央要求', detail: '拿文件压人。',
          effects: { edu: -7, balance: -4, grassroots: 2, mediaOfficial: 1, mediaSelf: -2, political: -2 },
          outcome: '你在发布会上措辞强硬，教育局表面上恢复了联赛，实际上“出工不出力”，特色校的足球课依然名存实亡。'
        },
        {
          label: '妥协：暂停联赛，只保留兴趣班', detail: '先避风头，别把关系彻底搞僵。',
          effects: { edu: 5, balance: -2, youthPop: -0.4, youthQuality: -0.3, grassroots: -3, mediaSelf: -1 },
          outcome: '校园联赛按下了暂停键，特色校只保留每周一次的兴趣班。操场安静了，教育局的电话也不再响了。'
        }
      ]
    },
    {
      id: 'crisis_capital', title: '资本撤离潮', source: '俱乐部紧急会议', category: '危机', glyph: '资', special: true, cooldown: 3,
      intro: '三家俱乐部投资人几乎同时宣布：停止注资，寻求转让或直接退出。欠薪球员开始在基地门口拉横幅，联赛转播方也发来函件，要求足协对“联赛完整性”作出保证。',
      choices: [
        {
          label: '紧急注资纾困，换取股改承诺', detail: '先稳住联赛，再逼俱乐部改治理。',
          effects: { funds: -8, capital: 8, players: 3, leagueHealth: 1, integrity: -1, risk: 1, local: 1 },
          outcome: '足协联合地方平台公司紧急垫资，换来三家俱乐部启动股权多元化。联赛照常开打，但足协的账上又少了一大块。'
        },
        {
          label: '坚持准入底线，让退出者退出', detail: '联赛可以缩编，规则不能缩水。',
          effects: { capital: -6, leagueHealth: -3, players: -3, mediaSelf: -3, fanTrust: -2, mediaOfficial: 2, integrity: 1 },
          outcome: '两家俱乐部正式解散，联赛临时缩编。舆论痛骂“足协见死不救”，但也有评论员支持：“靠没有造血能力的投资人撑着的联赛，本来就是泡沫。”'
        },
        {
          label: '承诺放宽准入与中性名限制', detail: '先把人留住，规则以后再说。',
          effects: { capital: 6, local: 2, leagueHealth: -1, fanTrust: -3, mediaSelf: -3, integrity: -2, risk: 2 },
          outcome: '俱乐部得到了想要的口子，退出潮暂时平息。但“改革一遇资本就转弯”的批评，再次登上热搜。'
        }
      ]
    },
    {
      id: 'crisis_local', title: '地方配套资金“在路上”', source: '重点城市联席会', category: '危机', glyph: '地', special: true, cooldown: 3,
      intro: '几个重点城市的足球场地与青训中心建设停摆：地方承诺的配套资金迟迟没有到位，有的城市把足球用地改成了商业开发，有的球场建成后连电费都付不起。地方负责人一脸为难：“财政紧张，您多体谅。”',
      choices: [
        {
          label: '约谈问责，公开城市评估排名', detail: '把政绩压力传导回去。',
          effects: { local: -4, political: 1, mediaOfficial: 2, integrity: 1, cityQuality: 2, risk: -1 },
          outcome: '足协发布重点城市年度评估，两个城市被亮黄牌。被点名的市长连夜开会，配套资金一周内到账。'
        },
        {
          label: '允许以商业开发反哺足球设施', detail: '给地方一点灵活空间，先把项目救活。',
          effects: { local: 5, capital: 3, cityAuthenticity: -4, cityQuality: 1, integrity: -1, risk: 2 },
          outcome: '几个城市把球场周边地块打包给开发商，设施终于复工。只是“足球场又给房地产让路”的质疑，也随之而来。'
        },
        {
          label: '缩减项目，集中资源保重点', detail: '没钱就少建几座，把有限的资源用在刀刃上。',
          effects: { local: -2, funds: 2, cityQuality: 1, youthPop: -0.2, mediaSelf: 1 },
          outcome: '足协叫停了两个“半拉子”项目，把资金集中到运营较好的城市。浪费少了，但地方上的面子也挂不住了。'
        }
      ]
    },
    {
      id: 'crisis_media', title: '官媒与自媒体同时开火', source: '舆情监测', category: '危机', glyph: '舆', special: true, cooldown: 3,
      intro: '官方媒体发表评论《足球改革不能只算政绩账》，自媒体则翻出你过往的所有言论逐条“打脸”。热搜前十有六条与你有关，赞助商开始询问“品牌安全”，更衣室里也有人在传：“足协要换人了。”',
      choices: [
        {
          label: '召开新闻发布会，正面回应所有质疑', detail: '不躲、不删、不甩锅。',
          effects: { funds: -1, mediaOfficial: 3, mediaSelf: 3, fanTrust: 3, political: -1 },
          outcome: '发布会开了近两个小时，你回答了每一个尖锐问题，包括那些让你难堪的。第二天，部分评论开始转向：“至少他敢出来说话。”'
        },
        {
          label: '集中公关预算，压热搜、投软文', detail: '用钱买回舆论空间。',
          effects: { funds: -5, mediaSelf: -2, mediaOfficial: 1, fanTrust: -2, risk: 2, integrity: -1 },
          outcome: '热搜很快撤了，夸改革成效的软文也铺了出去。但截图早已传遍全网，“花钱洗地”成了新的梗。'
        },
        {
          label: '强硬回击，点名批评“带节奏的媒体”', detail: '把舆论战打成阵地战。',
          effects: { mediaOfficial: -2, mediaSelf: -6, fanTrust: -4, political: -2, risk: 1 },
          outcome: '你点名了几家媒体和博主，舆论彻底炸锅。连一些原本中立的记者也开始挖你的黑料。'
        }
      ]
    },
    {
      id: 'crisis_players', title: '欠薪球员拉横幅', source: '球场现场', category: '危机', glyph: '薪', special: true, cooldown: 3,
      intro: '中超第 20 轮开球前，客队球员集体拉起横幅：“我们要吃饭，我们要尊重。”社交媒体直播画面里，队长对着镜头说：“足协的准入承诺，谁来兑现？”看台上，球迷起立鼓掌。',
      choices: [
        {
          label: '启动欠薪保障基金，先垫付后追偿', detail: '球员的工资不能成为博弈筹码。',
          effects: { funds: -5, players: 6, fanTrust: 3, mediaOfficial: 2, mediaSelf: 2, integrity: 1, capital: -2 },
          outcome: '欠薪保障基金先行垫付了三个月工资，足协同时启动对俱乐部的追偿与准入扣分。球员在下一轮赛前鞠躬致谢，看台响起掌声。'
        },
        {
          label: '约谈俱乐部，要求限期解决', detail: '谁欠的钱谁还，足协只当监督者。',
          effects: { players: -2, capital: -1, fanTrust: -1, mediaSelf: -1, leagueHealth: 1 },
          outcome: '俱乐部承诺“月底前解决”，球员横幅收了起来。至于月底能不能拿到钱，没有人敢打包票。'
        },
        {
          label: '以“扰乱赛场秩序”处罚俱乐部', detail: '规矩就是规矩，欠薪也不能拉横幅。',
          effects: { players: -6, fanTrust: -4, mediaSelf: -5, mediaOfficial: -1, integrity: -1, capital: 2 },
          outcome: '罚单开出后，球员工会发表声明，称“球员不是机器”。下一轮，更多球场出现了声援横幅。'
        }
      ]
    },
    {
      id: 'crisis_grassroots', title: '基层足校联名上书', source: '基层足校联谊会', category: '危机', glyph: '基', special: true, cooldown: 3,
      intro: '二十多家传统足校与基层青训机构联名上书，痛陈新政“偏心校园与职业俱乐部”：足校拿不到补贴、好苗子被免费挖走、教练资格认证门槛过高。信末写道：“我们为中国足球培养了最后一批人，现在却要被一脚踢开。”',
      choices: [
        {
          label: '设立基层青训扶持专项，承认历史贡献', detail: '改革不是推倒重来。',
          effects: { funds: -4, grassroots: 6, youthPop: 0.3, mediaSelf: 1, balance: 1, integrity: 0 },
          outcome: '足协设立基层青训扶持专项，按注册人数与升学率补贴足校，并承认老教练的过渡资格。联名信被撤回，基层的怨气消了大半。'
        },
        {
          label: '坚持标准，优胜劣汰', detail: '不能因为历史贡献，就降低青训标准。',
          effects: { grassroots: -6, youthQuality: 0.3, mediaSelf: -2, political: -1, youthPop: -0.2 },
          outcome: '你公开表示“青训没有铁饭碗”。一批不达标足校被清退，质量指标上去了，但基层的骂声也铺天盖地。'
        },
        {
          label: '口头安抚，不给实际资源', detail: '开会座谈，合影留念，先拖一拖。',
          effects: { grassroots: -2, mediaSelf: -1, political: 0 },
          outcome: '座谈会开了三个小时，没有一项实质承诺。足校校长们走出大楼时，有人冷笑：“又是来听我们说话的。”'
        }
      ]
    }
  ];

  /* ============================================================
   * 规则手册：真实制度参考 + 游戏机制说明
   * ============================================================ */
  const RULEBOOK = [
    {
      id: 'china', name: '中国足协与本土政策', glyph: '中', color: '#9A3B2F',
      intro: '中国足球改革始终在“举国体制、职业化、体教融合”三股力量之间寻找平衡。游戏中的多数政策都能在现实文件中找到影子。',
      items: [
        { title: '《中国足球改革发展总体方案》（2015）', text: '中办、国办印发，提出“三步走”战略、足协脱钩、青训体系、校园足球、职业联赛与国家队建设等任务，是此后十年改革的纲领性文件。', links: ['校园足球扩面', '全国足球重点城市'] },
        { title: '俱乐部名称中性化与限薪限投', text: '2017 年起中国足协推出引援调节费；2020 年前后进一步推动俱乐部名称非企业化、本土与外援限薪以及俱乐部准入清理，试图给“金元足球”降温。游戏中体现为“俱乐部治理与准入”“外援与球星战略”及市场经营派的反噬。', links: ['俱乐部治理与准入', '外援与球星战略'] },
        { title: '职业俱乐部梯队与青训补偿', text: '中超等职业俱乐部须建立多级梯队（如 U21、U19、U17 等），并逐步完善青训补偿与联合机制。游戏中“俱乐部梯队与校园双轨”“青训补偿与联合机制”即对应这一方向。', links: ['俱乐部梯队与校园双轨'] },
        { title: '体教融合与校园足球', text: '教育部主导校园足球特色学校建设，体育总局与足协推动青训与竞赛；实际执行中长期存在“学训矛盾、师资不足、迎检形式主义、升学通道不畅”。游戏中用“教育系统关系”“体教融合度”与相关事件呈现。', links: ['校园足球扩面', '学籍与赛历之争', '绿茵场上的摆拍'] },
        { title: '中国青少年足球联赛（中青赛）', text: '2022 年启动，试图打破体育与教育系统赛事壁垒，覆盖 U13—U19 年龄段。游戏中的“全国青少年联赛”即以此为原型，并加入周末主客场与商业化升级。', links: ['全国青少年联赛'] },
        { title: '全国足球发展重点城市', text: '体育总局与中国足协遴选重点城市，在场地、青训、赛事与政策上给予支持，同时引入年度评估与动态调整。游戏把它与“足球城”政绩工程区分开来：前者是体系，后者是城市项目。', links: ['全国足球发展重点城市', '足球城'] },
        { title: '反赌扫黑与足球反腐', text: '2009—2013 年及 2022 年以来的足球领域反腐，均涉及足协高层、俱乐部、裁判与经纪人。游戏把“运动式风暴”转化为常态化机制选择：联合专班、财务透明、举报人保护与独立监督。', links: ['反赌扫黑与纪检常态化'] },
        { title: '归化球员试验', text: '2019 年前后，中国男足开始启用血缘与非血缘归化球员，引发关于身份认同、位置需求、俱乐部买单与青训挤压的长期争论。游戏把归化拆成“血缘寻访—重点位置归化—文化融入”三级。', links: ['归化与血缘球员'] }
      ]
    },
    {
      id: 'japan_korea', name: '日本与韩国', glyph: '日韩', color: '#2F7D5B',
      intro: '日韩是中国足球最常被拿来比较的邻居。两国共同点是：校园体育与职业梯队不是对立面，而是互为入口。',
      items: [
        { title: '日本：校园足球 + J 联赛双轨', text: '日本高中足球锦标赛始于 1917 年，至今仍是全国性赛事；J 联赛俱乐部同时建设 U12—U18 梯队，形成“校园—职业”双通道。J 联赛强调“地域密着”（俱乐部扎根城市与社区），把足球与地方认同绑定。', links: ['校园足球扩面', '俱乐部梯队与校园双轨', '城市足球文化季'] },
        { title: '日本：“日本之路”与技术大纲', text: '日本足协技术委员会发布技术发展理念，统一各级国字号与青训的踢法、选材与教练教育，避免风格反复摇摆。游戏中对应“技术路线与青训大纲”。', links: ['技术路线与青训大纲', '教练员培养体系'] },
        { title: '日本：旅欧球员与国家队保障', text: '大量日本球员在欧洲联赛效力，足协在征召、包机、保险、营养与数据分析上提供支持。游戏用“留洋与海外青训”“国家队保障体系”来模拟。', links: ['留洋与海外青训', '国家队保障体系'] },
        { title: '韩国：学缘足球与军队球队', text: '韩国足球长期依赖小学—初中—高中—大学的“学缘”体系，优秀球员经校园进入 K 联赛或旅欧；军队球队（如尚武）曾为球员提供服役与保持状态的通道。游戏将“校园足球扩面”与“球员保障”作为韩国经验的映射。', links: ['校园足球扩面', '球员保障与反兴奋剂'] }
      ]
    },
    {
      id: 'west_asia', name: '沙特与西亚', glyph: '西亚', color: '#A8792B',
      intro: '海湾国家把足球当成国家转型与城市营销的抓手：主权基金、巨星、归化与大型体育城组合出击，见效快，但可持续性存疑。',
      items: [
        { title: '沙特：PIF 与俱乐部私有化', text: '2023 年，沙特公共投资基金（PIF）收购利雅得新月、利雅得胜利、吉达联合、吉达国民四大俱乐部多数股权，并推动其余俱乐部私有化；同时以主权资本引进 C 罗、本泽马等巨星，把联赛纳入“2030 愿景”的经济多元化版图。', links: ['外援与球星战略', '足球城'] },
        { title: '沙特模式的两面', text: '巨星计划能迅速提升联赛关注度、上座率与商业收入，但也可能推高薪资、挤压本土球员出场时间，并带来“体育洗白”与财政可持续性质疑。游戏中“巨星引进计划”同时带来高收入、高风险与基层不满。', links: ['外援与球星战略'] },
        { title: '卡塔尔：Aspire 体育城与归化', text: '卡塔尔 Aspire 体育学院（2004 年成立）以“体育城”形态整合青训、科研、医疗与赛事，并配合归化政策选拔非洲与阿拉伯国家少年；2022 年世界杯进一步推动多哈的城市更新。游戏中的“青训基地型足球城”与“归化与血缘球员”部分参考这一路径。', links: ['足球城', '归化与血缘球员'] }
      ]
    },
    {
      id: 'england', name: '英格兰', glyph: '英', color: '#5D478B',
      intro: '英格兰足球的商业化与社区化高度成熟：顶层有英超商业帝国，底层有覆盖全国的社区足球网络，中间靠青训学院与财务监管连接。',
      items: [
        { title: 'EPPP 精英球员表现计划', text: '2012 年推出的 Elite Player Performance Plan 将青训学院分为 Category 1—4 四个等级，对教练配置、训练时数、教育保障、比赛计划与经费投入提出分层要求，并允许 Category 1 学院以更高补偿挖角低级别学院球员。游戏中“俱乐部梯队与校园双轨”的升级与“青训补偿”参考了这一分级思路。', links: ['俱乐部梯队与校园双轨', '教练员培养体系'] },
        { title: '本土培养球员规则（Home-Grown Player）', text: '英超一线队 25 人名单中须包含至少 8 名“本土培养球员”（21 岁前在英格兰或威尔士注册满 3 个赛季），以保护本土青训出口。游戏中通过“俱乐部梯队准入”与“青训补偿”体现对本土培养的强制需求。', links: ['俱乐部梯队与校园双轨'] },
        { title: '盈利与可持续性规则（PSR）', text: '英超对俱乐部三年累计亏损设限，并与欧足联财务规则联动；2025 年英国通过《足球治理法案》，设立独立足球监管机构（IREF）加强对俱乐部财务与所有者资质的审查。游戏中体现为“俱乐部治理与准入”的财务公平与股权多元化。', links: ['俱乐部治理与准入'] },
        { title: '社区足球与足球基金会', text: '英超及俱乐部通过足球基金会支持基层社区足球、残障足球与校园足球，俱乐部被要求扎根社区。游戏中“球迷文化与社区足球”与“足球城社区球场共建”参考了这一传统。', links: ['球迷文化与社区足球'] }
      ]
    },
    {
      id: 'spain', name: '西班牙', glyph: '西', color: '#B4512B',
      intro: '西甲的财务控制与青训体系，是“中小俱乐部也能持续产出人才”的关键。',
      items: [
        { title: '西甲经济控制条例（LCPD）', text: '2013 年起，西甲联盟对俱乐部实施赛前预算审核与薪资帽控制，按预期收入核定注册与薪资空间，遏制欠薪与无序投入。游戏中“财务公平与工资帽”参考该机制，通过联赛健康度与资本信心体现。', links: ['俱乐部治理与准入'] },
        { title: '转播权集体出售', text: '2015 年西班牙通过皇家法令，推动西甲转播权统一销售、按俱乐部与青训等指标分配，改变了皇马、巴萨单独谈判的局面。游戏中“转播权统一打包”参考这一制度。', links: ['转播权与商业开发'] },
        { title: '会员制与青训 Cantera', text: '皇马、巴萨、毕尔巴鄂竞技、奥萨苏纳等俱乐部由会员所有；拉玛西亚等青训体系强调技术风格与本土培养，形成“青训—一线队—出售增值”的循环。游戏中“会员制与球迷董事试点”“技术路线与青训大纲”参考这一模式。', links: ['球迷文化与社区足球', '技术路线与青训大纲'] }
      ]
    },
    {
      id: 'germany_france_italy', name: '德国 · 法国 · 意大利', glyph: '欧陆', color: '#255C8A',
      intro: '欧陆青训的共同底色是：俱乐部准入、教练教育、双轨教育与财务约束，缺一不可。',
      items: [
        { title: '德国：50+1 与青训中心认证', text: '德甲“50+1”规则要求俱乐部母公司保持多数表决权（满足长期扶持条件的少数俱乐部除外，RB 莱比锡等存在争议）；职业俱乐部须通过德国足协青训中心（Leistungszentrum）认证，并配有覆盖全国的 Talentförderprogramm 精英培养点（约 366 个基地）。游戏中“股权多元化：国资 + 民企 + 会员”与“俱乐部梯队准入”借鉴其会员制与准入思路。', links: ['俱乐部治理与准入', '俱乐部梯队与校园双轨'] },
        { title: '法国：克莱枫丹与联邦青训', text: '法国足协 1988 年建立克莱枫丹国家足球学院（INF Clairefontaine），与各职业俱乐部青训学院、联邦青训中心共同构成分层培养网络；青训强调文化教育与足球并重，并建立首份职业合同、青训补偿与培训补偿机制。游戏中“教练员培养体系”“留洋与海外青训”和“义务教育与文化课教师进梯队”参考其双轨教育。', links: ['教练员培养体系', '球员保障与反兴奋剂'] },
        { title: '意大利：青训学院与本土球员配额', text: '意甲俱乐部设有完整青训学院（Settore Giovanile），一线队 25 人名单须满足本队青训与本国青训球员配额（与欧足联注册规则衔合）；“电话门”后司法介入与体育处罚并行，成为反腐治理的反面教材。游戏中“裁判职业化与赛风赛纪”“反赌扫黑与纪检常态化”参考这些经验。', links: ['反赌扫黑与纪检常态化', '裁判职业化与赛风赛纪'] }
      ]
    },
    {
      id: 'mls', name: '美国 MLS', glyph: '美', color: '#1E6B8A',
      intro: 'MLS 用“特许经营 + 薪资帽 + 指定球员”把足球改造成北美职业体育产品，值得借鉴的是规则设计，而非简单照搬。',
      items: [
        { title: '单一实体与薪资帽', text: 'MLS 早期采用单一实体结构，俱乐部由联盟统一管理商业与球员合同，并实行严格薪资帽，防止军备竞赛拖垮联赛。游戏中“财务公平与工资帽”与“转播权统一打包”借鉴了其集中谈判、成本控制的思路。', links: ['俱乐部治理与准入', '转播权与商业开发'] },
        { title: '指定球员规则（Designated Player）', text: '2007 年引入“贝克汉姆规则”：每队可用指定球员名额签下高薪球星，其部分薪资不计入或较少计入工资帽，以“巨星带动上座率与关注度”，同时保护整体财务平衡。游戏中“外援与球星战略”的“海湾模式”与工资帽形成对照。', links: ['外援与球星战略'] },
        { title: 'Homegrown Player 与青训学院', text: 'MLS 俱乐部青训学院培养的本土球员可优先与本队签约，不占选秀名额，形成“学院—一队”通道；联盟还通过分配资金（GAM/TAM）在俱乐部间调节资源。游戏用“俱乐部梯队准入”“青训补偿与联合机制”模拟本土优先签约与资源再分配。', links: ['俱乐部梯队与校园双轨', '全国青少年联赛'] }
      ]
    },
    {
      id: 'latin_america', name: '巴西与阿根廷', glyph: '南美', color: '#4C6B3C',
      intro: '南美的核心矛盾是：青训出口能力世界一流，但俱乐部财务脆弱、球员所有权复杂，人才与利益早早流向欧洲。',
      items: [
        { title: '巴西：青训俱乐部与转会分成', text: '巴西俱乐部从 U10—U20 层层培养球员，球员成年后转会欧洲时，青训俱乐部按“培训补偿”和“团结机制”获得分成（国际足联团结机制一般为转会费的 5% 按培养年限分配）。第三方所有权曾盛行，2015 年起被 FIFA 禁止。游戏中“青训补偿与联合机制”“留洋与海外青训”参考这一链条。', links: ['青训补偿与联合机制', '留洋与海外青训'] },
        { title: '阿根廷：会员制俱乐部与“人才出口”', text: '阿根廷多数俱乐部为会员制（socios），会员选举主席并缴纳会费；河床、博卡等青训营源源不断向欧洲输出球员，但俱乐部常在球员未成年时就以较低价格出售部分经济权利，导致“人才卖了，钱没留下”。游戏中用“留洋基金与回流条款”与“欧洲卫星俱乐部”反思这一模式。', links: ['留洋与海外青训', '球迷文化与社区足球'] }
      ]
    },
    {
      id: 'mechanics', name: '机制说明与模型边界', glyph: '弈', color: '#14231D',
      intro: '为了让一局游戏既有真实感又能在数十次点击内跑完，本作对现实规则做了必要的抽象与简化。',
      items: [
        { title: '回合与行动点', text: '每阶段代表半年，基础行动点 3 点。实施/升级一项政策消耗 1 点行动点，并支付资金；特别行动与足球城建设同样消耗行动点。阶段结束时自动结算财政、政策效果、联赛、国家队、城市与媒体。', links: [] },
        { title: '任期考核、部门蛰伏、竞选与接班人', text: '每届任期 4 年（8 个阶段），没有固定两届上限。每届结束进行任期考核：综合评分≥50、政治资本≥35、派系最低≥20，并在 6 项任期成绩（国字号突破、青训成果、联赛与清廉、体教与教练、商业与城市、改革里程碑）中至少达成 2 项，还要兑现就任与参选时立下的成绩承诺（就任与参选都必须选择 2 项承诺，其中至少 1 项为成绩承诺：男足国家队大赛、U23 国奥、U17/U20 国少国青或中青赛／潍坊杯／熊猫杯等青训 U 系列赛事），才能继续担任足协主席，开启下一届任期。各年龄段国字号与青训赛事的战绩会直接计入任期评分（±5 分），成绩承诺未达成则无法续任。未达标时，系统列出与你任内政策、行动或项目“息息相关”的足协部门（青训发展部、联赛与俱乐部部、纪检与赛风部、产业与足球城办公室、国家队技术部、球迷与媒体事务部）；你可以选择其中一个部门转任负责人，想继续改革就只能转任这些与自己息息相关的部门——若没有任何相关部门，或你选择不转任，则退出第一线，本局结束。转任部门期间，代理主席主政四年，你只能推动该部门相关政策与行动，并积累部门答卷；对手任期结束后，可从承诺中选择 2 项参加足协主席选举，其中至少 1 项必须是成绩承诺（支持度=部门评分×32%+政治资本×12%+派系平均关系×16%+承诺共鸣×40%+国字号各年龄段成绩加成 ±4，与代理主席民意支持度对比决定胜率）。当选则重返主席岗位开启新一届任期；落选可留任部门等待下一个周期、培养接班人，或退出第一线。任何任期节点或蛰伏期换届时，也可以选择培养接班人：从三位候选人中指定一位，TA 将自动完成一个四年任期延续你的改革路线，最终以“改革延续”结算。每届任期结束或提前出局时，系统按 S（≥86）、A（≥74）、B（≥62）、C（≥50）、D（≥38）、E 六级给出历史评价与称号，并记录完整任期履历。', links: [] },
        { title: '各年龄段国字号与青训赛事', text: '参考 FIFA 与亚足联 2025 年后的青少年赛制与中国青少年足球联赛：U15 国少参加东亚足联 U15 锦标赛（双数年，2025 年首届在漳州举行）；U17 国少、U20 国青参加 U17／U20 亚洲杯，打进四强即可晋级对应的 FIFA U17 世界杯（2025 年起每年一届、48 队）与 FIFA U20 世界杯；U19 参加年度潍坊杯国际青年足球邀请赛；U22 参加年度熊猫杯国际青年足球锦标赛（2025 年在成都举行，对手包括韩国、乌兹别克斯坦、越南等）；中国青少年足球联赛（中青赛）覆盖 U13、U15、U17 与大学组，是体教融合与俱乐部青训共同的年度考场；U17／U20 女足参加 FIFA U17／U20 女足世界杯。以上赛事在每年上、下半年节点按赛历结算，战绩记入“国家队”页的 U 系列战绩评分，并直接影响任期考核连任与参选支持度。', links: [] },
        { title: '数值范围与反馈', text: '大多数指标为 0—100，注册青少年人口单位为“万人”，资金与收支单位为“亿元/阶段”。效果会受边际递减、派系关系与随机扰动影响；同样的政策在不同基础上收益不同。', links: [] },
        { title: '派系与体教/企教平衡', text: '七个派系的关系会自然向 50 回归，也会被政策、事件和特别行动改变。任一派系低于 27 可能在下一阶段触发危机事件；低于 20 会直接导致无法连任。体教融合度受教育部与资本阵营的共同影响，任何一方被过度挤压都会让融合度下降。', links: ['体教融合度', '派系温度'] },
        { title: '廉政风险与调查', text: '“廉政风险”不是清廉指数：清廉指数衡量制度与风气，风险衡量你个人与团队被调查的概率。风险会在阶段结束时缓慢自然衰减；反赌扫黑政策可显著降低风险。风险达到 75 后，每阶段可能触发“纪检监察立案调查”危机；风险过高或政治资本耗尽，可能提前结束任期。', links: ['反赌扫黑与纪检常态化', '公开财务审计'] },
        { title: '足球城项目', text: '足球城分规划（1 阶段）、建设（2 阶段）、运营与成熟四个阶段。项目定位决定投资与收益结构；运营质量、城市真实性与品牌共同决定游客、就业、税收与“形象工程”风险。只建不运营，会遭到媒体与市民的反噬。', links: ['足球城', '社区球场共建', '足球文旅季'] },
        { title: '国内联赛金字塔与升降级', text: '国内联赛按 2025—2026 赛季中国足协四级联赛与中冠规程建模：中超 16 队双循环，后 2 名降入中甲；中甲 16 队，前 2 名升中超、后 2 名降中乙；中乙 24 队分南北两区，第一阶段（11 轮）后南北区前 4 名进入 8 队争冠组，其余 16 队进入两个 8 队保级组，带入第一阶段积分再打 7 轮，争冠组前 2 名升中甲，两个保级组各后 2 名共 4 队降入中冠；中冠 16 队全国总决赛，前 3 名直接升中乙，第 4 名与 U20 联赛冠军打附加赛（游戏中若 U20 冠军胜出，则由中乙保级组成绩最好的降级队递补，以保持 24 队规模），后 4 名降入业余联赛；业余联赛设华北、华东、华南、华中、西南、西北六大赛区，各 8 队，赛区冠军按成绩取前 4 名升入中冠。2028 中甲扩军至 18 队、足协杯、亚冠与 U20 联赛实体暂未模拟。国家队赛历为游戏内简化版本：2026—2029 为 2030 世界杯周期，2030—2033 为 2034 周期与 2030 世界杯正赛（若晋级）。', links: [] },
        { title: '六级年龄段梯队与选材数据库', text: '青训梯队按 U9（8—9 岁）、U11（10—11 岁）、U13（12—14 岁）、U15（15—16 岁）、U17（17—18 岁）、U19（19—21 岁）六个年龄段持续培养；开局共 48 名梯队球员（每年龄段 8 人），每人都带年龄、位置、俱乐部青训学院、战术流派标签、能力、潜力与技术特点。梯队每阶段成长，每半年升龄；U19 中达标者晋升一线队并进入国家队考察名单，其余球员可被选送留洋；年龄满 23 岁仍未晋升者退出梯队。16 家中超俱乐部青训学院各有战术传统，U9／U11 新苗按青训学院等级加权补充，保证各流派持续有新鲜血液。', links: ['教练员培养体系', '俱乐部梯队与校园双轨', '留洋与海外青训'] },
        { title: '青训教练培养体系与执照阶梯', text: '六个年龄段各设主教练，拥有综合水准与战术、育才、沟通、体能、门将五项能力，以及主修／副修流派和对八种流派的熟练度。青训教练体系参考 UEFA／亚足联与中国足协的教练员等级（D—C—B—A—职业级）以及德国足协（C／B／A／Pro 及青训方向）、日本足协（少儿级与 C／D—S 级）的分级培养思路，模拟“在册青训教练—持证结构—青训讲师—外籍／留洋教练—本阶段晋级人数”。教练水准与持证结构受“教练员培养体系”“校园足球扩面”“技术路线与青训大纲”等政策以及“青训教练研修营”“外派教练赴欧研修”等主席行动影响；研修提升五项能力，外派研修还会拓展教练对第二、第三战术流派的熟练度，从而让年龄梯队能切换并驾驭更多打法。', links: ['教练员培养体系', '技术路线与青训大纲'] },
        { title: '国字号主教练任免与主教练经纪公司', text: '男足国家队、女足国家队、U23 国奥、U22 国家队与 U20 国青各设主教练，可在“国家队”页的“国字号主教练任免”面板中随时更换或解雇。与青训梯队一样由主教练主导战术：正式主帅上任后，球队打法自动切换为他的足球理念，足协不能直接硬改；解雇后由足协代理教练组临时带队（可临时指定打法，但综合能力低、战力受限），需尽快选聘新帅。国字号教练市场覆盖自由名帅、国内联赛（中超）主帅与海外联赛（欧洲五大联赛、J 联赛、K 联赛等）主帅，每位候选人都显示对该队球员的适配度与预计战力；挖角需支付签字补偿金（含俱乐部放行补偿或海外违约金）与原主帅解约金，主帅薪资计入国家队预算。所有正式主教练（含青训梯队主帅、国字号主帅、国内与海外联赛主帅及市场候选人）均由经纪公司代理对接，签什么约、去哪支球队都通过经纪公司完成。', links: ['教练员培养体系'] },
        { title: '八大战术流派与循环相克', text: '在 Tiki-Taka／位置打法、Gegenpressing／反抢、Low Block & Counter、Wing Play、Direct／Route One、Total Football、Catenaccio 与现代 Vertical／快速转换等真实战术传统基础上，游戏抽象出八种流派：高位压迫、传控、全攻全守、长传冲吊、防守反击、两翼齐飞、链式防守、垂直快攻。八种流派构成循环相克：高位压迫克传控与全攻全守；传控克全攻全守与长传冲吊；全攻全守克长传冲吊与防守反击；长传冲吊克防守反击与两翼齐飞；防守反击克两翼齐飞与链式防守；两翼齐飞克链式防守与垂直快攻；链式防守克垂直快攻与高位压迫；垂直快攻克高位压迫与传控。你可以为成年国家队和六个年龄段分别选择主打风格；适配度由“该流派在人才库中的加权比重 + 该年龄段主帅对该流派的熟练度”决定，直接加成国字号战力。中超及各级联赛中，流派相克同样会给比赛带来额外优势。', links: ['技术路线与青训大纲', '国家队保障体系', '教练员培养体系'] },
        { title: '粉丝效应、娱乐女明星与夜店酒吧', text: '高潜力青训新星（U15 及以上、潜力 72+）与成年队／留洋球星（能力 68+ 或高关注度）会随潜力、能力、媒体曝光与商业开发积累“粉丝热度”（0—100）。粉丝热度带来粉丝经济收入（计入每阶段收入），也会提高夜店酒吧、娱乐女明星绯闻、饭圈围堵、综艺邀约与酒局应酬等场外风波的概率。每起风波出现在“球迷与场外”页，你需要从三种处理方式中抉择：教育引导、停训处罚、公开力挺、公关压下、规范应酬、婉拒或放行商业邀约、顺势运营粉丝经济等。结果取决于球员自身的“自律”（0—100）与教育环境（青训质量、教练水平、体教融合、双轨政策以及“新星德育与心理课堂”行动）：教育得当能把风波变成自律与成长动力；纵容、粗暴处罚或过度商业化可能导致自律下滑、能力／潜力受损、球迷信任与商业形象下降，甚至引发二次曝光。球员自律会随教育投入与时间缓慢变化，风险与处理结果在“球迷与场外”页实时可见。', links: ['俱乐部梯队与校园双轨', '校园足球扩面', '教练员培养体系'] },
        { title: '足协财务、收入结构与贪腐警示', text: '足协账户以“亿元”为单位，每阶段（半年）结算一次。收入在“财务与预算”页拆分为九项：联赛转播与版权收入（受联赛健康、商业价值、转播权政策影响）、赞助商与商业授权（受商业价值、上座率、经纪人行业活力、赞助治理与商业政策影响）、企业投资与产业合作（存量企业合作、长期合作协议每阶段收入与产业招商政策）、比赛日与门票收入、国家体育总局年度拨款（受政治资本与体育系统关系影响）、国家财政专项资金（青少年足球、校园足球、女足与梯队建设，受青训人口、校园覆盖、青训质量、女足实力及相关政策影响）、留洋分成、足球城税收反哺与粉丝经济。支出拆分为行政运营、青训与校园、联赛俱乐部支持、国家队技术保障、治理审计、足球城产业扶持与债务利息，政策维护费按所属领域归入对应预算。玩家可在财务页每阶段执行一次“申报财政专项资金”，获得的拨款随青训与校园指标、政治资本及相关政策提升。警示模拟：玩家可以主动实施权钱交易（收受赞助回扣、操纵裁判赛果、工程采购抽成）、挪用青训专项资金、权色交易（会所宴请与“公关陪伴”）等违法违纪行为，每次会获得隐秘收益，但会立刻提高廉政风险、降低清廉指数并留下证据进入观察名单，被调查概率随涉案次数、风险与近期行为上升；一旦被查实，将触发“贪腐落马”警示结局：开除党籍公职、移送检察机关、追缴违纪所得并处罚金、政治生命终结，无论此前改革成绩如何，历史评价都盖上“贪腐落马”的烙印。本机制为虚构警示模拟，贪腐、权钱与权色交易没有赢家，请勿在现实中模仿。', links: ['反赌扫黑与纪检常态化', '公开财务审计', '廉政约谈'] },
        { title: '企业投资、产业招商与政绩', text: '游戏内设有 7 大行业、14 家虚构企业：房地产（恒发控股、远洲置业）、电商（云集电商、闪购优选）、科技（星辰科技、智联出行）、能源（华启能源、蓝海绿能）、国企（中建体旅、盛兰城投）、外资（北辰体育资本、环太平洋体育）、民营私企（江南制造、清风饮品）。每家企业有体量、初始关系（0—100）、投资意愿（0—100）与五类合作偏好；投资意愿由行业景气、联赛健康、商业价值、清廉指数、政治资本、城市项目、足球城进展、相关政策与你此前的招商行动共同决定，并每阶段向目标值收敛。玩家可在“企业与投资”页与尚无在执行协议的企业签署五类合作：冠名与赞助（收入与商业口碑）、俱乐部注资与股权（俱乐部健康、联赛与资本信心）、青训与校园共建（青训人口、质量与教练水平）、足球城与场馆投资（需先启动足球城或全国足球重点城市政策；城市品牌、就业、税收与债务）、留洋与海外合作（需先实施留洋与海外青训、外援与球星战略或企业投资政策 Lv.2；国际口碑与海外关系）。每份协议持续 4 个阶段（足球城 6 个阶段），合作总额的 30% 作为首期到账、70% 按阶段计入足协“企业投资与产业合作”收入；签约消耗 1 点行动点，每家企业同时只能有一份在执行协议。完成“体育产业招商与企业投资”三级政策、举办体育产业招商大会、开展重点企业恳谈与服务，可提升企业意愿与关系。风险同样真实：房地产企业参与足球城容易引发“以地换建”质疑，民企与房企在联赛下行时可能中断俱乐部注资，外资在清廉偏低或廉政风险偏高时可能暂停履约并撤资。企业投资直接作用于收入、联赛与俱乐部健康、青训、城市就业税收与政绩评价，是财政拨款与转播赞助之外最重要的一块资金来源。', links: ['产业资本与赞助治理', '全国足球重点城市', '足球城', '俱乐部治理与准入'] },
        { title: '足协贪腐、赌球博彩与权色钱权交易', text: '游戏以虚构警示模拟方式呈现足球领域腐败的典型来源与路径：所有人物、企业、经纪公司、娱乐公司、网红公司与酒吧夜店均为虚构，不含任何操作性细节，也不提供任何真实博彩功能，坚决反对现实中的模仿。钱权交易主要来自各行各业的虚构企业与经纪人公司：房地产企业对应低价土地与规划调整、房企配套拿地；科技、电商、民营与外资企业对应干股期权；科技、能源、国企、民营与外资企业对应采购围标与设备回扣；电商、地产、能源、国企与民营企业对应会所宴请与“公关陪伴”；经纪人公司对应庇护黑金中介、公关饭局与转会留洋回扣。权色交易主要来自娱乐圈影视公司（饭局与选角、女明星作陪）、网红公司/MCN（网红“商务陪伴”、刷榜控评与带货分成）以及酒吧夜店老板（私人包厢、陪酒、免单与干股），也包括企业老板安排的私人会所“公关陪伴”。赌球博彩包括操纵比赛与盘口下注、向境外博彩集团泄露国家队首发/伤停与裁判选派信息收受“信息费”，以及收受俱乐部好处操纵裁判选派。每次伸手都会获得隐秘收益，但会消耗 1 点行动点、提高廉政风险、降低清廉指数、留下带具体来源与公司名称的证据并进入纪检观察名单；每阶段末按风险、寻租积分、近期行为与反赌扫黑等级计算被查概率，一旦查实即触发“贪腐落马 · 警示结局”：开除党籍和公职、移送检察机关、追缴违纪所得并按 1.6 倍处罚金、评价锁定 E 级。警示：贪腐、赌球、权色与钱权交易没有赢家，请勿在现实中模仿。', links: ['反赌扫黑与纪检常态化', '公开财务审计', '廉政约谈', '经纪人行业治理', '企业投资、产业招商与政绩'] },
        { title: '经纪人公司与球员代理行业', text: '游戏内设有 8 家虚构经纪公司：星途国际体育、未来之星青训经纪、校园之星经纪、海归球员经纪、中原联合经纪、极速转会经纪、金元体育营销与黑金中介（灰色）。每家公司在育才（development）、职业素养（professionalism）、商业开发（commercial）、贪婪/投机（greed）、海外网络（overseas）、娱乐资源与是否灰色中介上有不同属性。U13 以上梯队球员、成年队球员与留洋球员都会签约经纪人：好的经纪团队能提升成长速度与自律、降低场外风险、打通留洋通道；差的经纪人会推动过早商业化、夜店与娱乐绯闻、纵容不良习惯，甚至让高潜力新星迅速被消耗。经纪人会直接影响球员成长、自律与粉丝热度、留洋成长以及夜店/绯闻等场外风险，也会介入场外风波的处理结果。足协可以通过新政“经纪人行业治理”（注册持证、佣金透明与青训补偿、自律公约与联合惩戒）以及四项行动（注册合规培训、佣金与合同透明审查、打击黑经纪与阴阳合同、行业自律公约与年度表彰）影响行业。行业存在“自由度、合规度、信任、活力”四项指标：适度监管与激励能提升合规、保护球员；若频繁高压整治导致自由度低于 35 或信任低于 30，将触发“行业受压”状态：商业价值下滑、海外关系受损、优质经纪资源与球员外流，合规行动还会遭到行业反弹。', links: ['经纪人行业治理', '反赌扫黑与纪检常态化'] },
        { title: '海外联赛与留洋互动（顶级 + 二级）', text: '游戏内设有 28 个海外联赛／市场：14 个顶级联赛（欧洲五大联赛、荷甲、葡超、比甲、MLS、J1、K1、沙特联赛、巴甲与阿甲）与 14 个二级联赛（英冠、西乙、德乙、意乙、法乙、荷乙、葡甲、比乙、MLS Next Pro、J2、K2、沙特甲、巴乙、阿乙）。每个联赛有竞技水准、商业开发度、偏好风格、成长系数与对华关系。二级联赛门槛更低，是留洋“第一站”；留洋球员在赛季末（下半年阶段结束）若达到主力/核心定位且能力达标，可自动升入对应顶级联赛。通过“深化合作”提升关系、解锁“选送新星”；留洋球员按联赛水平与出场定位成长，反哺国家队战力、商业收入与媒体口碑。与商业价值高的联赛合作举办季前赛／商业赛还能获得可观的海外收入。', links: ['留洋与海外青训', '外援与球星战略'] },
        { title: '虚构与内容边界', text: '本作是策略模拟游戏，不是现实预测。所有人物、俱乐部、媒体、城市与事件均为虚构，不影射任何现实个人或机构。腐败、权色交易、赌球、兴奋剂等均以抽象文字呈现，不含操作性细节，也不提供任何真实博彩功能。建议 18 岁以上玩家体验。', links: [] }
      ]
    }
  ];

  global.CFR_DATA = {
    DOMAINS: DOMAINS,
    FACTIONS: FACTIONS,
    FACTION_IDS: FACTION_IDS,
    DIFFICULTIES: DIFFICULTIES,
    INITIAL_METRICS: INITIAL_METRICS,
    POLICIES: POLICIES,
    CITIES: CITIES,
    CITY_MODELS: CITY_MODELS,
    CLUBS: CLUBS,
    PLAYERS: PLAYERS,
    TACTICS: TACTICS,
    TACTIC_ORDER: TACTIC_ORDER,
    STYLE_BEATS: STYLE_BEATS,
    OVERSEAS_LEAGUES: OVERSEAS_LEAGUES,
    DOMESTIC_DIVISIONS: DOMESTIC_DIVISIONS,
    CL1_CLUBS: CL1_CLUBS,
    CL2_CLUBS: CL2_CLUBS,
    CMCL_CLUBS: CMCL_CLUBS,
    AMATEUR_REGIONS: AMATEUR_REGIONS,
    MEDIA_CHANNELS: MEDIA_CHANNELS,
    ACTIONS: ACTIONS,
    ACHIEVEMENTS: ACHIEVEMENTS,
    ENTERPRISE_SECTORS: ENTERPRISE_SECTORS,
    ENTERPRISE_DEAL_TYPES: ENTERPRISE_DEAL_TYPES,
    ENTERPRISES: ENTERPRISES,
    VICE_SOURCES: VICE_SOURCES,
    EVENTS: EVENTS,
    RULEBOOK: RULEBOOK
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = global.CFR_DATA;
  }
})(typeof window !== 'undefined' ? window : globalThis);
