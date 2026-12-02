import {
  BrailleCell,
  BrailleDot2D,
  BrailleEncodingResult,
  BrailleSystem,
  MARBURG_MEDIUM,
} from '../types';

const UEB_LETTERS: Record<string, number[]> = {
  a: [1],
  b: [1, 2],
  c: [1, 4],
  d: [1, 4, 5],
  e: [1, 5],
  f: [1, 2, 4],
  g: [1, 2, 4, 5],
  h: [1, 2, 5],
  i: [2, 4],
  j: [2, 4, 5],
  k: [1, 3],
  l: [1, 2, 3],
  m: [1, 3, 4],
  n: [1, 3, 4, 5],
  o: [1, 3, 5],
  p: [1, 2, 3, 4],
  q: [1, 2, 3, 4, 5],
  r: [1, 2, 3, 5],
  s: [2, 3, 4],
  t: [2, 3, 4, 5],
  u: [1, 3, 6],
  v: [1, 2, 3, 6],
  w: [2, 4, 5, 6],
  x: [1, 3, 4, 6],
  y: [1, 3, 4, 5, 6],
  z: [1, 3, 5, 6],
};

const UEB_DIGITS: Record<string, number[]> = {
  '1': [1],
  '2': [1, 2],
  '3': [1, 4],
  '4': [1, 4, 5],
  '5': [1, 5],
  '6': [1, 2, 4],
  '7': [1, 2, 4, 5],
  '8': [1, 2, 5],
  '9': [2, 4],
  '0': [2, 4, 5],
};

/** Nemeth dropped digits (dots 2,3,5,6). */
const NEMETH_DIGITS: Record<string, number[]> = {
  '1': [2],
  '2': [2, 3],
  '3': [2, 5],
  '4': [2, 5, 6],
  '5': [2, 6],
  '6': [2, 3, 5],
  '7': [2, 3, 5, 6],
  '8': [2, 3, 6],
  '9': [3, 5],
  '0': [3, 5, 6],
};

const UEB_PUNCTUATION: Record<string, number[]> = {
  '.': [2, 5, 6],
  ',': [2],
  ';': [2, 3],
  ':': [2, 5],
  '?': [2, 3, 6],
  '!': [2, 3, 5],
  '-': [3, 6],
  '/': [3, 4],
  "'": [3],
};

const CAP_INDICATOR = [6];
const NUMBER_INDICATOR = [3, 4, 5, 6];

/**
 * GB/T 15720 Mainland Chinese Braille (现行盲文) initials & finals.
 */
const ZH_INITIALS: Record<string, number[]> = {
  b: [1, 2],
  p: [1, 2, 3, 4],
  m: [1, 3, 4],
  f: [1, 2, 4],
  d: [1, 4, 5],
  t: [2, 3, 4, 5],
  n: [1, 3, 4, 5],
  l: [1, 2, 3],
  g: [1, 2, 4, 5],
  j: [1, 2, 4, 5],
  k: [1, 3],
  q: [1, 3],
  h: [1, 2, 5],
  x: [1, 2, 5],
  zh: [3, 4],
  ch: [1, 2, 3, 4, 5],
  sh: [1, 5, 6],
  r: [2, 4, 5],
  z: [1, 3, 5, 6],
  c: [1, 4],
  s: [2, 3, 4],
};

const ZH_FINALS: Record<string, number[]> = {
  a: [3, 5],
  o: [2, 6],
  e: [2, 6],
  i: [2, 4],
  u: [1, 3, 6],
  v: [3, 4, 6], // ü
  er: [1, 2, 3, 5],
  ai: [2, 4, 6],
  ei: [2, 3, 4, 6],
  ao: [2, 3, 5],
  ou: [1, 2, 3, 5, 6],
  an: [1, 2, 3, 6],
  en: [3, 5, 6],
  ang: [2, 3, 6],
  eng: [3, 4, 5, 6],
  ong: [2, 5, 6],
  ia: [1, 2, 4, 6],
  iao: [3, 4, 5],
  ie: [1, 5],
  iu: [1, 2, 5, 6],
  ian: [1, 4, 6],
  in: [1, 2, 6],
  iang: [1, 3, 4, 6],
  ing: [1, 6],
  iong: [1, 4, 5, 6],
  ua: [1, 2, 3, 4, 5, 6],
  uo: [1, 3, 5],
  uai: [1, 3, 4, 5, 6],
  ui: [2, 4, 5, 6],
  uan: [1, 2, 4, 5, 6],
  un: [2, 5],
  uang: [2, 3, 5, 6],
  van: [1, 2, 3, 4, 6], // üan
  vn: [4, 5, 6], // ün
  ve: [2, 3, 4, 5, 6], // üe
};

