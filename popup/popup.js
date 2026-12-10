'use strict';

const EXPECTED_WORKER_VERSION = '3.8.0';

function detectDefaultLang() {
  try {
    const lang = (navigator.language || 'en').toLowerCase();
    return lang.startsWith('ru') ? 'ru' : 'en';
  } catch (_) {
    return 'en';
  }
}

const DEFAULT_SETTINGS = {
  language: detectDefaultLang(), // 'en' | 'ru'
  windowMode: 'multi', // 'multi' (multiple borderless mini-windows) | 'pip' (single Chrome PiP)
  showHoverButton: true,
  buttonPosition: 'top-center',
  ecoMode: false,
  disabledSites: [],
};

const I18N = {
  en: {
    pageTitle: 'MiniScreen — Floating Mini-Windows',
    statusSearching: 'Searching for video...',
    statusReady: 'Ready',
    statusOneActive: 'Mini-window active',
    statusManyActive: (n) => `Active windows: ${n}`,
    statusFoundVideos: (n) => `Videos found: ${n}`,
    shortcutsTitle: 'Configure keyboard shortcuts (Alt+P / Alt+M)',
    updateAvailable: 'Update available',
    reloadForVersion: `Reload extension for v${EXPECTED_WORKER_VERSION}`,
    reloadBtn: 'Reload',
    activeMiniWindows: 'Active mini-windows',
    openSimultaneously: (n) => `Open simultaneously: ${n}`,
    oneWindow: '1 window',
    returnAll: 'Return all',
    closeBtn: 'Close',
    noVideoTitle: 'No video found on this tab',
    noVideoSub: 'Open a stream on Twitch, Kick, a video on YouTube, or pick a tab below.',
    inMiniWindowTag: 'IN MINI-WINDOW',
    loading: 'Loading...',
    openMiniBtn: 'Open in mini-window',
    returnToTabBtn: 'Return to tab',
    closeMiniBtn: 'Close mini-window',
    playPauseTitle: 'Play / Pause',
    seekBackTitle: 'Back 10 sec',
    seekFwdTitle: 'Forward 10 sec',
    muteTitle: 'Mute / Unmute (Alt+M)',
    unmuteTitle: 'Unmute',
    muteOnlyTitle: 'Mute',
    speedLabel: 'Speed',
    otherTabsTitle: 'Other video tabs',
    multiTabsTitle: 'Video tabs (open multiple)',
    playingState: 'playing',
    pausedState: 'paused',
    returnShort: 'Return',
    miniBtnShort: 'Mini-window',
    addMiniBtnShort: '+ Mini-window',
    videoFallback: 'Video',
    helperSectionTitle: 'Always On Top & Games (Windows)',
    helperChecking: 'Checking...',
    helperOffline: 'Not running',
    helperOnline: 'Active',
    helperOnlineCount: (n) => `Active • ${n}`,
    helperOfflineHtml:
      'Run <code>windows-helper\\Start_AlwaysOnTop.bat</code> — removes Chrome\'s frame from all mini-windows (0 px borderless) and keeps them above apps and games.',
    helperRetryBtn: 'Check connection',
    hlpTopmostTitle: 'Keep all windows on top',
    hlpTopmostSub: 'Above browser tabs, apps, and games',
    hlpDwmTitle: 'Enhanced DWM Overlay',
    hlpDwmSub: 'GPU mirror over DX12 / borderless games (Ctrl+Alt+O)',
    hlpClickTitle: 'Click-through gaming mode',
    hlpClickSub: 'Mouse clicks pass through to games (Ctrl+Alt+L)',
    opacityLabel: 'Opacity',
    hlpAutostartTitle: 'Start with Windows',
    hlpAutostartSub: 'Always ready in the tray automatically',
    hlpPinNowBtn: 'Raise all windows on top now (Ctrl+Alt+T)',
    settingsSectionTitle: 'Settings',
    windowModeTitle: 'Window mode',
    modeMultiBtn: 'Multiple mini-windows',
    modePipBtn: 'Single window (PiP)',
    modeHintPip: 'Standard Chrome PiP — 1 mini-window only, works without helper',
    modeHintMulti: 'Opens 2, 3 or more borderless mini-windows simultaneously',
    ecoTitle: 'Eco Mode (CPU & RAM)',
    ecoSub: 'Auto 480p in mini-windows (3–5× less GPU/RAM)',
    freeRamBtn: 'Free RAM of background tabs',
    freeRamBusy: 'Freeing RAM...',
    freeRamError: 'Failed to free RAM',
    freeRamFreed: (n) => `Freed RAM on ${n} background tabs + trimmed helper memory!`,
    freeRamHelperOnly: 'Helper memory trimmed (no idle background tabs to discard)',
    hoverBtnTitle: 'Hover button over video',
    hoverBtnSub: 'Appears when hovering over any video player',
    posLabel: 'Button position',
    posTop: 'Top',
    posRight: 'Right',
    posBottom: 'Bottom',
    siteDisableTitle: (host) => `Disable button on ${host}`,
    siteDisableSub: 'Hide the video hover button for this domain',
    tipsSummary: 'How to open multiple windows & watch over games',
    tipsHtml: `
      <li><strong>Multiple mini-windows at once:</strong> click <b>"+ Mini-window"</b> on any Twitch, Kick, or YouTube tabs — each video opens in a clean borderless mini-window.</li>
      <li><strong>In-window controls:</strong> hover the top edge of any mini-window for <b>"⠿ Drag"</b>, reload <b>↻</b>, mini gear <b>⚙</b> (volume, quality, S/M/L size, fit, brightness, and per-window opacity), return <b>↩</b>, and close <b>×</b>.</li>
      <li><strong>Over games:</strong> <code>Ctrl+Alt+O</code> — enhanced DWM overlay for DX12 / borderless games, <code>Ctrl+Alt+L</code> — click-through mode, <code>Ctrl+Alt+T</code> — raise all mini-windows on top.</li>
    `,
    fbReturnErr: 'Failed to return tab',
    fbReturned: 'Tab returned',
    fbClosed: 'Mini-window closed',
    fbOpened: 'Mini-window opened!',
    fbOpenedNoHelper: 'Mini-window opened! Run Start_AlwaysOnTop.bat to remove Chrome\'s frame.',
    fbReloadNeeded: 'Click "Reload" at the top to apply the new version!',
    fbOpenErr: 'Failed to open mini-window',
    fbClickOnVideo: 'Click the "Mini-window" button directly on the video player.',
    fbNoVideoAccess: 'Could not access the video on this tab.',
    fbAllReturned: 'All mini-windows closed / returned',
    fbRaisedAll: 'All mini-windows raised on top!',
  },
  ru: {
    pageTitle: 'MiniScreen — Плавающие мини-окна',
    statusSearching: 'Поиск видео...',
    statusReady: 'Готов к работе',
    statusOneActive: 'Мини-окно активно',
    statusManyActive: (n) => `Активно окон: ${n}`,
    statusFoundVideos: (n) => `Найдено видео: ${n}`,
    shortcutsTitle: 'Настроить горячие клавиши (Alt+P / Alt+M)',
    updateAvailable: 'Доступно обновление',
    reloadForVersion: `Перезагрузи расширение для v${EXPECTED_WORKER_VERSION}`,
    reloadBtn: 'Обновить',
    activeMiniWindows: 'Активные мини-окна',
    openSimultaneously: (n) => `Открыто одновременно: ${n}`,
    oneWindow: '1 окно',
    returnAll: 'Вернуть все',
    closeBtn: 'Закрыть',
    noVideoTitle: 'На этой вкладке видео не найдено',
    noVideoSub: 'Открой стрим на Twitch, Kick, видео на YouTube или выбери вкладку ниже.',
    inMiniWindowTag: 'В МИНИ-ОКНЕ',
    loading: 'Загрузка...',
    openMiniBtn: 'Открыть в мини-окне',
    returnToTabBtn: 'Вернуть во вкладку',
    closeMiniBtn: 'Закрыть мини-окно',
    playPauseTitle: 'Пауза / Воспроизведение',
    seekBackTitle: 'Назад на 10 сек',
    seekFwdTitle: 'Вперёд на 10 сек',
    muteTitle: 'Звук вкл / выкл (Alt+M)',
    unmuteTitle: 'Включить звук',
    muteOnlyTitle: 'Выключить звук',
    speedLabel: 'Скорость',
    otherTabsTitle: 'Другие вкладки с видео',
    multiTabsTitle: 'Вкладки с видео (можно несколько)',
    playingState: 'играет',
    pausedState: 'пауза',
    returnShort: 'Вернуть',
    miniBtnShort: 'Мини-окно',
    addMiniBtnShort: '+ Мини-окно',
    videoFallback: 'Видео',
    helperSectionTitle: 'Поверх окон и игр (Windows)',
    helperChecking: 'Проверка...',
    helperOffline: 'Не запущен',
    helperOnline: 'Активен',
    helperOnlineCount: (n) => `Активен • окон: ${n}`,
    helperOfflineHtml:
      'Запусти <code>windows-helper\\Start_AlwaysOnTop.bat</code> — он убирает рамку Chrome у всех мини-окон (делает их безрамочными) и держит их поверх программ и игр.',
    helperRetryBtn: 'Проверить подключение',
    hlpTopmostTitle: 'Удерживать все окна поверх',
    hlpTopmostSub: 'Поверх вкладок, программ и игр',
    hlpDwmTitle: 'Усиленный DWM-оверлей',
    hlpDwmSub: 'Зеркало поверх DX12 / игр без рамок (Ctrl+Alt+O)',
    hlpClickTitle: 'Сквозной клик в играх',
    hlpClickSub: 'Клики проходят в игру (Ctrl+Alt+L)',
    opacityLabel: 'Прозрачность',
    hlpAutostartTitle: 'Автозапуск с Windows',
    hlpAutostartSub: 'Всегда готов в трее без ручного запуска',
    hlpPinNowBtn: 'Поднять все окна поверх сейчас (Ctrl+Alt+T)',
    settingsSectionTitle: 'Настройки',
    windowModeTitle: 'Режим открытия',
    modeMultiBtn: 'Несколько мини-окон',
    modePipBtn: '1 окно (PiP)',
    modeHintPip: 'Стандартный режим Chrome — только 1 мини-окно, работает без помощника',
    modeHintMulti: 'Открывает 2, 3 и больше чистых мини-окон без рамки браузера одновременно',
    ecoTitle: 'Эко-режим (ЦП и ОЗУ)',
    ecoSub: 'Авто 480p в мини-окнах (в 3–5× меньше GPU/ОЗУ)',
    freeRamBtn: 'Освободить ОЗУ фоновых вкладок',
    freeRamBusy: 'Очистка ОЗУ...',
    freeRamError: 'Не удалось очистить ОЗУ',
    freeRamFreed: (n) => `Освобождена ОЗУ у ${n} фоновых вкладок + сжата память помощника!`,
    freeRamHelperOnly: 'Память помощника сжата (лишних фоновых вкладок нет)',
    hoverBtnTitle: 'Кнопка поверх плеера',
    hoverBtnSub: 'Появляется при наведении мыши на видео',
    posLabel: 'Позиция кнопки',
    posTop: 'Сверху',
    posRight: 'Справа',
    posBottom: 'Внизу',
    siteDisableTitle: (host) => `Отключить кнопку на ${host}`,
    siteDisableSub: 'Скрыть кнопку поверх видео для домена',
    tipsSummary: 'Как открыть несколько окон и смотреть поверх игр',
    tipsHtml: `
      <li><strong>Несколько мини-окон сразу:</strong> нажимай <b>«+ Мини-окно»</b> на любых вкладках Twitch, Kick или YouTube — каждое видео откроется в чистом мини-окне без рамки браузера.</li>
      <li><strong>Управление мини-окном:</strong> наведи мышь на верх мини-окна — появится панель <b>«⠿ Перетащить»</b>, перезагрузка <b>↻</b>, шестерёнка <b>⚙</b> (звук, качество, размер S/M/L, масштаб, яркость и прозрачность этого окна), кнопка <b>↩</b> (вернуть во вкладку) и <b>×</b> (закрыть).</li>
      <li><strong>Поверх игр:</strong> <code>Ctrl+Alt+O</code> — усиленный DWM-оверлей для DX12 / игр без рамок, <code>Ctrl+Alt+L</code> — сквозной клик, <code>Ctrl+Alt+T</code> — поднять все мини-окна поверх.</li>
    `,
    fbReturnErr: 'Не удалось вернуть вкладку',
    fbReturned: 'Вкладка возвращена обратно',
    fbClosed: 'Мини-окно закрыто',
    fbOpened: 'Мини-окно открыто!',
    fbOpenedNoHelper: 'Мини-окно открыто! Запусти Start_AlwaysOnTop.bat, чтобы убрать рамку Chrome.',
    fbReloadNeeded: 'Нажми «Обновить» сверху, чтобы применить новую версию!',
    fbOpenErr: 'Не удалось открыть мини-окно',
    fbClickOnVideo: 'Нажми кнопку «Мини-окно» поверх самого видео.',
    fbNoVideoAccess: 'Не удалось получить доступ к видео на этой вкладке.',
    fbAllReturned: 'Все мини-окна закрыты / возвращены',
    fbRaisedAll: 'Все мини-окна подняты поверх!',
  },
};

