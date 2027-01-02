import { initI18n } from './locales';
import { ConfigProvider } from 'antd';
import Bowser from 'bowser';
import 'pepjs'; // 指针事件垫片
import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom';
import { IntlProvider } from 'react-intl'; // i18n
import { Provider } from 'react-redux';
import { BrowserRouter as Router } from 'react-router-dom';
import App from './App';
import './fontAwesome'; // Font Awesome
import './index.css';
import store from './store';
import {
  setOSName,
  setPlatform,
  setRuntimeConfig,
  setThemeMode,
  setImageTranslatorAutoFocusInput,
  setImageTranslatorImageDarkness,
  setImageTranslatorShowLabelCreator,
  ThemeMode,
} from './store/site/slice';
import { setUserToken } from './store/user/slice';
import { getToken } from './utils/cookie';
import { OSName, Platform } from './interfaces';
import { runtimeConfig } from './configs';
import {
  getDefaultHotKey,
  hotKeyInitialState,
  HotKeyState,
  setHotKey,
} from './store/hotKey/slice';
import { imageTranslatorSettingsStorage, loadHotKey } from './utils/storage';
import { createDebugLogger } from './utils/debug-logger';
const debugLogger = createDebugLogger('app');

// 时间插件
if (false && process.env.NODE_ENV === 'development') {
  // 用于检测是什么导致 re-render
  const { default: whyDidYouRender } = await import(
    '@welldone-software/why-did-you-render'
  );
  whyDidYouRender(React, { trackAllPureComponents: true });
}
// 浏览器识别
const browser = Bowser.getParser(window.navigator.userAgent);
const platform = browser.getPlatformType() as Platform;
const osName = browser.getOSName(true) as OSName;
store.dispatch(setPlatform(platform));
store.dispatch(setOSName(osName));
// 初始化暗黑模式
function initThemeMode(): ThemeMode {
  const saved = localStorage.getItem('themeMode');
  if (saved === 'light' || saved === 'dark') {
    return saved;
  }
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}
const initialTheme = initThemeMode();
store.dispatch(setThemeMode(initialTheme));
store.dispatch(
  setImageTranslatorAutoFocusInput(
    imageTranslatorSettingsStorage.load().autoFocusInput,
  ),
);
store.dispatch(
  setImageTranslatorImageDarkness(
    imageTranslatorSettingsStorage.load().imageDarkness,
  ),
);
store.dispatch(
  setImageTranslatorShowLabelCreator(
    imageTranslatorSettingsStorage.load().showLabelCreator,
  ),
);
document.documentElement.setAttribute('data-theme', initialTheme);
// 监听系统主题变化
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  const theme: ThemeMode = e.matches ? 'dark' : 'light';
  if (!localStorage.getItem('themeMode')) {
    store.dispatch(setThemeMode(theme));
    document.documentElement.setAttribute('data-theme', theme);
  }
});
// 恢复自定义快捷键
for (const hotKeyName in hotKeyInitialState) {
  const name = hotKeyName as keyof HotKeyState;
  for (const index of [0, 1]) {
    const loadedHotKey = loadHotKey({ name, index });
    if (loadedHotKey !== 'disabled') {
      let option;
      if (loadedHotKey) {
        option = loadedHotKey;
      } else {
        option = getDefaultHotKey({ name, index, osName });
      }
      store.dispatch(setHotKey({ name, index, option }));
    }
  }
}

async function mountApp() {
  store.dispatch(setRuntimeConfig(await runtimeConfig));
  const { intlMessages, locale, antdLocale, antdValidateMessages } =
    await initI18n;
  debugLogger('initial state', store.getState());
  /**
   * Set user token from cookie
   */
  const cookieToken = getToken();
  if (cookieToken) {
    store.dispatch(setUserToken({ token: cookieToken, refresh: true }));
  }

  // 渲染 APP
  ReactDOM.render(
    <StrictMode>
      <Provider store={store}>
        <IntlProvider locale={locale} messages={intlMessages}>
          <ConfigProvider
            locale={antdLocale}
            form={{ validateMessages: antdValidateMessages }}
          >
            <Router>
              <App />
            </Router>
          </ConfigProvider>
        </IntlProvider>
      </Provider>
    </StrictMode>,
    document.getElementById('root'),
  );
}

Promise.resolve().then(mountApp);
