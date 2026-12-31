import { BasicSuccessResult, request } from '@/apis';
import { toLowerCamelCase, toUnderScoreCase } from '@/utils';

/** 后端一律 snake_case，这里统一转 camel，调用方直接用驼峰字段。 */
const camel = <T>(promise: Promise<BasicSuccessResult<T>>) =>
  promise.then((result) => ({
    ...result,
    data: toLowerCamelCase(result.data) as T,
  }));

/** 存储来源（后端已脱敏，不含 secret_access_key）。 */
export interface StorageSource {
  id: string;
  name: string;
  enabled: boolean;
  endpoint: string;
  bucket: string;
  /** 该来源的 key 总前缀，默认 storage/ */
  subPath: string;
  region: string;
  addressingStyle: 'path' | 'virtual';
  verifySsl: boolean;
  /** 形如 AKIA...1234 */
  accessKeyId: string;
  publicDomain: string;
  /** 反向代理：开启后媒体 URL 走本站 /api/v1/media/...，域名恒与主站一致 */
  proxy: boolean;
  remark: string;
  inactiveDays: number;
  maxObjectsPerRun: number;
  /** 已有项目迁入；为真时禁止改 subPath */
  hasData: boolean;
  /** 站点默认存储（由后端环境变量合成，永远置顶） */
  isDefault: boolean;
  /** 配置来自环境变量，所有字段只读 */
  fromEnv: boolean;
  editable: boolean;
  deletable: boolean;
  createTime: string;
  updateTime: string;
}

export interface StorageSourceInput {
  name: string;
  endpoint: string;
  bucket: string;
  subPath: string;
  region?: string;
  addressingStyle?: 'path' | 'virtual';
  verifySsl?: boolean;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicDomain?: string;
  proxy?: boolean;
  remark?: string;
  inactiveDays?: number;
  maxObjectsPerRun?: number;
  enabled?: boolean;
}

export interface TransferBreakdown {
  originBytes: number;
  outputBytes: number;
  objectCount: number;
}

export interface TransferRecord {
  id: string;
  project: { id: string | null; name: string };
  source: { id: string | null; name: string };
  /** 直转（MOVE）才有：目标来源；迁入时与 source 相同，回迁时为 null */
  targetSource: { id: string | null; name: string } | null;
  status: number;
  statusName: string;
  direction: number;
  directionName: string;
  totalObjects: number;
  copiedObjects: number;
  processedObjects: number;
  skippedObjects: number;
  verifiedObjects: number;
  deletedObjects: number;
  totalBytes: number;
  copiedBytes: number;
  /** 本次实际搬运的分类字节数（原图 / 导出产物） */
  breakdown: TransferBreakdown;
  progressPercent: number;
  lastError: string;
  startTime: string | null;
  finishTime: string | null;
  createTime: string | null;
}

export interface StoragePoolStats {
  sources: number;
  enabledSources: number;
  migratedProjects: number;
  activeTransfers: number;
}

/** 运行开关。`scanEnabled` 默认关闭；`runEnabled` 是紧急停止。 */
export interface StoragePoolSetting {
  scanEnabled: boolean;
  runEnabled: boolean;
  /** 单轮字节预算：只决定这一轮开工哪几个项目，不切分单个项目 */
  runMaxBytes: number;
  /** 单次任务调用的对象数安全阀 */
  runMaxObjects: number;
  /** 单轮最多启动几个项目的迁移 */
  runMaxProjects: number;
  /** 开启后，反向代理签发的 /api/v1/media/… URL 不带过期时间 */
  proxyMediaNeverExpire: boolean;
  updatedBy: string | null;
  updateTime: string | null;
  /** 只在真的执行过巡查时更新，被开关跳过时不覆盖 */
  lastScanTime: string | null;
  lastScanResult: string;
  lastScanQueued: number;
  /** 下一次 03:00（服务端时区）；算不出来为 null */
  nextRunAt: string | null;
}

/** 全站用量。纯数据库求和，不含桶里的未归属对象。 */
export interface StoragePoolUsage {
  total: {
    projects: number;
    bytes: number;
    originBytes?: number;
    coverBytes: number;
    resampleBytes: number;
    outputBytes: number;
    unaccountedProjects?: number;
  };
  pending: { projects: number; bytes: number };
  migratedProjects: number;
  bySource: {
    sourceId: string | null;
    name: string;
    projects: number;
    bytes: number;
    originBytes?: number;
    coverBytes?: number;
    resampleBytes?: number;
    outputBytes?: number;
    transferredBytes?: number;
  }[];
  topProjects: { id: string; name: string; bytes: number }[];
}

