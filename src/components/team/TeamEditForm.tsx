import { css } from '@emotion/core';
import { Button, Form as AntdForm, Input, InputNumber, message, Select } from 'antd';
import React, { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import { Form, FormItem, TypeRadioGroup } from '@/components';
import { LanguageSelect } from '@/components/project/LanguageSelect';
import api from '@/apis';
import { configs } from '@/configs';
import { GROUP_ALLOW_APPLY_TYPE, TEAM_PERMISSION } from '@/constants';
import { FC, UserTeam } from '@/interfaces';
import { AppState } from '@/store';
import { editTeam, setCurrentTeam } from '@/store/team/slice';
import { toLowerCamelCase } from '@/utils';
import { TEAM_NAME_REGEX } from '@/utils/regex';
import { can } from '@/utils/user';

/** 修改团队表单的属性接口 */
interface TeamEditFormProps {
  className?: string;
}
/**
 * 修改团队表单
 * 从 redux 的 currentTeam 中读取值，使用前必须先
 * dispatch(setCurrentTeam({ id }));
 */
export const TeamEditForm: FC<TeamEditFormProps> = ({ className }) => {
  const { formatMessage } = useIntl(); // i18n
  const [form] = AntdForm.useForm();
  const dispatch = useDispatch();
  const currentTeam = useSelector(
    (state: AppState) => state.team.currentTeam,
  ) as UserTeam;
  const [submitting, setSubmitting] = useState(false);
  const [isAllowApply, setIsAllowApply] = useState(
    currentTeam.allowApplyType !== GROUP_ALLOW_APPLY_TYPE.NONE,
  );
  const effectiveDefaultSource =
    currentTeam.defaultSourceLanguage ||
    configs.default.project.sourceLanugageCode;
  const effectiveDefaultTargets =
    currentTeam.defaultTargetLanguages &&
    currentTeam.defaultTargetLanguages.length > 0
      ? currentTeam.defaultTargetLanguages
      : [...configs.default.project.targetLanguageCodes];
  const [disableSourceLanguageIDs, setDisableSourceLanguageIDs] = useState<
    readonly string[]
  >(effectiveDefaultTargets);
  const [disableTargetLanguageIDs, setDisableTargetLanguageIDs] = useState<
    readonly string[]
  >([effectiveDefaultSource]);
  // 只有团队创建者可以维护项目名称黑名单。
  const isCreator = (currentTeam as any).baseTag === 'creator';

  // id 改变时，获取初始值
  useEffect(() => {
    const normalized = toLowerCamelCase(currentTeam);
    const defaultSource =
      normalized.defaultSourceLanguage ||
      configs.default.project.sourceLanugageCode;
    const defaultTargets =
      normalized.defaultTargetLanguages &&
      normalized.defaultTargetLanguages.length > 0
        ? normalized.defaultTargetLanguages
        : [...configs.default.project.targetLanguageCodes];
    form.setFieldsValue({
      ...normalized,
      defaultSourceLanguage: defaultSource,
      defaultTargetLanguages: defaultTargets,
    });
    setDisableSourceLanguageIDs(defaultTargets);
    setDisableTargetLanguageIDs([defaultSource]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTeam.id]);

  const handleFinish = (values: any) => {
    setSubmitting(true);
    api
      .editTeam({ id: currentTeam.id, data: values })
      .then((result) => {
        const data = toLowerCamelCase(result.data);
        // 修改成功
        dispatch(editTeam(data.team));
        dispatch(setCurrentTeam(data.team));
        // 弹出提示
        message.success(data.message);
      })
      .catch((error) => {
        error.default(form);
      })
      .finally(() => setSubmitting(false));
  };

  /** 团队内项目默认的名单植入页序号：非零整数合法；空（未设置）合法。 */
  const validateStaffListPage = (_: any, value: number | null) => {
    if (value === null || value === undefined) {
      return Promise.resolve();
    }
    const num = Number(value);
    if (!Number.isInteger(num) || num === 0) {
      return Promise.reject(
        new Error(formatMessage({ id: 'site.staffListPageInvalid' })),
      );
    }
    return Promise.resolve();
  };

  /** 项目名称黑名单：最多 100 项，每项不超过 50 个字符。 */
  const validateProjectNameBlocklist = (
    _: any,
    value: string[] | undefined,
  ) => {
    if (!value || value.length === 0) {
      return Promise.resolve();
    }
    if (value.length > 100) {
      return Promise.reject(
        new Error(formatMessage({ id: 'site.projectNameBlocklistTooMany' })),
      );
    }
    if (value.some((word) => word.length > 50)) {
      return Promise.reject(
        new Error(formatMessage({ id: 'site.projectNameBlocklistTooLong' })),
      );
    }
    return Promise.resolve();
  };

  return (
    <div
      className={className}
      css={css`
        width: 100%;
        .ant-form-item:last-child {
          margin-bottom: 0;
        }
      `}
    >
      <Form
        form={form}
        onFinish={handleFinish}
        initialValues={{ intro: '' }}
        hideRequiredMark
        onValuesChange={(values) => {
          // 关闭加入时，隐藏加入选项
          if (values.allowApplyType) {
            setIsAllowApply(
              values.allowApplyType !== GROUP_ALLOW_APPLY_TYPE.NONE,
            );
          }
          if (values.defaultSourceLanguage !== undefined) {
            setDisableTargetLanguageIDs(
              values.defaultSourceLanguage
                ? [values.defaultSourceLanguage]
                : [],
            );
          }
          if (values.defaultTargetLanguages !== undefined) {
            setDisableSourceLanguageIDs(values.defaultTargetLanguages || []);
          }
        }}
      >
        <FormItem
          name="name"
          label={formatMessage({ id: 'team.name' })}
          rules={[
            {
              pattern: TEAM_NAME_REGEX,
              message: formatMessage({ id: 'auth.userNameFormatTip' }),
            },
            { required: true },
            { min: 2 },
            { max: 18 },
          ]}
        >
          <Input disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)} />
        </FormItem>
        <FormItem
          name="intro"
          label={formatMessage({ id: 'team.intro' })}
          rules={[{ min: 0 }, { max: 140 }]}
        >
          <Input.TextArea
            disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)}
          />
        </FormItem>
        <FormItem
          name="allowApplyType"
          label={formatMessage({ id: 'site.allowApplyTypeLabel' })}
          rules={[
            {
              required: true,
              message: formatMessage({ id: 'form.selectRequired' }),
            },
          ]}
        >
          <TypeRadioGroup
            typeName="allowApplyType"
            groupType="team"
            disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)}
          />
        </FormItem>
        <FormItem
          style={{
            display: isAllowApply ? 'flex' : 'none',
          }}
          name="applicationCheckType"
          label={formatMessage({ id: 'site.applicationCheckTypeLabel' })}
          rules={[
            {
              required: true,
              message: formatMessage({ id: 'form.selectRequired' }),
            },
          ]}
        >
          <TypeRadioGroup
            typeName="applicationCheckType"
            groupType="team"
            disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)}
          />
        </FormItem>
        <FormItem
          name="staffListPage"
          label={formatMessage({ id: 'site.staffListPageLabel' })}
          extra={formatMessage({ id: 'site.staffListPageTip' })}
          rules={[{ validator: validateStaffListPage }]}
        >
          <InputNumber
            precision={0}
            placeholder={formatMessage({ id: 'site.staffListPagePlaceholder' })}
            style={{ width: '100%' }}
            disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)}
          />
        </FormItem>
        <FormItem
          name="defaultSourceLanguage"
          label={formatMessage({ id: 'team.defaultSourceLanguage' })}
          rules={[
            {
              required: true,
              message: formatMessage({ id: 'form.selectRequired' }),
            },
          ]}
        >
          <LanguageSelect
            disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)}
            disabledLanguageIDs={disableSourceLanguageIDs}
          />
        </FormItem>
        <FormItem
          name="defaultTargetLanguages"
          label={formatMessage({ id: 'team.defaultTargetLanguages' })}
          extra={formatMessage({ id: 'team.defaultLanguageTip' })}
          rules={[
            {
              required: true,
              message: formatMessage({ id: 'form.selectRequired' }),
            },
          ]}
        >
          <LanguageSelect
            mode="multiple"
            disabled={!can(currentTeam, TEAM_PERMISSION.CHANGE)}
            disabledLanguageIDs={disableTargetLanguageIDs}
          />
        </FormItem>
        <FormItem
          name="projectNameBlocklist"
          label={formatMessage({ id: 'site.projectNameBlocklistLabel' })}
          extra={formatMessage({ id: 'site.projectNameBlocklistTip' })}
          rules={[{ validator: validateProjectNameBlocklist }]}
        >
          <Select
            mode="tags"
            tokenSeparators={[',', '，']}
            placeholder={formatMessage({
              id: 'site.projectNameBlocklistPlaceholder',
            })}
            style={{ width: '100%' }}
            disabled={
              !can(currentTeam, TEAM_PERMISSION.CHANGE) || !isCreator
            }
          />
        </FormItem>
        {/* Preserve the legacy field for the current PUT contract without
            exposing default-role configuration in the identity UI. */}
        <FormItem name="defaultRole" style={{ display: 'none' }}>
          <Input type="hidden" />
        </FormItem>
        {can(currentTeam, TEAM_PERMISSION.CHANGE) && (
          <FormItem>
            <Button type="primary" block htmlType="submit" loading={submitting}>
              {formatMessage({ id: 'site.save' })}
            </Button>
          </FormItem>
        )}
      </Form>
    </div>
  );
};
