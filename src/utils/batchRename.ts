import { FILE_TYPE } from '@/constants';

export type RenameApplyTo = 'filename' | 'extension' | 'both';
export type RenameTextFormat = 'none' | 'lower' | 'upper' | 'title' | 'sentence';

export interface BatchRenameOptions {
  search: string;
  replace: string;
  useRegex: boolean;
  caseSensitive: boolean;
  matchAll: boolean;
  applyTo: RenameApplyTo;
  textFormat: RenameTextFormat;
  enumerateStart: number;
  enumerateStep: number;
  enumeratePadding: number;
  randomSeed?: number;
}

export interface BatchRenameFileLike {
  id: string;
  name: string;
  type: number;
  parentId?: string | null;
  createTime?: string | number | Date;
}

export interface BatchRenamePreviewItem<T extends BatchRenameFileLike = BatchRenameFileLike> {
  file: T;
  checked: boolean;
  originalName: string;
  newName: string;
  changed: boolean;
  error: string | null;
}

export interface PlaceholderHelpItem {
  token: string;
  description: string;
}

export interface PlaceholderHelpGroup {
  title: string;
  items: PlaceholderHelpItem[];
}

export const REPLACE_PLACEHOLDER_GROUPS: PlaceholderHelpGroup[] = [
  {
    title: '替换使用文件创建日期和时间',
    items: [
      { token: '$YYYY', description: '由四位数字表示的年份。' },
      { token: '$YY', description: '仅由最后两位数字表示的年份。对于单位数年份，添加了前导零。' },
      { token: '$Y', description: '仅由最后一位数字表示的年份。' },
      { token: '$MMMM', description: '月份名称。' },
      { token: '$MMM', description: '月份缩写名称。' },
      { token: '$MM', description: '月作为数字，前导零表示单位月。' },
      { token: '$M', description: '单位数月份没有前导零的月份作为数字。' },
      { token: '$DDDD', description: '星期几的名称。' },
      { token: '$DDD', description: '星期几的缩写名称。' },
      { token: '$DD', description: '一个月中的某一天，以数字表示，前导零表示一位数的天数。' },
      { token: '$D', description: '一个月中的某一天为数字，在一位数的天数中不带前导零。' },
      { token: '$HH', description: '采用前导零的 12 小时制小时 (01-12)。' },
      { token: '$H', description: '12 小时格式的小时数 (1-12) 没有前导零。' },
      { token: '$TT', description: '大写的上午/下午标记 (AM 或 PM)。' },
      { token: '$tt', description: '小写的上午/下午标记 (am 或 pm)。' },
      { token: '$hh', description: '采用前导零的 24 小时制小时 (00-23)。' },
      { token: '$h', description: '24 小时格式的小时数 (0-23) 没有前导零。' },
      { token: '$mm', description: '带前导零的分钟数 (00-59)。' },
      { token: '$m', description: '一位数分钟数不带前导零的分钟数 (0-59)。' },
      { token: '$ss', description: '带前导零的秒数 (00-59)。' },
      { token: '$s', description: '在一位数秒内不带前导零的秒数 (0-59)。' },
      { token: '$fff', description: '用完整三位数表示的毫秒数 (000-999)。' },
      { token: '$ff', description: '仅由前两位数字表示的毫秒数 (00-99)。' },
      { token: '$f', description: '仅由第一个数字表示的毫秒数 (0-9)。' },
    ],
  },
  {
    title: '使用高级计数器语法替换',
    items: [
      { token: '${}', description: '一个简单的计数器，可在替换字符串中的任意位置使用。' },
      { token: '${start=10}', description: '具有自定义起始值的计数器。' },
      { token: '${increment=5}', description: '具有自定义增量值的计数器。' },
      { token: '${padding=8}', description: '具有自定义数量的前导填充零的计数器。' },
      {
        token: '${increment=3,padding=4,start=900}',
        description: '显示多个自定义属性的计数器。',
      },
    ],
  },
  {
    title: '使用随机值替换',
    items: [
      {
        token: '${rstringalnum=9}',
        description: '包含大写字母、小写字母和 0-9 位、自定义长度的随机字符串。',
      },
      {
        token: '${rstringalpha=13}',
        description: '包含大写字母和小写字母的随机字符串，自定义长度。',
      },
      {
        token: '${rstringdigit=36}',
        description: '包含数字 0-9 且具有自定义长度的随机字符串。',
      },
      {
        token: '${ruuidv4}',
        description: '随机生成的 UUID v4 标识符。',
      },
    ],
  },
  {
    title: '文件名与正则捕获组',
    items: [
      { token: '$1', description: '正则表达式第 1 个捕获组匹配到的内容（需启用正则）。' },
      { token: '${name}', description: '原文件名（不含扩展名）。' },
      { token: '${ext}', description: '原文件扩展名（不含点号）。' },
    ],
  },
];

