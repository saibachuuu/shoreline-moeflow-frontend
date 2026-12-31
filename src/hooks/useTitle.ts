import { DependencyList, useEffect, useRef } from 'react';
import { useIntl } from 'react-intl';
import { useSelector } from 'react-redux';
import { AppState } from '@/store';

interface UseTitleParams {
  prefix?: string;
  suffix?: string;
  hyphen?: string;
}
interface UseTitle {
  (params?: UseTitleParams, deps?: DependencyList): void;
}

interface TitleEntry {
  prefix: string;
  suffix: string;
  hyphen: string;
}

// 统一管理当前所有已挂载页面的标题，避免嵌套路由（如 Dashboard + 子页面）互相覆盖打架
const titleStack: TitleEntry[] = [];

function syncDocumentTitle(siteTitle: string) {
  let active: TitleEntry | undefined;
  for (let i = titleStack.length - 1; i >= 0; i--) {
    const entry = titleStack[i];
    if (entry.prefix || entry.suffix) {
      active = entry;
      break;
    }
  }
  const nextTitle = active
    ? (active.prefix ? active.prefix + active.hyphen : '') +
      siteTitle +
      (active.suffix ? active.hyphen + active.suffix : '')
    : siteTitle;
  if (document.title !== nextTitle) {
    document.title = nextTitle;
  }
}

/**
 * 设置页面标题
 * @param prefix 前缀
 * @param suffix 后缀
 * @param hyphen 站点名和前缀/后缀之间的连字符
 * @param deps
 */
export const useTitle: UseTitle = (
  { prefix = '', suffix = '', hyphen = ' · ' }: UseTitleParams = {},
  deps = [],
): void => {
  const { formatMessage } = useIntl();
  const customSiteTitle = useSelector(
    (state: AppState) => state.site.customSiteTitle,
  );
  const siteTitle = customSiteTitle || formatMessage({ id: 'site.name' });
  const siteTitleRef = useRef(siteTitle);
  siteTitleRef.current = siteTitle;

  const entryRef = useRef<TitleEntry>({ prefix, suffix, hyphen });
  entryRef.current.prefix = prefix;
  entryRef.current.suffix = suffix;
  entryRef.current.hyphen = hyphen;

  // 仅在组件挂载/卸载时入栈/出栈，避免 customSiteTitle 或 deps 变化时触发 cleanup 反复覆写标题
  useEffect(() => {
    const entry = entryRef.current;
    titleStack.push(entry);
    syncDocumentTitle(siteTitleRef.current);
    return () => {
      const idx = titleStack.indexOf(entry);
      if (idx !== -1) {
        titleStack.splice(idx, 1);
      }
      syncDocumentTitle(siteTitleRef.current);
    };
  }, []);

  useEffect(() => {
    syncDocumentTitle(siteTitle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, prefix, suffix, hyphen, siteTitle]);
};
