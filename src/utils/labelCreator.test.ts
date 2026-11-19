import { APIUser } from '@/apis/user';
import { Source } from '@/interfaces';
import { getLabelCreatorDisplay } from './labelCreator';

const makeUser = (overrides: Partial<APIUser> = {}): APIUser => ({
  id: 'user-1',
  name: 'Alice',
  signature: '',
  avatar: 'https://example.com/a.png',
  hasAvatar: true,
  admin: false,
  locale: { id: 'zh', name: 'zh', intro: '' },
  ...overrides,
});

/** 构造最小可用 Source（只含 getLabelCreatorDisplay / checkTranslationState 关心的字段） */
const makeSource = (overrides: Partial<Source> = {}): Source =>
  ({
    id: 's1',
    x: 0,
    y: 0,
    content: '',
    positionType: 0,
    translations: [],
    hasOtherLanguageTranslation: false,
    tips: [],
    isTemp: false,
    focus: false,
    selecting: false,
    labelStatus: 'pending',
    proodreadContentStatuses: {},
    ...overrides,
  }) as Source;

describe('getLabelCreatorDisplay 四态', () => {
  test('临时标签 creating/saving 显示保存中', () => {
    expect(
      getLabelCreatorDisplay(
        makeSource({ isTemp: true, labelStatus: 'creating' }),
      ),
    ).toEqual({ type: 'creating' });
    expect(
      getLabelCreatorDisplay(
        makeSource({ isTemp: true, labelStatus: 'saving' }),
      ),
    ).toEqual({ type: 'creating' });
  });

  test('isTemp 但非保存中状态不按 creating 处理', () => {
    expect(
      getLabelCreatorDisplay(
        makeSource({
          isTemp: true,
          labelStatus: 'pending',
          creatorId: 'user-1',
          creator: makeUser(),
        }),
      ),
    ).toEqual({
      type: 'creator',
      id: 'user-1',
      name: 'Alice',
      avatar: 'https://example.com/a.png',
    });
  });

  test('有 creator 显示公开信息', () => {
    expect(
      getLabelCreatorDisplay(
        makeSource({ creatorId: 'user-1', creator: makeUser() }),
      ),
    ).toEqual({
      type: 'creator',
      id: 'user-1',
      name: 'Alice',
      avatar: 'https://example.com/a.png',
    });
  });

  test('name 缺失时回退 defaultDisplayName，再回退 id', () => {
    expect(
      getLabelCreatorDisplay({
        creatorId: 'user-1',
        creator: makeUser({ name: '', defaultDisplayName: '署名' }),
      }),
    ).toEqual({
      type: 'creator',
      id: 'user-1',
      name: '署名',
      avatar: 'https://example.com/a.png',
    });
    expect(
      getLabelCreatorDisplay({
        creatorId: 'user-1',
        creator: makeUser({ name: '', defaultDisplayName: '' }),
      }),
    ).toEqual({
      type: 'creator',
      id: 'user-1',
      name: 'user-1',
      avatar: 'https://example.com/a.png',
    });
  });

  test('hasAvatar 为 false 时不给头像，avatar 缺失也不给', () => {
    const noAvatar = getLabelCreatorDisplay({
      creatorId: 'user-1',
      creator: makeUser({ hasAvatar: false }),
    });
    expect(noAvatar.type === 'creator' && noAvatar.avatar).toBeFalsy();
    const emptyAvatar = getLabelCreatorDisplay({
      creatorId: 'user-1',
      creator: makeUser({ hasAvatar: true, avatar: '' }),
    });
    expect(emptyAvatar.type === 'creator' && emptyAvatar.avatar).toBeFalsy();
  });

  test('有 creatorId 无 creator 显示 idOnly（用户信息不可用）', () => {
    expect(
      getLabelCreatorDisplay(
        makeSource({ creatorId: 'user-1', creator: null }),
      ),
    ).toEqual({ type: 'idOnly', id: 'user-1' });
  });

  test('legacy 字段缺省或为 null 显示未记录打标者', () => {
    expect(getLabelCreatorDisplay(makeSource())).toEqual({ type: 'none' });
    expect(
      getLabelCreatorDisplay(makeSource({ creatorId: null, creator: null })),
    ).toEqual({ type: 'none' });
    expect(getLabelCreatorDisplay({})).toEqual({ type: 'none' });
  });

  test('空字符串 creatorId 不算已记录', () => {
    expect(
      getLabelCreatorDisplay(makeSource({ creatorId: '', creator: null })),
    ).toEqual({ type: 'none' });
  });

  test('不使用当前查看者兜底：无 creator/creatorId 时返回 none 而非任何人', () => {
    // helper 签名里根本没有 current user 参数，此处固定契约防止未来误加兜底
    const display = getLabelCreatorDisplay(makeSource());
    expect(display).not.toEqual({ type: 'creator', id: 'viewer', name: 'me' });
    expect(display.type).toBe('none');
  });
});
