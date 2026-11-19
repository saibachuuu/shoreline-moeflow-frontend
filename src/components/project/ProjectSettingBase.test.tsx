import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { IntlProvider } from 'react-intl';
import { MemoryRouter } from 'react-router-dom';

let mockUserAdmin = false;

jest.mock('react-redux', () => ({
  useDispatch: () => jest.fn(),
  useSelector: (selector: (state: any) => any) =>
    selector({
      team: { currentTeam: { id: 'team-1', baseTag: 'member' } },
      projectSet: { currentProjectSet: { id: 'ps-1' } },
      project: {
        currentProject: {
          id: 'proj-1',
          status: 0,
          statusVersion: 1,
          ownerUserId: 'owner-1',
          effectivePermissions: [],
          team: { baseTag: 'member' },
        },
      },
      user: { id: 'user-1', admin: mockUserAdmin },
    }),
}));

jest.mock('@/components', () => ({
  Content: ({ children }: any) => <div>{children}</div>,
  ContentItem: ({ children }: any) => <div>{children}</div>,
  ContentTitle: ({ children }: any) => <div>{children}</div>,
  FormItem: ({ children }: any) => <div>{children}</div>,
  Icon: () => <span />,
}));

jest.mock('@/apis', () => ({ __esModule: true, default: {} }));
jest.mock('@/store', () => ({}));
jest.mock('@/store/project/slice', () => ({
  deleteProject: jest.fn(),
  editProject: jest.fn(),
  setCurrentProject: jest.fn(),
}));
jest.mock('../../style', () => ({
  __esModule: true,
  default: { contentMaxWidth: 800, paddingBase: 16 },
}));

jest.mock('./ProjectEditForm', () => ({
  ProjectEditForm: () => <div data-testid="project-edit-form" />,
}));

const mockMoveMount = jest.fn();
jest.mock('@/modules/storage_pool/ProjectStorageMove', () => ({
  ProjectStorageMove: ({ projectId }: { projectId: string }) => {
    mockMoveMount(projectId);
    return <div data-testid="project-storage-move">{projectId}</div>;
  },
}));

import { ProjectSettingBase } from './ProjectSettingBase';

function renderSetting() {
  return renderToStaticMarkup(
    <IntlProvider
      locale="zh-CN"
      messages={{
        'project.me': 'Me',
        'site.projectSetting.currentIdentityTag': 'Role',
        'site.permission': 'Permissions',
        'project.leave': 'Leave',
        'project.info': 'Info',
        'project.id': 'ID',
        'group.copyJoinLink': 'Copy',
        'site.projectSetting.actions': 'Actions',
      }}
    >
      <MemoryRouter>
        <ProjectSettingBase />
      </MemoryRouter>
    </IntlProvider>,
  );
}

describe('ProjectSettingBase storage-pool gating', () => {
  beforeEach(() => {
    mockMoveMount.mockClear();
  });

  test('does not mount ProjectStorageMove for non-site-admin users', () => {
    mockUserAdmin = false;
    const html = renderSetting();
    expect(mockMoveMount).not.toHaveBeenCalled();
    expect(html).not.toContain('project-storage-move');
  });

  test('mounts ProjectStorageMove when user is a site admin', () => {
    mockUserAdmin = true;
    const html = renderSetting();
    expect(mockMoveMount).toHaveBeenCalledWith('proj-1');
    expect(html).toContain('project-storage-move');
  });
});