/** Whole-phrase Pinyin overrides for polyphonic STEM terms. */
const ZH_PHRASE_PINYIN: Array<[string, string[]]> = [
  ['正弦', ['zheng', 'xian']],
  ['余弦', ['yu', 'xian']],
  ['正切', ['zheng', 'qie']],
  ['双曲', ['shuang', 'qu']],
  ['指数', ['zhi', 'shu']],
  ['对数', ['dui', 'shu']],
  ['导数', ['dao', 'shu']],
  ['微积分', ['wei', 'ji', 'fen']],
  ['勾股定理', ['gou', 'gu', 'ding', 'li']],
  ['黄金矩形', ['huang', 'jin', 'ju', 'xing']],
  ['单位圆', ['dan', 'wei', 'yuan']],
  ['椭圆', ['tuo', 'yuan']],
  ['抛物线', ['pao', 'wu', 'xian']],
  ['简单立方', ['jian', 'dan', 'li', 'fang']],
  ['体心立方', ['ti', 'xin', 'li', 'fang']],
  ['面心立方', ['mian', 'xin', 'li', 'fang']],
  ['高分子', ['gao', 'fen', 'zi']],
  ['片晶', ['pian', 'jing']],
  ['苯环', ['ben', 'huan']],
  ['石墨烯', ['shi', 'mo', 'xi']],
  ['金刚石', ['jin', 'gang', 'shi']],
  ['氯化钠', ['lv', 'hua', 'na']],
  ['高斯分布', ['gao', 'si', 'fen', 'bu']],
  ['柱状图', ['zhu', 'zhuang', 'tu']],
  ['长方体', ['chang', 'fang', 'ti']],
  ['重力', ['zhong', 'li']],
  ['重心', ['zhong', 'xin']],
];

