import { FILE_TYPE } from '@/constants';
import {
  computeBatchRenamePreviews,
  DEFAULT_BATCH_RENAME_OPTIONS,
} from './batchRename';

describe('batchRename', () => {
  const sampleFiles = [
    {
      id: '1',
      name: 'page_01.jpg',
      type: FILE_TYPE.IMAGE,
      parentId: null,
      createTime: new Date(2026, 11, 5, 14, 7, 9, 45),
    },
    {
      id: '2',
      name: 'page_02.jpg',
      type: FILE_TYPE.IMAGE,
      parentId: null,
      createTime: new Date(2026, 11, 5, 14, 7, 9, 45),
    },
    {
      id: '3',
      name: 'note.txt',
      type: FILE_TYPE.TEXT,
      parentId: null,
      createTime: new Date(2026, 11, 5, 14, 7, 9, 45),
    },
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

  it('supports regex capture groups and PowerToys advanced counter syntax', () => {
    const checked = new Set(['1', '2']);
    const { items, regexError } = computeBatchRenamePreviews(
      sampleFiles,
      checked,
      {
        ...DEFAULT_BATCH_RENAME_OPTIONS,
        search: '(.*)',
        replace: '$1_${padding=2,start=2}',
        useRegex: true,
        matchAll: false,
      },
    );

    expect(regexError).toBeNull();
    expect(items[0].newName).toBe('page_01_02.jpg');
    expect(items[1].newName).toBe('page_02_03.jpg');
  });

  it('does not duplicate replacement when using .* with matchAll enabled', () => {
    const checked = new Set(['1', '2']);
    const { items } = computeBatchRenamePreviews(sampleFiles, checked, {
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      search: '.*',
      replace: '${start=10}',
      useRegex: true,
      matchAll: true,
    });

    expect(items[0].newName).toBe('10.jpg');
    expect(items[1].newName).toBe('11.jpg');
  });

  it('supports file creation date/time placeholders', () => {
    const checked = new Set(['1']);
    const { items } = computeBatchRenamePreviews(sampleFiles, checked, {
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      search: '.*',
      replace: '$YYYY$YY$Y_$MM-$M_$DD-$D_$HH-$H-$TT-$tt_$hh-$h_$mm-$m_$ss-$s_$fff-$ff-$f',
      useRegex: true,
      matchAll: false,
    });

    expect(items[0].newName).toBe(
      '2026266_12-12_05-5_02-2-PM-pm_14-14_07-7_09-9_045-04-0.jpg',
    );
  });

  it('supports random placeholders deterministically per seed', () => {
    const checked = new Set(['1', '2']);
    const { items } = computeBatchRenamePreviews(sampleFiles, checked, {
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      search: '.*',
      replace: '${rstringalnum=6}_${rstringalpha=4}_${rstringdigit=5}',
      useRegex: true,
      matchAll: false,
      randomSeed: 42,
    });

    expect(items[0].newName).toMatch(/^[A-Za-z0-9]{6}_[A-Za-z]{4}_\d{5}\.jpg$/);
    expect(items[1].newName).toMatch(/^[A-Za-z0-9]{6}_[A-Za-z]{4}_\d{5}\.jpg$/);
    expect(items[0].newName).not.toBe(items[1].newName);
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
