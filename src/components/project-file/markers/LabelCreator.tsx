import { css } from '@emotion/core';
import classNames from 'classnames';
import React from 'react';
import { useIntl } from 'react-intl';
import { Avatar, Icon, Tooltip } from '@/components';
import { FC } from '@/interfaces';
import { Source as ISource } from '@/interfaces/source';
import style from '@/style';
import { getLabelCreatorDisplay } from '@/utils/labelCreator';

/** 标签打标者显示的属性接口 */
interface LabelCreatorProps {
  source: ISource;
  className?: string;
}
/**
 * 标签打标者显示
 *
 * 与译文独立：标签还没有译文时也能显示。历史标签没有打标者信息时
 * 明确标注未记录，不拿当前查看者或其他作者顶替。
 */
export const LabelCreator: FC<LabelCreatorProps> = ({ source, className }) => {
  const { formatMessage } = useIntl();
  const display = getLabelCreatorDisplay(source);

  let content: React.ReactNode;
  let tooltip: React.ReactNode;
  let tooltipText: string | undefined;
  switch (display.type) {
    case 'creating':
      content = formatMessage({ id: 'imageTranslator.labelCreatorCreating' });
      break;
    case 'creator':
      content = (
        <>
          <span className="LabelCreator__Prefix">
            {formatMessage({ id: 'imageTranslator.labelCreatorPrefix' })}
          </span>
          {display.avatar && (
            <Avatar
              className="LabelCreator__Avatar"
              url={display.avatar}
              type="user"
              size={16}
            />
          )}
          <span className="LabelCreator__Name">{display.name}</span>
        </>
      );
      tooltip = (
        <>
          {display.name}
          <br />
          {formatMessage(
            { id: 'imageTranslator.labelCreatorID' },
            { id: display.id },
          )}
        </>
      );
      tooltipText = `${display.name} ${formatMessage(
        { id: 'imageTranslator.labelCreatorID' },
        { id: display.id },
      )}`;
      break;
    case 'idOnly':
      content = formatMessage({
        id: 'imageTranslator.labelCreatorUnavailable',
      });
      tooltip = formatMessage(
        { id: 'imageTranslator.labelCreatorID' },
        { id: display.id },
      );
      tooltipText = formatMessage(
        { id: 'imageTranslator.labelCreatorID' },
        { id: display.id },
      );
      break;
    case 'none':
    default:
      content = formatMessage({ id: 'imageTranslator.labelCreatorUnknown' });
      break;
  }

  return (
    <div
      className={classNames('LabelCreator', className)}
      css={css`
        display: inline-flex;
        align-items: center;
        min-height: 24px;
        min-width: 0;
        max-width: 100%;
        color: ${style.textColorSecondary};
        font-size: 12px;
        .LabelCreator__TagIcon {
          height: 12px;
          margin-right: 4px;
          color: ${style.textColorSecondaryLighter};
        }
        .LabelCreator__Prefix {
          margin-right: 4px;
        }
        .LabelCreator__Avatar {
          margin-right: 3px;
          flex: none;
        }
        .LabelCreator__Text {
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      `}
    >
      <Icon className="LabelCreator__TagIcon" icon="tag" />
      <Tooltip title={tooltip} placement="top" disabled={!tooltip}>
        <span className="LabelCreator__Text" data-tooltip={tooltipText}>
          {content}
        </span>
      </Tooltip>
    </div>
  );
};
