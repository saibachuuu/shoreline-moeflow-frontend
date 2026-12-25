import { FILE_TYPE } from '@/constants';
import {
  computeBatchRenamePreviews,
  DEFAULT_BATCH_RENAME_OPTIONS,
} from './batchRename';

describe('batchRename', () => {
  const sampleFiles = [
    { id: '1', name: 'page_01.jpg', type: FILE_TYPE.IMAGE, parentId: null },
    { id: '2', name: 'page_02.jpg', type: FILE_TYPE.IMAGE, parentId: null },
    { id: '3', name: 'note.txt', type: FILE_TYPE.TEXT, parentId: null },
  ];

  it('replaces plain text in filename only while preserving extension', () => {
    const checked = new Set(['1', '2']);
    const { items, regexError } = computeBatchRenamePreviews(
      sampleFiles,
      checked,
      {
        ...DEFAULT_BATCH_RENAME_OPTIONS,
        search: 'page',
        replace: 'ch01',
        applyTo: 'filename',
      },
    );

    expect(regexError).toBeNull();
    expect(items[0].newName).toBe('ch01_01.jpg');
    expect(items[1].newName).toBe('ch01_02.jpg');
    expect(items[2].newName).toBe('note.txt');
    expect(items[2].changed).toBe(false);
  });

  it('supports regex capture groups and padded enumeration', () => {
    const checked = new Set(['1', '2']);
    const { items, regexError } = computeBatchRenamePreviews(
      sampleFiles,
      checked,
      {
        ...DEFAULT_BATCH_RENAME_OPTIONS,
        search: '^page_(\\d+)$',
        replace: 'p_${index}_$1',
        useRegex: true,
        enumerateStart: 10,
        enumerateStep: 2,
        enumeratePadding: 3,
      },
    );

    expect(regexError).toBeNull();
    expect(items[0].newName).toBe('p_010_01.jpg');
    expect(items[1].newName).toBe('p_012_02.jpg');
  });

  it('detects case-insensitive duplicate names and invalid extension changes', () => {
    const checked = new Set(['1', '2', '3']);
    const { items } = computeBatchRenamePreviews(sampleFiles, checked, {
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      search: '.*',
      replace: 'same',
      useRegex: true,
      applyTo: 'filename',
    });

    expect(items[0].error).toBe('同目录下存在重名文件');
    expect(items[1].error).toBe('同目录下存在重名文件');
    expect(items[2].error).toBeNull();
  });

  it('allows swapping two filenames without false duplicate error', () => {
    const checked = new Set(['1', '2']);
    const overrides = new Map([
      ['1', 'page_02.jpg'],
      ['2', 'page_01.jpg'],
    ]);
    const { items } = computeBatchRenamePreviews(
      sampleFiles,
      checked,
      DEFAULT_BATCH_RENAME_OPTIONS,
      overrides,
    );

    expect(items[0].error).toBeNull();
    expect(items[1].error).toBeNull();
    expect(items[0].newName).toBe('page_02.jpg');
    expect(items[1].newName).toBe('page_01.jpg');
  });
});