/** Curated Chinese STEM character -> Pinyin dictionary (ü represented as v). */
const ZH_CHAR_PINYIN: Record<string, string> = {
  // Numerals & basic
  零: 'ling', 一: 'yi', 二: 'er', 两: 'liang', 三: 'san', 四: 'si', 五: 'wu',
  六: 'liu', 七: 'qi', 八: 'ba', 九: 'jiu', 十: 'shi', 百: 'bai', 千: 'qian', 万: 'wan',
  第: 'di', 年: 'nian', 月: 'yue', 日: 'ri', 时: 'shi', 秒: 'miao',
  // Math & Geometry
  数: 'shu', 学: 'xue', 函: 'han', 曲: 'qu', 线: 'xian', 直: 'zhi', 角: 'jiao',
  形: 'xing', 圆: 'yuan', 球: 'qiu', 面: 'mian', 体: 'ti', 点: 'dian',
  焦: 'jiao', 轴: 'zhou', 标: 'biao', 坐: 'zuo', 距: 'ju', 离: 'li', 长: 'chang',
  宽: 'kuan', 高: 'gao', 深: 'shen', 半: 'ban', 径: 'jing', 周: 'zhou', 积: 'ji',
  正: 'zheng', 余: 'yu', 弦: 'xian', 切: 'qie', 割: 'ge', 幂: 'mi', 根: 'gen',
  方: 'fang', 程: 'cheng', 式: 'shi', 等: 'deng', 比: 'bi', 例: 'li', 率: 'lv',
  绝: 'jue', 对: 'dui', 值: 'zhi', 极: 'ji', 限: 'xian', 导: 'dao', 微: 'wei',
  分: 'fen', 步: 'bu', 阶: 'jie', 跃: 'yue', 脉: 'mai', 冲: 'chong', 波: 'bo',
  振: 'zhen', 荡: 'dang', 阻: 'zu', 尼: 'ni', 衰: 'shuai', 减: 'jian', 增: 'zeng',
  加: 'jia', 乘: 'cheng', 除: 'chu', 和: 'he', 差: 'cha', 商: 'shang', 奇: 'qi',
  偶: 'ou', 勾: 'gou', 股: 'gu', 定: 'ding', 理: 'li', 证: 'zheng', 明: 'ming',
  单: 'dan', 位: 'wei', 投: 'tou', 影: 'ying', 黄: 'huang', 金: 'jin', 矩: 'ju',
  螺: 'luo', 旋: 'xuan', 椭: 'tuo', 抛: 'pao', 物: 'wu', 双: 'shuang', 渐: 'jian',
  近: 'jin', 称: 'cheng', 折: 'zhe', 叠: 'die', 顶: 'ding', 边: 'bian', 底: 'di',
  斜: 'xie', 内: 'nei', 外: 'wai', 接: 'jie', 垂: 'chui', 平: 'ping', 行: 'xing',
  // Statistics & Data
  统: 'tong', 计: 'ji', 柱: 'zhu', 状: 'zhuang', 图: 'tu', 表: 'biao', 均: 'jun',
  中: 'zhong', 众: 'zhong', 偏: 'pian', 态: 'tai', 概: 'gai', 随: 'sui', 机: 'ji',
  样: 'yang', 本: 'ben', 量: 'liang', 频: 'pin', 次: 'ci', 占: 'zhan', 总: 'zong',
  温: 'wen', 度: 'du', 速: 'su', 力: 'li', 功: 'gong', 能: 'neng',
  电: 'dian', 压: 'ya', 磁: 'ci', 场: 'chang', 光: 'guang', 声: 'sheng', 热: 're',
  // Materials Science, Chemistry & Polymer Physics
  晶: 'jing', 胞: 'bao', 格: 'ge', 简: 'jian', 立: 'li', 心: 'xin', 密: 'mi',
  堆: 'dui', 苯: 'ben', 环: 'huan', 共: 'gong', 轭: 'e', 键: 'jian',
  碳: 'tan', 氢: 'qing', 氧: 'yang', 氮: 'dan', 氯: 'lv', 钠: 'na', 铁: 'tie',
  铜: 'tong', 铝: 'lv', 硅: 'gui', 石: 'shi', 墨: 'mo', 烯: 'xi', 刚: 'gang',
  片: 'pian', 链: 'lian', 结: 'jie', 构: 'gou', 原: 'yuan', 子: 'zi', 化: 'hua',
  材: 'cai', 料: 'liao', 聚: 'ju', 合: 'he', 非: 'fei', 强: 'qiang', 韧: 'ren',
  弹: 'tan', 性: 'xing', 模: 'mo', 应: 'ying', 变: 'bian', 疲: 'pi', 劳: 'lao',
  相: 'xiang', 界: 'jie', 缺: 'que', 陷: 'xian', 错: 'cuo',
  // Common general words in titles
  与: 'yu', 的: 'de', 之: 'zhi', 间: 'jian', 全: 'quan',
  国: 'guo', 际: 'ji', 准: 'zhun', 教: 'jiao', 具: 'ju', 盲: 'mang',
  文: 'wen', 触: 'chu', 觉: 'jue', 型: 'xing', 级: 'ji',
  实: 'shi', 验: 'yan', 测: 'ce', 试: 'shi', 示: 'shi', 范: 'fan', 案: 'an',
  大: 'da', 小: 'xiao', 上: 'shang', 下: 'xia', 左: 'zuo', 右: 'you', 前: 'qian',
  后: 'hou', 无: 'wu', 障: 'zhang', 碍: 'ai', 科: 'ke', 技: 'ji', 普: 'pu',
  生: 'sheng', 命: 'ming', 维: 'wei', 进: 'jin', 展: 'zhan', 现: 'xian',
  // Extra common syllables
  斯: 'si', 尔: 'er', 顿: 'dun', 帕: 'pa', 卡: 'ka', 欧: 'ou', 拉: 'la',
  傅: 'fu', 泰: 'tai', 勒: 'le', 诺: 'nuo', 贝: 'bei', 费: 'fei', 马: 'ma',
  达: 'da', 瓦: 'wa', 特: 'te', 牛: 'niu', 赫: 'he', 兹: 'zi',
  伯: 'bo', 努: 'nu', 利: 'li', 泊: 'bo', 松: 'song', 常: 'chang',
  城: 'cheng', 市: 'shi', 气: 'qi', 候: 'hou', 水: 'shui',
  太: 'tai', 阳: 'yang', 地: 'di', 星: 'xing', 系: 'xi', 轨: 'gui',
  道: 'dao', 迁: 'qian', 带: 'dai', 隙: 'xi', 人: 'ren', 口: 'kou',
};

interface RawToken {
  sourceToken: string;
  dots: number[];
}

export function dotsToMask(dots: number[]): number {
  let mask = 0;
  for (const d of dots) {
    if (d >= 1 && d <= 6) {
      mask |= 1 << (d - 1);
    }
  }
  return mask;
}

export function maskToUnicode(mask: number): string {
  return String.fromCharCode(0x2800 + (mask & 0x3f));
}

