import { css } from '@emotion/core';
import { Checkbox, Tag } from 'antd';
import classNames from 'classnames';
import { clearFix } from 'polished';
import React, { useEffect } from 'react';
import { useIntl } from 'react-intl';
import { useDispatch, useSelector } from 'react-redux';
import { DebounceStatus, Icon, Tooltip } from '@/components';
import { APITranslation } from '@/apis/translation';
import { Source as ISource } from '@/interfaces';
import { AppState } from '@/store';
import { focusSource, selectTranslationSaga } from '@/store/source/slice';
import { focusTranslation } from '@/store/translation/slice';
import style from '@/style';
import { getSortedTranslations } from '@/utils/source';
import { clickEffect, hover } from '@/utils/style';
import { LabelCreator } from '../LabelCreator';

/** 原文的属性接口 */
interface SourceProps {
  source: ISource;
  index: number;
  targetID: string;
  className?: string;
  readOnly?: boolean;
}
/**
 * 原文
 */
const SourceWithoutRef: React.ForwardRefRenderFunction<
  HTMLDivElement,
  SourceProps
> = ({ source, index, className, readOnly = false }, ref) => {
  const { formatMessage } = useIntl();
  const dispatch = useDispatch();
  const currentUser = useSelector((state: AppState) => state.user);
  const focusedSourceID = useSelector(
    (state: AppState) => state.source.focusedSource.id,
  );
  const focusedTranslationID = useSelector(
    (state: AppState) => state.translation.focusedTranslation.id,
  );
  const batchSelecting = useSelector(
    (state: AppState) => state.source.batchSelecting,
  );
  const autoFocusInput = useSelector(
    (state: AppState) => state.site.imageTranslatorAutoFocusInput,
  );
  const showLabelCreator = useSelector(
    (state: AppState) => state.site.imageTranslatorShowLabelCreator,
  );
  const translations = getSortedTranslations(source);
  const hasSelectedTranslation =
    translations.findIndex((translation) => translation.selected) > -1;

  useEffect(() => {
    if (
      focusedSourceID === source.id &&
      !translations.find(
        (translation) => translation.id === focusedTranslationID,
      )
    ) {
      if (translations.length > 0) {
        dispatch(
          focusTranslation({
            id: translations[0].id,
          }),
        );
      } else {
        dispatch(
          focusTranslation({
            id: '',
          }),
        );
      }
    }
  }, [focusedSourceID]);

  const handleFocusSource = () => {
    dispatch(
      focusSource({
        id: source.id,
        effects: autoFocusInput ? ['focusLabel', 'focusInput'] : ['focusLabel'],
        noises: autoFocusInput ? ['focusInput'] : [],
      }),
    );
  };

  const handleFocusTranslation = (translation: APITranslation) => {
    handleFocusSource();
    dispatch(
      focusTranslation({
        id: translation.id,
      }),
    );
  };

  const handleSelectTranslation = (translation: APITranslation) => {
    handleFocusTranslation(translation);
    dispatch(
      selectTranslationSaga({
        sourceID: source.id,
        translationID: translation.id,
        selected: !translation.selected,
      }),
    );
  };

  /** 有内容的译文，批注挂在最后一条里面 */
  const visibleTranslations = translations.filter(
    (translation) => translation.content || translation.proofreadContent,
  );
  const lastVisibleTranslationID =
    visibleTranslations[visibleTranslations.length - 1]?.id;
  const tipsNode =
    source.tips.length > 0 ? (
      <div className="ImageSourceViewerProofreaderSource__Tips">
        {source.tips.map((tip) => (
          <div className="ImageSourceViewerProofreaderSource__Tip" key={tip.id}>
            <Tooltip title={tip.user?.name} placement="top">
              <Tag className="ImageSourceViewerProofreaderSource__TipTag">
                {formatMessage({ id: 'imageTranslator.tipLabel' })}
              </Tag>
            </Tooltip>
            {tip.content}
          </div>
        ))}
      </div>
    ) : null;

  return (
    <div
      className={classNames('ImageSourceViewerProofreaderSource', className, {
        'ImageSourceViewerProofreaderSource--noTranslation':
          translations.length === 0,
        'ImageSourceViewerProofreaderSource--hasSelectedTranslation':
          hasSelectedTranslation,
      })}
      css={css`
        position: relative;
        z-index: 1;
        background-color: ${style.backgroundColorLight};
        display: flex;
        border-bottom: 1px solid ${style.borderColorBase};
        border-left: 5px solid ${style.primaryColorLightest};
        min-height: 32px;
        :last-child {
          border-bottom: 0;
        }
        &.ImageSourceViewerProofreaderSource--hasSelectedTranslation {
          border-left: 5px solid ${style.borderColorLight};
          .ImageSourceViewerProofreaderSource__TranslationContent,
          .ImageSourceViewerProofreaderSource__TranslationContentProofread {
            color: ${style.textColorSecondary};
          }
          .ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefixIcon {
            color: ${style.textColorSecondaryLighter};
          }
          .ImageSourceViewerProofreaderSource__Translation {
            :first-of-type {
              .ImageSourceViewerProofreaderSource__TranslationContent,
              .ImageSourceViewerProofreaderSource__TranslationContentProofread {
                color: ${style.textColor};
              }
              .ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefixIcon {
                color: ${style.textColorSecondary};
              }
            }
          }
          .ImageSourceViewerProofreaderSource__Translation--hasProofread {
            :first-of-type {
              .ImageSourceViewerProofreaderSource__TranslationContent {
                color: ${style.textColorSecondary};
              }
            }
          }
          .ImageSourceViewerProofreaderSource__Translation,
          .ImageSourceViewerProofreaderSource__Translation--hasProofread {
            ${hover(css`
              .ImageSourceViewerProofreaderSource__TranslationContent,
              .ImageSourceViewerProofreaderSource__TranslationContentProofread {
                color: ${style.textColor};
              }
              .ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefixIcon {
                color: ${style.textColorSecondary};
              }
            `)};
          }
        }
        &.ImageSourceViewerProofreaderSource--noTranslation {
          .ImageSourceViewerProofreaderSource__TranslationContent {
            color: ${style.textColorSecondary};
          }
        }
        .ImageSourceViewerProofreaderSource__Index {
          position: absolute;
          top: 5px;
          left: 9px;
          color: ${style.textColorSecondary};
          font-size: 14px;
          font-family: ${style.labelFontFamily};
          font-weight: 600;
          min-width: 17px;
          text-align: center;
          pointer-events: none;
        }
        .ImageSourceViewerProofreaderSource__Translations {
          flex: auto;
        }
        .ImageSourceViewerProofreaderSource__Translation {
          display: flex;
          justify-content: stretch;
          align-items: stretch;
          border-bottom: 1px solid ${style.borderColorBase};
          border-left: 1px solid ${style.borderColorBase};
          margin-left: 33px;
          :last-child {
            border-bottom: 0;
          }
          :first-of-type {
            border-left: 0;
            margin-left: 0;
            padding-left: 0;
            .ImageSourceViewerProofreaderSource__TranslationContent {
              padding-left: 32px;
            }
            .ImageSourceViewerProofreaderSource__TranslationContentProofread {
              margin-left: 32px;
            }
          }
        }
        .ImageSourceViewerProofreaderSource__Translation--focus {
          background-color: ${style.backgroundFocus};
        }
        /* 批注不再单独着色：它已在译文行内部，整行的选中色与 hover 色
           会直接透上来；自己带背景反而会挡住父级 hover */
        .ImageSourceViewerProofreaderSource__Translation--hasProofread {
          .ImageSourceViewerProofreaderSource__TranslationContent {
            min-height: 30px;
          }
        }
        .ImageSourceViewerProofreaderSource__TranslationContentWrapper {
          flex: auto;
          color: ${style.textColor};
        }
        .ImageSourceViewerProofreaderSource__TranslationContent {
          width: 100%;
          padding: 4px 5px;
          white-space: pre-wrap;
          word-break: break-all;
          min-height: 31px;
          ${clearFix()}
        }
        .ImageSourceViewerProofreaderSource__TranslationContentProofread {
          padding: 4px 0;
          margin: 0 5px;
          border-top: 1px dashed ${style.borderColorBase};
          white-space: pre-wrap;
          word-break: break-all;
        }
        .ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefix {
          margin-right: 4px;
        }
        .ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefixIcon {
          width: 12px;
          color: ${style.textColorSecondary};
        }
        .ImageSourceViewerProofreaderSource__SingleDebounceStatus {
          float: right;
          margin-right: 3px;
        }
        .ImageSourceViewerProofreaderSource__TranslationCheckbox {
          display: flex;
          justify-content: stretch;
          align-items: stretch;
          ${clickEffect()};
          .ant-checkbox-wrapper {
            flex: auto;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 0 10px;
            .ant-checkbox {
              top: 0;
            }
            .ant-checkbox-checked .ant-checkbox-inner {
              background-color: #8c8c8c;
              border-color: #8c8c8c;
            }
            .ant-checkbox-checked::after {
              border-color: #8c8c8c;
            }
          }
          .ant-checkbox-wrapper:hover .ant-checkbox-inner,
          .ant-checkbox:hover .ant-checkbox-inner {
            border-color: #8c8c8c;
          }
          .ant-checkbox-input:focus + .ant-checkbox-inner {
            border-color: #dbdbdb;
          }
        }
        .ImageSourceViewerProofreaderSource__TranslationMain {
          /* 译文行里靠左的内容列：译文、校对文与批注都住在这里，
             右侧的复选框列由 align-items: stretch 撑满整列高度 */
          flex: auto;
          min-width: 0;
          /* 内容列连同批注才是同一个选区；右侧复选框列不参与 hover */
          ${clickEffect()};
        }
        .ImageSourceViewerProofreaderSource__Tips {
          padding: 2px 5px 2px 32px;
        }
        .ImageSourceViewerProofreaderSource__Tip {
          padding: 2px 0;
          color: ${style.textColor};
          white-space: pre-wrap;
          word-break: break-all;
        }
        .ImageSourceViewerProofreaderSource__TipTag {
          margin: 0 4px 0 0;
          font-size: 12px;
          line-height: 18px;
          padding: 0 6px;
          color: ${style.textColorLight};
          background-color: ${style.hoverColor};
          border-color: ${style.borderColorBase};
          border-radius: ${style.borderRadiusSm};
          cursor: default;
        }
        .ImageSourceViewerProofreaderSource__LabelCreator {
          min-height: 24px;
          padding: 2px 5px 2px 32px;
          border-top: 1px dashed ${style.borderColorBase};
          /* 极长用户名不撑宽译文列，完整名字仍在 tooltip 里 */
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
        }
      `}
    >
      <div className="ImageSourceViewerProofreaderSource__Index">
        {index + 1}
      </div>
      <div
        className="ImageSourceViewerProofreaderSource__Translations"
        ref={ref}
      >
        {translations.length > 0 ? (
          translations.map((translation) => {
            if (!translation.content && !translation.proofreadContent) {
              return;
            }
            const isMyTranslation = translation?.user?.id === currentUser.id;
            const isNoTranslation =
              !!focusedSourceID &&
              (!focusedTranslationID ||
                (translation?.content === '' &&
                  translation?.proofreadContent === ''));
            return (
              <div
                key={translation.id}
                className={classNames(
                  'ImageSourceViewerProofreaderSource__Translation',
                  {
                    'ImageSourceViewerProofreaderSource__Translation--hasProofread':
                      translation.proofreadContent,
                    'ImageSourceViewerProofreaderSource__Translation--focus':
                      source.id === focusedSourceID &&
                      (translation.id === focusedTranslationID ||
                        (!focusedTranslationID &&
                          translation.id === lastVisibleTranslationID)),
                  },
                )}
              >
                {/* 内容列：译文、校对文与批注同处一列，
                    右侧复选框列才能跟着撑满到批注底部 */}
                <div
                  className="ImageSourceViewerProofreaderSource__TranslationMain"
                  onClick={() => {
                    handleFocusTranslation(translation);
                  }}
                >
                <div className="ImageSourceViewerProofreaderSource__TranslationContentWrapper">
                  <div className="ImageSourceViewerProofreaderSource__TranslationContent">
                    {translation.content}
                    {(isMyTranslation || isNoTranslation) && (
                      <DebounceStatus
                        className="ImageSourceViewerProofreaderSource__SingleDebounceStatus"
                        status={source.myTranslationContentStatus}
                        tipVisible={false}
                      />
                    )}
                  </div>
                  {translation.proofreadContent && (
                    <div className="ImageSourceViewerProofreaderSource__TranslationContentProofread">
                      <Tooltip
                        title={formatMessage({
                          id: 'translation.proofreadFirstTip',
                        })}
                        placement="left"
                      >
                        <span className="ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefix">
                          <Icon
                            className="ImageSourceViewerProofreaderSource__TranslationContentProofreadPrefixIcon"
                            icon="pen-nib"
                          />
                        </span>
                      </Tooltip>
                      {translation.proofreadContent}
                      <DebounceStatus
                        className="ImageSourceViewerProofreaderSource__SingleDebounceStatus"
                        status={source.proodreadContentStatuses[translation.id]}
                        tipVisible={false}
                      />
                    </div>
                  )}
                </div>
                {translation.id === lastVisibleTranslationID && tipsNode}
                </div>
                <div
                  className="ImageSourceViewerProofreaderSource__TranslationCheckbox"
                  onClick={(event) => {
                    // 整行已能聚焦，勾选这里不要重复触发
                    event.stopPropagation();
                    if (!readOnly && !source.selecting) {
                      handleSelectTranslation(translation);
                    }
                  }}
                >
                  <Checkbox
                    checked={translation.selected}
                    disabled={readOnly || source.selecting || batchSelecting}
                  />
                </div>
              </div>
            );
          })
        ) : (
          <div
            className={classNames(
              'ImageSourceViewerProofreaderSource__Translation',
              {
                'ImageSourceViewerProofreaderSource__Translation--focus':
                  source.id === focusedSourceID,
              },
            )}
            onClick={handleFocusSource}
          >
            <div className="ImageSourceViewerProofreaderSource__TranslationContentWrapper">
              <div className="ImageSourceViewerProofreaderSource__TranslationContent">
                [{formatMessage({ id: 'label.defaultContent' })}]
              </div>
            </div>
          </div>
        )}
        {/* 没有任何可见译文时，批注仍要显示 */}
        {visibleTranslations.length === 0 && tipsNode}
        {showLabelCreator && (
          <LabelCreator
            className="ImageSourceViewerProofreaderSource__LabelCreator"
            source={source}
          />
        )}
      </div>
    </div>
  );
};

export const Source = React.forwardRef(SourceWithoutRef);
