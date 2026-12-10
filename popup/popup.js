'use strict';

const DEFAULT_SETTINGS = {
  autoPip: false,
  autoExitOnReturn: false,
  showHoverButton: true,
  buttonPosition: 'top-center',
  disabledSites: [],
};

let settings = { ...DEFAULT_SETTINGS };
let popupState = null;
let heroTarget = null; // Currently displayed target entry { tabId, frameId, media, title, host, ... }
let feedbackTimer = null;

// DOM elements
const els = {
  statusBadge: document.getElementById('status-badge'),
  statusText: document.getElementById('status-text'),
  shortcutsBtn: document.getElementById('shortcuts-btn'),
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
  optAutoPip: document.getElementById('opt-autopip'),
  optAutoExit: document.getElementById('opt-autoexit'),
  optHoverBtn: document.getElementById('opt-hoverbtn'),
  posRow: document.getElementById('pos-row'),
  segBtns: Array.from(document.querySelectorAll('.seg-btn')),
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
  otherPipBanner: document.getElementById('other-pip-banner'),
  otherPipTitle: document.getElementById('other-pip-title'),
  otherPipClose: document.getElementById('other-pip-close'),
};

// Self-contained synchronous PiP toggle injected directly from popup button click
function injectedTogglePiPFromPopup() {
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
  if (!videos.length) {
    return { ok: false, reason: 'no-video', hadVideo: false };
  }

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
  if (h.endsWith('vk.com') || h.endsWith('vkvideo.ru')) return { name: 'VK Видео', cls: '' };
  if (h.endsWith('rutube.ru')) return { name: 'Rutube', cls: '' };
  return { name: h || 'Видео', cls: '' };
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
  els.pipTag.classList.toggle('hidden', !m.inPiP);

  els.videoTitle.textContent = entry.title || plat.name;
  els.videoTitle.title = entry.title || '';

  // Primary CTA button
  const otherTabInPip = Boolean(
    popupState && popupState.activePip && popupState.activePip.tabId !== entry.tabId
  );
  els.primaryPipBtn.classList.toggle('is-active', Boolean(m.inPiP));
  els.primaryPipLabel.textContent = m.inPiP
    ? 'Закрыть мини-окно'
    : otherTabInPip
    ? 'Переключить мини-окно сюда'
    : 'Открыть в мини-окне';

  // Play / pause
  els.iconPlay.classList.toggle('hidden', Boolean(m.playing));
  els.iconPause.classList.toggle('hidden', !m.playing);

  // Seek & Speed hidden on live streams
  els.ctrlBack.classList.toggle('hidden', Boolean(m.isLive));
  els.ctrlFwd.classList.toggle('hidden', Boolean(m.isLive));
  els.speedRow.classList.toggle('hidden', Boolean(m.isLive));

  // Mute & Volume
  els.iconVol.classList.toggle('hidden', Boolean(m.muted));
  els.iconMuted.classList.toggle('hidden', !m.muted);
  const vol = m.muted ? 0 : typeof m.volume === 'number' ? m.volume : 100;
  els.ctrlVolume.value = String(vol);
  els.volumeVal.textContent = `${vol}%`;

  // Active speed pill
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
    host.textContent = `${plat.name}${item.media.isLive ? ' • LIVE' : ''}${item.media.playing ? ' • играет' : ' • пауза'}`;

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

    const pipBtn = document.createElement('button');
    pipBtn.type = 'button';
    pipBtn.className = 'mini-btn accent';
    pipBtn.textContent = item.media.inPiP ? 'Закрыть' : 'Мини-окно';
    pipBtn.addEventListener('click', () => {
      // Trigger SYNCHRONOUSLY inside click handler to preserve gesture!
      triggerPiPOnTarget(item);
    });

    actions.appendChild(muteBtn);
    actions.appendChild(pipBtn);
    row.appendChild(actions);
    els.tabsList.appendChild(row);
  }
}

function renderHeaderStatus(state) {
  if (state && state.activePip) {
    els.statusBadge.classList.add('active');
    els.statusText.textContent = 'Мини-окно активно';
  } else if (state && state.mediaTabs && state.mediaTabs.length > 0) {
    els.statusBadge.classList.remove('active');
    els.statusText.textContent = `Найдено видео: ${state.mediaTabs.length}`;
  } else {
    els.statusBadge.classList.remove('active');
    els.statusText.textContent = 'Готов к работе';
  }
}