let settings = { ...DEFAULT_SETTINGS };
let popupState = null;
let lastHelperStatus = null;
let heroTarget = null;
let feedbackTimer = null;
let lastHelperOnline = false;

function getLang() {
  return settings.language === 'ru' ? 'ru' : 'en';
}

function t(key, ...args) {
  const dict = I18N[getLang()] || I18N.en;
  const val = key in dict ? dict[key] : I18N.en[key];
  return typeof val === 'function' ? val(...args) : val || '';
}

const els = {
  statusBadge: document.getElementById('status-badge'),
  statusText: document.getElementById('status-text'),
  langBtns: Array.from(document.querySelectorAll('.lang-btn')),
  shortcutsBtn: document.getElementById('shortcuts-btn'),
  reloadExtBanner: document.getElementById('reload-ext-banner'),
  reloadExtBtn: document.getElementById('reload-ext-btn'),
  miniSummaryBanner: document.getElementById('mini-summary-banner'),
  miniSummaryText: document.getElementById('mini-summary-text'),
  returnAllBtn: document.getElementById('return-all-btn'),
  heroEmpty: document.getElementById('hero-empty'),
  heroContent: document.getElementById('hero-content'),
  platformTag: document.getElementById('platform-tag'),
  liveTag: document.getElementById('live-tag'),
  pipTag: document.getElementById('pip-tag'),
  videoTitle: document.getElementById('video-title'),
  primaryPipBtn: document.getElementById('primary-pip-btn'),
  primaryPipLabel: document.getElementById('primary-pip-label'),
  ctrlPlay: document.getElementById('ctrl-play'),
  iconPlay: document.getElementById('icon-play'),
  iconPause: document.getElementById('icon-pause'),
  ctrlBack: document.getElementById('ctrl-back'),
  ctrlFwd: document.getElementById('ctrl-fwd'),
  ctrlMute: document.getElementById('ctrl-mute'),
  iconVol: document.getElementById('icon-vol'),
  iconMuted: document.getElementById('icon-muted'),
  ctrlVolume: document.getElementById('ctrl-volume'),
  volumeVal: document.getElementById('volume-val'),
  speedRow: document.getElementById('speed-row'),
  speedPills: Array.from(document.querySelectorAll('.speed-pill')),
  feedbackBanner: document.getElementById('feedback-banner'),
  tabsSection: document.getElementById('tabs-section'),
  tabsSectionTitle: document.getElementById('tabs-section-title'),
  tabsCount: document.getElementById('tabs-count'),
  tabsList: document.getElementById('tabs-list'),
  modeBtns: Array.from(document.querySelectorAll('.mode-btn')),
  modeHint: document.getElementById('mode-hint'),
  optEco: document.getElementById('opt-eco'),
  freeRamBtn: document.getElementById('free-ram-btn'),
  optHoverBtn: document.getElementById('opt-hoverbtn'),
  posRow: document.getElementById('pos-row'),
  posBtns: Array.from(document.querySelectorAll('.pos-btn')),
  siteDisableRow: document.getElementById('site-disable-row'),
  siteDisableTitle: document.getElementById('site-disable-title'),
  optSiteDisabled: document.getElementById('opt-site-disabled'),
  helperPill: document.getElementById('helper-pill'),
  helperOffline: document.getElementById('helper-offline'),
  helperOfflineNote: document.getElementById('helper-offline-note'),
  helperOnline: document.getElementById('helper-online'),
  helperRetryBtn: document.getElementById('helper-retry-btn'),
  hlpTopmost: document.getElementById('hlp-topmost'),
  hlpDwm: document.getElementById('hlp-dwm'),
  hlpClickThrough: document.getElementById('hlp-clickthrough'),
  hlpAutostart: document.getElementById('hlp-autostart'),
  hlpPinNow: document.getElementById('hlp-pin-now'),
  opBtns: Array.from(document.querySelectorAll('.op-btn')),
  tipsList: document.getElementById('tips-list'),
};

