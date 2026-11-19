import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IntlProvider } from 'react-intl';

let mockUserAdmin: unknown = false;
const effectCallbacks: Array<() => void | (() => void)> = [];

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useEffect: (fn: () => void | (() => void)) => {
      effectCallbacks.push(fn);
    },
  };
});

jest.mock('react-redux', () => ({
  useDispatch: () => jest.fn(),
  useSelector: (selector: (state: any) => any) =>
    selector({
      user: { admin: mockUserAdmin },
      project: { currentProject: { id: 'proj-1', storagePoolLocked: false } },
    }),
}));

jest.mock('antd', () => {
  const Select: any = ({ children }: any) => <div>{children}</div>;
  Select.Option = ({ children }: any) => <div>{children}</div>;
  return {
    Button: ({ children }: any) => <button type="button">{children}</button>,
    message: { error: jest.fn(), success: jest.fn() },
    Popconfirm: ({ children }: any) => <div>{children}</div>,
    Table: () => <div />,
    Select,
    Switch: () => <input type="checkbox" />,
    Tag: ({ children }: any) => <span>{children}</span>,
  };
});

jest.mock('@/apis', () => ({
  __esModule: true,
  default: {
    getProject: jest.fn(() => Promise.resolve({ data: { id: 'proj-1' } })),
  },
}));
jest.mock('@/store', () => ({}));
jest.mock('@/store/project/slice', () => ({
  editProject: jest.fn(),
  setCurrentProject: jest.fn(),
}));
jest.mock('@/components', () => ({
  Content: ({ children }: any) => <div>{children}</div>,
  ContentItem: ({ children }: any) => <div>{children}</div>,
  ContentTitle: ({ children }: any) => <div>{children}</div>,
}));
jest.mock('./TransferProgress', () => ({
  TransferProgress: () => <div />,
}));

const mockListSources = jest.fn((..._args: any[]) =>
  Promise.resolve({ data: [] }),
);
const mockListTransfers = jest.fn((..._args: any[]) =>
  Promise.resolve({ data: [], headers: {} }),
);

jest.mock('./api', () => ({
  listSources: (...args: any[]) => mockListSources(...args),
  listTransfers: (...args: any[]) => mockListTransfers(...args),
  lockProject: jest.fn(),
  moveProject: jest.fn(),
  retryTransfer: jest.fn(),
  cancelTransfer: jest.fn(),
  deleteTransfer: jest.fn(),
}));

import { ProjectStorageMove } from './ProjectStorageMove';

function renderAndFlushEffects() {
  effectCallbacks.length = 0;
  const html = renderToStaticMarkup(
    <IntlProvider
      locale="zh-CN"
      messages={{
        'storagePool.moveTitle': '存储搬迁',
        'storagePool.moveCurrent': '当前位置',
        'storagePool.defaultStorage': '默认存储',
        'storagePool.movePickTarget': '选择目标',
        'storagePool.moveConfirm': '确认搬迁',
        'storagePool.confirm': '确认',
        'storagePool.cancel': '取消',
        'storagePool.moveGo': '搬到这里',
        'storagePool.lockHint': '锁定',
        'storagePool.refreshProgress': '刷新',
        'storagePool.direction': '方向',
        'storagePool.status': '状态',
        'storagePool.progress': '进度',
        'storagePool.lastError': '错误',
        'storagePool.actions': '操作',
      }}
    >
      <ProjectStorageMove projectId="proj-1" />
    </IntlProvider>,
  );
  for (const fn of effectCallbacks) {
    fn();
  }
  return html;
}

describe('ProjectStorageMove guard', () => {
  beforeEach(() => {
    mockListSources.mockClear();
    mockListTransfers.mockClear();
  });

  test('renders nothing and sends no storage-pool requests for non-admins', () => {
    mockUserAdmin = false;
    const html = renderAndFlushEffects();
    expect(html).toBe('');
    expect(mockListSources).not.toHaveBeenCalled();
    expect(mockListTransfers).not.toHaveBeenCalled();
  });

  test('treats non-boolean truthy admin values as unauthorized', () => {
    mockUserAdmin = 'false';
    const html = renderAndFlushEffects();
    expect(html).toBe('');
    expect(mockListSources).not.toHaveBeenCalled();
    expect(mockListTransfers).not.toHaveBeenCalled();
  });

  test('renders and loads sources and transfers for site admins', () => {
    mockUserAdmin = true;
    const html = renderAndFlushEffects();
    expect(html).toContain('存储搬迁');
    expect(mockListSources).toHaveBeenCalledTimes(1);
    expect(mockListTransfers).toHaveBeenCalledWith('proj-1', {
      page: 1,
      limit: 5,
    });
  });
});
