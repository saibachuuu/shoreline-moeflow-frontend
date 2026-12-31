import { css } from '@emotion/core';
import {
  Alert,
  Badge,
  Button,
  Empty,
  Modal,
  Select,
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
import { moveFile, moveFilesToSlot, sortFilesByIds } from '@/utils/fileOrder';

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

type DragDropMode = 'reorder' | 'replace';

interface ReorderIndicator {
  cardId: string;
  side: 'left' | 'right';
  insertIndex: number;
}

const ORDER_DRAG_MIME = 'application/x-moeflow-order-file';
const STAGED_DRAG_MIME = 'application/x-moeflow-staged';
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

function hasTransferType(dataTransfer: DataTransfer, type: string): boolean {
  return Array.from(dataTransfer.types || []).includes(type);
}

export const FileReplaceEditor = ({ projectID, onClose }: Props) => {
  const batchId = useMemo(
    () => `replace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    [],
  );

  const [files, setFiles] = useState<File[]>([]);
  const [initialIds, setInitialIds] = useState<string[]>([]);
  const [defaultIds, setDefaultIds] = useState<string[]>([]);
  const [initialHasManualOrder, setInitialHasManualOrder] = useState(false);
  const [resetToDefault, setResetToDefault] = useState(false);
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
  const [dragOverState, setDragOverState] = useState<{
    fileId: string;
    mode: DragDropMode;
  } | null>(null);
  const [reorderIndicator, setReorderIndicator] =
    useState<ReorderIndicator | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectionAnchorId, setSelectionAnchorId] = useState<string | null>(
    null,
  );
  const [draggingIds, setDraggingIds] = useState<Set<string>>(new Set());
  const [dragOverStaging, setDragOverStaging] = useState(false);

  const draggedFileIdsRef = useRef<Set<string>>(new Set());
  const draggedStagedIdRef = useRef<string | null>(null);
  const createdObjectUrls = useRef<string[]>([]);
  const hasStagedAny = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickingTargetIndexRef = useRef<number>(0);

  const fileCount = files.length;
  const positionOptions = useMemo(
    () =>
      Array.from({ length: fileCount }, (_, index) => ({
        value: index,
        label: String(index + 1),
      })),
    [fileCount],
  );

  const orderChanged =
    files.some((file, index) => file.id !== initialIds[index]) ||
    (resetToDefault && initialHasManualOrder);
  const replaceCount = Object.keys(replacements).length;
  const deleteCount = deletedIds.size;
  const replaceOrDeleteCount = replaceCount + deleteCount;
  const hasChangesToCommit = orderChanged || replaceOrDeleteCount > 0;
  const uploadingAny =
    uploadingFileIds.size > 0 || stagingUploadingCount > 0;
  const dirty = hasChangesToCommit || stagingItems.length > 0;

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
          defaultFileIds: string[];
          version: string;
        };
        setFiles(snapshot.files);
        setInitialIds(snapshot.files.map((file) => file.id));
        setDefaultIds(snapshot.defaultFileIds || []);
        setInitialHasManualOrder(
          snapshot.files.some((file) => file.manualOrder != null),
        );
        setResetToDefault(false);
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && selectedIds.size > 0) {
        setSelectedIds(new Set());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIds.size]);

  const makePreviewUrl = (rawFile: globalThis.File): string => {
    const url = URL.createObjectURL(rawFile);
    createdObjectUrls.current.push(url);
    return url;
  };

  const getDropMode = (dataTransfer: DataTransfer): DragDropMode | null => {
    if (
      draggedFileIdsRef.current.size > 0 ||
      hasTransferType(dataTransfer, ORDER_DRAG_MIME)
    ) {
      return 'reorder';
    }
    if (
      draggedStagedIdRef.current ||
      hasTransferType(dataTransfer, STAGED_DRAG_MIME)
    ) {
      return 'replace';
    }
    if (hasTransferType(dataTransfer, 'Files')) {
      return 'replace';
    }
    return null;
  };

  const isExternalFileDrag = (dataTransfer: DataTransfer): boolean =>
    draggedFileIdsRef.current.size === 0 &&
    !draggedStagedIdRef.current &&
    !hasTransferType(dataTransfer, ORDER_DRAG_MIME) &&
    !hasTransferType(dataTransfer, STAGED_DRAG_MIME) &&
    hasTransferType(dataTransfer, 'Files');

  const wouldReorderChange = (
    movingIds: ReadonlySet<string>,
    insertIndex: number,
  ): boolean => {
    if (movingIds.size === 0) return false;
    const next = moveFilesToSlot(files, movingIds, insertIndex);
    return next.some((item, idx) => item.id !== files[idx]?.id);
  };

  const moveSelectedToSlot = (
    movingIds: ReadonlySet<string>,
    insertIndex: number,
  ) => {
    if (committing || movingIds.size === 0) return;
    if (!wouldReorderChange(movingIds, insertIndex)) return;
    setResetToDefault(false);
    setFiles((current) => moveFilesToSlot(current, movingIds, insertIndex));
  };

  const handleCardClick = (
    e: React.MouseEvent<HTMLElement>,
    fileId: string,
    index: number,
  ) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, input, select, .ant-select, .FileReplace__PositionLabel',
      )
    ) {
      return;
    }

    // 仅支持 Shift 连续区间多选，不支持 Ctrl/Meta 零散多选
    if (e.shiftKey) {
      e.preventDefault();
      const anchorIndex = selectionAnchorId
        ? files.findIndex((f) => f.id === selectionAnchorId)
        : -1;
      const start = anchorIndex >= 0 ? Math.min(anchorIndex, index) : index;
      const end = anchorIndex >= 0 ? Math.max(anchorIndex, index) : index;
      const next = new Set<string>();
      for (let i = start; i <= end; i++) {
        next.add(files[i].id);
      }
      setSelectedIds(next);
      if (anchorIndex < 0) {
        setSelectionAnchorId(fileId);
      }
      return;
    }

    setSelectedIds(new Set([fileId]));
    setSelectionAnchorId(fileId);
  };

  const moveTo = (id: string, position: number) => {
    const from = files.findIndex((file) => file.id === id);
    if (
      committing ||
      from < 0 ||
      from === position ||
      position < 0 ||
      position >= files.length
    ) {
      return;
    }
    setResetToDefault(false);
    setFiles((current) =>
      moveFile(
        current,
        current.findIndex((file) => file.id === id),
        position,
      ),
    );
  };

  const autoSort = () => {
    if (committing || files.length === 0) return;
    setFiles((current) => sortFilesByIds(current, defaultIds));
    setResetToDefault(true);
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
      title: '放弃未保存的排序与替换修改？',
      content: '未提交的排序调整将被还原，已上传的暂存文件也会被清理，不会影响现有项目文件。',
      okText: '放弃',
      cancelText: '继续编辑',
      onOk: () => onClose(false),
    });
  };

  const handleCommit = async () => {
    if (committing || uploadingAny || !hasChangesToCommit || !version) return;
    setCommitting(true);
    try {
      // 仅改顺序（含自动排序恢复默认）时走轻量排序接口，避免产生多余的替换快照
      if (replaceOrDeleteCount === 0) {
        const res = await api.file.saveFileOrder(
          projectID,
          files.map((file) => file.id),
          version,
          resetToDefault,
        );
        message.success(res.data.message || '排序已保存');
        onClose(true);
        return;
      }

      // 含替换或删除时，按当前卡片顺序一次性原子提交顺序 + 替换 + 删除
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
        res.data.message || `已保存（替换 ${res.data.replaced} 页）`,
      );
      onClose(true);
    } catch (error: any) {
      error?.default?.();
    } finally {
      setCommitting(false);
    }
  };

  const summaryParts = [`共 ${files.length} 页`];
  if (orderChanged) summaryParts.push('已调序');
  if (replaceCount > 0) summaryParts.push(`替换 ${replaceCount} 页`);
  if (deleteCount > 0) summaryParts.push(`删除 ${deleteCount} 页`);

  return (
    <section
      aria-label="排序与替换"
      className="FileReplaceEditor"
      css={css`
        flex: 1 1 0;
        min-height: 0;
        width: 100%;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        color: ${style.textColor};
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
          padding: 0 6px;
        }
        .FileReplace__Card {
          position: relative;
          display: flex;
          flex-direction: column;
          border: 2px solid ${style.borderColorBase};
          border-radius: 8px;
          overflow: visible;
          cursor: grab;
          user-select: none;
          background: ${style.backgroundColorLight};
          transition: border-color 0.15s ease, box-shadow 0.15s ease,
            background-color 0.15s ease, opacity 0.15s ease;
        }
        .FileReplace__Card:hover {
          border-color: ${style.primaryColorLighter};
        }
        .FileReplace__Card--selected {
          border-color: #1890ff;
          box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.22);
        }
        .FileReplace__Card--dragging {
          opacity: 0.42;
        }
        .FileReplace__Card--replaced {
          border-color: ${style.primaryColor};
          box-shadow: 0 2px 10px rgba(255, 101, 124, 0.16);
        }
        .FileReplace__Card--selected.FileReplace__Card--replaced {
          border-color: #1890ff;
          box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.28);
        }
        .FileReplace__Card--deleted {
          border-color: ${style.errorColor};
          opacity: 0.65;
        }
        .FileReplace__Card--replace-over {
          border-style: dashed;
          border-color: ${style.primaryColor};
          box-shadow: 0 0 0 3px rgba(255, 101, 124, 0.22);
        }
        .FileReplace__DropLine {
          position: absolute;
          top: -4px;
          bottom: -4px;
          width: 4px;
          border-radius: 2px;
          background: ${style.primaryColor};
          box-shadow: 0 0 8px rgba(255, 101, 124, 0.7);
          pointer-events: none;
          z-index: 12;
        }
        .FileReplace__DropLine::before,
        .FileReplace__DropLine::after {
          content: '';
          position: absolute;
          left: 50%;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: ${style.primaryColor};
          transform: translateX(-50%);
        }
        .FileReplace__DropLine::before {
          top: -3px;
        }
        .FileReplace__DropLine::after {
          bottom: -3px;
        }
        .FileReplace__DropLine--left {
          left: -10px;
        }
        .FileReplace__DropLine--right {
          right: -10px;
        }
        .FileReplace__ThumbBox {
          position: relative;
          height: 170px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.04);
          border-radius: 6px 6px 0 0;
          overflow: hidden;
        }
        .FileReplace__Thumb {
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
          user-select: none;
          filter: brightness(calc(1 - var(--image-darkness, 0)));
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
        .FileReplace__PositionLabel {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          color: ${style.textColorSecondary};
          user-select: none;
        }
        .FileReplace__PositionLabel .ant-select {
          flex: 1;
          min-width: 0;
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
          user-select: none;
        }
      `}
    >
      <Prompt
        when={dirty && !committing}
        message="有未保存的排序或文件替换改动，确定要离开吗？"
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
            <span className="FileReplace__Title">排序与替换</span>
            <Tag color={hasChangesToCommit ? 'magenta' : 'default'}>
              {summaryParts.join(' · ')}
            </Tag>
            {selectedIds.size > 0 && (
              <Tag
                color="blue"
                closable
                onClose={(e) => {
                  e.preventDefault();
                  setSelectedIds(new Set());
                }}
              >
                已选 {selectedIds.size} 页
              </Tag>
            )}
          </div>

          <div className="FileReplace__Actions">
            <Button
              disabled={loading || committing || !version || files.length === 0}
              onClick={autoSort}
            >
              自动排序
            </Button>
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
              disabled={loading || uploadingAny || !hasChangesToCommit}
              onClick={handleCommit}
            >
              保存修改
            </Button>
          </div>
        </div>

        <Alert
          type="info"
          showIcon
          message={
            resetToDefault
              ? '已按默认文件名顺序排列。点击「保存修改」后生效（仅调整顺序时将清空手动顺序恢复默认）；继续拖拽卡片或修改序号会改为自定义顺序。'
              : '单击卡片选中、按住 Shift 点击可连续多选，拖拽单张或多张卡片到两张卡片之间（粉色竖线处）可调整顺序；从电脑文件夹拖入图片到卡片上方（或从下方「临时媒体区」拖入）可上传并替换该页。'
          }
        />
      </div>

      <div
        className="FileReplace__Content"
        onClick={(e) => {
          if (
            e.target === e.currentTarget ||
            (e.target as HTMLElement).classList.contains('FileReplace__Grid')
          ) {
            if (selectedIds.size > 0) setSelectedIds(new Set());
          }
        }}
      >
        <Spin spinning={loading}>
          {files.length === 0 && !loading ? (
            <Empty description="当前项目暂无图片文件" />
          ) : (
            <div
              className="FileReplace__Grid"
              onDragOver={(e) => {
                if (committing) return;
                if (getDropMode(e.dataTransfer) === 'reorder') {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }
              }}
              onDrop={(e) => {
                if (getDropMode(e.dataTransfer) !== 'reorder') return;
                e.preventDefault();
                const moving = new Set(draggedFileIdsRef.current);
                const targetSlot = reorderIndicator?.insertIndex;
                draggedFileIdsRef.current = new Set();
                setDraggingIds(new Set());
                setReorderIndicator(null);
                if (targetSlot !== undefined && moving.size > 0) {
                  moveSelectedToSlot(moving, targetSlot);
                }
              }}
            >
              {files.map((file, index) => {
                const replacement = replacements[file.id];
                const isDeleted = deletedIds.has(file.id);
                const isUploading = uploadingFileIds.has(file.id);
                const isSelected = selectedIds.has(file.id);
                const isDragging = draggingIds.has(file.id);
                const isReplaceOver =
                  dragOverState?.fileId === file.id &&
                  dragOverState.mode === 'replace';
                const dropLineSide =
                  reorderIndicator?.cardId === file.id
                    ? reorderIndicator.side
                    : null;
                const existingThumb =
                  file.coverUrl && file.coverUrl !== 'generating'
                    ? file.coverUrl
                    : file.url;
                const previewSrc =
                  replacement?.staged.previewUrl || existingThumb;

                return (
                  <article
                    key={file.id}
                    draggable={!committing && !isUploading}
                    data-drop={isReplaceOver ? 'replace' : undefined}
                    className={[
                      'FileReplace__Card',
                      isSelected ? 'FileReplace__Card--selected' : '',
                      isDragging ? 'FileReplace__Card--dragging' : '',
                      replacement ? 'FileReplace__Card--replaced' : '',
                      isDeleted ? 'FileReplace__Card--deleted' : '',
                      isReplaceOver ? 'FileReplace__Card--replace-over' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={(e) => handleCardClick(e, file.id, index)}
                    onDragStart={(e) => {
                      if (committing || isUploading) {
                        e.preventDefault();
                        return;
                      }
                      const nextMoving =
                        selectedIds.has(file.id) && selectedIds.size > 1
                          ? new Set(selectedIds)
                          : new Set([file.id]);
                      if (!selectedIds.has(file.id)) {
                        setSelectedIds(new Set([file.id]));
                        setSelectionAnchorId(file.id);
                      }
                      draggedFileIdsRef.current = nextMoving;
                      draggedStagedIdRef.current = null;
                      setDraggingIds(nextMoving);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData(
                        ORDER_DRAG_MIME,
                        Array.from(nextMoving).join(','),
                      );
                    }}
                    onDragOver={(e) => {
                      if (committing) return;
                      const mode = getDropMode(e.dataTransfer);
                      if (!mode) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (mode === 'reorder') {
                        e.dataTransfer.dropEffect = 'move';
                        const rect = e.currentTarget.getBoundingClientRect();
                        const side: 'left' | 'right' =
                          e.clientX < rect.left + rect.width / 2
                            ? 'left'
                            : 'right';
                        const insertIndex = side === 'left' ? index : index + 1;
                        if (!wouldReorderChange(draggedFileIdsRef.current, insertIndex)) {
                          if (reorderIndicator !== null) {
                            setReorderIndicator(null);
                          }
                          return;
                        }
                        if (
                          reorderIndicator?.cardId !== file.id ||
                          reorderIndicator?.side !== side ||
                          reorderIndicator?.insertIndex !== insertIndex
                        ) {
                          setReorderIndicator({
                            cardId: file.id,
                            side,
                            insertIndex,
                          });
                        }
                        return;
                      }

                      e.dataTransfer.dropEffect = 'copy';
                      if (
                        dragOverState?.fileId !== file.id ||
                        dragOverState?.mode !== mode
                      ) {
                        setDragOverState({ fileId: file.id, mode });
                      }
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDragOverState((prev) =>
                          prev?.fileId === file.id ? null : prev,
                        );
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const mode = getDropMode(e.dataTransfer);
                      setDragOverState(null);

                      if (mode === 'reorder') {
                        const raw = e.dataTransfer.getData(ORDER_DRAG_MIME);
                        const moving =
                          draggedFileIdsRef.current.size > 0
                            ? new Set(draggedFileIdsRef.current)
                            : new Set(raw ? raw.split(',').filter(Boolean) : []);
                        const rect = e.currentTarget.getBoundingClientRect();
                        const insertIndex =
                          e.clientX < rect.left + rect.width / 2
                            ? index
                            : index + 1;
                        draggedFileIdsRef.current = new Set();
                        setDraggingIds(new Set());
                        setReorderIndicator(null);
                        if (moving.size > 0) {
                          moveSelectedToSlot(moving, insertIndex);
                        }
                        return;
                      }

                      if (mode === 'replace') {
                        const stagedId =
                          draggedStagedIdRef.current ||
                          e.dataTransfer.getData(STAGED_DRAG_MIME);
                        draggedStagedIdRef.current = null;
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
                      }
                    }}
                    onDragEnd={() => {
                      draggedFileIdsRef.current = new Set();
                      setDraggingIds(new Set());
                      setReorderIndicator(null);
                      setDragOverState(null);
                    }}
                  >
                    {dropLineSide && (
                      <div
                        className={`FileReplace__DropLine FileReplace__DropLine--${dropLineSide}`}
                      />
                    )}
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
                            已替换 · 待保存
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
                            draggable={false}
                            loading="lazy"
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
                        {isReplaceOver && (
                          <div className="FileReplace__DropOverlay">
                            {draggedStagedIdRef.current
                              ? `松开即可替换 #${index + 1}`
                              : `松开即可上传并替换 #${index + 1}`}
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
                      <label
                        className="FileReplace__PositionLabel"
                        onDragStart={(e) => e.stopPropagation()}
                      >
                        <span>顺序</span>
                        <Select
                          size="small"
                          aria-label={`顺序 ${file.name}`}
                          style={{ width: '100%' }}
                          disabled={committing || isUploading}
                          value={index}
                          options={positionOptions}
                          showSearch
                          optionFilterProp="label"
                          onChange={(position) => moveTo(file.id, position)}
                        />
                      </label>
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
                  </article>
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
              if (!isExternalFileDrag(e.dataTransfer)) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              setDragOverStaging(true);
            }}
            onDragLeave={() => setDragOverStaging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverStaging(false);
              if (!isExternalFileDrag(e.dataTransfer)) return;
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

          <Spin
            spinning={stagingUploadingCount > 0}
            wrapperClassName="FileReplace__StagingStrip"
          >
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
                      draggedStagedIdRef.current = item.stagedId;
                      draggedFileIdsRef.current = new Set();
                      e.dataTransfer.effectAllowed = 'copy';
                      e.dataTransfer.setData(STAGED_DRAG_MIME, item.stagedId);
                    }}
                    onDragEnd={() => {
                      draggedStagedIdRef.current = null;
                      setDragOverState(null);
                    }}
                  >
                    <img
                      className="FileReplace__StagingThumb"
                      src={item.previewUrl}
                      alt={item.name}
                      draggable={false}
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
    </section>
  );
};
