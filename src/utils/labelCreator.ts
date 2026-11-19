import { APIUser } from '../apis/user';
import { LabelStatus } from '../interfaces';

/** 计算打标者展示结果所需的最小数据 */
export interface LabelCreatorSourceLike {
  isTemp?: boolean;
  labelStatus?: LabelStatus;
  creatorId?: string | null;
  creator?: APIUser | null;
}

/**
 * 打标者展示结果
 * - creating：标签尚未创建完成，显示保存中，不假装无名或已提交
 * - creator：能获取到打标者公开信息
 * - idOnly：只有打标者 ID，用户信息不可用
 * - none：历史标签没有记录打标者
 */
export type LabelCreatorDisplay =
  | { type: 'creating' }
  | { type: 'creator'; id: string; name: string; avatar?: string }
  | { type: 'idOnly'; id: string }
  | { type: 'none' };

/**
 * 根据标签数据决定打标者展示方式。
 * 不根据 creator 判断标签来自人工还是 AI，也不使用当前查看者兜底。
 */
export const getLabelCreatorDisplay = (
  source: LabelCreatorSourceLike,
): LabelCreatorDisplay => {
  if (
    source.isTemp &&
    (source.labelStatus === 'creating' || source.labelStatus === 'saving')
  ) {
    return { type: 'creating' };
  }
  if (source.creator) {
    return {
      type: 'creator',
      id: source.creator.id,
      name:
        source.creator.name ||
        source.creator.defaultDisplayName ||
        source.creator.id,
      avatar: source.creator.hasAvatar
        ? source.creator.avatar || undefined
        : undefined,
    };
  }
  if (source.creatorId) {
    return { type: 'idOnly', id: source.creatorId };
  }
  return { type: 'none' };
};
