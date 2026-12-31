import { css } from '@emotion/core';
import classNames from 'classnames';
import { useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useLocation, useRouteMatch } from 'react-router-dom';
import {
  EditingStatusBadge,
  Icon,
  TranslationProgress,
  MemberStats,
  SizeBadge,
} from '@/components';
import {
  PROJECT_PERMISSION,
  PROJECT_STATUS,
  normalizeProjectStatus,
} from '@/constants';
import { FC, Project } from '@/interfaces';
import { ProjectActivePresence } from '@/apis/project';
import { AppState } from '@/store';
import { resetFilesState } from '@/store/file/slice';
import style from '@/style';
import { cardActiveEffect, cardClickEffect, clickEffect } from '@/utils/style';
import { can } from '@/utils/user';
import { getMemberStatsPermissions } from '@/utils/memberStats';
import {
  mergeProjectPresence,
  resolveLocalAction,
} from '@/utils/projectPresence';

export const PROJECT_THUMBNAIL_WIDTH = 76;
export const PROJECT_THUMBNAIL_GAP = 10;
export const PROJECT_THUMBNAIL_EXTRA_WIDTH =
  PROJECT_THUMBNAIL_WIDTH + PROJECT_THUMBNAIL_GAP;

interface ProjectItemProps {
  from: 'team' | 'user';
  project: Project;
  activePresence?: ProjectActivePresence | null;
  showThumbnail?: boolean;
  className?: string;
}