function applyLanguageUI() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('pageTitle');

  for (const btn of els.langBtns) {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  }

  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    const text = t(key);
    if (text) el.textContent = text;
  }

  for (const el of document.querySelectorAll('[data-i18n-title]')) {
    const key = el.getAttribute('data-i18n-title');
    const text = t(key);
    if (text) el.setAttribute('title', text);
  }

  if (els.helperOfflineNote) els.helperOfflineNote.innerHTML = t('helperOfflineHtml');
  if (els.tipsList) els.tipsList.innerHTML = t('tipsHtml');
}

// Self-contained synchronous native PiP toggle injected directly on click (preserves user activation!)
function injectedToggleNativePiPFromPopup() {
  if (typeof window.__miniScreenTriggerFromGesture === 'function') {
    return window.__miniScreenTriggerFromGesture();
  }
  if (!document.pictureInPictureEnabled) {
    return { ok: false, reason: 'unsupported', hadVideo: false };
  }
  if (document.pictureInPictureElement) {
    return document
      .exitPictureInPicture()
      .then(() => ({ ok: true, action: 'exited', hadVideo: true }))
      .catch((err) => ({ ok: false, reason: err.name, message: err.message, hadVideo: true }));
  }

  const videos = Array.from(document.querySelectorAll('video')).filter((v) => {
    const r = v.getBoundingClientRect();
    return v.readyState >= 1 && r.width >= 60 && r.height >= 40;
  });
  if (!videos.length) return { ok: false, reason: 'no-video', hadVideo: false };

  videos.sort((a, b) => {
    const score = (v) => {
      const r = v.getBoundingClientRect();
      return (!v.paused && !v.ended ? 1e7 : 0) + (!v.muted && v.volume > 0 ? 5e6 : 0) + r.width * r.height;
    };
    return score(b) - score(a);
  });

  const video = videos[0];
  try {
    video.disablePictureInPicture = false;
    video.removeAttribute('disablepictureinpicture');
  } catch (_) {}

  return video
    .requestPictureInPicture()
    .then(() => ({ ok: true, action: 'entered', hadVideo: true }))
    .catch((err) => ({ ok: false, reason: err.name, message: err.message, hadVideo: true }));
}

