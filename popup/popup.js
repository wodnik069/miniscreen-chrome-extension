'use strict';

const EXPECTED_WORKER_VERSION = '2.0.1';

const DEFAULT_SETTINGS = {
  showHoverButton: true,
  buttonPosition: 'top-center',
  disabledSites: [],
};

let settings = { ...DEFAULT_SETTINGS };
let popupState = null;
let heroTarget = null;
let feedbackTimer = null;

const els = {
  statusBadge: document.getElementById('status-badge'),
  statusText: document.getElementById('status-text'),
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
  tabsCount: document.getElementById('tabs-count'),
  tabsList: document.getElementById('tabs-list'),
  optHoverBtn: document.getElementById('opt-hoverbtn'),
  posRow: document.getElementById('pos-row'),
  posBtns: Array.from(document.querySelectorAll('.pos-btn')),
  siteDisableRow: document.getElementById('site-disable-row'),
  siteDisableTitle: document.getElementById('site-disable-title'),
  optSiteDisabled: document.getElementById('opt-site-disabled'),
  helperPill: document.getElementById('helper-pill'),
  helperOffline: document.getElementById('helper-offline'),
  helperOnline: document.getElementById('helper-online'),
  helperRetryBtn: document.getElementById('helper-retry-btn'),
  hlpTopmost: document.getElementById('hlp-topmost'),
  hlpDwm: document.getElementById('hlp-dwm'),
  hlpClickThrough: document.getElementById('hlp-clickthrough'),
  hlpAutostart: document.getElementById('hlp-autostart'),
  hlpPinNow: document.getElementById('hlp-pin-now'),
  opBtns: Array.from(document.querySelectorAll('.op-btn')),
};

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
  if (h.endsWith('vk.com') || h.endsWith('vkvideo.ru')) return { name: 'VK Видео', cls: '' };
  if (h.endsWith('rutube.ru')) return { name: 'Rutube', cls: '' };
  return { name: h || 'Видео', cls: '' };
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
  els.platformTag.textContent = plat.name;
  els.platformTag.className = `platform-tag ${plat.cls}`.trim();
  els.liveTag.classList.toggle('hidden', !m.isLive);
  els.pipTag.classList.toggle('hidden', !entry.inMiniWindow);

  els.videoTitle.textContent = entry.title || plat.name;
  els.videoTitle.title = entry.title || '';

  els.primaryPipBtn.classList.toggle('is-active', Boolean(entry.inMiniWindow));
  els.primaryPipLabel.textContent = entry.inMiniWindow
    ? 'Вернуть во вкладку'
    : 'Открыть в мини-окне';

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
    host.textContent = `${plat.name}${item.inMiniWindow ? ' • В МИНИ-ОКНЕ' : ''}${item.media.isLive ? ' • LIVE' : ''}${item.media.playing ? ' • играет' : ' • пауза'}`;

    info.appendChild(name);
    info.appendChild(host);
    row.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'tab-actions';

    const muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.className = 'mini-btn mini-icon-btn';
    muteBtn.title = item.media.muted ? 'Включить звук' : 'Выключить звук';
    muteBtn.innerHTML = item.media.muted
      ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
      : '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    muteBtn.addEventListener('click', () => {
      sendMediaControl(item, 'muteToggle');
    });

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = item.inMiniWindow ? 'mini-btn danger-btn' : 'mini-btn accent';
    toggleBtn.textContent = item.inMiniWindow ? 'Вернуть' : '+ Мини-окно';
    toggleBtn.addEventListener('click', () => {
      toggleMiniWindowTarget(item, true);
    });

    actions.appendChild(muteBtn);
    actions.appendChild(toggleBtn);
    row.appendChild(actions);
    els.tabsList.appendChild(row);
  }
}