function splitPinyinSyllable(rawPinyin: string): { initial: string; final: string } {
  const py = rawPinyin.toLowerCase().replace(/ü/g, 'v');
  // Special whole syllables in Chinese Braille
  if (py === 'zhi' || py === 'chi' || py === 'shi' || py === 'ri') {
    return { initial: py.slice(0, 2), final: '' };
  }
  if (py === 'zi' || py === 'ci' || py === 'si') {
    return { initial: py[0], final: '' };
  }
  // Zero-initial y/w normalizations in Pinyin -> GB/T 15720 finals
  if (py === 'yi') return { initial: '', final: 'i' };
  if (py === 'yin') return { initial: '', final: 'in' };
  if (py === 'ying') return { initial: '', final: 'ing' };
  if (py === 'wu') return { initial: '', final: 'u' };
  if (py === 'yu') return { initial: '', final: 'v' };
  if (py === 'yue') return { initial: '', final: 've' };
  if (py === 'yuan') return { initial: '', final: 'van' };
  if (py === 'yun') return { initial: '', final: 'vn' };
  if (py.startsWith('y')) {
    const rest = py.slice(1);
    const mapped =
      rest === 'a' ? 'ia' :
      rest === 'e' ? 'ie' :
      rest === 'ao' ? 'iao' :
      rest === 'ou' ? 'iu' :
      rest === 'an' ? 'ian' :
      rest === 'ang' ? 'iang' :
      rest === 'ong' ? 'iong' : rest;
    return { initial: '', final: mapped };
  }
  if (py.startsWith('w')) {
    const rest = py.slice(1);
    const mapped =
      rest === 'a' ? 'ua' :
      rest === 'o' ? 'uo' :
      rest === 'ai' ? 'uai' :
      rest === 'ei' ? 'ui' :
      rest === 'an' ? 'uan' :
      rest === 'en' ? 'un' :
      rest === 'ang' ? 'uang' : rest;
    return { initial: '', final: mapped };
  }

  let initial = '';
  let final = py;
  if (py.startsWith('zh') || py.startsWith('ch') || py.startsWith('sh')) {
    initial = py.slice(0, 2);
    final = py.slice(2);
  } else if (ZH_INITIALS[py[0]]) {
    initial = py[0];
    final = py.slice(1);
  }

  // j, q, x + u* actually represent ü*
  if ((initial === 'j' || initial === 'q' || initial === 'x') && final.startsWith('u')) {
    final = 'v' + final.slice(1);
  }
  // l/n + v already uses v; iou -> iu, uei -> ui, uen -> un
  if (final === 'iou') final = 'iu';
  if (final === 'uei') final = 'ui';
  if (final === 'uen') final = 'un';

  return { initial, final };
}

function encodePinyinSyllable(pinyin: string, sourceChar: string): RawToken[] {
  const { initial, final } = splitPinyinSyllable(pinyin);
  const tokens: RawToken[] = [];
  if (initial && ZH_INITIALS[initial]) {
    tokens.push({ sourceToken: `${sourceChar}(${initial})`, dots: [...ZH_INITIALS[initial]] });
  }
  if (final && ZH_FINALS[final]) {
    tokens.push({ sourceToken: `${sourceChar}(${final})`, dots: [...ZH_FINALS[final]] });
  }
  if (tokens.length === 0) {
    // Fallback: spell ASCII Pinyin letters in UEB
    for (const ch of pinyin.toLowerCase()) {
      if (UEB_LETTERS[ch]) {
        tokens.push({ sourceToken: ch, dots: [...UEB_LETTERS[ch]] });
      }
    }
  }
  return tokens;
}

function hasCjk(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

function looksLikeMath(text: string): boolean {
  return /[=+\-*/^()πθφΔ√≤≥]|(\b(sin|cos|tan|exp|log|ln|sqrt|abs)\b)/i.test(text);
}

function encodeUebSegment(segment: string): { tokens: RawToken[]; translit: string } {
  const tokens: RawToken[] = [];
  let inNumber = false;
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if (ch === ' ') {
      inNumber = false;
      tokens.push({ sourceToken: ' ', dots: [] });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      if (!inNumber) {
        tokens.push({ sourceToken: '#', dots: [...NUMBER_INDICATOR] });
        inNumber = true;
      }
      tokens.push({ sourceToken: ch, dots: [...UEB_DIGITS[ch]] });
      continue;
    }
    if ((ch === '.' || ch === ',') && inNumber && i + 1 < segment.length && /[0-9]/.test(segment[i + 1])) {
      tokens.push({ sourceToken: ch, dots: [...UEB_PUNCTUATION[ch]] });
      continue;
    }
    inNumber = false;
    const lower = ch.toLowerCase();
    if (UEB_LETTERS[lower]) {
      if (ch !== lower) {
        tokens.push({ sourceToken: 'CAP', dots: [...CAP_INDICATOR] });
      }
      tokens.push({ sourceToken: ch, dots: [...UEB_LETTERS[lower]] });
    } else if (ch === '(') {
      tokens.push({ sourceToken: '(p', dots: [5] });
      tokens.push({ sourceToken: '(', dots: [1, 2, 6] });
    } else if (ch === ')') {
      tokens.push({ sourceToken: ')p', dots: [5] });
      tokens.push({ sourceToken: ')', dots: [3, 4, 5] });
    } else if (UEB_PUNCTUATION[ch]) {
      tokens.push({ sourceToken: ch, dots: [...UEB_PUNCTUATION[ch]] });
    } else if (ch === 'π') {
      tokens.push({ sourceToken: 'p', dots: [...UEB_LETTERS.p] });
      tokens.push({ sourceToken: 'i', dots: [...UEB_LETTERS.i] });
    } else {
      tokens.push({ sourceToken: ch, dots: [...UEB_PUNCTUATION['-']] });
    }
  }
  return { tokens, translit: segment };
}