function showFeedback(text, isError = false) {
  clearTimeout(feedbackTimer);
  els.feedbackBanner.textContent = text;
  els.feedbackBanner.classList.toggle('error', isError);
  els.feedbackBanner.classList.remove('hidden');
  feedbackTimer = setTimeout(() => {
    els.feedbackBanner.classList.add('hidden');
  }, 3500);
}

function getPlatformMeta(host) {
  const h = (host || '').toLowerCase();
  if (h.endsWith('twitch.tv')) return { name: 'Twitch', cls: 'twitch' };
  if (h.endsWith('kick.com')) return { name: 'Kick', cls: 'kick' };
  if (h.endsWith('youtube.com') || h.endsWith('youtu.be')) return { name: 'YouTube', cls: 'youtube' };
  if (h.endsWith('vk.com') || h.endsWith('vkvideo.ru')) return { name: 'VK Video', cls: '' };
  if (h.endsWith('rutube.ru')) return { name: 'Rutube', cls: '' };
  return { name: h || t('videoFallback'), cls: '' };
}

function getScreenHint() {
  return {
    availLeft: typeof window.screen.availLeft === 'number' ? window.screen.availLeft : 0,
    availTop: typeof window.screen.availTop === 'number' ? window.screen.availTop : 0,
    availWidth: window.screen.availWidth || window.screen.width || 1920,
    availHeight: window.screen.availHeight || window.screen.height || 1040,
  };
}