export const ProjectItem: FC<ProjectItemProps> = ({
  from,
  project,
  activePresence,
  showThumbnail = false,
  className,
}) => {
  const [thumbFailed, setThumbFailed] = useState(false);
  const { formatMessage } = useIntl();
  const { url } = useRouteMatch();
  const location = useLocation();
  const history = useHistory();
  const dispatch = useDispatch();
  const currentProjectSet = useSelector(
    (state: AppState) => state.projectSet.currentProjectSet,
  );
  const status = normalizeProjectStatus(project.status);
  const currentUser = useSelector((state: AppState) => state.user);
  // 本地手动记录的编辑状态：string=正在编辑，null=已离开，undefined=未记录
  const localRecord = useSelector((state: AppState) =>
    resolveLocalAction(state.presence.entries, project.id),
  );
  const serverPresence = activePresence || project.activePresence;
  // 本地自己 + 服务器其他人，保证打开/离开窗口时卡片立即更新
  const presence = useMemo(
    () =>
      mergeProjectPresence(
        serverPresence,
        project.id,
        localRecord,
        currentUser,
      ),
    [serverPresence, project.id, localRecord, currentUser],
  );
  const isWorking = presence.userCount > 0;
  const memberStatsPermissions = getMemberStatsPermissions(project, status);
  const urlPrefix = from === 'team' ? '/projects' : '';

  const handleClick = () => {
    dispatch(resetFilesState());
    if (can(project, PROJECT_PERMISSION.ACCESS)) {
      history.push(`${url + urlPrefix}/${project.id}`);
    } else {
      history.push(`${url + urlPrefix}/${project.id}/preview`);
    }
  };

  const handleSettingClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    history.push(`${url + urlPrefix}/${project.id}/setting`);
  };

  return (
    <div
      className={classNames('ProjectItem', className, {
        'ProjectItem--hasBelong': from === 'user',
        'ProjectItem--active': location.pathname.includes(
          'projects/' + project.id,
        ),
        'ProjectItem--completed': status === PROJECT_STATUS.COMPLETED,
        'ProjectItem--cleared': status === PROJECT_STATUS.CLEARED,
        'ProjectItem--working': isWorking,
        'ProjectItem--withThumb': showThumbnail,
      })}
      css={css`
        position: relative;
        width: 100%;
        border-radius: ${style.borderRadiusBase};
        overflow: hidden;
        transition:
          box-shadow 100ms,
          border-color 100ms;
        border: 1px solid ${style.borderColorLight};
        ${cardClickEffect()};
        cursor: default;
        background-color: ${style.backgroundColorLight};
        color: ${style.textColor};
        padding: 3px ${style.paddingBase - 5}px 0;
        &.ProjectItem--hasBelong {
          padding-top: ${style.paddingBase - 3}px;
        }
        &.ProjectItem--active {
          ${cardActiveEffect()};
        }
        &.ProjectItem--working {
          border: 1.5px solid ${style.primaryColor};
          box-shadow: 0 0 10px ${style.primaryColor}38;
        }
        .ProjectItem__WorkingBar {
          display: flex;
          align-items: center;
          margin-top: 0;
          margin-bottom: 6px;
        }
        &.ProjectItem--completed::after,
        &.ProjectItem--cleared::after {
          content: '';
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 4;
        }
        &.ProjectItem--completed::after,
        &.ProjectItem--cleared::after {
          background: rgba(128, 128, 128, 0.22);
        }
        &.ProjectItem--cleared::before {
          content: '';
          position: absolute;
          left: -8%;
          top: 50%;
          width: 116%;
          height: 2px;
          background: ${style.errorColor}d0;
          box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.18);
          transform: rotate(-8deg);
          transform-origin: center;
          pointer-events: none;
          z-index: 5;
        }
        &.ProjectItem--withThumb {
          display: flex;
          align-items: stretch;
          gap: ${PROJECT_THUMBNAIL_GAP}px;
        }
        .ProjectItem__Thumb {
          position: relative;
          z-index: 3;
          flex: 0 0 ${PROJECT_THUMBNAIL_WIDTH}px;
          width: ${PROJECT_THUMBNAIL_WIDTH}px;
          min-height: 88px;
          margin: 5px 0 8px;
          border-radius: 6px;
          overflow: hidden;
          background: rgba(128, 128, 128, 0.1);
          display: flex;
          align-items: center;
          justify-content: center;
          color: ${style.textColorSecondaryLighter};
        }
        .ProjectItem__ThumbImg {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        .ProjectItem__Content {
          position: relative;
          z-index: 3;
          flex: 1;
          min-width: 0;
        }
        .ProjectItem__Belong {
          width: 100%;
          display: flex;
          align-items: center;
          font-size: 12px;
          line-height: 12px;
          color: ${style.textColorSecondary};
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .ProjectItem__TeamName {
          flex: none;
          max-width: 31%;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .ProjectItem__TeamToProjectSetIcon {
          flex: none;
          margin: 0 4px;
        }
        .ProjectItem__ProjectSetName {
          flex: none;
          max-width: calc(69% - 14px);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .ProjectItem__Name {
          max-height: 60px;
          overflow: hidden;
          word-break: break-all;
          font-size: 14px;
          line-height: 20px;
          margin: 4px 0 6px;
        }
        .ProjectItem__ProjectSetTag {
          flex: none;
          font-size: 13px;
          font-weight: bold;
          color: ${style.primaryColor};
          margin-right: 8px;
        }
        .ProjectItem__Bottom {
          display: flex;
          align-items: center;
          height: 32px;
        }
        .ProjectItem__BottomButtonWrapper {
          margin-left: auto;
          font-size: 12px;
          display: flex;
          align-items: center;
          color: ${style.textColorSecondaryLighter};
        }
        .ProjectItem__BottomButtonSetting {
          flex: none;
          border-radius: ${style.borderRadiusBase};
          padding: 5px 9px;
          margin-right: -8px;
          ${clickEffect()};
        }
        .ProjectItem__BottomButton--join {
          cursor: pointer;
        }
        .ProjectItem__BottomButtonIcon {
          margin-right: 3px;
        }
      `}
      onClick={handleClick}
    >
      {showThumbnail && (
        <div className="ProjectItem__Thumb">
          {project.coverUrl && !thumbFailed ? (
            <img
              className="ProjectItem__ThumbImg"
              src={project.coverUrl}
              alt={project.name}
              loading="lazy"
              onError={() => setThumbFailed(true)}
            />
          ) : (
            <Icon icon="image" style={{ width: '22px', height: '22px' }} />
          )}
        </div>
      )}
      <div className="ProjectItem__Content">
        {from === 'user' && (
          <div className="ProjectItem__Belong">
            <div className="ProjectItem__TeamName">{project.team.name}</div>
            <Icon
              className="ProjectItem__TeamToProjectSetIcon"
              icon="angle-right"
            />
            <div className="ProjectItem__ProjectSetName">
              {project.projectSet.default
                ? formatMessage({ id: 'projectSet.default' })
                : project.projectSet.name}
            </div>
          </div>
        )}
        <div className="ProjectItem__Name">
          {from === 'team' &&
            currentProjectSet &&
            project.projectSet.id !== currentProjectSet.id && (
              <span className="ProjectItem__ProjectSetTag">
                {project.projectSet.default
                  ? formatMessage({ id: 'projectSet.default' })
                  : project.projectSet.name}
              </span>
            )}
          {project.name}
        </div>
        <MemberStats
          projectId={project.id}
          teamId={project.team.id}
          qualificationMode={project.team.workerQualificationMode}
          members={project.memberSummary}
          canEdit={memberStatsPermissions.canOpen}
          canManageMembers={memberStatsPermissions.canManage}
        />
        <TranslationProgress
          className="ProjectItem__TranslationProgressLine"
          sourceCount={project.sourceCount * project.targetCount}
          translatedSourceCount={project.translatedSourceCount}
          checkedSourceCount={project.checkedSourceCount}
          type="line"
          leading={
            <SizeBadge
              bytes={
                project.fileSize === null || project.fileSize === undefined
                  ? null
                  : project.fileSize * 1024
              }
              scale="project"
              scope="project"
            />
          }
        />
        <div className="ProjectItem__Bottom">
          <TranslationProgress
            className="ProjectItem__TranslationProgressText"
            sourceCount={project.sourceCount * project.targetCount}
            translatedSourceCount={project.translatedSourceCount}
            checkedSourceCount={project.checkedSourceCount}
            type="text"
          />
          <div className="ProjectItem__BottomButtonWrapper">
            {status === PROJECT_STATUS.CLEARED ? (
              <div className="ProjectItem__BottomButton">
                <Icon
                  className="ProjectItem__BottomButtonIcon"
                  icon="times-circle"
                />
                {formatMessage({ id: 'project.finished' })}
              </div>
            ) : status === PROJECT_STATUS.COMPLETED ? (
              can(project, PROJECT_PERMISSION.COMPLETE_PROJECT) ? (
                <div
                  className="ProjectItem__BottomButtonSetting"
                  onClick={handleSettingClick}
                >
                  <Icon
                    className="ProjectItem__BottomButtonIcon"
                    icon="sync-alt"
                  />
                  {formatMessage({ id: 'projectItem.restore' })}
                </div>
              ) : (
                <div className="ProjectItem__BottomButton">
                  <Icon className="ProjectItem__BottomButtonIcon" icon="eye" />
                  {formatMessage({ id: 'project.finished' })}
                </div>
              )
            ) : can(project, PROJECT_PERMISSION.ACCESS) ? (
              <div
                className="ProjectItem__BottomButtonSetting"
                onClick={handleSettingClick}
              >
                <Icon className="ProjectItem__BottomButtonIcon" icon="cog" />
                {formatMessage({ id: 'site.setting' })}
              </div>
            ) : (
              <div className="ProjectItem__BottomButton ProjectItem__BottomButton--join">
                <Icon className="ProjectItem__BottomButtonIcon" icon="plus" />
                {formatMessage({ id: 'site.join' })}
              </div>
            )}
          </div>
        </div>
        {isWorking && (
          <div className="ProjectItem__WorkingBar">
            <EditingStatusBadge presence={presence} />
          </div>
        )}
      </div>
    </div>
  );
};