export const SEARCH_REGEX_HELP_ITEMS: PlaceholderHelpItem[] = [
  { token: '(.*)', description: '匹配全部字符并捕获为 $1。' },
  { token: '^', description: '匹配开头位置。' },
  { token: '$', description: '匹配结尾位置。' },
  { token: '\\d+', description: '匹配连续数字。' },
  { token: '(\\d+)', description: '捕获连续数字为 $1。' },
  { token: '\\s+', description: '匹配连续空白字符。' },
  { token: '[a-zA-Z]+', description: '匹配连续英文字母。' },
];

export const DEFAULT_BATCH_RENAME_OPTIONS: BatchRenameOptions = {
  search: '',
  replace: '',
  useRegex: false,
  caseSensitive: false,
  matchAll: true,
  applyTo: 'filename',
  textFormat: 'none',
  enumerateStart: 1,
  enumerateStep: 1,
  enumeratePadding: 3,
  randomSeed: 1,
};

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]/;
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'bmp', 'gif', 'webp']);
const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const ALNUM_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const ALPHA_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const DIGIT_CHARS = '0123456789';

const DATE_TOKEN_REGEX =
  /\$(YYYY|MMMM|DDDD|MMM|DDD|fff|YY|MM|DD|HH|TT|tt|hh|mm|ss|ff|Y|M|D|H|h|m|s|f)(?![A-Za-z])/g;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function splitFilename(name: string, isFolder: boolean): { stem: string; ext: string } {
  if (isFolder) {
    return { stem: name, ext: '' };
  }
  const dot = name.lastIndexOf('.');
  if (dot < 0) {
    return { stem: name, ext: '' };
  }
  return {
    stem: name.slice(0, dot),
    ext: name.slice(dot + 1),
  };
}

function applyTextFormat(text: string, format: RenameTextFormat): string {
  switch (format) {
    case 'lower':
      return text.toLowerCase();
    case 'upper':
      return text.toUpperCase();
    case 'title':
      return text.toLowerCase().replace(/(?:^|[\s._-])([a-z])/g, (m) => m.toUpperCase());
    case 'sentence':
      return text.toLowerCase().replace(/^(\s*)([a-z])/, (_, ws, ch) => ws + ch.toUpperCase());
    case 'none':
    default:
      return text;
  }
}

/** Deterministic PRNG (Mulberry32) so random placeholders stay stable while editing. */
function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seedStr: string): () => number {
  let a = hashString(seedStr) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateRandomString(charset: string, length: number, rng: () => number): string {
  const safeLen = Math.max(1, Math.min(64, Math.trunc(length)));
  let out = '';
  for (let i = 0; i < safeLen; i++) {
    out += charset[Math.floor(rng() * charset.length)];
  }
  return out;
}

function generateUuidV4(rng: () => number): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      out += '-';
    } else if (i === 14) {
      out += '4';
    } else if (i === 19) {
      out += hex[(Math.floor(rng() * 16) & 0x3) | 0x8];
    } else {
      out += hex[Math.floor(rng() * 16)];
    }
  }
  return out;
}

export function resolveFileCreatedDate(file: BatchRenameFileLike, fallbackDate: Date): Date {
  if (file.createTime !== undefined && file.createTime !== null) {
    const d = file.createTime instanceof Date ? file.createTime : new Date(file.createTime);
    if (!Number.isNaN(d.getTime())) {
      return d;
    }
  }
  if (OBJECT_ID_REGEX.test(file.id)) {
    const seconds = parseInt(file.id.slice(0, 8), 16);
    if (Number.isFinite(seconds)) {
      return new Date(seconds * 1000);
    }
  }
  return fallbackDate;
}