function renderHeaderStatus(state) {
  const openCount = (state && state.activeMiniWindows && state.activeMiniWindows.length) || 0;

  if (openCount > 0) {
    els.statusBadge.classList.add('active');
    els.statusText.textContent =
      openCount === 1 ? 'Открыто мини-окно: 1' : `Открыто мини-окон: ${openCount}`;
    els.miniSummaryText.textContent =
      openCount === 1
        ? state.activeMiniWindows[0].title || '1 окно'
        : `Открыто одновременно: ${openCount}`;
    els.miniSummaryBanner.classList.remove('hidden');
  } else if (state && state.mediaTabs && state.mediaTabs.length > 0) {
    els.statusBadge.classList.remove('active');
    els.statusText.textContent = `Найдено видео: ${state.mediaTabs.length}`;
    els.miniSummaryBanner.classList.add('hidden');
  } else {
    els.statusBadge.classList.remove('active');
    els.statusText.textContent = 'Готов к работе';
    els.miniSummaryBanner.classList.add('hidden');
  }
}

function renderSettingsUI() {
  els.optHoverBtn.checked = Boolean(settings.showHoverButton);
  els.posRow.classList.toggle('hidden', !settings.showHoverButton);

  for (const btn of els.posBtns) {
    btn.classList.toggle('active', btn.dataset.pos === settings.buttonPosition);
  }

  const host = popupState && popupState.activeTab && popupState.activeTab.host;
  if (host) {
    els.siteDisableRow.classList.remove('hidden');
    els.siteDisableTitle.textContent = `Отключить кнопку на ${host}`;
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
}

function toggleMiniWindowTarget(entry, fromList = false) {
  if (!entry || !entry.tabId) return;

  const msg = entry.inMiniWindow
    ? { type: 'RETURN_MINI_WINDOW', tabId: entry.tabId, focusReturned: !fromList }
    : {
        type: 'TOGGLE_MINI_WINDOW',
        tabId: entry.tabId,
        frameId: entry.frameId,
        screenHint: getScreenHint(),
        focusNewWindow: !fromList,
      };

  chrome.runtime.sendMessage(msg, (res) => {
    const runtimeErr = chrome.runtime.lastError && chrome.runtime.lastError.message;
    if (runtimeErr || !res || !res.ok) {
      if (!res && popupState && popupState.workerVersion !== EXPECTED_WORKER_VERSION) {
        els.reloadExtBanner.classList.remove('hidden');
        showFeedback('Нажми «Обновить» сверху, чтобы перезагрузить фоновый скрипт расширения!', true);
        return;
      }
      showFeedback((res && res.message) || runtimeErr || 'Не удалось переключить мини-окно', true);
      return;
    }
    showFeedback(
      res.action === 'returned' ? 'Вкладка возвращена обратно' : 'Мини-окно открыто!'
    );
    refreshPopupState();
    setTimeout(refreshHelperStatus, 260);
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
        heroTarget = { ...heroTarget, media: { ...res.media, inMiniWindow: heroTarget.inMiniWindow } };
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
    renderHeaderStatus(state);

    const primary =
      state.activeTabMedia ||
      (state.activeMiniWindows && state.activeMiniWindows[0]) ||
      (state.mediaTabs && state.mediaTabs[0]) ||
      null;

    renderHero(primary);
    renderOtherTabs(state);
    renderSettingsUI();
  });
}

function renderHelperUI(status) {
  if (!status || !status.online) {
    els.helperPill.textContent = 'Не запущен';
    els.helperPill.className = 'helper-pill offline';
    els.helperOffline.classList.remove('hidden');
    els.helperOnline.classList.add('hidden');
    return;
  }

  const count = Number(status.windowCount || (status.pipDetected ? 1 : 0));
  els.helperPill.textContent = count > 0 ? `Активен • окон: ${count}` : 'Активен';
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

els.reloadExtBtn.addEventListener('click', () => {
  chrome.runtime.reload();
});

els.returnAllBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'RETURN_ALL_MINI_WINDOWS' }, () => {
    showFeedback('Все мини-окна возвращены во вкладки');
    refreshPopupState();
    setTimeout(refreshHelperStatus, 250);
  });
});

els.primaryPipBtn.addEventListener('click', () => {
  if (!heroTarget) return;
  toggleMiniWindowTarget(heroTarget);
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
  els.helperPill.textContent = 'Проверка...';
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
      showFeedback('Все мини-окна подняты поверх!');
    }
  });
});

// Boot
chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
  settings = { ...DEFAULT_SETTINGS, ...(stored || {}) };
  renderSettingsUI();
  refreshPopupState();
  refreshHelperStatus();
});