function renderHero(entry) {
  heroTarget = entry;
  if (!entry || !entry.media) {
    els.heroEmpty.classList.remove('hidden');
    els.heroContent.classList.add('hidden');
    return;
  }

  els.heroEmpty.classList.add('hidden');
  els.heroContent.classList.remove('hidden');

  const m = entry.media;
  const plat = getPlatformMeta(entry.host || m.host);
  const isActive = Boolean(entry.inPiP || entry.inMiniWindow);

  els.platformTag.textContent = plat.name;
  els.platformTag.className = `platform-tag ${plat.cls}`.trim();
  els.liveTag.classList.toggle('hidden', !m.isLive);
  els.pipTag.classList.toggle('hidden', !isActive);
  els.pipTag.textContent = t('inMiniWindowTag');

  els.videoTitle.textContent = entry.title || plat.name;
  els.videoTitle.title = entry.title || '';

  els.primaryPipBtn.classList.toggle('is-active', isActive);
  if (entry.inMiniWindow) {
    els.primaryPipLabel.textContent = t('returnToTabBtn');
  } else if (entry.inPiP) {
    els.primaryPipLabel.textContent = t('closeMiniBtn');
  } else {
    els.primaryPipLabel.textContent = t('openMiniBtn');
  }

  els.iconPlay.classList.toggle('hidden', Boolean(m.playing));
  els.iconPause.classList.toggle('hidden', !m.playing);

  els.ctrlBack.classList.toggle('hidden', Boolean(m.isLive));
  els.ctrlFwd.classList.toggle('hidden', Boolean(m.isLive));
  els.speedRow.classList.toggle('hidden', Boolean(m.isLive));

  els.iconVol.classList.toggle('hidden', Boolean(m.muted));
  els.iconMuted.classList.toggle('hidden', !m.muted);
  const vol = m.muted ? 0 : typeof m.volume === 'number' ? m.volume : 100;
  els.ctrlVolume.value = String(vol);
  els.volumeVal.textContent = `${vol}%`;

  const currentRate = Number(m.playbackRate || 1);
  for (const btn of els.speedPills) {
    const r = Number(btn.dataset.rate);
    btn.classList.toggle('active', Math.abs(r - currentRate) < 0.05);
  }
}

function renderOtherTabs(state) {
  const all = (state && state.mediaTabs) || [];
  const others = all.filter((item) => !heroTarget || item.tabId !== heroTarget.tabId);

  if (others.length === 0) {
    els.tabsSection.classList.add('hidden');
    return;
  }

  els.tabsSection.classList.remove('hidden');
  els.tabsSectionTitle.textContent =
    settings.windowMode === 'pip' ? t('otherTabsTitle') : t('multiTabsTitle');
  els.tabsCount.textContent = String(others.length);
  els.tabsList.innerHTML = '';

  for (const item of others) {
    const row = document.createElement('div');
    row.className = 'tab-item';

    if (item.favIconUrl) {
      const img = document.createElement('img');
      img.className = 'tab-favicon';
      img.src = item.favIconUrl;
      img.alt = '';
      row.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'tab-info';

    const name = document.createElement('div');
    name.className = 'tab-name';
    name.textContent = item.title || item.host;
    name.title = item.title || '';

    const host = document.createElement('div');
    host.className = 'tab-host';
    const plat = getPlatformMeta(item.host);
    const stateLabel = item.inMiniWindow || item.inPiP ? ` • ${t('inMiniWindowTag')}` : '';
    host.textContent = `${plat.name}${stateLabel}${item.media.isLive ? ' • LIVE' : ''} • ${
      item.media.playing ? t('playingState') : t('pausedState')
    }`;

    info.appendChild(name);
    info.appendChild(host);
    row.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'tab-actions';

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'mini-btn mini-icon-btn';
    muteBtn.title = item.media.muted ? t('unmuteTitle') : t('muteOnlyTitle');
    muteBtn.innerHTML = item.media.muted
      ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
      : '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    muteBtn.addEventListener('click', () => {
      sendMediaControl(item, 'muteToggle');
    });

    const isItemActive = Boolean(item.inMiniWindow || item.inPiP);
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = isItemActive ? 'mini-btn danger-btn' : 'mini-btn accent';
    toggleBtn.textContent = item.inMiniWindow
      ? t('returnShort')
      : item.inPiP
      ? t('closeBtn')
      : settings.windowMode === 'pip'
      ? t('miniBtnShort')
      : t('addMiniBtnShort');
    toggleBtn.addEventListener('click', () => {
      triggerActionOnTarget(item, true);
    });

    actions.appendChild(muteBtn);
    actions.appendChild(toggleBtn);
    row.appendChild(actions);
    els.tabsList.appendChild(row);
  }
}