function encodeNemethSegment(segment: string): { tokens: RawToken[]; translit: string } {
  const tokens: RawToken[] = [];
  let i = 0;
  let inNumber = false;
  let inSuperscript = false;

  const exitSuperscriptIfNeeded = () => {
    if (inSuperscript) {
      tokens.push({ sourceToken: 'base', dots: [5] });
      inSuperscript = false;
    }
  };

  while (i < segment.length) {
    const ch = segment[i];

    if (ch === ' ') {
      inNumber = false;
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: ' ', dots: [] });
      i++;
      continue;
    }

    // Multi-character named math constants/functions
    const rest = segment.slice(i);
    const fnMatch = rest.match(/^(sin|cos|tan|exp|log|ln|sqrt|abs|theta|delta|phi|pi)\b/i);
    if (fnMatch) {
      inNumber = false;
      exitSuperscriptIfNeeded();
      const kw = fnMatch[1].toLowerCase();
      if (kw === 'pi') {
        tokens.push({ sourceToken: 'greek', dots: [4, 6] });
        tokens.push({ sourceToken: 'π', dots: [...UEB_LETTERS.p] });
      } else if (kw === 'theta') {
        tokens.push({ sourceToken: 'greek', dots: [4, 6] });
        tokens.push({ sourceToken: 'θ', dots: [1, 4, 5, 6] });
      } else if (kw === 'phi') {
        tokens.push({ sourceToken: 'greek', dots: [4, 6] });
        tokens.push({ sourceToken: 'φ', dots: [...UEB_LETTERS.f] });
      } else if (kw === 'delta') {
        tokens.push({ sourceToken: 'greek', dots: [4, 6] });
        tokens.push({ sourceToken: 'Δ', dots: [...UEB_LETTERS.d] });
      } else if (kw === 'sqrt') {
        tokens.push({ sourceToken: '√', dots: [3, 4, 5] });
      } else {
        for (const c of kw) {
          tokens.push({ sourceToken: c, dots: [...UEB_LETTERS[c]] });
        }
      }
      i += fnMatch[0].length;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      if (!inNumber) {
        // Nemeth omits numeric indicator immediately after superscript indicator '^'
        if (!inSuperscript) {
          tokens.push({ sourceToken: '#', dots: [...NUMBER_INDICATOR] });
        }
        inNumber = true;
      }
      tokens.push({ sourceToken: ch, dots: [...NEMETH_DIGITS[ch]] });
      i++;
      continue;
    }

    if (ch === '.' && inNumber && i + 1 < segment.length && /[0-9]/.test(segment[i + 1])) {
      tokens.push({ sourceToken: '.', dots: [4, 6] });
      i++;
      continue;
    }

    inNumber = false;

    if (ch === '^') {
      tokens.push({ sourceToken: '^', dots: [4, 5] });
      inSuperscript = true;
      i++;
      continue;
    }

    if (ch === '_') {
      tokens.push({ sourceToken: '_', dots: [5, 6] });
      i++;
      continue;
    }

    if (ch === '+') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '+', dots: [3, 4, 6] });
      i++;
      continue;
    }

    if (ch === '-' || ch === '−') {
      // Negative sign inside exponent stays in superscript if directly after '^'
      const prev = i > 0 ? segment[i - 1] : '';
      if (prev !== '^' && prev !== '(') {
        exitSuperscriptIfNeeded();
      }
      tokens.push({ sourceToken: '-', dots: [3, 6] });
      i++;
      continue;
    }

    if (ch === '*' || ch === '×') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '*p', dots: [4] });
      tokens.push({ sourceToken: '*', dots: [1, 6] });
      i++;
      continue;
    }

    if (ch === '/') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '/', dots: [3, 4] });
      i++;
      continue;
    }

    if (ch === '=') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '=p', dots: [4, 6] });
      tokens.push({ sourceToken: '=', dots: [1, 3] });
      i++;
      continue;
    }

    if (ch === '(') {
      if (i > 0 && segment[i - 1] !== '^') {
        exitSuperscriptIfNeeded();
      }
      tokens.push({ sourceToken: '(', dots: [1, 2, 3, 5, 6] });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ sourceToken: ')', dots: [2, 3, 4, 5, 6] });
      exitSuperscriptIfNeeded();
      i++;
      continue;
    }

    if (ch === 'π') {
      tokens.push({ sourceToken: 'greek', dots: [4, 6] });
      tokens.push({ sourceToken: 'π', dots: [...UEB_LETTERS.p] });
      i++;
      continue;
    }

    if (ch === '√') {
      tokens.push({ sourceToken: '√', dots: [3, 4, 5] });
      i++;
      continue;
    }

    if (ch === '≤') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '<p', dots: [5] });
      tokens.push({ sourceToken: '<', dots: [1, 3] });
      tokens.push({ sourceToken: '=', dots: [1, 5, 6] });
      i++;
      continue;
    }

    if (ch === '≥') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '>p', dots: [4, 6] });
      tokens.push({ sourceToken: '>', dots: [2] });
      tokens.push({ sourceToken: '=', dots: [1, 5, 6] });
      i++;
      continue;
    }

    if (ch === '<') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '<p', dots: [5] });
      tokens.push({ sourceToken: '<', dots: [1, 3] });
      i++;
      continue;
    }

    if (ch === '>') {
      exitSuperscriptIfNeeded();
      tokens.push({ sourceToken: '>p', dots: [4, 6] });
      tokens.push({ sourceToken: '>', dots: [2] });
      i++;
      continue;
    }

    if (ch === '%') {
      tokens.push({ sourceToken: '%p', dots: [4] });
      tokens.push({ sourceToken: '%', dots: [3, 5, 6] });
      i++;
      continue;
    }

    if (ch === '°') {
      tokens.push({ sourceToken: '°p', dots: [4, 5] });
      tokens.push({ sourceToken: '°', dots: [3, 5, 6] });
      i++;
      continue;
    }

    const lower = ch.toLowerCase();
    if (UEB_LETTERS[lower]) {
      if (ch !== lower) {
        tokens.push({ sourceToken: 'CAP', dots: [...CAP_INDICATOR] });
      }
      tokens.push({ sourceToken: ch, dots: [...UEB_LETTERS[lower]] });
      i++;
      continue;
    }

    if (UEB_PUNCTUATION[ch]) {
      tokens.push({ sourceToken: ch, dots: [...UEB_PUNCTUATION[ch]] });
    }
    i++;
  }

  return { tokens, translit: segment };
}

