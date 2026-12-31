import { css } from '@emotion/core';
import { Button, Form as AntdForm, Input, InputNumber, message } from 'antd';
import { useEffect, useState } from 'react';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { Form, FormItem, TypeRadioGroup } from '..';
import api from '../../apis';
import { GROUP_ALLOW_APPLY_TYPE, PROJECT_PERMISSION } from '@/constants';
import { FC, Project } from '@/interfaces';
import { AppState } from '@/store';
import { editProject, setCurrentProject } from '@/store/project/slice';
import { toLowerCamelCase } from '@/utils';
import { can } from '@/utils/user';

/** 修改项目表单的属性接口 */
interface ProjectEditFormProps {
  className?: string;
  readOnly?: boolean;
}
/**
 * 修改项目表单
 * 从 redux 的 currentProject 中读取值，使用前必须先
 * dispatch(setCurrentProject({ id }));
 */
export const ProjectEditForm: FC<ProjectEditFormProps> = ({ className, readOnly = false }) => {
  const { formatMessage } = useIntl(); // i18n
  const [form] = AntdForm.useForm();
  const dispatch = useDispatch();
  const currentProject = useSelector(
    (state: AppState) => state.project.currentProject,
  ) as Project;
  const [submitting, setSubmitting] = useState(false);
  const [refreshingEditTime, setRefreshingEditTime] = useState(false);
  const [isAllowApply, setIsAllowApply] = useState(
    currentProject.allowApplyType !== GROUP_ALLOW_APPLY_TYPE.NONE,
  );

  // id 改变时，获取初始值
  useEffect(() => {
    form.setFieldsValue(toLowerCamelCase(currentProject));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProject.id]);

  const handleFinish = (values: any) => {
    setSubmitting(true);
    api
      .editProject({ id: currentProject.id, data: values })
      .then((result) => {
        const data = toLowerCamelCase(result.data);
        // 修改成功
        dispatch(editProject(data.project));
        dispatch(setCurrentProject(data.project));
        // 弹出提示
        message.success(data.message);
      })
      .catch((error) => {
        error.default(form);
      })
      .finally(() => setSubmitting(false));
  };

  const handleRefreshEditTime = () => {
    setRefreshingEditTime(true);
    api
      .refreshProjectEditTime({ id: currentProject.id })
      .then((result) => {
        const data = toLowerCamelCase(result.data);
        dispatch(editProject(data.project));
        dispatch(setCurrentProject(data.project));
        message.success(data.message);
      })
      .catch((error) => {
        error.default();
      })
      .finally(() => setRefreshingEditTime(false));
  };

  /** 名单植入页序号：非零整数合法；空（未设置）合法；不校验是否超出实际页数。 */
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
        onFinishFailed={({ errorFields }) => {
          // antd 默认不滚动到出错字段，隐藏字段上的错误用户也看不到，
          // 结果就是「点保存完全没反应」。这里补上提示与定位。
          const first = errorFields[0];
          const text = first?.errors?.[0];
          if (text) message.error(text);
          if (first?.name) {
            form.scrollToField(first.name, {
              behavior: 'smooth',
              block: 'center',
            });
          }
        }}
        initialValues={{ intro: '' }}
        hideRequiredMark
        onValuesChange={(values) => {
          // 关闭加入时，隐藏加入选项
          if (values.allowApplyType) {
            setIsAllowApply(
              values.allowApplyType !== GROUP_ALLOW_APPLY_TYPE.NONE,
            );
          }
        }}
      >
        <FormItem
          name="name"
          label={formatMessage({ id: 'project.name' })}
          rules={[{ required: true }, { min: 1 }, { max: 40 }]}
        >
          <Input disabled={readOnly || !can(currentProject, PROJECT_PERMISSION.CHANGE)} />
        </FormItem>
        <FormItem
          name="intro"
          label={formatMessage({ id: 'project.intro' })}
          rules={[{ min: 0 }, { max: 140 }]}
        >
          <Input.TextArea
            disabled={readOnly || !can(currentProject, PROJECT_PERMISSION.CHANGE)}
          />
        </FormItem>
        <FormItem label={formatMessage({ id: 'project.sourceLanguage' })}>
          <Input
            disabled={true}
            value={currentProject.sourceLanguage.i18nName}
          />
        </FormItem>
        <FormItem label={formatMessage({ id: 'project.targetLanguagesCount' })}>
          <div>
            <span>{currentProject.targetCount} </span>
            <NavLink to={`target`}>
              {formatMessage({ id: 'project.targetLanguages' })}
            </NavLink>
          </div>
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
            groupType="project"
            disabled={readOnly || !can(currentProject, PROJECT_PERMISSION.CHANGE)}
          />
        </FormItem>
        {/* 「不允许申请」时后端不需要检查方式，隐藏着还留着必填规则会让
            保存按钮静默失败（错误挂在看不见的字段上）。 */}
        {isAllowApply && (
          <FormItem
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
              groupType="project"
              disabled={readOnly || !can(currentProject, PROJECT_PERMISSION.CHANGE)}
            />
          </FormItem>
        )}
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
            disabled={readOnly || !can(currentProject, PROJECT_PERMISSION.CHANGE)}
          />
        </FormItem>
        {/* Preserve the legacy field for the current PUT contract without
            exposing default-role configuration in the identity UI. */}
        <FormItem name="defaultRole" style={{ display: 'none' }}>
          <Input type="hidden" />
        </FormItem>
        {!readOnly && can(currentProject, PROJECT_PERMISSION.CHANGE) && (
          <>
            <FormItem>
              <Button
                block
                onClick={handleRefreshEditTime}
                loading={refreshingEditTime}
                disabled={submitting}
              >
                {formatMessage({ id: 'project.refreshEditTimeToTop' })}
              </Button>
            </FormItem>
            <FormItem>
              <Button
                type="primary"
                block
                htmlType="submit"
                loading={submitting}
                disabled={refreshingEditTime}
              >
                {formatMessage({ id: 'site.save' })}
              </Button>
            </FormItem>
          </>
        )}
      </Form>
    </div>
  );
};
