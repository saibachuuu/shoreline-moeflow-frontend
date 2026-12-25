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
}

export interface BatchRenameFileLike {
  id: string;
  name: string;
  type: number;
  parentId?: string | null;
}

export interface BatchRenamePreviewItem<T extends BatchRenameFileLike = BatchRenameFileLike> {
  file: T;
  checked: boolean;
  originalName: string;
  newName: string;
  changed: boolean;
  error: string | null;
}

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
};

const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]/;
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'bmp', 'gif', 'webp']);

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
    const pairs = rawArgs.split(/[;,]/);
    for (const pair of pairs) {
      const [k, v] = pair.split('=').map((s) => s.trim().toLowerCase());
      const parsed = Number(v);
      if (!Number.isFinite(parsed)) continue;
      if (k === 'start') start = Math.trunc(parsed);
      else if (k === 'increment' || k === 'step') step = Math.trunc(parsed);
      else if (k === 'padding' || k === 'pad') padding = Math.max(0, Math.min(12, Math.trunc(parsed)));
    }
  }

  const value = start + orderIndex * step;
  const sign = value < 0 ? '-' : '';
  const digits = String(Math.abs(value));
  const padded = padding > 0 ? digits.padStart(padding, '0') : digits;
  return sign + padded;
}

function expandVariables(
  template: string,
  stem: string,
  ext: string,
  orderIndex: number,
  options: BatchRenameOptions,
): string {
  return template.replace(/\$\{([^}]*)\}/g, (_, expr: string) => {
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

export function computeBatchRenamePreviews<T extends BatchRenameFileLike>(
  files: T[],
  checkedIds: Set<string>,
  options: BatchRenameOptions,
  manualOverrides?: Map<string, string>,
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
    const expandedReplace = expandVariables(options.replace, stem, ext, orderIndex, options);

    const transformSegment = (segment: string): string => {
      let next = segment;
      if (regex) {
        next = options.useRegex
          ? next.replace(regex, expandedReplace)
          : next.replace(regex, () => expandedReplace);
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
