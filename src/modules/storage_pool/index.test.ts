jest.mock('@/locales', () => ({
  getIntl: () => null,
}));
jest.mock('./StoragePoolPage', () => ({
  StoragePoolPage: () => null,
}));

import { filterAdminEntries } from '../registry';
import { MODULE } from './index';

describe('storage_pool module visibility', () => {
  test('marks menuItems and routes as adminOnly', () => {
    expect(MODULE.menuItems).toHaveLength(1);
    expect(MODULE.menuItems?.[0].adminOnly).toBe(true);
    expect(MODULE.routes).toHaveLength(1);
    expect(MODULE.routes?.[0].adminOnly).toBe(true);
  });

  test('hides storage pool menu and route from non-site-admin users', () => {
    expect(filterAdminEntries(MODULE.menuItems ?? [], false)).toEqual([]);
    expect(filterAdminEntries(MODULE.routes ?? [], false)).toEqual([]);
    expect(filterAdminEntries(MODULE.menuItems ?? [], true)).toHaveLength(1);
    expect(filterAdminEntries(MODULE.routes ?? [], true)).toHaveLength(1);
  });
});