function renderHeaderStatus(state) {
  const miniCount = (state && state.activeMiniWindows && state.activeMiniWindows.length) || 0;
  const hasPip = Boolean(state && state.activePip);
  const total = miniCount + (hasPip ? 1 : 0);

  if (total > 0) {
    els.statusBadge.classList.add('active');
    els.statusText.textContent =
      total === 1 ? t('statusOneActive') : t('statusManyActive', total);

    const showBanner =
      total > 1 ||
      (hasPip && heroTarget && state.activePip.tabId !== heroTarget.tabId) ||
      (miniCount === 1 && heroTarget && state.activeMiniWindows[0].tabId !== heroTarget.tabId);

    if (showBanner) {
      els.miniSummaryText.textContent =
        total > 1
          ? t('openSimultaneously', total)
          : (hasPip ? state.activePip.title : state.activeMiniWindows[0].title) || t('oneWindow');
      els.returnAllBtn.textContent = miniCount > 0 ? t('returnAll') : t('closeBtn');
      els.miniSummaryBanner.classList.remove('hidden');
    } else {
      els.miniSummaryBanner.classList.add('hidden');
    }
  } else if (state && state.mediaTabs && state.mediaTabs.length > 0) {
    els.statusBadge.classList.remove('active');
    els.statusText.textContent = t('statusFoundVideos', state.mediaTabs.length);
    els.miniSummaryBanner.classList.add('hidden');
  } else {
    els.statusBadge.classList.remove('active');
    els.statusText.textContent = t('statusReady');
    els.miniSummaryBanner.classList.add('hidden');
  }
}

function renderSettingsUI() {
  applyLanguageUI();

  const mode = settings.windowMode === 'pip' ? 'pip' : 'multi';
  for (const btn of els.modeBtns) {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  }
  els.modeHint.textContent = mode === 'pip' ? t('modeHintPip') : t('modeHintMulti');

  els.optEco.checked = Boolean(settings.ecoMode);
  els.optHoverBtn.checked = Boolean(settings.showHoverButton);
  els.posRow.classList.toggle('hidden', !settings.showHoverButton);

  for (const btn of els.posBtns) {
    btn.classList.toggle('active', btn.dataset.pos === settings.buttonPosition);
  }

  const host = popupState && popupState.activeTab && popupState.activeTab.host;
  if (host) {
    els.siteDisableRow.classList.remove('hidden');
    els.siteDisableTitle.textContent = t('siteDisableTitle', host);
    const list = Array.isArray(settings.disabledSites) ? settings.disabledSites : [];
    els.optSiteDisabled.checked = list.includes(host);
  } else {
    els.siteDisableRow.classList.add('hidden');
  }
}

function saveSettings(patch) {
  settings = { ...settings, ...patch };
  chrome.storage.local.set(patch);
  renderSettingsUI();
  if (popupState) {
    renderHero(heroTarget);
    renderHeaderStatus(popupState);
    renderOtherTabs(popupState);
  }
  if (lastHelperStatus) {
    renderHelperUI(lastHelperStatus);
  }
}