function encodeChineseSegment(segment: string): { tokens: RawToken[]; translit: string } {
  const tokens: RawToken[] = [];
  const pinyins: string[] = [];
  let i = 0;

  while (i < segment.length) {
    const ch = segment[i];
    if (ch === ' ') {
      tokens.push({ sourceToken: ' ', dots: [] });
      pinyins.push(' ');
      i++;
      continue;
    }

    // Check phrase overrides first
    let matchedPhrase = false;
    for (const [phrase, pys] of ZH_PHRASE_PINYIN) {
      if (segment.startsWith(phrase, i)) {
        for (let k = 0; k < pys.length; k++) {
          const sylTokens = encodePinyinSyllable(pys[k], phrase[k]);
          tokens.push(...sylTokens);
          pinyins.push(pys[k]);
        }
        i += phrase.length;
        matchedPhrase = true;
        break;
      }
    }
    if (matchedPhrase) continue;

    if (/[\u4e00-\u9fff]/.test(ch)) {
      const py = ZH_CHAR_PINYIN[ch];
      if (py) {
        tokens.push(...encodePinyinSyllable(py, ch));
        pinyins.push(py);
      } else {
        // Fallback: preserve unknown CJK character boundary with full cell [1,2,3,4,5,6]
        tokens.push({ sourceToken: ch, dots: [1, 2, 3, 4, 5, 6] });
        pinyins.push(ch);
      }
      i++;
      continue;
    }

    // Embedded non-CJK math / ASCII chunk
    let j = i;
    while (j < segment.length && !/[\u4e00-\u9fff]/.test(segment[j])) {
      j++;
    }
    const sub = segment.slice(i, j);
    if (tokens.length > 0 && tokens[tokens.length - 1].dots.length > 0 && !sub.startsWith(' ')) {
      tokens.push({ sourceToken: ' ', dots: [] });
    }
    const subResult = looksLikeMath(sub) ? encodeNemethSegment(sub) : encodeUebSegment(sub);
    tokens.push(...subResult.tokens);
    pinyins.push(sub.trim());
    i = j;
  }

  return { tokens, translit: pinyins.filter(Boolean).join(' ') };
}

