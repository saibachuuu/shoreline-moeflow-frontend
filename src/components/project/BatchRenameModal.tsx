import { css } from '@emotion/core';
import {
  Alert,
  Button,
  Checkbox,
  Empty,
  Input,
  InputNumber,
  Modal,
  Popover,
  Radio,
  Select,
  Spin,
  Tooltip,
  message,
} from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { api, resultTypes } from '@/apis';
import { FILE_TYPE } from '@/constants';
import { File } from '@/interfaces';
import style from '@/style';
import { toLowerCamelCase } from '@/utils';
import {
  BatchRenameOptions,
  computeBatchRenamePreviews,
  DEFAULT_BATCH_RENAME_OPTIONS,
  hasRandomPlaceholder,
  RenameApplyTo,
  RenameTextFormat,
  REPLACE_PLACEHOLDER_GROUPS,
  SEARCH_REGEX_HELP_ITEMS,
} from '@/utils/batchRename';

interface Props {
  visible: boolean;
  projectID: string;
  initialSelectedIds?: string[];
  onClose: (renamed: boolean) => void;
}

type PreviewFilter = 'all' | 'changed' | 'error';

export const BatchRenameModal = ({
  visible,
  projectID,
  initialSelectedIds = [],
  onClose,
}: Props) => {
  const [files, setFiles] = useState<File[]>([]);
  const [version, setVersion] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [options, setOptions] = useState<BatchRenameOptions>(
    DEFAULT_BATCH_RENAME_OPTIONS,
  );
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [manualOverrides, setManualOverrides] = useState<Map<string, string>>(
    new Map(),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [filter, setFilter] = useState<PreviewFilter>('all');
  const [searchHelpOpen, setSearchHelpOpen] = useState(false);
  const [replaceHelpOpen, setReplaceHelpOpen] = useState(false);
  const [sessionDate, setSessionDate] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const source = axios.CancelToken.source();
    setLoading(true);
    setOptions({
      ...DEFAULT_BATCH_RENAME_OPTIONS,
      randomSeed: Date.now(),
    });
    setSessionDate(new Date());
    setManualOverrides(new Map());
    setEditingId(null);
    setFilter('all');
    setSearchHelpOpen(false);
    setReplaceHelpOpen(false);

    api.file
      .getBatchRenameSnapshot(projectID, { cancelToken: source.token })
      .then(({ data }) => {
        if (!active) return;
        const snapshot = toLowerCamelCase(data) as {
          files: File[];
          version: string;
        };
        setFiles(snapshot.files);
        setVersion(snapshot.version);
        if (initialSelectedIds.length > 0) {
          const validIds = new Set(snapshot.files.map((f) => f.id));
          const preselected = initialSelectedIds.filter((id) =>
            validIds.has(id),
          );
          setCheckedIds(
            preselected.length > 0
              ? new Set(preselected)
              : new Set(snapshot.files.map((f) => f.id)),
          );
        } else {
          setCheckedIds(new Set(snapshot.files.map((f) => f.id)));
        }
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, projectID]);

  const { items: previews, regexError } = useMemo(
    () =>
      computeBatchRenamePreviews(
        files,
        checkedIds,
        options,
        manualOverrides,
        sessionDate,
      ),
    [files, checkedIds, options, manualOverrides, sessionDate],
  );

  const stats = useMemo(() => {
    let checkedCount = 0;
    let changedCount = 0;
    let errorCount = 0;
    for (const item of previews) {
      if (item.checked) checkedCount++;
      if (item.changed) changedCount++;
      if (item.error) errorCount++;
    }
    return { checkedCount, changedCount, errorCount };
  }, [previews]);

  const filteredPreviews = useMemo(() => {
    if (filter === 'changed') {
      return previews.filter((item) => item.changed);
    }
    if (filter === 'error') {
      return previews.filter((item) => Boolean(item.error));
    }
    return previews;
  }, [previews, filter]);

  const updateOption = <K extends keyof BatchRenameOptions>(
    key: K,
    value: BatchRenameOptions[K],
  ) => {
    setOptions((prev) => ({ ...prev, [key]: value }));
  };

  const insertSearchToken = (token: string) => {
    setOptions((prev) => ({
      ...prev,
      useRegex: true,
      search: prev.search + token,
    }));
  };

  const insertToken = (token: string) => {
    setOptions((prev) => ({
      ...prev,
      replace: prev.replace + token,
    }));
  };

  const applySequentialTemplate = () => {
    setOptions((prev) => ({
      ...prev,
      search: '(.*)',
      replace: '${}',
      useRegex: true,
      matchAll: false,
      applyTo: 'filename',
    }));
  };

  const toggleChecked = (fileId: string, nextChecked: boolean) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (nextChecked) next.add(fileId);
      else next.delete(fileId);
      return next;
    });
  };

  const selectAll = () => {
    setCheckedIds(new Set(files.map((f) => f.id)));
  };

  const invertSelection = () => {
    setCheckedIds((prev) => {
      const next = new Set<string>();
      for (const f of files) {
        if (!prev.has(f.id)) next.add(f.id);
      }
      return next;
    });
  };

  const selectChangedOnly = () => {
    setCheckedIds(
      new Set(previews.filter((p) => p.changed).map((p) => p.file.id)),
    );
  };

  const commitInlineEdit = (fileId: string) => {
    const trimmed = editingValue;
    setManualOverrides((prev) => {
      const next = new Map(prev);
      next.set(fileId, trimmed);
      return next;
    });
    setEditingId(null);
  };

  const clearManualOverride = (fileId: string) => {
    setManualOverrides((prev) => {
      const next = new Map(prev);
      next.delete(fileId);
      return next;
    });
  };

  const handleApply = async () => {
    if (saving || stats.changedCount === 0 || stats.errorCount > 0 || regexError) {
      return;
    }
    const changedItems = previews
      .filter((item) => item.checked && item.changed)
      .map((item) => ({
        fileId: item.file.id,
        name: item.newName,
      }));

    if (changedItems.length === 0) return;

    setSaving(true);
    try {
      const res = await api.file.batchRenameFiles(
        projectID,
        version,
        changedItems,
      );
      message.success(
        res.data.message || `成功重命名 ${res.data.renamed} 个文件`,
      );
      onClose(true);
    } catch (error: any) {
      error?.default?.();
    } finally {
      setSaving(false);
    }
  };

  const canApply =
    !loading &&
    !saving &&
    !regexError &&
    stats.changedCount > 0 &&
    stats.errorCount === 0;

  return (
    <Modal
      visible={visible}
      title="批量重命名 (PowerRename)"
      width={980}
      destroyOnClose
      maskClosable={!saving}
      onCancel={() => !saving && onClose(false)}
      footer={null}
      bodyStyle={{ padding: '16px 20px' }}
    >
      <div
        css={css`
          display: flex;
          flex-direction: column;
          gap: 14px;
          .BatchRename__Body {
            display: flex;
            gap: 16px;
            flex-wrap: wrap;
            align-items: stretch;
          }
          .BatchRename__Controls {
            width: 330px;
            flex: 0 0 330px;
            display: flex;
            flex-direction: column;
            gap: 12px;
            padding: 14px;
            border: 1px solid ${style.borderColorBase};
            border-radius: 8px;
            background: ${style.backgroundColorLight};
          }
          .BatchRename__Preview {
            flex: 1;
            min-width: 400px;
            display: flex;
            flex-direction: column;
            border: 1px solid ${style.borderColorBase};
            border-radius: 8px;
            overflow: hidden;
          }
          .BatchRename__FieldLabel {
            font-size: 12px;
            font-weight: 600;
            color: ${style.textColorLight};
            margin-bottom: 4px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .BatchRename__Toggles {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-top: 6px;
          }
          .BatchRename__InputRow {
            display: flex;
            align-items: center;
            gap: 6px;
          }
          .BatchRename__HelpBtn {
            flex: none;
            color: ${style.textColorSecondary};
          }
          .BatchRename__HelpBtn:hover {
            color: ${style.primaryColor};
          }
          .BatchRename__EnumRow {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
          }
          .BatchRename__EnumCellLabel {
            font-size: 11px;
            color: ${style.textColorSecondary};
            margin-bottom: 2px;
          }
          .BatchRename__PreviewHeader {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 8px;
            padding: 10px 12px;
            border-bottom: 1px solid ${style.borderColorBase};
            background: ${style.backgroundColorLight};
          }
          .BatchRename__PreviewList {
            height: 430px;
            overflow-y: auto;
            padding: 6px 0;
          }
          .BatchRename__Row {
            display: grid;
            grid-template-columns: 28px 1fr 22px 1fr auto;
            align-items: center;
            gap: 8px;
            padding: 7px 12px;
            border-bottom: 1px solid ${style.borderColorLight};
            font-size: 13px;
            transition: background 0.15s ease;
          }
          .BatchRename__Row:hover {
            background: ${style.hoverColor};
          }
          .BatchRename__Row--changed {
            border-left: 3px solid ${style.primaryColor};
            padding-left: 9px;
          }
          .BatchRename__Row--error {
            background: rgba(245, 34, 45, 0.08);
            border-left: 3px solid ${style.errorColor};
            padding-left: 9px;
          }
          .BatchRename__Name {
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            word-break: break-all;
          }
          .BatchRename__Name--old {
            color: ${style.textColorSecondary};
          }
          .BatchRename__Name--changed {
            color: ${style.primaryColor};
            font-weight: 600;
          }
          .BatchRename__Name--error {
            color: ${style.errorColor};
            font-weight: 600;
          }
          .BatchRename__Arrow {
            text-align: center;
            color: ${style.textColorSecondary};
            font-size: 12px;
          }
          .BatchRename__RowActions {
            display: flex;
            align-items: center;
            gap: 4px;
          }
          .BatchRename__Footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 12px;
            padding-top: 4px;
          }
          @media (max-width: 820px) {
            .BatchRename__Controls {
              width: 100%;
              flex: 1 1 100%;
            }
            .BatchRename__Preview {
              min-width: 100%;
            }
          }
        `}
      >
        <Spin spinning={loading}>
          <div className="BatchRename__Body">
            {/* 左侧控制面板 */}
            <div className="BatchRename__Controls">
              <div>
                <div className="BatchRename__FieldLabel">
                  <span>查找</span>
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0, height: 'auto', fontSize: 12 }}
                    onClick={applySequentialTemplate}
                  >
                    一键序号模板
                  </Button>
                </div>
                <div className="BatchRename__InputRow">
                  <Input
                    allowClear
                    placeholder={
                      options.useRegex
                        ? '输入正则表达式，如 (.*)'
                        : '输入要查找的文本'
                    }
                    value={options.search}
                    onChange={(e) => updateOption('search', e.target.value)}
                  />
                  <Popover
                    trigger="click"
                    placement="rightTop"
                    open={searchHelpOpen}
                    onOpenChange={setSearchHelpOpen}
                    content={
                      <div
                        style={{
                          width: 340,
                          maxHeight: 320,
                          overflowY: 'auto',
                          paddingRight: 4,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13,
                            marginBottom: 8,
                          }}
                        >
                          常用正则表达式语法（点击插入）
                        </div>
                        {SEARCH_REGEX_HELP_ITEMS.map((item) => (
                          <div
                            key={item.token}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '5px 0',
                            }}
                          >
                            <Button
                              size="small"
                              style={{
                                fontFamily: 'monospace',
                                minWidth: 88,
                                textAlign: 'left',
                              }}
                              onClick={() => insertSearchToken(item.token)}
                            >
                              {item.token}
                            </Button>
                            <span style={{ fontSize: 12 }}>
                              {item.description}
                            </span>
                          </div>
                        ))}
                      </div>
                    }
                  >
                    <Tooltip title="展开正则表达式示例">
                      <Button
                        type="text"
                        size="small"
                        className="BatchRename__HelpBtn"
                        icon={<InfoCircleOutlined />}
                      />
                    </Tooltip>
                  </Popover>
                </div>
                {regexError && (
                  <Alert
                    type="error"
                    showIcon
                    message={regexError}
                    style={{ marginTop: 6, padding: '4px 8px', fontSize: 12 }}
                  />
                )}
                <div className="BatchRename__Toggles">
                  <Tooltip title="支持正则表达式与 $1, $2 捕获组">
                    <Checkbox
                      checked={options.useRegex}
                      onChange={(e) => updateOption('useRegex', e.target.checked)}
                    >
                      正则 (.*)
                    </Checkbox>
                  </Tooltip>
                  <Checkbox
                    checked={options.caseSensitive}
                    onChange={(e) =>
                      updateOption('caseSensitive', e.target.checked)
                    }
                  >
                    区分大小写
                  </Checkbox>
                  <Checkbox
                    checked={options.matchAll}
                    onChange={(e) => updateOption('matchAll', e.target.checked)}
                  >
                    全部匹配
                  </Checkbox>
                </div>
              </div>

              <div>
                <div className="BatchRename__FieldLabel">
                  <span>替换为</span>
                  {hasRandomPlaceholder(options.replace) && (
                    <Button
                      type="link"
                      size="small"
                      style={{ padding: 0, height: 'auto', fontSize: 12 }}
                      onClick={() =>
                        updateOption(
                          'randomSeed',
                          (options.randomSeed ?? 1) + 1,
                        )
                      }
                    >
                      重新随机
                    </Button>
                  )}
                </div>
                <div className="BatchRename__InputRow">
                  <Input
                    allowClear
                    placeholder="输入替换内容，点右侧图标展开占位符"
                    value={options.replace}
                    onChange={(e) => updateOption('replace', e.target.value)}
                  />
                  <Popover
                    trigger="click"
                    placement="rightTop"
                    open={replaceHelpOpen}
                    onOpenChange={setReplaceHelpOpen}
                    content={
                      <div
                        style={{
                          width: 470,
                          maxWidth: '72vw',
                          maxHeight: 420,
                          overflowY: 'auto',
                          paddingRight: 6,
                        }}
                      >
                        {REPLACE_PLACEHOLDER_GROUPS.map((group, gIdx) => (
                          <div
                            key={group.title}
                            style={{ marginTop: gIdx === 0 ? 0 : 14 }}
                          >
                            <div
                              style={{
                                fontWeight: 600,
                                fontSize: 13,
                                marginBottom: 8,
                              }}
                            >
                              {group.title}
                            </div>
                            {group.items.map((item) => (
                              <div
                                key={item.token}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 10,
                                  padding: '4px 0',
                                }}
                              >
                                <Button
                                  size="small"
                                  style={{
                                    fontFamily: 'monospace',
                                    flex: 'none',
                                  }}
                                  onClick={() => insertToken(item.token)}
                                >
                                  {item.token}
                                </Button>
                                <span
                                  style={{
                                    fontSize: 12,
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {item.description}
                                </span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    }
                  >
                    <Tooltip title="展开占位符与示例">
                      <Button
                        type="text"
                        size="small"
                        className="BatchRename__HelpBtn"
                        icon={<InfoCircleOutlined />}
                      />
                    </Tooltip>
                  </Popover>
                </div>
              </div>

              <div>
                <div className="BatchRename__FieldLabel">
                  <span>应用范围</span>
                </div>
                <Radio.Group
                  size="small"
                  buttonStyle="solid"
                  value={options.applyTo}
                  onChange={(e) =>
                    updateOption('applyTo', e.target.value as RenameApplyTo)
                  }
                >
                  <Radio.Button value="filename">仅文件名</Radio.Button>
                  <Radio.Button value="extension">仅扩展名</Radio.Button>
                  <Radio.Button value="both">全部</Radio.Button>
                </Radio.Group>
              </div>

              <div>
                <div className="BatchRename__FieldLabel">
                  <span>文本大小写格式</span>
                </div>
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={options.textFormat}
                  onChange={(val) =>
                    updateOption('textFormat', val as RenameTextFormat)
                  }
                >
                  <Select.Option value="none">保持原样</Select.Option>
                  <Select.Option value="lower">全部小写 (abc)</Select.Option>
                  <Select.Option value="upper">全部大写 (ABC)</Select.Option>
                  <Select.Option value="title">单词首字母大写 (Abc Def)</Select.Option>
                  <Select.Option value="sentence">句首大写 (Abc def)</Select.Option>
                </Select>
              </div>

              <div>
                <div className="BatchRename__FieldLabel">
                  <span>序号计数器设置</span>
                </div>
                <div className="BatchRename__EnumRow">
                  <div>
                    <div className="BatchRename__EnumCellLabel">起始值</div>
                    <InputNumber
                      size="small"
                      style={{ width: '100%' }}
                      value={options.enumerateStart}
                      onChange={(v) =>
                        updateOption(
                          'enumerateStart',
                          typeof v === 'number' ? v : 1,
                        )
                      }
                    />
                  </div>
                  <div>
                    <div className="BatchRename__EnumCellLabel">步长</div>
                    <InputNumber
                      size="small"
                      style={{ width: '100%' }}
                      value={options.enumerateStep}
                      onChange={(v) =>
                        updateOption(
                          'enumerateStep',
                          typeof v === 'number' ? v : 1,
                        )
                      }
                    />
                  </div>
                  <div>
                    <div className="BatchRename__EnumCellLabel">补零位数</div>
                    <InputNumber
                      size="small"
                      min={0}
                      max={10}
                      style={{ width: '100%' }}
                      value={options.enumeratePadding}
                      onChange={(v) =>
                        updateOption(
                          'enumeratePadding',
                          typeof v === 'number' ? v : 0,
                        )
                      }
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  size="small"
                  onClick={() => {
                    setOptions(DEFAULT_BATCH_RENAME_OPTIONS);
                    setManualOverrides(new Map());
                  }}
                >
                  重置全部规则
                </Button>
              </div>
            </div>

            {/* 右侧预览列表 */}
            <div className="BatchRename__Preview">
              <div className="BatchRename__PreviewHeader">
                <Radio.Group
                  size="small"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value as PreviewFilter)}
                >
                  <Radio.Button value="all">
                    全部 ({previews.length})
                  </Radio.Button>
                  <Radio.Button value="changed">
                    仅更改 ({stats.changedCount})
                  </Radio.Button>
                  <Radio.Button value="error">
                    冲突/错误 ({stats.errorCount})
                  </Radio.Button>
                </Radio.Group>
                <div style={{ display: 'flex', gap: 4 }}>
                  <Button size="small" type="link" onClick={selectAll}>
                    全选
                  </Button>
                  <Button size="small" type="link" onClick={invertSelection}>
                    反选
                  </Button>
                  <Button size="small" type="link" onClick={selectChangedOnly}>
                    仅选更改
                  </Button>
                </div>
              </div>

              <div className="BatchRename__PreviewList">
                {filteredPreviews.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="没有匹配的文件"
                    style={{ marginTop: 110 }}
                  />
                ) : (
                  filteredPreviews.map((item) => {
                    const isEditing = editingId === item.file.id;
                    const hasOverride = manualOverrides.has(item.file.id);
                    const isFolder = item.file.type === FILE_TYPE.FOLDER;
                    return (
                      <div
                        key={item.file.id}
                        className={`BatchRename__Row ${
                          item.error
                            ? 'BatchRename__Row--error'
                            : item.changed
                              ? 'BatchRename__Row--changed'
                              : ''
                        }`}
                      >
                        <Checkbox
                          checked={item.checked}
                          onChange={(e) =>
                            toggleChecked(item.file.id, e.target.checked)
                          }
                        />
                        <Tooltip title={item.originalName}>
                          <div className="BatchRename__Name BatchRename__Name--old">
                            {isFolder ? '[文件夹] ' : ''}
                            {item.originalName}
                          </div>
                        </Tooltip>
                        <div className="BatchRename__Arrow">→</div>
                        <div style={{ minWidth: 0 }}>
                          {isEditing ? (
                            <Input
                              size="small"
                              autoFocus
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                              onPressEnter={() =>
                                commitInlineEdit(item.file.id)
                              }
                              onBlur={() => commitInlineEdit(item.file.id)}
                            />
                          ) : (
                            <Tooltip
                              title={
                                item.error
                                  ? `${item.newName} (${item.error})`
                                  : item.newName
                              }
                            >
                              <div
                                className={`BatchRename__Name ${
                                  item.error
                                    ? 'BatchRename__Name--error'
                                    : item.changed
                                      ? 'BatchRename__Name--changed'
                                      : ''
                                }`}
                                onDoubleClick={() => {
                                  if (!item.checked) {
                                    toggleChecked(item.file.id, true);
                                  }
                                  setEditingId(item.file.id);
                                  setEditingValue(item.newName);
                                }}
                              >
                                {item.newName}
                              </div>
                            </Tooltip>
                          )}
                          {item.error && (
                            <div
                              style={{
                                fontSize: 11,
                                color: style.errorColor,
                                lineHeight: 1.2,
                              }}
                            >
                              {item.error}
                            </div>
                          )}
                        </div>
                        <div className="BatchRename__RowActions">
                          {hasOverride && (
                            <Tooltip title="恢复规则计算结果">
                              <Button
                                size="small"
                                type="link"
                                style={{ padding: '0 4px', fontSize: 11 }}
                                onClick={() =>
                                  clearManualOverride(item.file.id)
                                }
                              >
                                恢复
                              </Button>
                            </Tooltip>
                          )}
                          {!isEditing && (
                            <Button
                              size="small"
                              type="link"
                              style={{ padding: '0 4px', fontSize: 11 }}
                              onClick={() => {
                                if (!item.checked) {
                                  toggleChecked(item.file.id, true);
                                }
                                setEditingId(item.file.id);
                                setEditingValue(item.newName);
                              }}
                            >
                              微调
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="BatchRename__Footer">
            <div style={{ fontSize: 13 }}>
              <span>
                已选 <strong>{stats.checkedCount}</strong> 项 · 将重命名{' '}
                <strong style={{ color: style.primaryColor }}>
                  {stats.changedCount}
                </strong>{' '}
                项
              </span>
              {stats.errorCount > 0 && (
                <span style={{ color: style.errorColor, marginLeft: 12 }}>
                  存在 {stats.errorCount} 项冲突或非法文件名，请修正后应用
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button disabled={saving} onClick={() => onClose(false)}>
                取消
              </Button>
              <Button
                type="primary"
                loading={saving}
                disabled={!canApply}
                onClick={handleApply}
              >
                应用重命名 ({stats.changedCount})
              </Button>
            </div>
          </div>
        </Spin>
      </div>
    </Modal>
  );
};