function triggerActionOnTarget(entry, fromList = false) {
  if (!entry || !entry.tabId) return;

  if (entry.inMiniWindow) {
    chrome.runtime.sendMessage(
      { type: 'RETURN_MINI_WINDOW', tabId: entry.tabId, focusReturned: !fromList },
      (res) => {
        const runtimeErr = chrome.runtime.lastError && chrome.runtime.lastError.message;
        if (runtimeErr || !res || !res.ok) {
          showFeedback((res && res.message) || runtimeErr || t('fbReturnErr'), true);
          return;
        }
        showFeedback(t('fbReturned'));
        refreshPopupState();
        setTimeout(refreshHelperStatus, 240);
      }
    );
    return;
  }

  if (entry.inPiP) {
    chrome.runtime.sendMessage({ type: 'EXIT_ALL_PIP' }, () => {
      showFeedback(t('fbClosed'));
      refreshPopupState();
      setTimeout(refreshHelperStatus, 240);
    });
    return;
  }

  if (settings.windowMode !== 'pip') {
    chrome.runtime.sendMessage(
      {
        type: 'TOGGLE_MINI_WINDOW',
        tabId: entry.tabId,
        frameId: entry.frameId,
        screenHint: getScreenHint(),
        focusNewWindow: !fromList,
      },
      (res) => {
        const runtimeErr = chrome.runtime.lastError && chrome.runtime.lastError.message;
        if (runtimeErr || !res || !res.ok) {
          if (!res && popupState && popupState.workerVersion !== EXPECTED_WORKER_VERSION) {
            els.reloadExtBanner.classList.remove('hidden');
            showFeedback(t('fbReloadNeeded'), true);
            return;
          }
          showFeedback((res && res.message) || runtimeErr || t('fbOpenErr'), true);
          return;
        }
        showFeedback(lastHelperOnline ? t('fbOpened') : t('fbOpenedNoHelper'));
        refreshPopupState();
        setTimeout(refreshHelperStatus, 260);
      }
    );
    return;
  }

  if (popupState && popupState.activePip && popupState.activePip.tabId !== entry.tabId) {
    chrome.runtime.sendMessage({ type: 'EXIT_OTHER_TABS_PIP', keepTabId: entry.tabId });
  }

  const isCurrentTab =
    popupState && popupState.activeTab && popupState.activeTab.tabId === entry.tabId;

  const target =
    typeof entry.frameId === 'number'
      ? { tabId: entry.tabId, frameIds: [entry.frameId] }
      : { tabId: entry.tabId, allFrames: true };

  chrome.scripting
    .executeScript({
      target,
      func: injectedToggleNativePiPFromPopup,
    })
    .then((results) => {
      const res = results && results.find((r) => r && r.result)?.result;
      if (res && res.ok) {
        showFeedback(res.action === 'exited' ? t('fbClosed') : t('fbOpened'));
        refreshPopupState();
        setTimeout(refreshHelperStatus, 220);
        return;
      }

      if (!isCurrentTab) {
        chrome.runtime.sendMessage(
          {
            type: 'FOCUS_TAB_AND_PROMPT',
            tabId: entry.tabId,
            windowId: entry.windowId,
            frameId: entry.frameId,
          },
          () => window.close()
        );
      } else if (res && (res.promptShown || res.reason === 'NotAllowedError')) {
        window.close();
      } else {
        showFeedback((res && res.message) || t('fbClickOnVideo'), true);
      }
    })
    .catch(() => {
      if (!isCurrentTab) {
        chrome.runtime.sendMessage(
          {
            type: 'FOCUS_TAB_AND_PROMPT',
            tabId: entry.tabId,
            windowId: entry.windowId,
            frameId: entry.frameId,
          },
          () => window.close()
        );
      } else {
        showFeedback(t('fbNoVideoAccess'), true);
      }
    });
}

function sendMediaControl(entry, action, value) {
  if (!entry || !entry.tabId) return;
  chrome.runtime.sendMessage(
    {
      type: 'CONTROL_TAB_MEDIA',
      tabId: entry.tabId,
      frameId: entry.frameId,
      action,
      value,
    },
    (res) => {
      if (res && res.media && heroTarget && heroTarget.tabId === entry.tabId) {
        heroTarget = {
          ...heroTarget,
          inPiP: Boolean(res.media.inPiP),
          media: { ...res.media, inMiniWindow: heroTarget.inMiniWindow },
        };
        renderHero(heroTarget);
      } else {
        refreshPopupState();
      }
    }
  );
}

function refreshPopupState() {
  chrome.runtime.sendMessage({ type: 'GET_POPUP_STATE' }, (state) => {
    if (chrome.runtime.lastError || !state) return;
    popupState = state;
    els.reloadExtBanner.classList.toggle(
      'hidden',
      state.workerVersion === EXPECTED_WORKER_VERSION
    );

    const primary =
      state.activeTabMedia ||
      state.activePip ||
      (state.activeMiniWindows && state.activeMiniWindows[0]) ||
      (state.mediaTabs && state.mediaTabs[0]) ||
      null;

    renderHero(primary);
    renderHeaderStatus(state);
    renderOtherTabs(state);
    renderSettingsUI();
  });
}

function renderHelperUI(status) {
  lastHelperStatus = status || { online: false };
  if (!status || !status.online) {
    lastHelperOnline = false;
    els.helperPill.textContent = t('helperOffline');
    els.helperPill.className = 'helper-pill offline';
    els.helperOffline.classList.remove('hidden');
    els.helperOnline.classList.add('hidden');
    return;
  }

  lastHelperOnline = true;
  const count = Number(status.windowCount || (status.pipDetected ? 1 : 0));
  els.helperPill.textContent = count > 0 ? t('helperOnlineCount', count) : t('helperOnline');
  els.helperPill.className = 'helper-pill online';
  els.helperOffline.classList.add('hidden');
  els.helperOnline.classList.remove('hidden');

  els.hlpTopmost.checked = Boolean(status.topmostLock);
  els.hlpDwm.checked = Boolean(status.dwmOverlayMode);
  els.hlpClickThrough.checked = Boolean(status.clickThrough);
  els.hlpAutostart.checked = Boolean(status.autostart);

  const curOp = Number(status.opacityPercent || 100);
  for (const btn of els.opBtns) {
    btn.classList.toggle('active', Number(btn.dataset.op) === curOp);
  }
}

function refreshHelperStatus() {
  chrome.runtime.sendMessage({ type: 'HELPER_GET_STATUS' }, (res) => {
    if (chrome.runtime.lastError) {
      renderHelperUI({ online: false });
      return;
    }
    renderHelperUI(res);
  });
}

function updateHelperConfig(payload) {
  chrome.runtime.sendMessage({ type: 'HELPER_SET_CONFIG', payload }, (res) => {
    if (!chrome.runtime.lastError) renderHelperUI(res);
  });
}

// =========================================================================
// Event Listeners
// =========================================================================

