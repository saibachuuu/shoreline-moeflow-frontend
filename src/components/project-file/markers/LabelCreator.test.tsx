import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IntlProvider } from 'react-intl';
import { LabelCreator } from './LabelCreator';
import { Source } from '@/interfaces';

jest.mock('react-redux', () => ({
  useSelector: () => 'desktop',
}));

jest.mock('@/components', () => ({
  Icon: () => <span className="mock-icon" />,
  Avatar: ({ url }: { url?: string }) => (
    <span className="mock-avatar">{url}</span>
  ),
  Tooltip: ({
    children,
    title,
  }: {
    children: React.ReactNode;
    title?: string;
  }) => (
    <span className="mock-tooltip" data-title={title}>
      {children}
    </span>
  ),
}));

jest.mock('@/style', () => ({
  __esModule: true,
  default: {
    textColorSecondary: '#aaa',
    textColorSecondaryLighter: '#bbb',
  },
}));

import { toLowerCamelCase } from '@/utils';

const messages = {
  'imageTranslator.labelCreatorPrefix': 'Created by',
  'imageTranslator.labelCreatorCreating': 'Saving…',
  'imageTranslator.labelCreatorUnavailable': 'User info unavailable',
  'imageTranslator.labelCreatorUnknown': 'Creator not recorded',
  'imageTranslator.labelCreatorID': 'Label creator ID: {id}',
};

function renderCreator(source: Source) {
  return renderToStaticMarkup(
    <IntlProvider locale="en" messages={messages}>
      <LabelCreator source={source} />
    </IntlProvider>,
  );
}

const baseSource = {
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
  labelStatus: 'pending' as const,
  proodreadContentStatuses: {},
};

describe('LabelCreator 组件（两种视图共享）', () => {
  test('有译文与否不影响作者显示：无译文也显示打标者', () => {
    const html = renderCreator({
      ...baseSource,
      creatorId: 'user-1',
      creator: {
        id: 'user-1',
        name: 'Alice',
        signature: '',
        avatar: 'https://example.com/a.png',
        hasAvatar: true,
        admin: false,
        locale: { id: 'zh', name: 'zh', intro: '' },
      },
    } as Source);
    expect(html).toContain('Created by');
    expect(html).toContain('Alice');
    expect(html).toContain('https://example.com/a.png');
    expect(html).toContain('Label creator ID: user-1');
  });

  test('named source 无任何 translation 仍按无译文状态渲染，作者照常显示', () => {
    const html = renderCreator({
      ...baseSource,
      creatorId: 'user-1',
      creator: {
        id: 'user-1',
        name: 'Bob',
        signature: '',
        avatar: '',
        hasAvatar: false,
        admin: false,
        locale: { id: 'zh', name: 'zh', intro: '' },
      },
    } as Source);
    expect(html).toContain('Bob');
    expect(html).not.toContain('mock-avatar');
    expect(html).toContain('Label creator ID: user-1');
  });

  test('有 ID 无用户信息显示用户信息不可用但 tooltip 保留可定位 ID', () => {
    const html = renderCreator({
      ...baseSource,
      creatorId: 'dead-user',
      creator: null,
    } as Source);
    expect(html).toContain('User info unavailable');
    expect(html).toContain('Label creator ID: dead-user');
  });

  test('legacy 标签无打标者字段时显示未记录', () => {
    const html = renderCreator(baseSource as Source);
    expect(html).toContain('Creator not recorded');
    expect(html).not.toContain('Label creator ID');
  });

  test('临时标签保存中显示 Saving，不显示任何作者', () => {
    const html = renderCreator({
      ...baseSource,
      isTemp: true,
      labelStatus: 'creating',
    } as Source);
    expect(html).toContain('Saving…');
    expect(html).not.toContain('Created by');
  });

  test('用户无 name 时用 defaultDisplayName / id 展示', () => {
    const html = renderCreator({
      ...baseSource,
      creatorId: 'user-9',
      creator: {
        id: 'user-9',
        name: '',
        signature: '',
        avatar: '',
        hasAvatar: false,
        admin: false,
        defaultDisplayName: '署名君',
        locale: { id: 'zh', name: 'zh', intro: '' },
      },
    } as Source);
    expect(html).toContain('署名君');
    expect(html).toContain('Label creator ID: user-9');
  });
});

describe('后端 snake_case 合同经 toLowerCamelCase 映射', () => {
  test('creator_id 与嵌套 user 字段映射为前端字段', () => {
    const apiData = {
      id: 's1',
      content: '',
      position_type: 0,
      has_other_language_translation: false,
      translations: [],
      tips: [],
      creator_id: 'user-1',
      creator: {
        id: 'user-1',
        name: 'Alice',
        default_display_name: '署名',
        has_avatar: true,
        avatar: 'https://example.com/a.png',
      },
    };
    const mapped = toLowerCamelCase(apiData) as {
      creatorId?: string;
      creator?: { defaultDisplayName?: string; hasAvatar?: boolean };
    };
    expect(mapped.creatorId).toBe('user-1');
    expect(mapped.creator?.defaultDisplayName).toBe('署名');
    expect(mapped.creator?.hasAvatar).toBe(true);
  });

  test('legacy 响应缺 creator 字段时映射后仍无 creatorId/creator', () => {
    const apiData = {
      id: 's2',
      content: '',
      position_type: 0,
      translations: [],
      tips: [],
    };
    const mapped = toLowerCamelCase(apiData) as {
      creatorId?: string;
      creator?: unknown;
    };
    expect(mapped.creatorId).toBeUndefined();
    expect(mapped.creator).toBeUndefined();
  });
});
