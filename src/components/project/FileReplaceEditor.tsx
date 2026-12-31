import { css } from '@emotion/core';
import {
  Alert,
  Badge,
  Button,
  Empty,
  Modal,
  Spin,
  Tag,
  Tooltip,
  Upload,
  message,
} from 'antd';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Prompt } from 'react-router-dom';
import { api, resultTypes } from '@/apis';
import { File } from '@/interfaces';
import style from '@/style';
import { toLowerCamelCase } from '@/utils';

interface Props {
  projectID: string;
  onClose: (committed: boolean) => void;
}

interface StagedItem {
  stagedId: string;
  name: string;
  fileSize: number;
  suffix: string;
  previewUrl: string;
}

interface SlotReplacement {
  staged: StagedItem;
}

const IMAGE_EXT_REGEX = /\.(jpg|jpeg|png|bmp|gif|webp)$/i;
const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

function isImageFile(file: globalThis.File): boolean {
  return (
    file.type.startsWith('image/') || IMAGE_EXT_REGEX.test(file.name)
  );
}

export const FileReplaceEditor = ({ projectID, onClose }: Props) => {
  const batchId = useMemo(
    () => `replace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    [],
  );

  const [files, setFiles] = useState<File[]>([]);
  const [version, setVersion] = useState('');
  const [loading, setLoading] = useState(true);
  const [committing, setCommitting] = useState(false);

  // PC 版默认隐藏临时媒体区
  const [stagingOpen, setStagingOpen] = useState(false);
  const [stagingItems, setStagingItems] = useState<StagedItem[]>([]);
  const [replacements, setReplacements] = useState<
    Record<string, SlotReplacement>
  >({});
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
  const [uploadingFileIds, setUploadingFileIds] = useState<Set<string>>(
    new Set(),
  );
  const [stagingUploadingCount, setStagingUploadingCount] = useState(0);
  const [dragOverFileId, setDragOverFileId] = useState<string | null>(null);
  const [dragOverStaging, setDragOverStaging] = useState(false);

  const createdObjectUrls = useRef<string[]>([]);
  const hasStagedAny = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickingTargetIndexRef = useRef<number>(0);

  const changedCount =
    Object.keys(replacements).length + deletedIds.size;
  const uploadingAny =
    uploadingFileIds.size > 0 || stagingUploadingCount > 0;
  const dirty = changedCount > 0 || stagingItems.length > 0;

  useEffect(() => {
    let active = true;
    const source = axios.CancelToken.source();
    setLoading(true);

    api.file
      .getFileOrder(projectID, { cancelToken: source.token })
      .then(({ data }) => {
        if (!active) return;
        const snapshot = toLowerCamelCase(data) as {
          files: File[];
          version: string;
        };
        setFiles(snapshot.files);
        setVersion(snapshot.version);
      })
      .catch((error) => {
        if (active && error.type !== resultTypes.CANCEL_FAILURE) {
          error.default();
          onClose(false);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      source.cancel();
      for (const url of createdObjectUrls.current) {
        URL.revokeObjectURL(url);
      }
      if (hasStagedAny.current) {
        api.file.deleteStagedReplaceBatch(projectID, batchId).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectID, batchId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const makePreviewUrl = (rawFile: globalThis.File): string => {
    const url = URL.createObjectURL(rawFile);
    createdObjectUrls.current.push(url);
    return url;
  };

  const uploadAndBindAtIndex = async (
    rawFiles: globalThis.File[],
    startIndex: number,
  ) => {
    const validImages = rawFiles
      .filter(isImageFile)
      .sort((a, b) => collator.compare(a.name, b.name));

    if (validImages.length === 0) {
      message.warning('请拖入图片文件（jpg/jpeg/png/bmp/gif/webp）');
      return;
    }

    const targets = files.slice(startIndex, startIndex + validImages.length);
    const overflow = validImages.slice(targets.length);

    // 1. 直接匹配到目标卡片的图片：上传暂存 + 自动绑定替换（不提交）
    await Promise.all(
      targets.map(async (targetFile, idx) => {
        const localFile = validImages[idx];
        const targetId = targetFile.id;
        const previewUrl = makePreviewUrl(localFile);

        setUploadingFileIds((prev) => new Set(prev).add(targetId));
        try {
          const { data } = await api.file.stageReplaceFile(
            projectID,
            localFile,
            batchId,
          );
          hasStagedAny.current = true;
          const res = toLowerCamelCase(data) as {
            stagedId: string;
            name: string;
            fileSize: number;
            suffix: string;
          };
          const staged: StagedItem = {
            stagedId: res.stagedId,
            name: res.name,
            fileSize: res.fileSize,
            suffix: res.suffix,
            previewUrl,
          };

          setDeletedIds((prev) => {
            if (!prev.has(targetId)) return prev;
            const next = new Set(prev);
            next.delete(targetId);
            return next;
          });

          setReplacements((prev) => {
            const old = prev[targetId]?.staged;
            if (old) {
              setStagingItems((s) => [...s, old]);
            }
            return {
              ...prev,
              [targetId]: { staged },
            };
          });
        } catch (error: any) {
          error?.default?.();
        } finally {
          setUploadingFileIds((prev) => {
            const next = new Set(prev);
            next.delete(targetId);
            return next;
          });
        }
      }),
    );

    // 2. 超出当前页数的多余图片自动进入临时媒体区
    if (overflow.length > 0) {
      await uploadToStagingOnly(overflow);
      message.info(
        `已上传并替换 ${targets.length} 页，其余 ${overflow.length} 张已放入临时媒体区`,
      );
    } else if (targets.length === 1) {
      message.success(
        `已上传并替换「${targets[0].name}」（待提交）`,
      );
    } else {
      message.success(`已上传并替换 ${targets.length} 页（待提交）`);
    }
  };

  const uploadToStagingOnly = async (rawFiles: globalThis.File[]) => {
    const validImages = rawFiles
      .filter(isImageFile)
      .sort((a, b) => collator.compare(a.name, b.name));
    if (validImages.length === 0) {
      message.warning('请拖入图片文件（jpg/jpeg/png/bmp/gif/webp）');
      return;
    }

    setStagingUploadingCount((c) => c + validImages.length);
    await Promise.all(
      validImages.map(async (localFile) => {
        const previewUrl = makePreviewUrl(localFile);
        try {
          const { data } = await api.file.stageReplaceFile(
            projectID,
            localFile,
            batchId,
          );
          hasStagedAny.current = true;
          const res = toLowerCamelCase(data) as {
            stagedId: string;
            name: string;
            fileSize: number;
            suffix: string;
          };
          setStagingItems((prev) => [
            ...prev,
            {
              stagedId: res.stagedId,
              name: res.name,
              fileSize: res.fileSize,
              suffix: res.suffix,
              previewUrl,
            },
          ]);
        } catch (error: any) {
          error?.default?.();
        } finally {
          setStagingUploadingCount((c) => Math.max(0, c - 1));
        }
      }),
    );
  };

  const bindStagedToFile = (stagedId: string, targetFileId: string) => {
    const found = stagingItems.find((s) => s.stagedId === stagedId);
    if (!found) return;
    setStagingItems((prev) => prev.filter((s) => s.stagedId !== stagedId));
    setDeletedIds((prev) => {
      if (!prev.has(targetFileId)) return prev;
      const next = new Set(prev);
      next.delete(targetFileId);
      return next;
    });
    setReplacements((prev) => {
      const old = prev[targetFileId]?.staged;
      if (old) {
        setStagingItems((s) => [...s, old]);
      }
      return {
        ...prev,
        [targetFileId]: { staged: found },
      };
    });
  };

  const undoReplacement = (fileId: string, moveBackToStaging = false) => {
    const existing = replacements[fileId];
    if (!existing) return;
    setReplacements((prev) => {
      const next = { ...prev };
      delete next[fileId];
      return next;
    });
    if (moveBackToStaging) {
      setStagingItems((prev) => [...prev, existing.staged]);
    }
  };

  const toggleDelete = (fileId: string) => {
    if (replacements[fileId]) {
      undoReplacement(fileId, true);
    }
    setDeletedIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const handleCancel = () => {
    if (!dirty) {
      onClose(false);
      return;
    }
    Modal.confirm({
      title: '放弃未提交的替换？',
      content: '已上传的暂存文件将被清理，不会影响现有项目文件。',
      okText: '放弃',
      cancelText: '继续编辑',
      onOk: () => onClose(false),
    });
  };

  const handleCommit = async () => {
    if (committing || uploadingAny || changedCount === 0 || !version) return;
    setCommitting(true);
    try {
      const slots = files.map((file) => {
        const rep = replacements[file.id];
        if (rep) {
          return {
            op: 'replace' as const,
            fileId: file.id,
            stagedId: rep.staged.stagedId,
            targetName: file.name,
          };
        }
        if (deletedIds.has(file.id)) {
          return {
            op: 'delete' as const,
            fileId: file.id,
          };
        }
        return {
          op: 'keep' as const,
          fileId: file.id,
        };
      });

      const res = await api.file.commitReplaceFiles(
        projectID,
        version,
        slots,
      );
      hasStagedAny.current = false;
      message.success(
        res.data.message || `替换已应用（替换 ${res.data.replaced} 页）`,
      );
      onClose(true);
    } catch (error: any) {
      error?.default?.();
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div
      css={css`
        flex: 1 1 0;
        min-height: 0;
        width: 100%;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        .FileReplace__Top {
          flex: none;
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 12px 16px 8px;
        }
        .FileReplace__Content {
          flex: 1 1 0;
          min-height: 0;
          overflow-y: auto;
          padding: 6px 16px 20px;
        }
        .FileReplace__Toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 10px;
          padding: 10px 14px;
          border: 1px solid ${style.borderColorBase};
          border-radius: 8px;
          background: ${style.backgroundColorLight};
        }
        .FileReplace__TitleGroup {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .FileReplace__Title {
          font-size: 15px;
          font-weight: 600;
          color: ${style.textColor};
        }
        .FileReplace__Actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .FileReplace__Grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
          gap: 14px;
        }
        .FileReplace__Card {
          position: relative;
          display: flex;
          flex-direction: column;
          border: 2px solid ${style.borderColorBase};
          border-radius: 8px;
          overflow: hidden;
          background: ${style.backgroundColorLight};
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .FileReplace__Card--replaced {
          border-color: ${style.primaryColor};
          box-shadow: 0 2px 10px rgba(255, 101, 124, 0.16);
        }
        .FileReplace__Card--deleted {
          border-color: ${style.errorColor};
          opacity: 0.65;
        }
        .FileReplace__Card--dragover {
          border-style: dashed;
          border-color: ${style.primaryColor};
          box-shadow: 0 0 0 3px rgba(255, 101, 124, 0.22);
        }
        .FileReplace__ThumbBox {
          position: relative;
          height: 170px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.04);
          overflow: hidden;
        }
        .FileReplace__Thumb {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
        }
        .FileReplace__DropOverlay {
          position: absolute;
          inset: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: rgba(255, 101, 124, 0.86);
          color: #fff;
          font-weight: 600;
          font-size: 13px;
          padding: 12px;
          text-align: center;
          pointer-events: none;
        }
        .FileReplace__CardBadge {
          position: absolute;
          top: 8px;
          left: 8px;
          z-index: 2;
        }
        .FileReplace__CardStatusTag {
          position: absolute;
          top: 8px;
          right: 8px;
          z-index: 2;
        }
        .FileReplace__CardBody {
          padding: 10px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .FileReplace__FileName {
          font-size: 13px;
          font-weight: 500;
          color: ${style.textColor};
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .FileReplace__StagedName {
          font-size: 12px;
          color: ${style.primaryColor};
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .FileReplace__CardFooter {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
          margin-top: 2px;
        }
        .FileReplace__BottomDock {
          flex: none;
          height: 0;
          opacity: 0;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background: ${style.backgroundColorLight};
          border-top: 0 solid ${style.borderColorBase};
          transition: height 0.22s ease, opacity 0.18s ease;
        }
        .FileReplace__BottomDock--open {
          height: 224px;
          max-height: 40vh;
          opacity: 1;
          border-top-width: 1px;
          box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.08);
        }
        .FileReplace__DockHeader {
          flex: none;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 8px 16px;
          border-bottom: 1px solid ${style.borderColorLight};
        }
        .FileReplace__DockTitle {
          font-size: 13px;
          font-weight: 600;
          color: ${style.textColor};
        }
        .FileReplace__DockHint {
          font-size: 12px;
          color: ${style.textColorSecondary};
          margin-left: 8px;
          font-weight: 400;
        }
        .FileReplace__DockBody {
          flex: 1 1 0;
          min-height: 0;
          display: flex;
          align-items: stretch;
          gap: 12px;
          padding: 10px 16px 12px;
          overflow-x: auto;
          overflow-y: hidden;
        }
        .FileReplace__StagingDrop {
          flex: 0 0 210px;
          border: 2px dashed ${style.borderColorBase};
          border-radius: 8px;
          padding: 12px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          color: ${style.textColorSecondary};
          cursor: pointer;
          transition: border-color 0.15s ease, color 0.15s ease;
        }
        .FileReplace__StagingDrop--active {
          border-color: ${style.primaryColor};
          color: ${style.primaryColor};
        }
        .FileReplace__StagingStrip {
          flex: 1;
          display: flex;
          align-items: stretch;
          gap: 10px;
          min-width: 0;
        }
        .FileReplace__StagingCard {
          flex: 0 0 138px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 8px;
          border: 1px solid ${style.borderColorBase};
          border-radius: 8px;
          cursor: grab;
          background: var(--component-background, #fff);
        }
        .FileReplace__StagingThumb {
          width: 100%;
          height: 76px;
          object-fit: contain;
          border-radius: 4px;
          background: rgba(0, 0, 0, 0.04);
        }
      `}
    >
      <Prompt
        when={dirty && !committing}
        message="有未提交的文件替换改动，确定要离开吗？"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => {
          const picked = e.target.files ? Array.from(e.target.files) : [];
          e.target.value = '';
          if (picked.length > 0) {
            uploadAndBindAtIndex(picked, pickingTargetIndexRef.current);
          }
        }}
      />

      <div className="FileReplace__Top">
        <div className="FileReplace__Toolbar">
          <div className="FileReplace__TitleGroup">
            <span className="FileReplace__Title">批量文件替换</span>
            <Tag color={changedCount > 0 ? 'magenta' : 'default'}>
              共 {files.length} 页 · 已替换 {Object.keys(replacements).length} 页
              {deletedIds.size > 0 ? ` · 删除 ${deletedIds.size} 页` : ''}
            </Tag>
          </div>

          <div className="FileReplace__Actions">
            <Badge count={stagingItems.length} size="small">
              <Button onClick={() => setStagingOpen((open) => !open)}>
                {stagingOpen ? '收起临时媒体区' : '临时媒体区'}
              </Button>
            </Badge>
            <Button disabled={committing} onClick={handleCancel}>
              取消
            </Button>
            <Button
              type="primary"
              loading={committing}
              disabled={loading || uploadingAny || changedCount === 0}
              onClick={handleCommit}
            >
              提交替换 ({changedCount})
            </Button>
          </div>
        </div>

        <Alert
          type="info"
          showIcon
          message="直接从电脑文件夹拖入图片到任意页面卡片上方，松开即可自动上传并替换该页（提交前不会覆盖线上文件）；如需先暂存多图再分配，可点击右上角从下方展开「临时媒体区」。"
        />
      </div>

      <div className="FileReplace__Content">
        <Spin spinning={loading}>
          {files.length === 0 && !loading ? (
            <Empty description="当前项目暂无图片文件" />
          ) : (
            <div className="FileReplace__Grid">
            {files.map((file, index) => {
              const replacement = replacements[file.id];
              const isDeleted = deletedIds.has(file.id);
              const isUploading = uploadingFileIds.has(file.id);
              const isDragOver = dragOverFileId === file.id;
              const previewSrc =
                replacement?.staged.previewUrl ||
                file.coverUrl ||
                file.url;

              return (
                <div
                  key={file.id}
                  className={[
                    'FileReplace__Card',
                    replacement ? 'FileReplace__Card--replaced' : '',
                    isDeleted ? 'FileReplace__Card--deleted' : '',
                    isDragOver ? 'FileReplace__Card--dragover' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'copy';
                    if (dragOverFileId !== file.id) {
                      setDragOverFileId(file.id);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverFileId((prev) =>
                        prev === file.id ? null : prev,
                      );
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverFileId(null);
                    const stagedId = e.dataTransfer.getData(
                      'application/x-moeflow-staged',
                    );
                    if (stagedId) {
                      bindStagedToFile(stagedId, file.id);
                      return;
                    }
                    const droppedFiles = e.dataTransfer.files
                      ? Array.from(e.dataTransfer.files)
                      : [];
                    if (droppedFiles.length > 0) {
                      uploadAndBindAtIndex(droppedFiles, index);
                    }
                  }}
                >
                  <Spin spinning={isUploading} tip="上传并替换中...">
                    <div className="FileReplace__ThumbBox">
                      <Tag className="FileReplace__CardBadge">
                        #{index + 1}
                      </Tag>
                      {replacement && (
                        <Tag
                          color="magenta"
                          className="FileReplace__CardStatusTag"
                        >
                          已替换 · 待提交
                        </Tag>
                      )}
                      {isDeleted && (
                        <Tag
                          color="red"
                          className="FileReplace__CardStatusTag"
                        >
                          将删除
                        </Tag>
                      )}
                      {previewSrc ? (
                        <img
                          className="FileReplace__Thumb"
                          src={previewSrc}
                          alt={file.name}
                        />
                      ) : (
                        <span
                          style={{
                            color: style.textColorSecondary,
                            fontSize: 12,
                          }}
                        >
                          拖入图片替换
                        </span>
                      )}
                      {isDragOver && (
                        <div className="FileReplace__DropOverlay">
                          松开即可上传并替换 #{index + 1}
                        </div>
                      )}
                    </div>
                  </Spin>

                  <div className="FileReplace__CardBody">
                    <Tooltip title={file.name}>
                      <div className="FileReplace__FileName">{file.name}</div>
                    </Tooltip>
                    {replacement && (
                      <Tooltip title={`新图：${replacement.staged.name}`}>
                        <div className="FileReplace__StagedName">
                          → {replacement.staged.name}
                        </div>
                      </Tooltip>
                    )}
                    <div className="FileReplace__CardFooter">
                      <Button
                        size="small"
                        disabled={isUploading || committing}
                        onClick={() => {
                          pickingTargetIndexRef.current = index;
                          fileInputRef.current?.click();
                        }}
                      >
                        选图替换
                      </Button>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {replacement && (
                          <Button
                            size="small"
                            type="link"
                            style={{ padding: '0 4px' }}
                            onClick={() => undoReplacement(file.id, false)}
                          >
                            撤销
                          </Button>
                        )}
                        <Button
                          size="small"
                          type="link"
                          danger={!isDeleted}
                          style={{ padding: '0 4px' }}
                          onClick={() => toggleDelete(file.id)}
                        >
                          {isDeleted ? '恢复' : '删除'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </Spin>
      </div>

      {/* 默认隐藏的底部临时媒体区：展开时从下方弹出并将上方卡片区整体推上去，不遮挡卡片 */}
      <div
        className={`FileReplace__BottomDock ${
          stagingOpen ? 'FileReplace__BottomDock--open' : ''
        }`}
        aria-hidden={!stagingOpen}
      >
        <div className="FileReplace__DockHeader">
          <div>
            <span className="FileReplace__DockTitle">
              临时媒体区 ({stagingItems.length})
            </span>
            <span className="FileReplace__DockHint">
              拖入图片暂存，或直接把暂存卡片拖到上方任意页面完成替换
            </span>
          </div>
          <Button
            size="small"
            type="link"
            onClick={() => setStagingOpen(false)}
          >
            收起
          </Button>
        </div>

        <div className="FileReplace__DockBody">
          <div
            className={`FileReplace__StagingDrop ${
              dragOverStaging ? 'FileReplace__StagingDrop--active' : ''
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverStaging(true);
            }}
            onDragLeave={() => setDragOverStaging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverStaging(false);
              const dropped = e.dataTransfer.files
                ? Array.from(e.dataTransfer.files)
                : [];
              if (dropped.length > 0) {
                uploadToStagingOnly(dropped);
              }
            }}
          >
            <Upload
              accept="image/*"
              multiple
              showUploadList={false}
              beforeUpload={(file, fileList) => {
                if (file === fileList[0]) {
                  uploadToStagingOnly(fileList);
                }
                return false;
              }}
            >
              <Button size="small" type="link">
                点击选择或拖入图片暂存
              </Button>
            </Upload>
            <div style={{ fontSize: 11 }}>支持批量拖入</div>
          </div>

          <Spin spinning={stagingUploadingCount > 0} wrapperClassName="FileReplace__StagingStrip">
            <div className="FileReplace__StagingStrip">
              {stagingItems.length === 0 ? (
                <div
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: style.textColorSecondary,
                    fontSize: 13,
                  }}
                >
                  暂无暂存图片
                </div>
              ) : (
                stagingItems.map((item) => (
                  <div
                    key={item.stagedId}
                    className="FileReplace__StagingCard"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/x-moeflow-staged',
                        item.stagedId,
                      );
                    }}
                  >
                    <img
                      className="FileReplace__StagingThumb"
                      src={item.previewUrl}
                      alt={item.name}
                    />
                    <Tooltip title={item.name}>
                      <div
                        style={{
                          fontSize: 12,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 4,
                        }}
                      >
                        {item.name}
                      </div>
                    </Tooltip>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: 2,
                      }}
                    >
                      <span
                        style={{ fontSize: 11, color: style.textColorSecondary }}
                      >
                        {item.fileSize} KB
                      </span>
                      <Button
                        size="small"
                        type="link"
                        danger
                        style={{ padding: 0, height: 'auto', fontSize: 11 }}
                        onClick={() =>
                          setStagingItems((prev) =>
                            prev.filter((x) => x.stagedId !== item.stagedId),
                          )
                        }
                      >
                        移除
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Spin>
        </div>
      </div>
    </div>
  );
};
