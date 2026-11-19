const mockRequest = jest.fn();

jest.mock('@/apis', () => ({ request: mockRequest }));

import { getSettings, updateSettings } from './api';

describe('storagePool settings API', () => {
  beforeEach(() => {
    mockRequest.mockReset();
  });

  test('maps proxy_media_never_expire to camelCase on getSettings', async () => {
    mockRequest.mockResolvedValue({
      data: {
        scan_enabled: false,
        run_enabled: true,
        run_max_bytes: 1024,
        run_max_objects: 2000,
        run_max_projects: 20,
        proxy_media_never_expire: true,
      },
    });

    const result = await getSettings();
    expect(mockRequest).toHaveBeenCalledWith({
      method: 'GET',
      url: '/v1/admin/storage-pool/settings',
    });
    expect(result.data.proxyMediaNeverExpire).toBe(true);
  });

  test('maps proxyMediaNeverExpire to snake_case on updateSettings', async () => {
    mockRequest.mockResolvedValue({
      data: {
        proxy_media_never_expire: true,
      },
    });

    const result = await updateSettings({ proxyMediaNeverExpire: true });
    expect(mockRequest).toHaveBeenCalledWith({
      method: 'PUT',
      url: '/v1/admin/storage-pool/settings',
      data: { proxy_media_never_expire: true },
    });
    expect(result.data.proxyMediaNeverExpire).toBe(true);
  });
});