function formatDateToken(token: string, date: Date): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours24 = date.getHours();
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  const millis = date.getMilliseconds();
  const isPm = hours24 >= 12;

  switch (token) {
    case 'YYYY':
      return String(year).padStart(4, '0');
    case 'YY':
      return String(year % 100).padStart(2, '0');
    case 'Y':
      return String(year % 10);
    case 'MMMM':
      return new Intl.DateTimeFormat(undefined, { month: 'long' }).format(date);
    case 'MMM':
      return new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date);
    case 'MM':
      return String(month).padStart(2, '0');
    case 'M':
      return String(month);
    case 'DDDD':
      return new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(date);
    case 'DDD':
      return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date);
    case 'DD':
      return String(day).padStart(2, '0');
    case 'D':
      return String(day);
    case 'HH':
      return String(hours12).padStart(2, '0');
    case 'H':
      return String(hours12);
    case 'TT':
      return isPm ? 'PM' : 'AM';
    case 'tt':
      return isPm ? 'pm' : 'am';
    case 'hh':
      return String(hours24).padStart(2, '0');
    case 'h':
      return String(hours24);
    case 'mm':
      return String(minutes).padStart(2, '0');
    case 'm':
      return String(minutes);
    case 'ss':
      return String(seconds).padStart(2, '0');
    case 's':
      return String(seconds);
    case 'fff':
      return String(millis).padStart(3, '0');
    case 'ff':
      return String(millis).padStart(3, '0').slice(0, 2);
    case 'f':
      return String(millis).padStart(3, '0').slice(0, 1);
    default:
      return `$${token}`;
  }
}

function formatCounter(
  orderIndex: number,
  defaultStart: number,
  defaultStep: number,
  defaultPadding: number,
  rawArgs?: string,
): string {
  let start = defaultStart;
  let step = defaultStep;
  let padding = defaultPadding;

  if (rawArgs) {
    // When explicit PowerToys counter parameters are provided (e.g. ${padding=2,start=2}),
    // default unspecified parameters to PowerToys defaults (start=0, increment=1, padding=0).
    start = 0;
    step = 1;
    padding = 0;
    const pairs = rawArgs.split(/[;,]/);
    for (const pair of pairs) {
      const [k, v] = pair.split('=').map((s) => s.trim().toLowerCase());
      const parsed = Number(v);
      if (!Number.isFinite(parsed)) continue;
      if (k === 'start') start = Math.trunc(parsed);
      else if (k === 'increment' || k === 'step') step = Math.trunc(parsed);
      else if (k === 'padding' || k === 'pad') {
        padding = Math.max(0, Math.min(12, Math.trunc(parsed)));
      }
    }
  }

  const value = start + orderIndex * step;
  const sign = value < 0 ? '-' : '';
  const digits = String(Math.abs(value));
  const padded = padding > 0 ? digits.padStart(padding, '0') : digits;
  return sign + padded;
}

export function hasRandomPlaceholder(template: string): boolean {
  return /\$\{\s*(rstringalnum|rstringalpha|rstringdigit)\s*=\s*\d+\s*\}|\$\{\s*ruuidv4\s*\}/i.test(
    template,
  );
}