function layoutTokens(
  rawLines: RawToken[][],
  maxLineChars: number,
): { cells: BrailleCell[]; dots: BrailleDot2D[]; unicodeBraille: string; widthMm: number; heightMm: number; lineCount: number } {
  // Word/cell wrap each input line cleanly to stay within maxLineChars
  const wrappedLines: RawToken[][] = [];
  for (const lineTokens of rawLines) {
    if (lineTokens.length === 0) {
      wrappedLines.push([]);
      continue;
    }
    let current: RawToken[] = [];
    for (const tok of lineTokens) {
      if (current.length >= maxLineChars && tok.dots.length > 0) {
        // Try wrapping at last space if reasonable
        let lastSpace = -1;
        for (let k = current.length - 1; k >= Math.floor(maxLineChars * 0.4); k--) {
          if (current[k].dots.length === 0) {
            lastSpace = k;
            break;
          }
        }
        if (lastSpace > 0) {
          wrappedLines.push(current.slice(0, lastSpace));
          current = current.slice(lastSpace + 1);
        } else {
          wrappedLines.push(current);
          current = [];
        }
      }
      if (current.length === 0 && tok.dots.length === 0) {
        continue; // avoid leading spaces on wrapped line
      }
      current.push(tok);
    }
    while (current.length > 0 && current[current.length - 1].dots.length === 0) {
      current.pop();
    }
    wrappedLines.push(current);
  }

  const cells: BrailleCell[] = [];
  const dots: BrailleDot2D[] = [];
  const unicodeLines: string[] = [];

  const r = MARBURG_MEDIUM.dotRadiusMm;
  let maxDotRight = 0;
  let maxDotBottom = 0;
  let cellIdx = 0;

  for (let lineIdx = 0; lineIdx < wrappedLines.length; lineIdx++) {
    const lineTokens = wrappedLines[lineIdx];
    const lineUnicode: string[] = [];
    const baseDotY = r + lineIdx * MARBURG_MEDIUM.lineSpacingMm;

    for (let colIdx = 0; colIdx < lineTokens.length; colIdx++) {
      const tok = lineTokens[colIdx];
      const baseDotX = r + colIdx * MARBURG_MEDIUM.cellSpacingMm;
      const sortedDots = [...tok.dots].sort((a, b) => a - b);
      const mask = dotsToMask(sortedDots);
      const unicode = maskToUnicode(mask);
      lineUnicode.push(unicode);

      cells.push({
        index: cellIdx,
        line: lineIdx,
        col: colIdx,
        sourceToken: tok.sourceToken,
        dots: sortedDots,
        mask,
        unicode,
        xMm: baseDotX,
        yMm: baseDotY,
      });

      for (const dotNumber of sortedDots) {
        const colOffset = dotNumber <= 3 ? 0 : MARBURG_MEDIUM.dotSpacingMm;
        const rowOffset = ((dotNumber - 1) % 3) * MARBURG_MEDIUM.dotSpacingMm;
        const dx = baseDotX + colOffset;
        const dy = baseDotY + rowOffset;
        dots.push({
          xMm: dx,
          yMm: dy,
          cellIndex: cellIdx,
          dotNumber,
          line: lineIdx,
          diameterMm: MARBURG_MEDIUM.dotDiameterMm,
          heightMm: MARBURG_MEDIUM.dotHeightMm,
        });
        if (dx + r > maxDotRight) maxDotRight = dx + r;
        if (dy + r > maxDotBottom) maxDotBottom = dy + r;
      }

      cellIdx++;
    }

    unicodeLines.push(lineUnicode.join(''));
  }

  // Ensure bounding width accounts for cell columns even if final cell is sparse
  const maxCols = wrappedLines.reduce((acc, l) => Math.max(acc, l.length), 0);
  const nominalWidth =
    maxCols > 0 ? (maxCols - 1) * MARBURG_MEDIUM.cellSpacingMm + MARBURG_MEDIUM.dotSpacingMm + MARBURG_MEDIUM.dotDiameterMm : 0;
  const nominalHeight =
    wrappedLines.length > 0
      ? (wrappedLines.length - 1) * MARBURG_MEDIUM.lineSpacingMm + 2 * MARBURG_MEDIUM.dotSpacingMm + MARBURG_MEDIUM.dotDiameterMm
      : 0;

  return {
    cells,
    dots,
    unicodeBraille: unicodeLines.join('\n'),
    widthMm: Math.max(maxDotRight, nominalWidth),
    heightMm: Math.max(maxDotBottom, nominalHeight),
    lineCount: wrappedLines.length,
  };
}

