import { css } from '@emotion/core';
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Popconfirm,
  Row,
  Select,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd';
import dayjs from 'dayjs';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import {
  createSource,
  deleteSource,
  cancelTransfer,
  deleteTransfer,
  getSettings,
  getStats,
  getUsage,
  listSources,
  listTransfers,
  reconcileUsage,
  retryTransfer,
  runScanOnce,
  StoragePoolSetting,
  StoragePoolStats,
  StoragePoolUsage,
  StorageSource,
  StorageSourceInput,
  testSource,
  TransferRecord,
  updateSettings,
  updateSource,
} from './api';
import { formatBytes } from '@/utils/size';
import style from '@/style';
import { thinScrollbar } from '@/utils/style';
import { TransferProgress } from './TransferProgress';

/** 与后端 TransferStatus 对应，仅用于上色。 */
const TRANSFER_STATUS_COLOR: Record<number, string> = {
  0: 'default',
  1: 'processing',
  2: 'processing',
  3: 'warning',
  4: 'success',
  5: 'error',
  6: 'warning',
  7: 'default',
};

/** 可重试的状态：FAILED / ABORTED。 */
const RETRYABLE_STATUS = [5, 6];

export const StoragePoolPage: React.FC = () => {
  const { formatMessage: fm } = useIntl();
  const [sources, setSources] = useState<StorageSource[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [transferPage, setTransferPage] = useState(1);
  const [transferTotal, setTransferTotal] = useState(0);
  const reloadSequence = useRef(0);
  const [stats, setStats] = useState<StoragePoolStats | null>(null);
  const [settings, setSettings] = useState<StoragePoolSetting | null>(null);
  const [usage, setUsage] = useState<StoragePoolUsage | null>(null);
  const [quota, setQuota] = useState({ gb: 20, objects: 2000, projects: 20 });
  const [savingQuota, setSavingQuota] = useState(false);
  const [reconcilingUsage, setReconcilingUsage] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<StorageSource | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [togglingSourceId, setTogglingSourceId] = useState<string | null>(null);
  const [form] = Form.useForm<StorageSourceInput>();

  const reload = useCallback(() => {
    const sequence = ++reloadSequence.current;
    setLoading(true);
    Promise.all([
      listSources(),
      listTransfers(undefined, { page: transferPage, limit: 20 }),
      getStats(),
      getSettings(),
      getUsage(),
    ])
      .then(
        ([
          sourceResult,
          transferResult,
          statsResult,
          settingResult,
          usageResult,
        ]) => {
          if (sequence !== reloadSequence.current) return;
          setSources(sourceResult.data || []);
          setTransfers(transferResult.data || []);
          const count = Number(
            transferResult.headers['x-pagination-count'] || 0,
          );
          setTransferTotal(count);
          if (transferPage > Math.max(1, Math.ceil(count / 20)))
            setTransferPage(Math.max(1, Math.ceil(count / 20)));
          setStats(statsResult.data || null);
          setSettings(settingResult.data || null);
          setUsage(usageResult.data || null);
        },
      )
      .catch((error) => {
        console.error('[StoragePool] 加载失败', error);
        message.error(
          (error?.data?.message as string) ||
            fm({ id: 'storagePool.loadFailed' }),
        );
      })
      .finally(() => {
        if (sequence === reloadSequence.current) setLoading(false);
      });
  }, [transferPage, fm]);

  useEffect(() => {
    reload();
  }, [reload]);

  // 服务端的配额是权威值；刷新/保存后回填输入框。
  useEffect(() => {
    if (!settings) {
      return;
    }
    setQuota({
      gb: Math.round((settings.runMaxBytes / 1024 ** 3) * 100) / 100,
      objects: settings.runMaxObjects,
      projects: settings.runMaxProjects,
    });
  }, [settings]);

  const saveQuota = async () => {
    setSavingQuota(true);
    try {
      await updateSettings({
        runMaxBytes: Math.max(1024 * 1024, Math.round(quota.gb * 1024 ** 3)),
        runMaxObjects: quota.objects,
        runMaxProjects: quota.projects,
      });
      message.success(fm({ id: 'storagePool.quotaSaved' }));
      reload();
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.saveFailed' }),
      );
    } finally {
      setSavingQuota(false);
    }
  };

  const handleReconcileUsage = async () => {
    setReconcilingUsage(true);
    try {
      const result = await reconcileUsage();
      if (result.data?.usage) {
        setUsage(result.data.usage);
      }
      message.success(
        fm(
          { id: 'storagePool.usageReconcileDone' },
          {
            projects: result.data?.updatedProjects ?? 0,
            files: result.data?.updatedFiles ?? 0,
            outputs: result.data?.updatedOutputs ?? 0,
          },
        ),
      );
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.saveFailed' }),
      );
    } finally {
      setReconcilingUsage(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      subPath: 'storage/',
      region: 'auto',
      addressingStyle: 'path',
      verifySsl: true,
      proxy: false,
      inactiveDays: 90,
      maxObjectsPerRun: 2000,
      enabled: true,
    });
    setModalOpen(true);
  };

  const openEdit = (source: StorageSource) => {
    setEditing(source);
    form.setFieldsValue({
      name: source.name,
      endpoint: source.endpoint,
      bucket: source.bucket,
      subPath: source.subPath,
      region: source.region,
      addressingStyle: source.addressingStyle,
      verifySsl: source.verifySsl,
      publicDomain: source.publicDomain,
      proxy: source.proxy,
      remark: source.remark,
      inactiveDays: source.inactiveDays,
      maxObjectsPerRun: source.maxObjectsPerRun,
      enabled: source.enabled,
      accessKeyId: '',
      secretAccessKey: '',
    });
    setModalOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      if (editing) {
        await updateSource(editing.id, values);
      } else {
        await createSource(values);
      }
      message.success(fm({ id: 'storagePool.saved' }));
      setModalOpen(false);
      reload();
    } catch (error: any) {
      // 后端 400/409 的文案更有信息量（连通性失败原因、锁定原因），直接用。
      message.error(
        error?.data?.message || fm({ id: 'storagePool.saveFailed' }),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (source: StorageSource) => {
    setTesting(source.id);
    try {
      const result = await testSource(source.id);
      if (result.data?.ok) {
        message.success(fm({ id: 'storagePool.testOk' }));
      } else {
        message.error(
          result.data?.message || fm({ id: 'storagePool.testFailed' }),
        );
      }
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.testFailed' }),
      );
    } finally {
      setTesting(null);
    }
  };

  const handleDelete = async (source: StorageSource) => {
    try {
      await deleteSource(source.id);
      message.success(fm({ id: 'storagePool.deleted' }));
      reload();
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.deleteFailed' }),
      );
    }
  };

  const handleRetry = async (record: TransferRecord) => {
    try {
      await retryTransfer(record.id);
      message.success(fm({ id: 'storagePool.retried' }));
      reload();
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.retryFailed' }),
      );
    }
  };

  /** 表格里的启用开关：停用有项目的来源会让那些项目读不到文件，先警告。 */
  const doToggleEnabled = async (source: StorageSource, checked: boolean) => {
    setTogglingSourceId(source.id);
    try {
      await updateSource(source.id, { enabled: checked });
      message.success(fm({ id: 'storagePool.saved' }));
      reload();
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.saveFailed' }),
      );
    } finally {
      setTogglingSourceId(null);
    }
  };

  const handleToggleEnabled = (source: StorageSource, checked: boolean) => {
    if (!checked && source.hasData) {
      Modal.confirm({
        title: fm({ id: 'storagePool.disableConfirm' }),
        content: fm({ id: 'storagePool.disableConfirmContent' }),
        okType: 'danger',
        okText: fm({ id: 'storagePool.confirm' }),
        cancelText: fm({ id: 'storagePool.cancel' }),
        onOk: () => doToggleEnabled(source, checked),
      });
      return;
    }
    doToggleEnabled(source, checked);
  };

  /** 开关走乐观更新：先翻 UI，失败再翻回来并提示。 */
  const toggleSetting = async (
    key: 'scanEnabled' | 'runEnabled' | 'proxyMediaNeverExpire',
    checked: boolean,
  ) => {
    if (!settings) {
      return;
    }
    const previous = settings;
    setTogglingKey(key);
    setSettings({ ...settings, [key]: checked });
    try {
      const result = await updateSettings({ [key]: checked });
      // 以服务端返回为准（同时带回 lastScan* 等字段）
      setSettings(result.data);
      message.success(
        fm({ id: checked ? 'storagePool.switchOn' : 'storagePool.switchOff' }),
      );
    } catch (error: any) {
      setSettings(previous);
      message.error(
        error?.data?.message || fm({ id: 'storagePool.switchFailed' }),
      );
    } finally {
      setTogglingKey(null);
    }
  };

  const handleScanNow = async () => {
    setScanning(true);
    try {
      const result = await runScanOnce();
      message.success(
        result.data?.message || fm({ id: 'storagePool.scanQueued' }),
      );
      // 任务已入队，稍后刷新能看到迁移记录；这里先拉一次状态。
      reload();
    } catch (error: any) {
      message.error(
        error?.data?.message || fm({ id: 'storagePool.scanFailed' }),
      );
    } finally {
      setScanning(false);
    }
  };

  const formatTime = (value: string | null) =>
    value ? dayjs(value).format('YYYY-MM-DD HH:mm') : '—';

  const subPathLocked = Boolean(editing?.hasData);
  // 来自环境变量的来源整表只读：改值不会写回，重启后会被覆盖，干脆禁用。
  const formLocked = Boolean(editing?.fromEnv);
  // 默认存储由后端合成并置顶；再按 editable 排序，保证即使后端分页
  // 顺序变化也不会把它挤到中间。
  const sortSources = (rows: StorageSource[]) =>
    [...rows].sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      return 0;
    });

  return (
    <div
      css={css`
        /* 与项目页一致：整页不滚，滚动发生在这个容器内，避免把
           Dashboard 的侧栏一起拖走。 */
        flex: auto;
        height: 100%;
        width: 100%;
        min-height: 0;
        box-sizing: border-box;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 24px;
        ${thinScrollbar()};
      `}
    >
      <Row gutter={16}>
        {[
          {
            label: fm({ id: 'storagePool.statSources' }),
            value: stats?.sources,
          },
          {
            label: fm({ id: 'storagePool.statEnabled' }),
            value: stats?.enabledSources,
          },
          {
            label: fm({ id: 'storagePool.statMigrated' }),
            value: stats?.migratedProjects,
          },
          {
            label: fm({ id: 'storagePool.statActive' }),
            value: stats?.activeTransfers,
          },
        ].map((item) => (
          <Col span={6} key={item.label}>
            <Card size="small">
              <Statistic title={item.label} value={item.value ?? 0} />
            </Card>
          </Col>
        ))}
      </Row>

      {/* 自动巡查开关：beat 条目常驻，闸门在任务体里，所以这里一点就生效。 */}
      <Card
        size="small"
        css={css`
          margin-top: 16px;
        `}
        title={fm({ id: 'storagePool.autoScan' })}
        extra={
          <span
            css={css`
              color: ${style.textColorSecondary};
              font-size: 12px;
            `}
          >
            {settings?.nextRunAt
              ? fm(
                  { id: 'storagePool.nextRunAt' },
                  { time: formatTime(settings.nextRunAt) },
                )
              : fm({ id: 'storagePool.scheduleFallback' })}
          </span>
        }
      >
        <Row gutter={16} align="middle">
          <Col span={7}>
            <span
              css={css`
                margin-right: 8px;
              `}
            >
              {fm({ id: 'storagePool.scanEnabled' })}
            </span>
            <Switch
              checked={settings?.scanEnabled}
              loading={togglingKey === 'scanEnabled'}
              onChange={(checked) => toggleSetting('scanEnabled', checked)}
            />
            <div
              css={css`
                color: ${style.textColorSecondary};
                font-size: 12px;
                margin-top: 6px;
              `}
            >
              {fm({ id: 'storagePool.scanEnabledTip' })}
            </div>
          </Col>
          <Col span={10}>
            <div
              css={css`
                font-size: 12px;
                line-height: 20px;
              `}
            >
              <div>
                {fm({ id: 'storagePool.lastScanTime' })}：
                {formatTime(settings?.lastScanTime ?? null)}
              </div>
              <div
                css={css`
                  color: ${style.textColorSecondary};
                `}
              >
                {settings?.lastScanResult ||
                  fm({ id: 'storagePool.neverScanned' })}
              </div>
            </div>
          </Col>
          <Col
            span={7}
            css={css`
              text-align: right;
            `}
          >
            <Popconfirm
              title={fm({ id: 'storagePool.scanNowConfirm' })}
              okText={fm({ id: 'storagePool.confirm' })}
              cancelText={fm({ id: 'storagePool.cancel' })}
              onConfirm={handleScanNow}
            >
              <Button loading={scanning}>
                {fm({ id: 'storagePool.scanNow' })}
              </Button>
            </Popconfirm>
          </Col>
        </Row>

        <div
          css={css`
            border-top: 1px solid ${style.borderColorLight};
            margin-top: 16px;
            padding-top: 12px;
            display: flex;
            align-items: center;
          `}
        >
          <span
            css={css`
              margin-right: 8px;
            `}
          >
            {fm({ id: 'storagePool.emergencyStop' })}
          </span>
          <Switch
            checked={settings ? !settings.runEnabled : false}
            loading={togglingKey === 'runEnabled'}
            onChange={(checked) => toggleSetting('runEnabled', !checked)}
          />
          <span
            css={css`
              color: ${style.textColorSecondary};
              font-size: 12px;
              margin-left: 12px;
            `}
          >
            {fm({ id: 'storagePool.emergencyStopTip' })}
          </span>
        </div>
      </Card>

      {/* 反向代理媒体链接模式：对所有启用反向代理的存储源（含默认存储）生效。 */}
      <Card
        size="small"
        css={css`
          margin-top: 16px;
        `}
        title={fm({ id: 'storagePool.mediaAccess' })}
      >
        <div
          css={css`
            display: flex;
            align-items: center;
          `}
        >
          <span
            css={css`
              margin-right: 8px;
            `}
          >
            {fm({ id: 'storagePool.proxyMediaNeverExpire' })}
          </span>
          <Switch
            checked={settings?.proxyMediaNeverExpire}
            loading={togglingKey === 'proxyMediaNeverExpire'}
            onChange={(checked) =>
              toggleSetting('proxyMediaNeverExpire', checked)
            }
          />
          <span
            css={css`
              color: ${style.textColorSecondary};
              font-size: 12px;
              margin-left: 12px;
            `}
          >
            {fm({ id: 'storagePool.proxyMediaNeverExpireTip' })}
          </span>
        </div>
      </Card>

      {/* 单轮工作量上限：预算只决定「这一轮开工哪几个项目」，不切分单个项目。 */}
      <Card
        size="small"
        css={css`
          margin-top: 16px;
        `}
        title={fm({ id: 'storagePool.quota' })}
        extra={
          <span
            css={css`
              color: ${style.textColorSecondary};
              font-size: 12px;
            `}
          >
            {usage
              ? fm(
                  { id: 'storagePool.pendingSummary' },
                  {
                    projects: usage.pending.projects,
                    size: formatBytes(usage.pending.bytes) || '0 B',
                  },
                )
              : '—'}
          </span>
        }
      >
        <Row gutter={16} align="middle">
          <Col span={7}>
            <div
              css={css`
                font-size: 12px;
                margin-bottom: 6px;
              `}
            >
              {fm({ id: 'storagePool.quotaBytes' })}
            </div>
            <InputNumber
              min={1}
              step={1}
              value={quota.gb}
              style={{ width: '100%' }}
              addonAfter="GB"
              onChange={(value) =>
                setQuota({ ...quota, gb: Number(value) || 1 })
              }
            />
          </Col>
          <Col span={6}>
            <div
              css={css`
                font-size: 12px;
                margin-bottom: 6px;
              `}
            >
              {fm({ id: 'storagePool.quotaObjects' })}
            </div>
            <InputNumber
              min={1}
              step={100}
              value={quota.objects}
              style={{ width: '100%' }}
              onChange={(value) =>
                setQuota({ ...quota, objects: Number(value) || 1 })
              }
            />
          </Col>
          <Col span={6}>
            <div
              css={css`
                font-size: 12px;
                margin-bottom: 6px;
              `}
            >
              {fm({ id: 'storagePool.quotaProjects' })}
            </div>
            <InputNumber
              min={1}
              step={1}
              value={quota.projects}
              style={{ width: '100%' }}
              onChange={(value) =>
                setQuota({ ...quota, projects: Number(value) || 1 })
              }
            />
          </Col>
          <Col
            span={5}
            css={css`
              text-align: right;
            `}
          >
            <Button type="primary" loading={savingQuota} onClick={saveQuota}>
              {fm({ id: 'storagePool.saveQuota' })}
            </Button>
          </Col>
        </Row>
        <div
          css={css`
            color: ${style.textColorSecondary};
            font-size: 12px;
            margin-top: 12px;
          `}
        >
          {fm({ id: 'storagePool.quotaTip' })}
        </div>
      </Card>

      {/* 全站用量：纯数据库求和，不含桶里没人指向的孤儿对象。 */}
      <Card
        size="small"
        css={css`
          margin-top: 16px;
        `}
        title={fm({ id: 'storagePool.usage' })}
        extra={
          <Button
            size="small"
            loading={reconcilingUsage}
            onClick={handleReconcileUsage}
          >
            {fm({ id: 'storagePool.usageReconcile' })}
          </Button>
        }
      >
        <Row gutter={[16, 12]}>
          {[
            {
              label: fm({ id: 'storagePool.usageTotal' }),
              value: formatBytes(usage?.total.bytes) || '—',
            },
            {
              label: fm({ id: 'storagePool.usageOrigin' }),
              value: formatBytes(usage?.total.originBytes) || '—',
            },
            {
              label: fm({ id: 'storagePool.usageCover' }),
              value: formatBytes(usage?.total.coverBytes) || '—',
            },
            {
              label: fm({ id: 'storagePool.usageResample' }),
              value: formatBytes(usage?.total.resampleBytes) || '—',
            },
            {
              label: fm({ id: 'storagePool.usageOutput' }),
              value: formatBytes(usage?.total.outputBytes) || '—',
            },
            {
              label: fm({ id: 'storagePool.usageProjects' }),
              value: usage?.total.projects ?? 0,
            },
          ].map((item) => (
            <Col span={8} key={item.label}>
              <Statistic title={item.label} value={item.value} />
            </Col>
          ))}
        </Row>

        <Row
          gutter={16}
          css={css`
            margin-top: 16px;
          `}
        >
          <Col span={12}>
            <div
              css={css`
                font-size: 12px;
                color: ${style.textColorSecondary};
                margin-bottom: 6px;
              `}
            >
              {fm({ id: 'storagePool.usageBySource' })}
            </div>
            {(usage?.bySource || []).map((item) => {
              const parts: string[] = [];
              if ((item.originBytes ?? 0) > 0) {
                parts.push(
                  `${fm({ id: 'storagePool.breakdownOrigin' })} ${formatBytes(item.originBytes)}`,
                );
              }
              if ((item.resampleBytes ?? 0) > 0) {
                parts.push(
                  `${fm({ id: 'storagePool.usageResample' })} ${formatBytes(item.resampleBytes)}`,
                );
              }
              if ((item.outputBytes ?? 0) > 0) {
                parts.push(
                  `${fm({ id: 'storagePool.breakdownOutput' })} ${formatBytes(item.outputBytes)}`,
                );
              }
              const showTransferredDiff =
                Boolean(item.sourceId) &&
                (item.transferredBytes ?? 0) > 0 &&
                Math.abs((item.transferredBytes ?? 0) - item.bytes) >
                  Math.max(1024 * 1024, item.bytes * 0.02);
              return (
                <div
                  key={item.sourceId || 'default'}
                  css={css`
                    margin-bottom: 6px;
                  `}
                >
                  <div
                    css={css`
                      display: flex;
                      justify-content: space-between;
                      font-size: 12px;
                      line-height: 20px;
                    `}
                  >
                    <span>
                      {item.name || fm({ id: 'storagePool.defaultStorage' })}
                      <span
                        css={css`
                          color: ${style.textColorSecondary};
                          margin-left: 6px;
                        `}
                      >
                        {item.projects}
                      </span>
                    </span>
                    <span>{formatBytes(item.bytes) || '0 B'}</span>
                  </div>
                  {(parts.length > 0 || showTransferredDiff) && (
                    <div
                      css={css`
                        font-size: 11px;
                        color: ${style.textColorSecondary};
                        line-height: 16px;
                      `}
                    >
                      {parts.join(' · ')}
                      {showTransferredDiff && (
                        <span>
                          {parts.length > 0 ? ' · ' : ''}
                          {fm(
                            { id: 'storagePool.usageTransferredHint' },
                            { size: formatBytes(item.transferredBytes) },
                          )}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </Col>
          <Col span={12}>
            <div
              css={css`
                font-size: 12px;
                color: ${style.textColorSecondary};
                margin-bottom: 6px;
              `}
            >
              {fm({ id: 'storagePool.usageTop' })}
            </div>
            {(usage?.topProjects || []).slice(0, 5).map((item) => (
              <div
                key={item.id}
                css={css`
                  display: flex;
                  justify-content: space-between;
                  font-size: 12px;
                  line-height: 22px;
                `}
              >
                <span
                  css={css`
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    margin-right: 8px;
                  `}
                >
                  {item.name}
                </span>
                <span>{formatBytes(item.bytes) || '0 B'}</span>
              </div>
            ))}
          </Col>
        </Row>
        {(usage?.total.unaccountedProjects ?? 0) > 0 && (
          <Alert
            type="warning"
            showIcon
            css={css`
              margin-top: 12px;
            `}
            message={fm(
              { id: 'storagePool.usageUnaccountedNote' },
              { count: usage?.total.unaccountedProjects ?? 0 },
            )}
          />
        )}
        <div
          css={css`
            color: ${style.textColorSecondary};
            font-size: 12px;
            margin-top: 12px;
          `}
        >
          {fm({ id: 'storagePool.usageNote' })}
        </div>
      </Card>

      <Card
        size="small"
        css={css`
          margin-top: 16px;
        `}
      >
        <Tabs defaultActiveKey="sources">
          <Tabs.TabPane
            key="sources"
            tab={fm({ id: 'storagePool.tabSources' })}
          >
            <div
              css={css`
                margin-bottom: 12px;
              `}
            >
              <Button type="primary" onClick={openCreate}>
                {fm({ id: 'storagePool.addSource' })}
              </Button>
            </div>
            <Table
              rowKey="id"
              size="small"
              loading={loading}
              dataSource={sortSources(sources)}
              pagination={false}
              columns={[
                {
                  title: fm({ id: 'storagePool.name' }),
                  dataIndex: 'name',
                  render: (value: string, record: StorageSource) =>
                    record.isDefault ? (
                      <>
                        {value}
                        <Tag
                          color="blue"
                          css={css`
                            margin-left: 8px;
                          `}
                        >
                          {fm({ id: 'storagePool.defaultStorageTag' })}
                        </Tag>
                      </>
                    ) : (
                      value
                    ),
                },
                {
                  title: 'Endpoint',
                  dataIndex: 'endpoint',
                  ellipsis: true,
                },
                {
                  title: fm({ id: 'storagePool.bucket' }),
                  dataIndex: 'bucket',
                },
                {
                  title: fm({ id: 'storagePool.subPath' }),
                  dataIndex: 'subPath',
                  render: (value: string) => <Tag>{value || '(无)'}</Tag>,
                },
                {
                  title: fm({ id: 'storagePool.accessKey' }),
                  dataIndex: 'accessKeyId',
                },
                {
                  title: fm({ id: 'storagePool.proxy' }),
                  dataIndex: 'proxy',
                  render: (value: boolean) =>
                    value ? (
                      <Tag color="green">{fm({ id: 'storagePool.yes' })}</Tag>
                    ) : (
                      '—'
                    ),
                },
                {
                  title: fm({ id: 'storagePool.hasData' }),
                  dataIndex: 'hasData',
                  render: (value: boolean) =>
                    value ? (
                      <Tag color="blue">{fm({ id: 'storagePool.yes' })}</Tag>
                    ) : (
                      '—'
                    ),
                },
                {
                  title: fm({ id: 'storagePool.enabled' }),
                  dataIndex: 'enabled',
                  render: (value: boolean, record: StorageSource) => (
                    <Switch
                      size="small"
                      checked={value}
                      disabled={record.editable === false}
                      loading={togglingSourceId === record.id}
                      onChange={(checked) =>
                        handleToggleEnabled(record, checked)
                      }
                    />
                  ),
                },
                {
                  title: fm({ id: 'storagePool.actions' }),
                  render: (_: unknown, record: StorageSource) => (
                    <>
                      <Button
                        size="small"
                        loading={testing === record.id}
                        onClick={() => handleTest(record)}
                      >
                        {fm({ id: 'storagePool.test' })}
                      </Button>
                      <Button
                        size="small"
                        css={css`
                          margin-left: 8px;
                        `}
                        onClick={() => openEdit(record)}
                      >
                        {fm({ id: 'storagePool.edit' })}
                      </Button>
                      {/* 默认存储与来自环境变量的来源都由部署配置决定，删除按钮
                          直接不渲染，避免点开才被后端 409 拒绝。 */}
                      {record.deletable !== false && (
                        <Popconfirm
                          title={fm({ id: 'storagePool.deleteConfirm' })}
                          onConfirm={() => handleDelete(record)}
                        >
                          <Button
                            size="small"
                            danger
                            css={css`
                              margin-left: 8px;
                            `}
                          >
                            {fm({ id: 'storagePool.delete' })}
                          </Button>
                        </Popconfirm>
                      )}
                    </>
                  ),
                },
              ]}
            />
          </Tabs.TabPane>

          <Tabs.TabPane
            key="transfers"
            tab={fm({ id: 'storagePool.tabTransfers' })}
          >
            <Button
              onClick={reload}
              loading={loading}
              style={{ marginBottom: 12 }}
            >
              {fm({ id: 'storagePool.refreshProgress' })}
            </Button>
            <Table
              rowKey="id"
              size="small"
              loading={loading}
              dataSource={transfers}
              pagination={{
                current: transferPage,
                pageSize: 20,
                total: transferTotal,
                onChange: setTransferPage,
                showSizeChanger: false,
              }}
              columns={[
                {
                  title: fm({ id: 'storagePool.project' }),
                  render: (_: unknown, record: TransferRecord) =>
                    record.project?.name || record.project?.id || '—',
                },
                {
                  title: fm({ id: 'storagePool.sourceName' }),
                  render: (_: unknown, record: TransferRecord) => {
                    const hasTarget =
                      record.targetSource?.id &&
                      record.targetSource.id !== record.source?.id;
                    if (hasTarget) {
                      return `${record.source?.name || '—'} → ${record.targetSource?.name || '—'}`;
                    }
                    return record.source?.name || '—';
                  },
                },
                {
                  title: fm({ id: 'storagePool.direction' }),
                  dataIndex: 'directionName',
                },
                {
                  title: fm({ id: 'storagePool.status' }),
                  dataIndex: 'status',
                  render: (value: number, record: TransferRecord) => (
                    <Tag color={TRANSFER_STATUS_COLOR[value] || 'default'}>
                      {record.statusName}
                    </Tag>
                  ),
                },
                {
                  title: fm({ id: 'storagePool.progress' }),
                  render: (_: unknown, record: TransferRecord) => (
                    <TransferProgress record={record} />
                  ),
                },
                {
                  title: fm({ id: 'storagePool.lastError' }),
                  dataIndex: 'lastError',
                  ellipsis: true,
                },
                {
                  title: fm({ id: 'storagePool.actions' }),
                  render: (_: unknown, record: TransferRecord) => (
                    <>
                      {RETRYABLE_STATUS.includes(record.status) && (
                        <Button
                          size="small"
                          onClick={() => handleRetry(record)}
                        >
                          {fm({ id: 'storagePool.retry' })}
                        </Button>
                      )}
                      {(record.status === 0 ||
                        record.status === 7 ||
                        (record.status === 4 && !record.lastError)) && (
                        <Popconfirm
                          title={fm({
                            id:
                              record.status === 0
                                ? 'storagePool.cancelQueueConfirm'
                                : 'storagePool.deleteRecordConfirm',
                            defaultMessage:
                              record.status === 0
                                ? '删除这个尚未开始的排队任务？'
                                : '只删除迁移历史记录，不删除存储对象？',
                          })}
                          onConfirm={async () => {
                            try {
                              if (record.status === 0)
                                await cancelTransfer(record.id);
                              else await deleteTransfer(record.id);
                              reload();
                            } catch (error) {
                              (error as { default?: () => void }).default?.();
                            }
                          }}
                        >
                          <Button size="small" danger>
                            {fm({
                              id:
                                record.status === 0
                                  ? 'storagePool.cancelQueue'
                                  : 'storagePool.deleteRecord',
                              defaultMessage:
                                record.status === 0 ? '删除队列' : '删除记录',
                            })}
                          </Button>
                        </Popconfirm>
                      )}
                    </>
                  ),
                },
              ]}
            />
          </Tabs.TabPane>
        </Tabs>
      </Card>

      <Modal
        visible={modalOpen}
        title={
          editing
            ? fm({ id: 'storagePool.editSource' })
            : fm({ id: 'storagePool.addSource' })
        }
        confirmLoading={saving}
        onOk={formLocked ? () => setModalOpen(false) : submit}
        okText={
          formLocked
            ? fm({ id: 'storagePool.close' })
            : fm({ id: 'storagePool.confirm' })
        }
        cancelButtonProps={
          formLocked ? { style: { display: 'none' } } : undefined
        }
        onCancel={() => setModalOpen(false)}
        destroyOnClose
        width={640}
      >
        {formLocked && (
          <Alert
            type="info"
            showIcon
            css={css`
              margin-bottom: 16px;
            `}
            message={fm({ id: 'storagePool.envLockedTitle' })}
            description={fm({ id: 'storagePool.envLockedContent' })}
          />
        )}
        <Form
          form={form}
          layout="vertical"
          disabled={formLocked}
          css={
            formLocked
              ? css`
                  /* antd 4 的 Form disabled 只透传给部分控件，这里再补一层，
                     让未选中态的文本也明显变灰。 */
                  .ant-form-item-label > label {
                    opacity: 0.45;
                  }
                `
              : undefined
          }
        >
          <Form.Item
            name="name"
            label={fm({ id: 'storagePool.name' })}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="endpoint"
            label="Endpoint"
            rules={[{ required: true }]}
            tooltip="例如 https://acc.r2.cloudflarestorage.com"
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="bucket"
            label={fm({ id: 'storagePool.bucket' })}
            rules={[{ required: true }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="subPath"
            label={fm({ id: 'storagePool.subPath' })}
            tooltip={fm({ id: 'storagePool.subPathTip' })}
            rules={[
              {
                pattern: /^[A-Za-z0-9._\-/]*$/,
                message: fm({ id: 'storagePool.subPathInvalid' }),
              },
            ]}
          >
            <Input
              disabled={subPathLocked}
              placeholder="storage/"
              addonAfter={
                subPathLocked ? fm({ id: 'storagePool.locked' }) : null
              }
            />
          </Form.Item>
          {subPathLocked && (
            <div
              css={css`
                color: ${style.errorColor};
                margin: -12px 0 12px;
                font-size: 12px;
                [data-theme='dark'] & {
                  color: #ff7875;
                }
              `}
            >
              {fm({ id: 'storagePool.subPathLockedReason' })}
            </div>
          )}
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="region"
                label={fm({ id: 'storagePool.region' })}
                tooltip={fm({ id: 'storagePool.regionTip' })}
              >
                <Input placeholder="auto" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="addressingStyle"
                label={fm({ id: 'storagePool.addressingStyle' })}
              >
                <Select
                  options={[
                    { value: 'path', label: 'path' },
                    { value: 'virtual', label: 'virtual' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="verifySsl"
                label={fm({ id: 'storagePool.verifySsl' })}
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="accessKeyId"
            label={fm({ id: 'storagePool.accessKey' })}
            rules={editing ? [] : [{ required: true }]}
            extra={editing ? fm({ id: 'storagePool.credentialKeepTip' }) : null}
          >
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item
            name="secretAccessKey"
            label={fm({ id: 'storagePool.secretKey' })}
            rules={editing ? [] : [{ required: true }]}
            extra={editing ? fm({ id: 'storagePool.credentialKeepTip' }) : null}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="publicDomain"
            label={fm({ id: 'storagePool.publicDomain' })}
            tooltip={fm({ id: 'storagePool.publicDomainTip' })}
          >
            <Input placeholder="https://cdn.example.com/" />
          </Form.Item>
          <Form.Item
            name="proxy"
            label={fm({ id: 'storagePool.proxy' })}
            valuePropName="checked"
            tooltip={fm({ id: 'storagePool.proxyTip' })}
            extra={fm({ id: 'storagePool.proxyExtra' })}
          >
            <Switch />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="inactiveDays"
                label={fm({ id: 'storagePool.inactiveDays' })}
                tooltip={fm({ id: 'storagePool.inactiveDaysTip' })}
              >
                <InputNumber min={1} max={3650} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="maxObjectsPerRun"
                label={fm({ id: 'storagePool.maxObjectsPerRun' })}
              >
                <InputNumber min={1} max={100000} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="enabled"
            label={fm({ id: 'storagePool.enabled' })}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
