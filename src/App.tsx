import { css, Global } from '@emotion/core';
import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Redirect, Route, Switch, useLocation } from 'react-router-dom';
import Admin from './pages/Admin';
import Dashboard from './pages/Dashboard';
import ImageTranslator from './pages/ImageTranslator';
import { IndexPage } from './pages/Index';
import Login from './pages/Login';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import { NotFoundPage } from './pages/404';
import { AppState } from './store';
import style, { lightThemeVars, darkThemeVars } from './style';
import { routes } from './pages/routes';
import { api } from './apis';
import { setCustomSiteTitle, ThemeMode } from './store/site/slice';
import { toLowerCamelCase } from './utils';

/** 构建时由 vite define 注入，用于在页面角落辨识是否加载了最新构建 */
declare const __BETA_BUILD__: string;

// 公共的页面
const publicPaths = [
  routes.index,
  routes.login,
  routes.signUp,
  routes.resetPassword,
] as readonly string[];

const App: React.FC = () => {
  const location = useLocation();
  const dispatch = useDispatch();
  const token = useSelector((state: AppState) => state.user.token);
  const platform = useSelector((state: AppState) => state.site.platform);
  const userIsAdmin = useSelector((state: AppState) => state.user.admin);
  const isMobile = platform === 'mobile';

  const themeMode = useSelector((state: AppState) => state.site.themeMode);
  const imageDarkness = useSelector(
    (state: AppState) => state.site.imageTranslatorImageDarkness,
  );
  const showBetaBadge = useSelector(
    (state: AppState) => state.site.showBetaBadge,
  );

  useEffect(() => {
    api.siteSetting
      .getHomepage({})
      .then((res) =>
        dispatch(
          setCustomSiteTitle(toLowerCamelCase(res.data).customSiteTitle),
        ),
      )
      .catch(() => dispatch(setCustomSiteTitle('')));
  }, [dispatch]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--image-darkness',
      String(imageDarkness / 100),
    );
  }, [imageDarkness]);

  return (
    <>
      {/* 用于覆盖 antd/antd-mobile 样式 */}
      <Global
        styles={css`
          :root {
            --image-darkness: 0;
            ${Object.entries(lightThemeVars)
              .map(([key, value]) => `--${key}: ${value};`)
              .join('\n')}
          }
          [data-theme='dark'] {
            --image-darkness: 0;
            ${Object.entries(darkThemeVars)
              .map(([key, value]) => `--${key}: ${value};`)
              .join('\n')}
          }
          [data-theme='dark'] {
            color-scheme: dark;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] body,
          [data-theme='dark'] #root,
          [data-theme='dark'] .Dashboard,
          [data-theme='dark'] .Dashboard__Content,
          [data-theme='dark'] .DashboardBox__Content,
          [data-theme='dark'] .ant-layout,
          [data-theme='dark'] .site-layout,
          [data-theme='dark'] .AdminSiteSetting,
          [data-theme='dark'] .AdminUserList,
          [data-theme='dark'] .AdminVCodeList {
            background-color: #1b1b20 !important;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-layout-sider {
            background-color: #202025 !important;
          }
          [data-theme='dark'] a {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] a:hover {
            color: var(--primary-color);
          }

          /* 左侧边栏 & 列表区域 */
          [data-theme='dark'] .Dashboard__CollapsibleMenu {
            background-color: #202025 !important;
            border-right-color: #2e2e34 !important;
          }
          [data-theme='dark'] .MyProject__List {
            background-color: #202025 !important;
            border-right-color: #2e2e34 !important;
          }
          [data-theme='dark']
            .Dashboard__ListItem
            .ListItem__Top
            .ListItem__TopLeft
            .ListItem__Logo {
            background-color: #26262a !important;
            border-color: #383840 !important;
          }

          /* 项目卡片 */
          [data-theme='dark'] .ProjectItem {
            background-color: #1f1f24 !important;
            border-color: #2e2e34 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ProjectItem__Name {
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ProjectItem__Belong {
            color: rgba(255, 255, 255, 0.45) !important;
          }

          /* 进度条 */
          [data-theme='dark'] .TranslationProgress__LineBase,
          [data-theme='dark'] .FileUploadProgress__Progress {
            background: #2e2e38 !important;
          }
          [data-theme='dark']
            .TranslationProgress--noSource
            .TranslationProgress__LineBase {
            background: repeating-linear-gradient(
              45deg,
              #22222a,
              #22222a 15px,
              #2d2d38 0,
              #2d2d38 30px
            ) !important;
          }

          /* Ant Design 组件适配 */
          [data-theme='dark'] .ant-typography,
          [data-theme='dark'] h1,
          [data-theme='dark'] h2,
          [data-theme='dark'] h3,
          [data-theme='dark'] h4,
          [data-theme='dark'] h5,
          [data-theme='dark'] h6,
          [data-theme='dark'] .ant-typography h1,
          [data-theme='dark'] .ant-typography h2,
          [data-theme='dark'] .ant-typography h3,
          [data-theme='dark'] .ant-typography h4 {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-card {
            background-color: #1f1f24;
            border-color: #2e2e34;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-card-head {
            border-bottom-color: #2e2e34;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-descriptions-title {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-descriptions-bordered .ant-descriptions-view {
            border-color: #2e2e34;
          }
          [data-theme='dark'] .ant-descriptions-bordered .ant-descriptions-row {
            border-bottom-color: #2e2e34;
          }
          [data-theme='dark']
            .ant-descriptions-bordered
            .ant-descriptions-item-label,
          [data-theme='dark']
            .ant-descriptions-bordered
            .ant-descriptions-item-content {
            border-right-color: #2e2e34;
          }
          [data-theme='dark']
            .ant-descriptions-bordered
            .ant-descriptions-item-label {
            background-color: #26262a;
            color: rgba(255, 255, 255, 0.75);
          }
          [data-theme='dark'] .ant-descriptions-item-label {
            color: rgba(255, 255, 255, 0.75);
          }
          [data-theme='dark'] .ant-descriptions-item-content {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-list-item {
            border-color: #2e2e34 !important;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-list-item-meta-title,
          [data-theme='dark'] .ant-list-item-meta-description {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-form-item-label > label,
          [data-theme='dark'] .ant-form-item-control,
          [data-theme='dark'] .ant-form-item {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-form-item-tooltip {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-form-item-tooltip:hover {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-form-item-required::before {
            color: #ff8f9c;
          }
          /* antd FormItem 的 extra 提示文案自带浅黑颜色，暗黑下需改为浅色 */
          [data-theme='dark'] .ant-form-item-extra {
            color: rgba(255, 255, 255, 0.65);
          }
          [data-theme='dark'] .ant-modal-content,
          [data-theme='dark'] .ant-modal-header {
            background-color: #1f1f24;
            border-color: #2e2e34;
          }
          [data-theme='dark'] .ant-modal-footer {
            border-top-color: #2e2e34;
          }
          [data-theme='dark'] .ant-modal-title,
          [data-theme='dark'] .ant-modal-body {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-modal-confirm-body .ant-modal-confirm-title {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-modal-confirm-body
            .ant-modal-confirm-content {
            color: rgba(255, 255, 255, 0.65);
          }
          [data-theme='dark'] .ant-dropdown-menu,
          [data-theme='dark'] .ant-menu,
          [data-theme='dark'] .ant-popover-inner {
            background-color: #1f1f24 !important;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-dropdown-menu-item,
          [data-theme='dark'] .ant-menu-item {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-dropdown-menu-item:hover,
          [data-theme='dark'] .ant-menu-item-selected {
            background-color: #2a2a30 !important;
          }
          /* popover / Popconfirm：antd 4.24 的箭头颜色走 CSS 变量，
             只改 border-color 已无效，白箭头会浮在深色卡片上。 */
          [data-theme='dark'] .ant-popover-arrow,
          [data-theme='dark'] .ant-popover-arrow-content {
            --antd-arrow-background-color: #1f1f24;
            border-color: #1f1f24;
          }
          [data-theme='dark'] .ant-popover-title,
          [data-theme='dark'] .ant-popover-inner-content,
          [data-theme='dark'] .ant-popover-message,
          [data-theme='dark'] .ant-popover-message-title {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-popover-message > .anticon {
            color: #e8b339;
          }
          [data-theme='dark'] input,
          [data-theme='dark'] textarea,
          [data-theme='dark'] .ant-input {
            background-color: #1f1f24 !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }
          /* 图像翻译器校对模式：输入框透明以露出左侧的译者/校对者图标与头像 */
          [data-theme='dark']
            .ImageSourceViewerProofreader__TextArea.ant-input {
            background-color: transparent !important;
          }
          /* 复选框暗黑模式 */
          [data-theme='dark'] .ant-checkbox-wrapper {
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ant-checkbox-wrapper span {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-checkbox-inner {
            background-color: #1f1f24;
            border-color: #383840;
          }
          [data-theme='dark'] .ant-checkbox-checked .ant-checkbox-inner {
            background-color: var(--primary-color) !important;
            border-color: var(--primary-color) !important;
          }
          [data-theme='dark'] .ant-checkbox-wrapper:hover .ant-checkbox-inner,
          [data-theme='dark'] .ant-checkbox:hover .ant-checkbox-inner,
          [data-theme='dark'] .ant-checkbox-input:focus + .ant-checkbox-inner {
            border-color: var(--primary-color);
          }
          /* 别名输入容器暗黑模式 */
          [data-theme='dark'] .UserEditForm__AliasField,
          [data-theme='dark'] .IdentityMemberList__AliasField {
            background-color: #1f1f24 !important;
            border-color: #383840 !important;
          }
          /* 排序与替换暗黑模式 */
          [data-theme='dark'] .FileReplaceEditor {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .FileReplace__Card {
            background-color: #1f1f24 !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .FileReplace__Card:hover {
            border-color: #4f4f5a !important;
          }
          [data-theme='dark'] .FileReplace__Card--reorder-over {
            border-color: var(--primary-color) !important;
            box-shadow: 0 0 0 2px rgba(255, 101, 124, 0.25) !important;
            background-color: rgba(255, 101, 124, 0.12) !important;
          }
          [data-theme='dark'] .FileReplace__ThumbBox {
            background-color: rgba(255, 255, 255, 0.04);
          }
          [data-theme='dark'] .FileReplace__FileName,
          [data-theme='dark'] .FileReplace__Title {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .FileReplace__PositionLabel {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-input-affix-wrapper,
          [data-theme='dark'] .ant-input-group-addon {
            background-color: #1f1f24 !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }
          /* 数字输入框：外层白底 + 右侧步进器白条 + addon #fafafa 三处都要压掉 */
          [data-theme='dark'] .ant-input-number,
          [data-theme='dark'] .ant-input-number-group-addon {
            background-color: #1f1f24 !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ant-input-number-input {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-input-number-handler-wrap {
            background-color: #26262a;
            border-left-color: #383840;
          }
          [data-theme='dark'] .ant-input-number-handler {
            border-color: #383840;
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-input-number-handler:hover {
            color: var(--primary-color);
          }
          /* 禁用态：antd 统一给 #f5f5f5 浅灰底，深色下会亮成一块 */
          [data-theme='dark'] .ant-input[disabled],
          [data-theme='dark'] .ant-input-number-disabled,
          [data-theme='dark']
            .ant-select-disabled.ant-select:not(.ant-select-customize-input)
            .ant-select-selector {
            background-color: #26262a !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.35) !important;
          }
          [data-theme='dark']
            .ant-input-number-disabled
            .ant-input-number-input {
            color: rgba(255, 255, 255, 0.35);
          }
          [data-theme='dark'] .ant-select-selection-placeholder {
            color: rgba(255, 255, 255, 0.35);
          }
          [data-theme='dark'] .ant-select-disabled .ant-select-selection-item {
            color: rgba(255, 255, 255, 0.35);
          }
          /* 表头排序器图标默认 rgba(0,0,0,.29) */
          [data-theme='dark'] .ant-table-column-sorter {
            color: rgba(255, 255, 255, 0.35);
          }
          [data-theme='dark'] .ant-table-column-sorter-up.active,
          [data-theme='dark'] .ant-table-column-sorter-down.active {
            color: var(--primary-color);
          }
          [data-theme='dark'] .ant-select-selector,
          [data-theme='dark'] .ant-select-selection {
            background-color: #1f1f24 !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ant-select-dropdown {
            background-color: #1f1f24 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ant-select-item-option-content {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-select-item-option-active {
            background-color: rgba(255, 255, 255, 0.08);
          }
          /* 选中项：antd 对 selected / disabled.selected 额外给了 #f5f5f5
             浅色背景（规则不带 :not(disabled)），必须显式覆盖，否则暗黑下
             当前项目集等禁用选中项会变成浅底浅字不可读。 */
          [data-theme='dark'] .ant-select-item-option-selected,
          [data-theme='dark']
            .ant-select-item-option-disabled.ant-select-item-option-selected {
            background-color: rgba(255, 101, 124, 0.15);
          }
          /* 禁用项文字调暗，与可选中的项区分开 */
          [data-theme='dark'] .ant-select-item-option-disabled,
          [data-theme='dark']
            .ant-select-item-option-disabled
            .ant-select-item-option-content {
            color: rgba(255, 255, 255, 0.35);
          }
          [data-theme='dark'] .ant-select-selection-item {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-select-selection-item-remove {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-select-selection-item-remove:hover {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-select-multiple .ant-select-selection-item {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-select-multiple
            .ant-select-selection-item-remove {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark']
            .ant-select-multiple
            .ant-select-selection-item-remove:hover {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-btn {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          /* antd 的 hover/focus 是白底浅蓝字，暗黑下必须一起压掉 */
          [data-theme='dark'] .ant-btn:hover,
          [data-theme='dark'] .ant-btn:focus {
            background-color: #2e2e34;
            border-color: var(--primary-color);
            color: var(--primary-color);
          }
          [data-theme='dark'] .ant-btn-primary:hover,
          [data-theme='dark'] .ant-btn-primary:focus {
            background-color: #ff8f9c;
            border-color: #ff8f9c;
            color: #fff;
          }
          [data-theme='dark'] .ant-btn-primary {
            background-color: var(--primary-color);
            border-color: var(--primary-color);
            color: #fff;
          }
          [data-theme='dark'] .ant-btn[disabled],
          [data-theme='dark'] .ant-btn[disabled]:hover {
            background-color: #1f1f24 !important;
            border-color: #2e2e34 !important;
            color: rgba(255, 255, 255, 0.25) !important;
          }
          [data-theme='dark'] .ant-btn-dangerous {
            background-color: #26262a;
            border-color: #a61d24;
            color: #ff7875;
          }
          [data-theme='dark'] .ant-btn-dangerous:hover,
          [data-theme='dark'] .ant-btn-dangerous:focus {
            background-color: #26262a;
            border-color: #d32029;
            color: #ffa39e;
          }
          /* 链接/文字按钮不应带上实心按钮的深色底与描边 */
          [data-theme='dark'] .ant-btn-link,
          [data-theme='dark'] .ant-btn-text {
            background-color: transparent;
            border-color: transparent;
            box-shadow: none;
            color: var(--primary-color);
          }
          [data-theme='dark'] .ant-btn-link:hover,
          [data-theme='dark'] .ant-btn-link:focus,
          [data-theme='dark'] .ant-btn-text:hover,
          [data-theme='dark'] .ant-btn-text:focus {
            background-color: transparent;
            border-color: transparent;
            color: #ff8f9c;
          }
          [data-theme='dark'] .ant-btn-link[disabled],
          [data-theme='dark'] .ant-btn-text[disabled] {
            background-color: transparent !important;
            border-color: transparent !important;
            color: rgba(255, 255, 255, 0.25) !important;
          }
          /* Switch：未选中轨道是 rgba(0,0,0,.25)，在深色卡片上几乎看不见 */
          [data-theme='dark'] .ant-switch {
            background-color: rgba(255, 255, 255, 0.25);
          }
          [data-theme='dark'] .ant-switch-checked {
            background-color: var(--primary-color);
          }
          [data-theme='dark'] .ant-switch-handle::before {
            background-color: #f0f0f3;
          }
          [data-theme='dark'] .ant-radio-button-wrapper {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-radio-button-wrapper:not(:first-child)::before {
            background-color: #383840;
          }
          [data-theme='dark'] .ant-radio-button-wrapper:hover,
          [data-theme='dark'] .ant-radio-button-wrapper:focus-within {
            color: var(--primary-color);
          }
          [data-theme='dark'] .ant-radio-button-wrapper-checked {
            background-color: var(--primary-color);
            border-color: var(--primary-color);
            color: #fff;
          }
          [data-theme='dark']
            .ant-radio-button-wrapper-checked:not(:first-child)::before {
            background-color: var(--primary-color);
          }

          /* 全局图片减亮 */
          .FileItem__Image,
          .ProjectPreview__PreviewImage,
          .ProjectPreview__PreviewListImage,
          .FileReplace__Thumb {
            filter: brightness(calc(1 - var(--image-darkness, 0)));
          }
          [data-theme='dark'] .ant-table {
            background-color: #1f1f24;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-table-thead > tr > th {
            background-color: #26262a;
            color: rgba(255, 255, 255, 0.85);
            border-bottom-color: #2e2e34;
          }
          [data-theme='dark'] .ant-table-tbody > tr > td {
            border-bottom-color: #2e2e34;
          }
          [data-theme='dark'] .ant-table-tbody > tr.ant-table-row:hover > td {
            background-color: #2a2a30;
          }
          /* 空表格占位行：antd 给了白底 hover 与 #bfbfbf 文案 */
          [data-theme='dark'] .ant-table-tbody > tr.ant-table-placeholder,
          [data-theme='dark']
            .ant-table-tbody
            > tr.ant-table-placeholder:hover
            > td,
          [data-theme='dark'] .ant-table-tbody > tr.ant-table-placeholder > td {
            background-color: #1f1f24 !important;
          }
          [data-theme='dark']
            .ant-table-empty
            .ant-table-tbody
            > tr.ant-table-placeholder {
            color: rgba(255, 255, 255, 0.35);
          }
          [data-theme='dark'] .ant-table-row-expand-icon {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          /* Statistic：标题与数值都是硬编码的黑色 */
          [data-theme='dark'] .ant-statistic,
          [data-theme='dark'] .ant-statistic-content {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-statistic-title {
            color: rgba(255, 255, 255, 0.45);
          }
          /* Progress：轨道 #f5f5f5、数字 rgba(0,0,0,.85) */
          [data-theme='dark'] .ant-progress-inner {
            background-color: #2e2e38;
          }
          [data-theme='dark'] .ant-progress-text {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-progress-status-exception
            .ant-progress-text {
            color: #ff7875;
          }
          [data-theme='dark'] .ant-progress-status-success .ant-progress-text {
            color: #73d13d;
          }
          /* Tabs：导航下沿分隔线、tab 文字 */
          [data-theme='dark'] .ant-tabs-top > .ant-tabs-nav::before,
          [data-theme='dark'] .ant-tabs-bottom > .ant-tabs-nav::before,
          [data-theme='dark'] .ant-tabs-top > div > .ant-tabs-nav::before,
          [data-theme='dark'] .ant-tabs-bottom > div > .ant-tabs-nav::before {
            border-bottom-color: #2e2e34;
          }
          [data-theme='dark'] .ant-tabs-tab-btn {
            color: rgba(255, 255, 255, 0.65);
          }
          [data-theme='dark'] .ant-tabs-tab:hover .ant-tabs-tab-btn {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-tabs-ink-bar {
            background: var(--primary-color);
          }
          [data-theme='dark'] .ant-tabs-nav,
          [data-theme='dark'] .ant-tabs-tab {
            color: rgba(255, 255, 255, 0.65);
          }
          [data-theme='dark']
            .ant-tabs-tab.ant-tabs-tab-active
            .ant-tabs-tab-btn {
            color: var(--primary-color);
          }
          [data-theme='dark'] .ant-divider {
            border-color: #2e2e34;
          }
          [data-theme='dark'] .ant-empty-description {
            color: rgba(255, 255, 255, 0.45);
          }
          /* 空态插画是浅灰 SVG，暗黑下调暗一档，别像一块白贴纸 */
          [data-theme='dark'] .ant-empty-img-simple-ellipse {
            fill: #26262a;
          }
          [data-theme='dark'] .ant-empty-img-simple-g {
            stroke: #383840;
          }
          [data-theme='dark'] .ant-empty-img-simple-path {
            fill: #1f1f24;
          }
          [data-theme='dark'] .ant-empty-img-default-ellipse {
            fill: #26262a;
            fill-opacity: 0.6;
          }
          [data-theme='dark'] .ant-empty-img-default-path-1 {
            fill: #4b4b57;
          }
          [data-theme='dark'] .ant-empty-img-default-path-3 {
            fill: #26262a;
          }
          [data-theme='dark'] .ant-empty-img-default-path-4,
          [data-theme='dark'] .ant-empty-img-default-path-5 {
            fill: #383840;
          }
          [data-theme='dark'] .ant-empty-img-default-g {
            fill: #1f1f24;
          }
          [data-theme='dark'] .ant-drawer-content {
            background-color: #1f1f24;
          }
          [data-theme='dark'] .ant-drawer-header {
            background-color: #1f1f24;
            border-bottom-color: #2e2e34;
          }
          [data-theme='dark'] .ant-drawer-title,
          [data-theme='dark'] .ant-drawer-close,
          [data-theme='dark'] .ant-modal-close {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-drawer-close:hover,
          [data-theme='dark'] .ant-modal-close:hover {
            color: var(--primary-color);
          }

          /* 分页 */
          [data-theme='dark'] .ant-pagination {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-pagination-item {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-pagination-item a {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-pagination-item:hover {
            border-color: var(--primary-color);
          }
          [data-theme='dark'] .ant-pagination-item-active {
            background-color: var(--primary-color);
            border-color: var(--primary-color);
          }
          [data-theme='dark'] .ant-pagination-item-active a {
            color: #fff;
          }
          [data-theme='dark'] .ant-pagination-prev .ant-pagination-item-link,
          [data-theme='dark'] .ant-pagination-next .ant-pagination-item-link {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-pagination-prev:hover
            .ant-pagination-item-link,
          [data-theme='dark']
            .ant-pagination-next:hover
            .ant-pagination-item-link {
            border-color: var(--primary-color);
            color: var(--primary-color);
          }
          [data-theme='dark']
            .ant-pagination-disabled
            .ant-pagination-item-link,
          [data-theme='dark']
            .ant-pagination-disabled:hover
            .ant-pagination-item-link {
            background-color: #1f1f24;
            border-color: #2e2e34;
            color: rgba(255, 255, 255, 0.25);
          }
          [data-theme='dark']
            .ant-pagination-jump-prev
            .ant-pagination-item-container
            .ant-pagination-item-ellipsis,
          [data-theme='dark']
            .ant-pagination-jump-next
            .ant-pagination-item-container
            .ant-pagination-item-ellipsis {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-pagination-simple-pager input {
            background-color: #1f1f24;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-pagination-simple
            .ant-pagination-simple-pager
            input:hover {
            border-color: var(--primary-color);
          }
          [data-theme='dark'] .ant-pagination-options-quick-jumper input {
            background-color: #1f1f24;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }

          /* 消息提示 */
          [data-theme='dark'] .ant-message .ant-message-notice-content {
            background-color: #1f1f24;
            color: rgba(255, 255, 255, 0.85);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
          }
          [data-theme='dark']
            .ant-message
            .ant-message-notice-content
            .anticon {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark']
            .ant-message
            .ant-message-notice-content
            .ant-message-success
            .anticon {
            color: #52c41a;
          }
          [data-theme='dark']
            .ant-message
            .ant-message-notice-content
            .ant-message-error
            .anticon {
            color: #f5222d;
          }
          [data-theme='dark']
            .ant-message
            .ant-message-notice-content
            .ant-message-warning
            .anticon {
            color: #faad14;
          }
          [data-theme='dark']
            .ant-message
            .ant-message-notice-content
            .ant-message-info
            .anticon {
            color: #1890ff;
          }

          /* 通知提醒 */
          [data-theme='dark'] .ant-notification {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-notification-notice {
            background-color: #1f1f24;
            color: rgba(255, 255, 255, 0.85);
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
          }
          [data-theme='dark'] .ant-notification-notice-message {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-notification-notice-description {
            color: rgba(255, 255, 255, 0.65);
          }
          [data-theme='dark'] .ant-notification-notice-close {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-notification-notice-close:hover {
            color: rgba(255, 255, 255, 0.85);
          }

          /* 警告提示 (Alert) 暗黑模式 */
          [data-theme='dark'] .ant-alert {
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-alert-message {
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ant-alert-description {
            color: rgba(255, 255, 255, 0.65) !important;
          }
          [data-theme='dark'] .ant-alert-success {
            background-color: #162312 !important;
            border-color: #274916 !important;
          }
          [data-theme='dark'] .ant-alert-success .ant-alert-icon {
            color: #49aa19 !important;
          }
          [data-theme='dark'] .ant-alert-info {
            background-color: #111d2c !important;
            border-color: #153450 !important;
          }
          [data-theme='dark'] .ant-alert-info .ant-alert-icon {
            color: #177ddc !important;
          }
          [data-theme='dark'] .ant-alert-warning {
            background-color: #2b2111 !important;
            border-color: #594214 !important;
          }
          [data-theme='dark'] .ant-alert-warning .ant-alert-icon {
            color: #d89614 !important;
          }
          [data-theme='dark'] .ant-alert-error {
            background-color: #2a1215 !important;
            border-color: #58181c !important;
          }
          [data-theme='dark'] .ant-alert-error .ant-alert-icon {
            color: #a61d24 !important;
          }
          [data-theme='dark'] .ant-alert-close-icon .anticon-close {
            color: rgba(255, 255, 255, 0.45);
          }
          [data-theme='dark'] .ant-alert-close-icon .anticon-close:hover {
            color: rgba(255, 255, 255, 0.75);
          }
          [data-theme='dark'] .ant-alert .ant-list-split .ant-list-item {
            border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-alert .ant-progress-text {
            color: rgba(255, 255, 255, 0.85) !important;
          }
          [data-theme='dark'] .ant-alert .ant-progress-inner {
            background-color: #2e2e38 !important;
          }

          .ant-badge-dot {
            background-color: ${style.primaryColor};
          }

          .ant-badge-count {
            background-color: ${style.primaryColor};
          }

          /* 默认 Tag（无颜色）：antd 暗黑下仍用 #fafafa 白底，需改为深色；
             带颜色的 Tag（ant-tag-xxx）自带背景，这里排除以免覆盖。 */
          [data-theme='dark'] .ant-tag:not([class*='ant-tag-']) {
            background-color: #26262a;
            border-color: #383840;
            color: rgba(255, 255, 255, 0.85);
          }
          [data-theme='dark'] .ant-tag-orange {
            background-color: #2b1d11 !important;
            border-color: #593814 !important;
            color: #ffc069 !important;
          }
          [data-theme='dark'] .ant-tag-blue {
            background-color: #111d2c !important;
            border-color: #153450 !important;
            color: #69c0ff !important;
          }
          /* 存储池的迁移状态标签全部走预设色，浅底深字在深色表里过于跳。
             这里按 antd 4 的 tag 预设色补一轮暗色底/亮色字。 */
          [data-theme='dark'] .ant-tag-green,
          [data-theme='dark'] .ant-tag-success {
            background-color: #162312 !important;
            border-color: #274916 !important;
            color: #73d13d !important;
          }
          [data-theme='dark'] .ant-tag-lime {
            background-color: #1c2510 !important;
            border-color: #3b4d16 !important;
            color: #bae637 !important;
          }
          [data-theme='dark'] .ant-tag-gold,
          [data-theme='dark'] .ant-tag-yellow {
            background-color: #2b2111 !important;
            border-color: #594214 !important;
            color: #fadb14 !important;
          }
          [data-theme='dark'] .ant-tag-processing,
          [data-theme='dark'] .ant-tag-cyan {
            background-color: #112123 !important;
            border-color: #144848 !important;
            color: #5cdbd3 !important;
          }
          [data-theme='dark'] .ant-tag-geekblue,
          [data-theme='dark'] .ant-tag-purple {
            background-color: #1a1a2b !important;
            border-color: #2b2b52 !important;
            color: #adc6ff !important;
          }
          [data-theme='dark'] .ant-tag-magenta,
          [data-theme='dark'] .ant-tag-pink {
            background-color: #291321 !important;
            border-color: #551c3b !important;
            color: #ff85c0 !important;
          }
          [data-theme='dark'] .ant-tag-red,
          [data-theme='dark'] .ant-tag-volcano,
          [data-theme='dark'] .ant-tag-error {
            background-color: #2a1215 !important;
            border-color: #58181c !important;
            color: #ff7875 !important;
          }
          [data-theme='dark'] .ant-tag-warning {
            background-color: #2b2111 !important;
            border-color: #594214 !important;
            color: #ffc069 !important;
          }
          [data-theme='dark'] .ant-tag-default,
          [data-theme='dark'] .ant-tag:not([class*='ant-tag-']) {
            background-color: #26262a !important;
            border-color: #383840 !important;
            color: rgba(255, 255, 255, 0.85) !important;
          }

          /* == 手机版 == */
          ${isMobile &&
          css`
            #root {
              padding-bottom: constant(safe-area-inset-bottom); /* iOS 11.0 */
              padding-bottom: env(safe-area-inset-bottom); /* iOS 11.2 */
            }

            /* 表单 */

            .ant-form {
              .ant-row.ant-form-item {
                .ant-col.ant-form-item-label {
                  padding-bottom: 10px;
                  line-height: 1;

                  label {
                    height: auto;
                  }
                }
              }
            }

            /* 分页 */

            .ant-pagination-prev,
            .ant-pagination-next {
              padding: 0 15px;
            }
          `}
        `}
      />
      {/* 如果没有 token 且访问路径不在公共路径中，则跳转到登陆页面 */}
      {!token && !publicPaths.includes(location.pathname) ? (
        <Redirect to={routes.login} />
      ) : (
        <Switch>
          {/* 去除 URL 结尾的斜杠 */}
          <Route
            path="/:url*(/+)"
            exact
            strict
            render={({ location }) => (
              <Redirect to={location.pathname.replace(/\/+$/, '')} />
            )}
          />
          {/* 去除 URL 中间的重复斜杠 */}
          <Route
            path="/:url(.*//+.*)"
            exact
            strict
            render={({ match }) => (
              <Redirect
                to={`/${(match.params as { url: string }).url.replace(/\/\/+/, '/')}`}
              />
            )}
          />
          <Route exact path={routes.index}>
            <IndexPage />
          </Route>
          <Route path={routes.login}>
            <Login />
          </Route>
          <Route path={routes.signUp}>
            <Register />
          </Route>
          <Route path={routes.resetPassword}>
            <ResetPassword />
          </Route>
          <Route path={routes.imageTranslator.asRouter}>
            <ImageTranslator />
          </Route>
          <Route path={routes.dashboard.$}>
            <Dashboard />
          </Route>
          {userIsAdmin && (
            <Route path={routes.admin}>
              <Admin />
            </Route>
          )}
          <Route path="/*">
            <NotFoundPage />
          </Route>
        </Switch>
      )}
      {showBetaBadge && (
        <div
          className="App__BetaBuild"
          css={css`
            position: fixed;
            right: 6px;
            bottom: 6px;
            z-index: 10000;
            padding: 1px 6px;
            border-radius: 6px;
            font-size: 11px;
            line-height: 16px;
            font-family: monospace;
            color: ${style.textColorSecondary};
            background: ${style.backgroundColorLight};
            border: 1px solid ${style.borderColorLight};
            opacity: 0.8;
            pointer-events: none;
            user-select: none;
          `}
        >
          {typeof __BETA_BUILD__ === 'string' ? __BETA_BUILD__ : 'beta'}
        </div>
      )}
    </>
  );
};

export default App;