function renderSettingsUI() {
  els.optAutoPip.checked = Boolean(settings.autoPip);
  els.optAutoExit.checked = Boolean(settings.autoExitOnReturn);
  els.optHoverBtn.checked = Boolean(settings.showHoverButton);
  els.posRow.classList.toggle('hidden', !settings.showHoverButton);

  for (const btn of els.segBtns) {
    btn.classList.toggle('active', btn.dataset.pos === settings.buttonPosition);
  }

  const host = popupState && popupState.activeTab && popupState.activeTab.host;
  if (host) {
    els.siteDisableRow.classList.remove('hidden');
    els.siteDisableTitle.textContent = `Отключить на ${host}`;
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

// CRITICAL: No `await` before chrome.scripting.executeScript so Chrome preserves
// transient user activation from the popup button click!
function triggerPiPOnTarget(entry) {
  if (!entry || !entry.tabId) return;

  // Exiting PiP closes ALL PiP across all tabs cleanly so no ghost window stays open
  if (entry.media && entry.media.inPiP) {
    chrome.runtime.sendMessage({ type: 'EXIT_ALL_PIP' }, () => {
      showFeedback('Мини-окно закрыто');
      refreshPopupState();
      refreshHelperStatus();
    });
    return;
  }

  // If another tab currently holds PiP, tell background + helper to cleanly release it
  // (non-blocking so we do NOT lose user activation before executeScript!)
  if (popupState && popupState.activePip && popupState.activePip.tabId !== entry.tabId) {
    chrome.runtime.sendMessage({ type: 'EXIT_OTHER_TABS_PIP', keepTabId: entry.tabId });
  }

  const isCurrentTab =
    popupState && popupState.activeTab && popupState.activeTab.tabId === entry.tabId;

  const target =
    typeof entry.frameId === 'number'
      ? { tabId: entry.tabId, frameIds: [entry.frameId] }
      : { tabId: entry.tabId, allFrames: true };

  // Call executeScript IMMEDIATELY on the first synchronous tick!
  chrome.scripting
    .executeScript({
      target,
      func: injectedTogglePiPFromPopup,
    })
    .then((results) => {
      const res = results && results.find((r) => r && r.result)?.result;
      if (res && res.ok) {
        showFeedback(res.action === 'exited' ? 'Мини-окно закрыто' : 'Мини-окно открыто поверх всех окон!');
        refreshPopupState();
        refreshHelperStatus();
        return;
      }

      // If target is a background tab or Chrome requires a direct click on the page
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
        showFeedback(
          (res && res.message) || 'Не удалось открыть мини-окно — нажмите кнопку поверх видео.',
          true
        );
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
        showFeedback('Не удалось получить доступ к видео на этой вкладке.', true);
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
        heroTarget = { ...heroTarget, media: res.media };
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
    renderHeaderStatus(state);

    // Choose Hero target: active tab video first, else active PiP video, else first media tab
    const primary =
      state.activeTabMedia ||
      state.activePip ||
      (state.mediaTabs && state.mediaTabs[0]) ||
      null;

    // Show separate quick-close banner if another tab owns the active PiP while viewing this video tab
    if (state.activePip && primary && state.activePip.tabId !== primary.tabId) {
      els.otherPipTitle.textContent = state.activePip.title || state.activePip.host || 'Другая вкладка';
      els.otherPipTitle.title = state.activePip.title || '';
      els.otherPipBanner.classList.remove('hidden');
    } else {
      els.otherPipBanner.classList.add('hidden');
    }

    renderHero(primary);
    renderOtherTabs(state);
    renderSettingsUI();
  });
}

// =========================================================================
// Event Listeners
// =========================================================================

els.otherPipClose.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'EXIT_ALL_PIP' }, () => {
    showFeedback('Мини-окно закрыто');
    refreshPopupState();
    refreshHelperStatus();
  });
});

els.primaryPipBtn.addEventListener('click', () => {
  if (!heroTarget) return;
  triggerPiPOnTarget(heroTarget);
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

els.optAutoPip.addEventListener('change', () => {
  saveSettings({ autoPip: els.optAutoPip.checked });
});

els.optAutoExit.addEventListener('change', () => {
  saveSettings({ autoExitOnReturn: els.optAutoExit.checked });
});

els.optHoverBtn.addEventListener('change', () => {
  saveSettings({ showHoverButton: els.optHoverBtn.checked });
});

for (const btn of els.segBtns) {
  btn.addEventListener('click', () => {
    saveSettings({ buttonPosition: btn.dataset.pos });
  });
}

els.optSiteDisabled.addEventListener('change', () => {
  const host = popupState && popupState.activeTab && popupState.activeTab.host;
  if (!host) return;
  const set = new Set(Array.isArray(settings.disabledSites) ? settings.disabledSites : []);
  if (els.optSiteDisabled.checked) {
    set.add(host);
  } else {
    set.delete(host);
  }
  saveSettings({ disabledSites: Array.from(set) });
});

els.shortcutsBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
});

function renderHelperUI(status) {
  if (!status || !status.online) {
    els.helperPill.textContent = 'Не запущен';
    els.helperPill.className = 'helper-pill offline';
    els.helperOffline.classList.remove('hidden');
    els.helperOnline.classList.add('hidden');
    return;
  }

  els.helperPill.textContent = status.pipDetected ? 'Активен • PiP захвачен' : 'Активен';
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
      showFeedback('Сигнал «Поднять поверх игры» отправлен!');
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