for (const btn of els.langBtns) {
  btn.addEventListener('click', () => {
    const lang = btn.dataset.lang === 'ru' ? 'ru' : 'en';
    if (lang === getLang()) return;
    saveSettings({ language: lang });
    if (lastHelperOnline) {
      updateHelperConfig({ language: lang });
    }
  });
}

els.reloadExtBtn.addEventListener('click', () => {
  chrome.runtime.reload();
});

els.returnAllBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'RETURN_ALL_MINI_WINDOWS' }, () => {
    showFeedback(t('fbAllReturned'));
    refreshPopupState();
    setTimeout(refreshHelperStatus, 250);
  });
});

els.primaryPipBtn.addEventListener('click', () => {
  if (!heroTarget) return;
  triggerActionOnTarget(heroTarget, false);
});

els.ctrlPlay.addEventListener('click', () => {
  if (!heroTarget) return;
  sendMediaControl(heroTarget, 'playPause');
});

els.ctrlBack.addEventListener('click', () => {
  if (!heroTarget) return;
  sendMediaControl(heroTarget, 'seekBy', -10);
});

els.ctrlFwd.addEventListener('click', () => {
  if (!heroTarget) return;
  sendMediaControl(heroTarget, 'seekBy', 10);
});

els.ctrlMute.addEventListener('click', () => {
  if (!heroTarget) return;
  sendMediaControl(heroTarget, 'muteToggle');
});

els.ctrlVolume.addEventListener('input', () => {
  const val = Number(els.ctrlVolume.value);
  els.volumeVal.textContent = `${val}%`;
  if (!heroTarget) return;
  sendMediaControl(heroTarget, 'setVolume', val);
});

for (const pill of els.speedPills) {
  pill.addEventListener('click', () => {
    const rate = Number(pill.dataset.rate);
    if (!heroTarget || !Number.isFinite(rate)) return;
    sendMediaControl(heroTarget, 'setRate', rate);
  });
}

for (const btn of els.modeBtns) {
  btn.addEventListener('click', () => {
    saveSettings({ windowMode: btn.dataset.mode });
  });
}

els.optEco.addEventListener('change', () => {
  saveSettings({ ecoMode: els.optEco.checked });
});

els.freeRamBtn.addEventListener('click', () => {
  els.freeRamBtn.disabled = true;
  els.freeRamBtn.textContent = t('freeRamBusy');
  chrome.runtime.sendMessage({ type: 'DISCARD_IDLE_TABS' }, (res) => {
    els.freeRamBtn.disabled = false;
    els.freeRamBtn.textContent = t('freeRamBtn');
    if (chrome.runtime.lastError || !res || !res.ok) {
      showFeedback(t('freeRamError'), true);
      return;
    }
    const n = Number(res.discarded || 0);
    showFeedback(n > 0 ? t('freeRamFreed', n) : t('freeRamHelperOnly'));
  });
});

els.optHoverBtn.addEventListener('change', () => {
  saveSettings({ showHoverButton: els.optHoverBtn.checked });
});

for (const btn of els.posBtns) {
  btn.addEventListener('click', () => {
    saveSettings({ buttonPosition: btn.dataset.pos });
  });
}

els.optSiteDisabled.addEventListener('change', () => {
  const host = popupState && popupState.activeTab && popupState.activeTab.host;
  if (!host) return;
  const set = new Set(Array.isArray(settings.disabledSites) ? settings.disabledSites : []);
  if (els.optSiteDisabled.checked) set.add(host);
  else set.delete(host);
  saveSettings({ disabledSites: Array.from(set) });
});

els.shortcutsBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

els.helperRetryBtn.addEventListener('click', () => {
  els.helperPill.textContent = t('helperChecking');
  refreshHelperStatus();
});

els.hlpTopmost.addEventListener('change', () => {
  updateHelperConfig({ topmostLock: els.hlpTopmost.checked });
});

els.hlpDwm.addEventListener('change', () => {
  updateHelperConfig({ dwmOverlayMode: els.hlpDwm.checked });
});

els.hlpClickThrough.addEventListener('change', () => {
  updateHelperConfig({ clickThrough: els.hlpClickThrough.checked });
});

for (const btn of els.opBtns) {
  btn.addEventListener('click', () => {
    updateHelperConfig({ opacityPercent: Number(btn.dataset.op) });
  });
}

els.hlpAutostart.addEventListener('change', () => {
  chrome.runtime.sendMessage(
    { type: 'HELPER_SET_AUTOSTART', enabled: els.hlpAutostart.checked },
    (res) => {
      if (!chrome.runtime.lastError) renderHelperUI(res);
    }
  );
});

els.hlpPinNow.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'HELPER_PIN_NOW' }, (res) => {
    if (!chrome.runtime.lastError) {
      renderHelperUI(res);
      showFeedback(t('fbRaisedAll'));
    }
  });
});

// Boot
chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
  settings = { ...DEFAULT_SETTINGS, ...(stored || {}) };
  if (settings.language !== 'ru' && settings.language !== 'en') {
    settings.language = detectDefaultLang();
  }
  renderSettingsUI();
  refreshPopupState();
  refreshHelperStatus();
});