function expandPlaceholders(
  template: string,
  file: BatchRenameFileLike,
  stem: string,
  ext: string,
  orderIndex: number,
  options: BatchRenameOptions,
  fallbackDate: Date,
): string {
  const createdDate = resolveFileCreatedDate(file, fallbackDate);
  const seedBase = `${options.randomSeed ?? 1}:${file.id}`;
  let randomOccurrence = 0;

  // 1. Expand ${...} tokens (counters, random values, name/ext)
  let out = template.replace(/\$\{([^}]*)\}/g, (_, expr: string) => {
    const trimmed = expr.trim();
    const lower = trimmed.toLowerCase();

    if (lower === 'name' || lower === 'stem') {
      return stem;
    }
    if (lower === 'ext') {
      return ext;
    }
    if (lower === '' || lower === 'index' || lower === 'i') {
      return formatCounter(
        orderIndex,
        options.enumerateStart,
        options.enumerateStep,
        options.enumeratePadding,
      );
    }
    if (lower === 'ruuidv4') {
      const rng = createPrng(`${seedBase}:uuid:${randomOccurrence++}`);
      return generateUuidV4(rng);
    }

    const randomMatch = lower.match(/^(rstringalnum|rstringalpha|rstringdigit)\s*=\s*(\d+)$/);
    if (randomMatch) {
      const kind = randomMatch[1];
      const len = Number(randomMatch[2]);
      const rng = createPrng(`${seedBase}:${kind}:${len}:${randomOccurrence++}`);
      const charset =
        kind === 'rstringalnum'
          ? ALNUM_CHARS
          : kind === 'rstringalpha'
            ? ALPHA_CHARS
            : DIGIT_CHARS;
      return generateRandomString(charset, len, rng);
    }

    if (lower.includes('=')) {
      return formatCounter(
        orderIndex,
        options.enumerateStart,
        options.enumerateStep,
        options.enumeratePadding,
        trimmed,
      );
    }

    return `\${${expr}}`;
  });

  // 2. Expand PowerToys date/time tokens ($YYYY, $MM, $hh, ...)
  out = out.replace(DATE_TOKEN_REGEX, (_, token: string) =>
    formatDateToken(token, createdDate),
  );

  return out;
}

export function validateFilenameForType(name: string, fileType: number): string | null {
  const noSpaces = name.replace(/ /g, '');
  if (noSpaces.length === 0) {
    return '文件名不能为空';
  }
  if (Array.from(name).length > 127) {
    return '文件名长度不能超过 127 个字符';
  }
  if (noSpaces === '.' || noSpaces === '..') {
    return '文件名不能是 . 或 ..';
  }
  if (noSpaces.endsWith('.')) {
    return '文件名不能以 . 结尾';
  }
  if (INVALID_FILENAME_CHARS.test(name)) {
    return '文件名不能包含 \\ / : * ? " < > |';
  }

  const isFolder = fileType === FILE_TYPE.FOLDER;
  const { stem, ext } = splitFilename(name, isFolder);
  if (stem.replace(/ /g, '').length === 0) {
    return '文件名前缀不能为空';
  }

  if (fileType === FILE_TYPE.IMAGE && !IMAGE_EXTENSIONS.has(ext.toLowerCase())) {
    return '后缀名必须为图片格式 (jpg/jpeg/png/bmp/gif/webp)';
  }
  if (fileType === FILE_TYPE.TEXT && ext.toLowerCase() !== 'txt') {
    return '文本文件后缀名必须为 txt';
  }

  return null;
}

export function compileSearchRegex(
  options: Pick<BatchRenameOptions, 'search' | 'useRegex' | 'caseSensitive' | 'matchAll'>,
): { regex: RegExp | null; regexError: string | null } {
  if (!options.search) {
    return { regex: null, regexError: null };
  }
  const flags = (options.caseSensitive ? '' : 'i') + (options.matchAll ? 'g' : '');
  const pattern = options.useRegex ? options.search : escapeRegExp(options.search);
  try {
    return { regex: new RegExp(pattern, flags), regexError: null };
  } catch (err) {
    return {
      regex: null,
      regexError: err instanceof Error ? err.message : '正则表达式语法错误',
    };
  }
}

