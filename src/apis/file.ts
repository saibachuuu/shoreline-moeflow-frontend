/**
 * 文件相关 API
 */
import { request } from '.';
import { AxiosRequestConfig } from 'axios';
import { toUnderScoreCase } from '@/utils';
import { PaginationParams } from '.';
import { File } from '@/interfaces';

/** 获取项目中文件列表的请求数据 */
interface GetProjectFilesParams {
  target?: string;
  word?: string;
}
/** 获取项目中文件列表 */
const getProjectFiles = ({
  projectID,
  params,
  configs,
}: {
  projectID: string;
  params?: GetProjectFilesParams & PaginationParams;
  configs?: AxiosRequestConfig;
}) => {
  return request<File[]>({
    method: 'GET',
    url: `/v1/projects/${projectID}/files`,
    params: toUnderScoreCase(params),
    ...configs,
  });
};

/** 获取文件的请求数据 */
interface GetFileParams {
  target?: string;
}
export interface GetFileReturn extends File {
  projectId: string;
}
/** 获取文件 */
const getFile = ({
  fileID,
  params,
  configs,
}: {
  fileID: string;
  params?: GetFileParams;
  configs?: AxiosRequestConfig;
}) => {
  return request<GetFileReturn>({
    method: 'GET',
    url: `/v1/files/${fileID}`,
    params: toUnderScoreCase(params),
    ...configs,
  });
};

interface DeleteFileResponse {
  message: string;
}

/** 删除文件 */
const deleteFile = ({
  id,
  configs,
}: {
  id: string;
  configs?: AxiosRequestConfig;
}) => {
  return request<DeleteFileResponse>({
    method: 'DELETE',
    url: `/v1/files/${id}`,
    ...configs,
  });
};

interface RegenerateThumbnailsResponse {
  message: string;
  count?: number;
}

/** 重新生成项目中所有图片的缩略图和采样图 */
const regenerateThumbnails = ({
  projectID,
  configs,
}: {
  projectID: string;
  configs?: AxiosRequestConfig;
}) => {
  return request<RegenerateThumbnailsResponse>({
    method: 'POST',
    url: `/v1/projects/${projectID}/thumbnails`,
    ...configs,
  });
};

/** 重新生成单张图片的缩略图和采样图 */
const regenerateThumbnail = ({
  fileID,
  configs,
}: {
  fileID: string;
  configs?: AxiosRequestConfig;
}) => {
  return request<RegenerateThumbnailsResponse>({
    method: 'POST',
    url: `/v1/files/${fileID}/thumbnail`,
    ...configs,
  });
};

export interface FileOrderSnapshot {
  defaultFileIds: string[];
  files: File[];
  version: string;
}

const getFileOrder = (projectID: string, configs?: AxiosRequestConfig) =>
  request<FileOrderSnapshot>({
    method: 'GET',
    url: `/v1/projects/${projectID}/files/order`,
    ...configs,
  });

const saveFileOrder = (
  projectID: string,
  fileIds: string[],
  version: string,
  resetToDefault = false,
) =>
  request<{ message: string }>({
    method: 'PUT',
    url: `/v1/projects/${projectID}/files/order`,
    data: { file_ids: fileIds, version, reset_to_default: resetToDefault },
  });

export interface BatchRenameSnapshot {
  files: File[];
  version: string;
}

const getBatchRenameSnapshot = (
  projectID: string,
  configs?: AxiosRequestConfig,
) =>
  request<BatchRenameSnapshot>({
    method: 'GET',
    url: `/v1/projects/${projectID}/files/batch-rename`,
    ...configs,
  });

const batchRenameFiles = (
  projectID: string,
  version: string,
  items: { fileId: string; name: string }[],
) =>
  request<{ message: string; renamed: number }>({
    method: 'POST',
    url: `/v1/projects/${projectID}/files/batch-rename`,
    data: {
      version,
      items: items.map((item) => ({
        file_id: item.fileId,
        name: item.name,
      })),
    },
  });

export interface StagedReplaceFileResult {
  stagedId: string;
  name: string;
  md5: string;
  fileSize: number;
  suffix: string;
}

export interface FileReplaceSlotPayload {
  op: 'keep' | 'replace' | 'add' | 'delete';
  fileId?: string;
  stagedId?: string;
  targetName?: string;
}

export interface CommitReplaceFilesResult {
  message: string;
  snapshotId?: string | null;
  kept: number;
  replaced: number;
  added: number;
  deleted: number;
}

const stageReplaceFile = (
  projectID: string,
  file: globalThis.File,
  batchId: string,
  configs?: AxiosRequestConfig,
) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('batch_id', batchId);
  return request<StagedReplaceFileResult>({
    method: 'POST',
    url: `/v1/projects/${projectID}/files/replace-staging`,
    data: formData,
    ...configs,
  });
};

const deleteStagedReplaceBatch = (projectID: string, batchId: string) =>
  request<{ message: string }>({
    method: 'DELETE',
    url: `/v1/projects/${projectID}/files/replace-staging/${encodeURIComponent(batchId)}`,
  });

const commitReplaceFiles = (
  projectID: string,
  version: string,
  slots: FileReplaceSlotPayload[],
) =>
  request<CommitReplaceFilesResult>({
    method: 'POST',
    url: `/v1/projects/${projectID}/files/replace-commit`,
    data: {
      version,
      slots: slots.map((slot) => ({
        op: slot.op,
        file_id: slot.fileId,
        staged_id: slot.stagedId,
        target_name: slot.targetName,
      })),
    },
  });

export default {
  getFileOrder,
  saveFileOrder,
  getBatchRenameSnapshot,
  batchRenameFiles,
  stageReplaceFile,
  deleteStagedReplaceBatch,
  commitReplaceFiles,
  getProjectFiles,
  getFile,
  deleteFile,
  regenerateThumbnails,
  regenerateThumbnail,
};