/**
 * Encodes English UEB, Nemeth mathematics, or Chinese STEM titles
 * into Marburg Medium (2.5 / 6.0 / 10.0 mm) 2D tactile dot arrays.
 */
export function encodeBraille(
  text: string,
  options?: { system?: BrailleSystem; maxLineChars?: number },
): BrailleEncodingResult {
  const cleaned = text.trim();
  const requestedSystem = options?.system ?? 'auto';
  const maxLineChars = Math.max(6, options?.maxLineChars ?? 22);

  let systemUsed: Exclude<BrailleSystem, 'auto'>;
  if (requestedSystem !== 'auto') {
    systemUsed = requestedSystem;
  } else if (hasCjk(cleaned)) {
    systemUsed = 'zh_braille';
  } else if (looksLikeMath(cleaned)) {
    systemUsed = 'nemeth';
  } else {
    systemUsed = 'ueb';
  }

  const lines = cleaned.length > 0 ? cleaned.split(/\r?\n/) : [''];
  const rawTokenLines: RawToken[][] = [];
  const translitLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      rawTokenLines.push([]);
      continue;
    }
    const res =
      systemUsed === 'zh_braille'
        ? encodeChineseSegment(trimmed)
        : systemUsed === 'nemeth'
          ? encodeNemethSegment(trimmed)
          : encodeUebSegment(trimmed);
    rawTokenLines.push(res.tokens);
    translitLines.push(res.translit);
  }

  const laidOut = layoutTokens(rawTokenLines, maxLineChars);

  return {
    input: text,
    systemUsed,
    transliteration: translitLines.join(' / '),
    unicodeBraille: laidOut.unicodeBraille,
    cells: laidOut.cells,
    dots: laidOut.dots,
    widthMm: laidOut.widthMm,
    heightMm: laidOut.heightMm,
    lineCount: laidOut.lineCount,
    cellCount: laidOut.cells.length,
  };
}

/**
 * Verifies that an encoded Braille layout obeys Marburg Medium spacing tolerances.
 */
export function validateMarburgSpacing(encoded: BrailleEncodingResult): {
  compliant: boolean;
  minDotPitchMm: number;
  minCellPitchMm: number;
  minLinePitchMm: number;
} {
  let minDotPitchMm = Infinity;
  let minCellPitchMm = Infinity;
  let minLinePitchMm = Infinity;

  const { cells, dots } = encoded;
  for (let i = 0; i < dots.length; i++) {
    for (let j = i + 1; j < dots.length; j++) {
      const dist = Math.hypot(dots[i].xMm - dots[j].xMm, dots[i].yMm - dots[j].yMm);
      if (dist < minDotPitchMm) minDotPitchMm = dist;
    }
  }

  for (let i = 1; i < cells.length; i++) {
    const prev = cells[i - 1];
    const curr = cells[i];
    if (curr.line === prev.line) {
      const dx = curr.xMm - prev.xMm;
      if (dx < minCellPitchMm) minCellPitchMm = dx;
    } else {
      const dy = curr.yMm - prev.yMm;
      if (dy < minLinePitchMm) minLinePitchMm = dy;
    }
  }

  const eps = 1e-4;
  const dotOk = dots.length < 2 || minDotPitchMm + eps >= MARBURG_MEDIUM.dotSpacingMm;
  const cellOk =
    !Number.isFinite(minCellPitchMm) || minCellPitchMm + eps >= MARBURG_MEDIUM.cellSpacingMm;
  const lineOk =
    !Number.isFinite(minLinePitchMm) || minLinePitchMm + eps >= MARBURG_MEDIUM.lineSpacingMm;

  const sizesOk = dots.every(
    (d) =>
      Math.abs(d.diameterMm - MARBURG_MEDIUM.dotDiameterMm) < eps &&
      Math.abs(d.heightMm - MARBURG_MEDIUM.dotHeightMm) < eps,
  );

  return {
    compliant: dotOk && cellOk && lineOk && sizesOk,
    minDotPitchMm: Number.isFinite(minDotPitchMm) ? minDotPitchMm : MARBURG_MEDIUM.dotSpacingMm,
    minCellPitchMm: Number.isFinite(minCellPitchMm) ? minCellPitchMm : MARBURG_MEDIUM.cellSpacingMm,
    minLinePitchMm: Number.isFinite(minLinePitchMm) ? minLinePitchMm : MARBURG_MEDIUM.lineSpacingMm,
  };
}