function applyRegexReplacement(
  segment: string,
  regex: RegExp,
  replacement: string,
  useRegex: boolean,
): string {
  if (!regex.global) {
    return useRegex
      ? segment.replace(regex, replacement)
      : segment.replace(regex, () => replacement);
  }

  // Clone regex so lastIndex never leaks across calls.
  const re = new RegExp(regex.source, regex.flags);
  let result = '';
  let lastCopyIndex = 0;
  let lastNonEmptyEnd = -1;
  let match: RegExpExecArray | null;

  while ((match = re.exec(segment)) !== null) {
    const start = match.index;
    const matchedText = match[0];

    // Skip zero-width match immediately following a non-empty match (e.g. `.*` at end-of-string),
    // preventing duplicate replacement like `IMG_003` -> `1010`.
    if (matchedText.length === 0 && start === lastNonEmptyEnd) {
      if (re.lastIndex >= segment.length) {
        break;
      }
      re.lastIndex++;
      continue;
    }

    result += segment.slice(lastCopyIndex, start);
    if (useRegex) {
      const singleRe = new RegExp(regex.source, regex.flags.replace('g', ''));
      result += matchedText.replace(singleRe, replacement);
    } else {
      result += replacement;
    }

    lastCopyIndex = start + matchedText.length;
    if (matchedText.length > 0) {
      lastNonEmptyEnd = lastCopyIndex;
    } else {
      if (re.lastIndex >= segment.length) {
        break;
      }
      re.lastIndex++;
    }
  }

  result += segment.slice(lastCopyIndex);
  return result;
}

export function computeBatchRenamePreviews<T extends BatchRenameFileLike>(
  files: T[],
  checkedIds: Set<string>,
  options: BatchRenameOptions,
  manualOverrides?: Map<string, string>,
  fallbackDate: Date = new Date(),
): { items: BatchRenamePreviewItem<T>[]; regexError: string | null } {
  const { regex, regexError } = compileSearchRegex(options);

  let activeOrder = 0;
  const items: BatchRenamePreviewItem<T>[] = files.map((file) => {
    const checked = checkedIds.has(file.id);
    const originalName = file.name;

    if (!checked) {
      return {
        file,
        checked: false,
        originalName,
        newName: originalName,
        changed: false,
        error: null,
      };
    }

    const override = manualOverrides?.get(file.id);
    if (override !== undefined) {
      const error = validateFilenameForType(override, file.type);
      return {
        file,
        checked: true,
        originalName,
        newName: override,
        changed: override !== originalName,
        error,
      };
    }

    const orderIndex = activeOrder++;
    const isFolder = file.type === FILE_TYPE.FOLDER;
    const { stem, ext } = splitFilename(originalName, isFolder);
    const expandedReplace = expandPlaceholders(
      options.replace,
      file,
      stem,
      ext,
      orderIndex,
      options,
      fallbackDate,
    );

    const transformSegment = (segment: string): string => {
      let next = segment;
      if (regex) {
        next = applyRegexReplacement(
          next,
          regex,
          expandedReplace,
          options.useRegex,
        );
      }
      return applyTextFormat(next, options.textFormat);
    };

    let newName = originalName;
    if (isFolder) {
      if (options.applyTo !== 'extension') {
        newName = transformSegment(stem);
      }
    } else if (options.applyTo === 'filename') {
      const nextStem = transformSegment(stem);
      newName = ext ? `${nextStem}.${ext}` : nextStem;
    } else if (options.applyTo === 'extension') {
      const nextExt = transformSegment(ext);
      newName = nextExt ? `${stem}.${nextExt}` : stem;
    } else {
      newName = transformSegment(originalName);
    }

    const error = validateFilenameForType(newName, file.type);
    return {
      file,
      checked: true,
      originalName,
      newName,
      changed: newName !== originalName,
      error,
    };
  });

  // Detect case-insensitive duplicates within each parent folder.
  const countsByParent = new Map<string, Map<string, number>>();
  for (const item of items) {
    const parentKey = item.file.parentId ?? '';
    const lowerName = item.newName.toLowerCase();
    let folderMap = countsByParent.get(parentKey);
    if (!folderMap) {
      folderMap = new Map<string, number>();
      countsByParent.set(parentKey, folderMap);
    }
    folderMap.set(lowerName, (folderMap.get(lowerName) ?? 0) + 1);
  }

  for (const item of items) {
    if (!item.checked || item.error) continue;
    const parentKey = item.file.parentId ?? '';
    const count = countsByParent.get(parentKey)?.get(item.newName.toLowerCase()) ?? 0;
    if (count > 1) {
      item.error = '同目录下存在重名文件';
    }
  }

  return { items, regexError };
}