export interface ReconcileUsageResult {
  updatedProjects: number;
  updatedFiles: number;
  updatedOutputs: number;
  usage: StoragePoolUsage;
}

const base = '/v1/admin/storage-pool';

export const listSources = () =>
  camel(request<StorageSource[]>({ method: 'GET', url: `${base}/sources` }));

export const createSource = (data: StorageSourceInput) =>
  camel(
    request<StorageSource>({
      method: 'POST',
      url: `${base}/sources`,
      data: toUnderScoreCase(data),
    }),
  );

export const updateSource = (id: string, data: Partial<StorageSourceInput>) =>
  camel(
    request<StorageSource>({
      method: 'PUT',
      url: `${base}/sources/${id}`,
      data: toUnderScoreCase(data),
    }),
  );

export const deleteSource = (id: string) =>
  request({ method: 'DELETE', url: `${base}/sources/${id}` });

export const testSource = (id: string) =>
  request<{ ok: boolean; message: string }>({
    method: 'POST',
    url: `${base}/sources/${id}/test`,
  });

export const listTransfers = (
  projectId?: string,
  pagination: { page?: number; limit?: number } = {},
) =>
  camel(
    request<TransferRecord[]>({
      method: 'GET',
      url: `${base}/transfers`,
      params: {
        ...pagination,
        ...(projectId ? { project_id: projectId } : {}),
      },
    }),
  );

export const cancelTransfer = (id: string) =>
  request({ method: 'POST', url: `${base}/transfers/${id}/cancel` });
export const deleteTransfer = (id: string) =>
  request({ method: 'DELETE', url: `${base}/transfers/${id}` });

export const migrateProject = (projectId: string, sourceId: string) =>
  camel(
    request<TransferRecord>({
      method: 'POST',
      url: `${base}/projects/${projectId}/migrate`,
      data: { source_id: sourceId },
    }),
  );

export const restoreProject = (projectId: string) =>
  camel(
    request<TransferRecord>({
      method: 'POST',
      url: `${base}/projects/${projectId}/restore`,
    }),
  );

/**
 * 统一搬迁：一个接口包圆三种去向。
 * @param targetSourceId 目标来源 id；null = 搬回默认存储。
 */
export const moveProject = (projectId: string, targetSourceId: string | null) =>
  camel(
    request<TransferRecord>({
      method: 'POST',
      url: `${base}/projects/${projectId}/move`,
      data: { target_source_id: targetSourceId ?? '' },
    }),
  );

/** 锁定 / 解锁项目的存储位置。锁住后自动巡查跳过、手动搬迁全拒。 */
export const lockProject = (projectId: string, locked: boolean) =>
  camel(
    request<{ storagePoolLocked: boolean }>({
      method: 'POST',
      url: `${base}/projects/${projectId}/lock`,
      data: { locked },
    }),
  );

export const retryTransfer = (id: string) =>
  camel(
    request<TransferRecord>({
      method: 'POST',
      url: `${base}/transfers/${id}/retry`,
    }),
  );

export const getStats = () =>
  camel(request<StoragePoolStats>({ method: 'GET', url: `${base}/stats` }));

export const getSettings = () =>
  camel(
    request<StoragePoolSetting>({ method: 'GET', url: `${base}/settings` }),
  );

export const getUsage = () =>
  camel(request<StoragePoolUsage>({ method: 'GET', url: `${base}/usage` }));

/** 从历史已完成的迁移记录回填文件/导出大小，校准容量统计。 */
export const reconcileUsage = () =>
  camel(
    request<ReconcileUsageResult>({
      method: 'POST',
      url: `${base}/reconcile-usage`,
    }),
  );

export const updateSettings = (data: {
  scanEnabled?: boolean;
  runEnabled?: boolean;
  runMaxBytes?: number;
  runMaxObjects?: number;
  runMaxProjects?: number;
  proxyMediaNeverExpire?: boolean;
}) =>
  camel(
    request<StoragePoolSetting>({
      method: 'PUT',
      url: `${base}/settings`,
      data: toUnderScoreCase(data),
    }),
  );

/** 手动巡查一次。**不受开关限制** —— 这是「关掉自动、偶尔手动」的用法。 */
export const runScanOnce = () =>
  request<{ message: string }>({
    method: 'POST',
    url: `${base}/scan`,
    data: { force: true },
  });
