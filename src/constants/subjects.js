export const SUBJECTS = {
  math: {
    key: 'math',
    label: '数学',
    buttonText: '📐 数学',
    emoji: '📐',
    dataPath: 'data/math_300.json',
    storageKey: 'dongbei_drill_v1_math',
    accentVar: 'var(--accent-math)',
    accentSoftVar: 'var(--accent-math-soft)',
    tagline: '函数导数 · 数列解析 · 立体几何 · 稳步提分',
    emptyWrongBookTip: '数学错题本目前是空的，太稳了！遇到拿不准的题记得标记「不会」，回头各个击破。',
  },
  physics: {
    key: 'physics',
    label: '物理',
    buttonText: '⚡ 物理',
    emoji: '⚡',
    dataPath: 'data/physics_300.json',
    storageKey: 'dongbei_drill_v1_physics',
    accentVar: 'var(--accent-physics)',
    accentSoftVar: 'var(--accent-physics-soft)',
    tagline: '受力分析 · 电磁感应 · 电路模型 · 见图拆解',
    emptyWrongBookTip: '物理错题本目前是空的，状态真不错！碰到卡壳的模型先收进错题本，考前刷两遍最管用。',
  },
};

export const THEMES = [
  { id: 'warm', label: '米黄护眼', shortLabel: '米黄', desc: '低蓝光纸感，适合长时间刷题' },
  { id: 'light', label: '纯净白日', shortLabel: '白日', desc: '清爽高清晰，适合白天明亮环境' },
  { id: 'dark', label: '夜间深色', shortLabel: '深色', desc: '低眩光护眼，适合晚自习刷题' },
];

export const MASTERY_OPTIONS = [
  {
    key: 'mastered',
    label: '已掌握',
    encourage: '稳稳拿下',
    shortcut: '1',
    colorVar: 'var(--status-mastered)',
    bgVar: 'var(--status-mastered-bg)',
    toast: '漂亮！这一题已经稳稳收入囊中，继续保持节奏。',
  },
  {
    key: 'fuzzy',
    label: '模糊',
    encourage: '再巩固下',
    shortcut: '2',
    colorVar: 'var(--status-fuzzy)',
    bgVar: 'var(--status-fuzzy-bg)',
    toast: '已标记为「模糊」，考前顺手回顾一遍就能彻底通透。',
  },
  {
    key: 'unknown',
    label: '不会',
    encourage: '收进错题本',
    shortcut: '3',
    colorVar: 'var(--status-unknown)',
    bgVar: 'var(--status-unknown-bg)',
    toast: '已自动收入当前科目错题本！卡壳正是提分点，回头再战拿下它。',
  },
];

export const VIEW_MODES = [
  { key: 'all', label: '全部题目' },
  { key: 'wrongbook', label: '错题本' },
  { key: 'unseen', label: '未标记' },
  { key: 'fuzzy', label: '模糊待巩固' },
  { key: 'mastered', label: '已掌握' },
];

export const ENCOURAGEMENT_QUOTES = [
  '辽吉黑的每一道模拟题，都是高考前最扎实的铺垫。',
  '别急着求快，搞透一道中档压轴题，胜过盲刷十道水题。',
  '卡壳很正常，按 H 拆开一步思路，慢慢找回手感。',
  '把每一道「不会」收进错题本，考场上就能少一分遗憾。',
  '稳扎稳打，拿下一题是一题，你的努力时间都看得见。',
];

export const DEFAULT_FILTERS = {
  mode: 'all',
  province: 'all',
  type: 'all',
  difficulty: 'all',
  tag: 'all',
};
