'use strict';

const WORKER_VERSION = '3.8.0';
function detectDefaultLang() {
  try {
    return /^ru/i.test(navigator.language || '') ? 'ru' : 'en';
  } catch (_) {
    return 'en';
  }
}
const DEFAULT_SETTINGS = {
  language: detectDefaultLang(),
  windowMode: 'multi', // 'multi' (multiple borderless mini-windows) | 'pip' (single Chrome PiP)
  showHoverButton: true,
  buttonPosition: 'top-center',
  ecoMode: false,
  disabledSites: [],
  settingsVersion: 6,
};

const HELPER_URL = 'http://127.0.0.1:47891';
// 494x342 Chrome popup -> inside MiniWindowHost (7px shadow L/R/B + 65px top chrome hidden)
// renders as an exact 16:9 480x270 zero-bar borderless mini-window with zero black side pillars!
const MINI_WIN_WIDTH = 494;
const MINI_WIN_HEIGHT = 342;

const MINI_TAG_RE = /^\[MiniScreen(?:\s+#(\d+))?\]\s*/i;

let cachedWindowMode = 'multi';
let cachedLanguage = detectDefaultLang();
let miniSeq = 0;

function stripMiniTag(title) {
  return String(title || '').replace(MINI_TAG_RE, '');
}

function loadCachedSettings() {
  chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
    if (chrome.runtime.lastError || !stored) return;
    cachedWindowMode = stored.windowMode === 'pip' ? 'pip' : 'multi';
    if (stored.language === 'ru' || stored.language === 'en') {
      cachedLanguage = stored.language;
      setupContextMenu();
    }
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.windowMode && changes.windowMode.newValue) {
    cachedWindowMode = changes.windowMode.newValue === 'pip' ? 'pip' : 'multi';
  }
  if (changes.language && (changes.language.newValue === 'ru' || changes.language.newValue === 'en')) {
    cachedLanguage = changes.language.newValue;
    setupContextMenu();
  }
});

async function helperRequest(path, method = 'GET', bodyObj = null, timeoutMs = 700) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const opts = { method, signal: controller.signal };
    if (bodyObj !== null) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(bodyObj);
    }
    const resp = await fetch(`${HELPER_URL}${path}`, opts);
    if (!resp.ok) return { online: false };
    const data = await resp.json();
    return { online: true, ...data };
  } catch (_) {
    return { online: false };
  } finally {
    clearTimeout(timer);
  }
}

function notifyHelperState(payload) {
  helperRequest('/pip-state', 'POST', payload || {}).catch(() => {});
}

// Tracks BOTH native Chrome PiP (single window) AND borderless multi-mini-windows
let activePipTarget = null; // { tabId, frameId } | null
const miniWindows = new Map(); // tabId -> { tabId, windowId, originWindowId, frameId, miniTag, openedAt }
const tabBestFrame = new Map(); // tabId -> { frameId, playing, inPiP, updatedAt }

let persistTimer = null;
function persistSessionState() {
  if (!chrome.storage || !chrome.storage.session) return;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const mw = {};
    for (const [k, v] of miniWindows.entries()) mw[String(k)] = v;
    const bf = {};
    for (const [k, v] of tabBestFrame.entries()) bf[String(k)] = v;
    chrome.storage.session
      .set({
        activePipTarget: activePipTarget || null,
        miniWindows: mw,
        miniSeq,
        tabBestFrames: bf,
      })
      .catch(() => {});
  }, 250);
}

function updateBadge() {
  try {
    const total = miniWindows.size + (activePipTarget ? 1 : 0);
    if (total > 0) {
      const label =
        miniWindows.size > 1
          ? String(total)
          : activePipTarget && miniWindows.size === 0
          ? 'PiP'
          : total > 1
          ? String(total)
          : 'ON';
      chrome.action.setBadgeText({ text: label });
      chrome.action.setBadgeBackgroundColor({ color: '#7c3aed' });
      if (chrome.action.setBadgeTextColor) {
        chrome.action.setBadgeTextColor({ color: '#ffffff' });
      }
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch (_) {}
}

function savePipTarget(target) {
  activePipTarget = target;
  updateBadge();
  persistSessionState();
}

let sessionReadyPromise = null;

function hydrateSessionState() {
  if (sessionReadyPromise) return sessionReadyPromise;
  sessionReadyPromise = new Promise((resolve) => {
    if (!chrome.storage || !chrome.storage.session) {
      resolve();
      return;
    }
    chrome.storage.session.get(
      ['activePipTarget', 'miniWindows', 'miniSeq', 'tabBestFrames'],
      async (data) => {
        if (chrome.runtime.lastError || !data) {
          resolve();
          return;
        }

        if (typeof data.miniSeq === 'number' && data.miniSeq > miniSeq) {
          miniSeq = data.miniSeq;
        }

        if (data.activePipTarget && data.activePipTarget.tabId) {
          activePipTarget = data.activePipTarget;
        }

        if (data.tabBestFrames && typeof data.tabBestFrames === 'object') {
          for (const [k, v] of Object.entries(data.tabBestFrames)) {
            const id = Number(k);
            if (Number.isFinite(id) && v && typeof v.frameId === 'number') {
              tabBestFrame.set(id, v);
            }
          }
        }

        if (data.miniWindows && typeof data.miniWindows === 'object') {
          for (const [k, v] of Object.entries(data.miniWindows)) {
            const tabId = Number(k);
            if (!Number.isFinite(tabId) || !v) continue;
            try {
              const tab = await chrome.tabs.get(tabId);
              if (tab && tab.windowId === v.windowId) {
                if (!v.miniTag) {
                  miniSeq += 1;
                  v.miniTag = `[MiniScreen #${miniSeq}]`;
                }
                miniWindows.set(tabId, v);
              }
            } catch (_) {}
          }
        }

        // Recover any open [MiniScreen] popup windows even if session storage reset
        try {
          const popups = await chrome.windows.getAll({ populate: true, windowTypes: ['popup'] });
          for (const win of popups) {
            for (const t of win.tabs || []) {
              const match = typeof t.title === 'string' ? t.title.match(MINI_TAG_RE) : null;
              if (t.id && match) {
                const parsedNum = match[1] ? Number(match[1]) : 0;
                if (parsedNum > miniSeq) miniSeq = parsedNum;
                if (!miniWindows.has(t.id)) {
                  const tag = parsedNum > 0 ? `[MiniScreen #${parsedNum}]` : `[MiniScreen #${++miniSeq}]`;
                  miniWindows.set(t.id, {
                    tabId: t.id,
                    windowId: win.id,
                    originWindowId: null,
                    frameId: 0,
                    miniTag: tag,
                    openedAt: Date.now(),
                  });
                }
              }
            }
          }
        } catch (_) {}

        updateBadge();
        persistSessionState();
        resolve();
      }
    );
  });
  return sessionReadyPromise;
}

function isInjectableUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

// =========================================================================
// Mode 1: Native Borderless Picture-in-Picture (Zero browser chrome)
// =========================================================================

function injectedToggleNativePiP() {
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

  const collect = (root, list = []) => {
    try {
      for (const v of root.querySelectorAll('video')) list.push(v);
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) collect(el.shadowRoot, list);
      }
    } catch (_) {}
    return list;
  };

  const videos = collect(document).filter((v) => {
    const r = v.getBoundingClientRect();
    return v.readyState >= 1 && r.width >= 60 && r.height >= 40;
  });

  if (videos.length === 0) {
    return { ok: false, reason: 'no-video', hadVideo: false };
  }

  videos.sort((a, b) => {
    const score = (v) => {
      const r = v.getBoundingClientRect();
      return (
        (!v.paused && !v.ended ? 1e7 : 0) +
        (!v.muted && v.volume > 0 ? 5e6 : 0) +
        r.width * r.height
      );
    };
    return score(b) - score(a);
  });

  const target = videos[0];
  try {
    target.disablePictureInPicture = false;
    target.removeAttribute('disablepictureinpicture');
  } catch (_) {}

  return target
    .requestPictureInPicture()
    .then(() => ({ ok: true, action: 'entered', hadVideo: true }))
    .catch((err) => ({ ok: false, reason: err.name, message: err.message, hadVideo: true }));
}

async function exitPiPInAllTabs(excludeTabId = null) {
  try {
    const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    await Promise.all(
      tabs
        .filter((t) => t.id && t.id !== excludeTabId)
        .map((t) =>
          chrome.scripting
            .executeScript({
              target: { tabId: t.id, allFrames: true },
              func: () => {
                if (document.pictureInPictureElement) {
                  const vid = document.pictureInPictureElement;
                  return document
                    .exitPictureInPicture()
                    .then(() => {
                      if (typeof window.__miniScreenForceRestoreAfterExit === 'function') {
                        window.__miniScreenForceRestoreAfterExit(vid);
                      }
                      return true;
                    })
                    .catch(() => false);
                }
                return false;
              },
            })
            .catch(() => {})
        )
    );
  } catch (_) {}
}

// Trigger native PiP synchronously inside a user gesture (Alt+P / Context Menu)
function triggerNativePiPSynchronously(tabId, preferredFrameId) {
  if (!tabId) return;

  if (activePipTarget && activePipTarget.tabId !== tabId) {
    notifyHelperState({ switching: true });
  }

  const known = tabBestFrame.get(tabId);
  const frameId =
    typeof preferredFrameId === 'number' && preferredFrameId >= 0
      ? preferredFrameId
      : known && typeof known.frameId === 'number'
      ? known.frameId
      : null;

  const target =
    frameId !== null ? { tabId, frameIds: [frameId] } : { tabId, allFrames: true };

  chrome.scripting
    .executeScript({
      target,
      func: injectedToggleNativePiP,
    })
    .then((results) => {
      const anySuccess = results && results.some((r) => r && r.result && r.result.ok);
      const anyHadVideo = results && results.some((r) => r && r.result && r.result.hadVideo);

      if (!anyHadVideo && frameId !== null) {
        return chrome.scripting.executeScript({
          target: { tabId, allFrames: true },
          func: injectedToggleNativePiP,
        });
      }

      if (!anySuccess && !anyHadVideo && activePipTarget && activePipTarget.tabId !== tabId) {
        notifyHelperState({ active: miniWindows.size > 0 });
        savePipTarget(null);
        exitPiPInAllTabs(null);
      }
    })
    .catch(() => {
      if (activePipTarget && activePipTarget.tabId !== tabId) {
        notifyHelperState({ active: miniWindows.size > 0 });
        savePipTarget(null);
        exitPiPInAllTabs(null);
      }
    });
}

// =========================================================================
// Mode 2: Multi-Window Cinema Fill (Unlimited simultaneous mini-windows)
// =========================================================================

async function computeNextWindowBounds(screenHint) {
  let availLeft = 0;
  let availTop = 0;
  let availWidth = 1920;
  let availHeight = 1040;

  if (screenHint && screenHint.availWidth > 400 && screenHint.availHeight > 300) {
    availLeft = Math.round(screenHint.availLeft || 0);
    availTop = Math.round(screenHint.availTop || 0);
    availWidth = Math.round(screenHint.availWidth);
    availHeight = Math.round(screenHint.availHeight);
  } else {
    try {
      const curWin = await chrome.windows.getLastFocused();
      if (curWin && curWin.width && curWin.height) {
        availLeft = curWin.left || 0;
        availTop = curWin.top || 0;
        availWidth = Math.max(curWin.width, 1280);
        availHeight = Math.max(curWin.height, 720);
      }
    } catch (_) {}
  }

  const slot = miniWindows.size % 4;
  const pad = 18;
  const cascade = Math.floor(miniWindows.size / 4) * 28;

  const positions = [
    {
      left: availLeft + availWidth - MINI_WIN_WIDTH - pad - cascade,
      top: availTop + availHeight - MINI_WIN_HEIGHT - pad - cascade,
    },
    {
      left: availLeft + availWidth - MINI_WIN_WIDTH - pad - cascade,
      top: availTop + 8 + cascade,
    },
    {
      left: availLeft + pad + cascade,
      top: availTop + availHeight - MINI_WIN_HEIGHT - pad - cascade,
    },
    {
      left: availLeft + pad + cascade,
      top: availTop + 8 + cascade,
    },
  ];

  const pos = positions[slot];
  return {
    left: Math.max(availLeft, Math.round(pos.left)),
    top: Math.max(availTop, Math.round(pos.top)),
    width: MINI_WIN_WIDTH,
    height: MINI_WIN_HEIGHT,
  };
}

async function openMiniWindowForTab(tabId, frameId = 0, screenHint = null, focusNewWindow = true) {
  await hydrateSessionState();
  if (!tabId) return { ok: false, message: 'Вкладка не найдена' };

  if (miniWindows.has(tabId)) {
    const existing = miniWindows.get(tabId);
    try {
      await chrome.windows.update(existing.windowId, { focused: true });
      notifyHelperState({ active: true });
      return { ok: true, action: 'focused', windowId: existing.windowId };
    } catch (_) {
      miniWindows.delete(tabId);
    }
  }

  let tab;
  try {
    tab = await chrome.tabs.get(tabId);
  } catch (_) {
    return { ok: false, message: 'Вкладка закрыта' };
  }

  if (!tab || !isInjectableUrl(tab.url)) {
    return { ok: false, message: 'На этой странице нельзя открыть мини-окно' };
  }

  await chrome.scripting
    .executeScript({
      target: { tabId, allFrames: true },
      func: () => {
        if (document.pictureInPictureElement) {
          return document.exitPictureInPicture().catch(() => {});
        }
      },
    })
    .catch(() => {});

  const originWindowId = tab.windowId;
  const bounds = await computeNextWindowBounds(screenHint);
  const focused = Boolean(focusNewWindow);

  let popupWin = null;
  let actualTabId = tabId;
  let lastErr = '';

  const tryCreate = async (opts) => {
    try {
      const w = await chrome.windows.create(opts);
      if (w && typeof w.id === 'number') return w;
      lastErr = 'Chrome вернул пустое окно';
      return null;
    } catch (e) {
      lastErr = (e && e.message) || String(e);
      return null;
    }
  };

  if (tab.pinned) {
    await chrome.tabs.update(tabId, { pinned: false }).catch(() => {});
  }

  // Collapse desktop chat/sidebars BEFORE Chrome shrinks the tab to 494x342 so desktop
  // collapse buttons (Twitch/Kick) are still mounted and unmount React chat + WS immediately!
  await Promise.race([
    chrome.tabs.sendMessage(tabId, { type: 'PREPARE_MINI_RAM' }, { frameId: 0 }).catch(() => {}),
    new Promise((r) => setTimeout(r, 60)),
  ]);

  // Tier 1: compact popup moving live tab (zero reload)
  popupWin = await tryCreate({
    tabId,
    type: 'popup',
    left: bounds.left,
    top: bounds.top,
    width: bounds.width,
    height: bounds.height,
    focused,
  });

  // Tier 2: popup then position via update()
  if (!popupWin) {
    popupWin = await tryCreate({
      tabId,
      type: 'popup',
      width: bounds.width,
      height: bounds.height,
    });
    if (popupWin) {
      await chrome.windows
        .update(popupWin.id, {
          left: bounds.left,
          top: bounds.top,
          width: bounds.width,
          height: bounds.height,
          focused,
        })
        .catch(() => {});
    }
  }

  // Tier 3: compact normal window moving live tab (zero reload)
  if (!popupWin) {
    popupWin = await tryCreate({
      tabId,
      type: 'normal',
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      focused,
    });
  }

  // Tier 4: open URL directly in compact popup
  if (!popupWin) {
    popupWin = await tryCreate({
      url: tab.url,
      type: 'popup',
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      focused,
    });
    if (popupWin) {
      const newTabs = await chrome.tabs.query({ windowId: popupWin.id }).catch(() => []);
      if (newTabs && newTabs[0] && newTabs[0].id) {
        actualTabId = newTabs[0].id;
      }
    }
  }

  if (!popupWin || typeof popupWin.id !== 'number') {
    chrome.tabs.sendMessage(tabId, { type: 'RESTORE_MINI_RAM' }, { frameId: 0 }).catch(() => {});
    return { ok: false, message: lastErr || 'Не удалось создать мини-окно' };
  }

  miniSeq += 1;
  const miniTag = `[MiniScreen #${miniSeq}]`;

  const entry = {
    tabId: actualTabId,
    windowId: popupWin.id,
    originWindowId,
    frameId: typeof frameId === 'number' ? frameId : 0,
    miniTag,
    openedAt: Date.now(),
  };
  miniWindows.set(actualTabId, entry);
  updateBadge();
  persistSessionState();

  await sendCinemaMode(actualTabId, true, entry.frameId, entry.miniTag);

  setTimeout(() => notifyHelperState({ active: true }), 80);
  setTimeout(() => notifyHelperState({ active: true }), 320);

  return { ok: true, action: 'opened', windowId: popupWin.id, tabId: actualTabId, miniTag };
}

async function returnMiniWindowToTab(tabId, focusReturned = true) {
  await hydrateSessionState();
  let entry = miniWindows.get(tabId);

  await chrome.scripting
    .executeScript({
      target: { tabId, allFrames: true },
      func: () => {
        if (document.pictureInPictureElement) {
          return document.exitPictureInPicture().catch(() => {});
        }
      },
    })
    .catch(() => {});

  if (!entry) {
    try {
      const t = await chrome.tabs.get(tabId);
      const w = t ? await chrome.windows.get(t.windowId) : null;
      if (t && w && w.type === 'popup') {
        const match = typeof t.title === 'string' ? t.title.match(MINI_TAG_RE) : null;
        const tag = match ? match[0].trim() : '[MiniScreen]';
        entry = { tabId, windowId: w.id, originWindowId: null, frameId: 0, miniTag: tag };
      }
    } catch (_) {}
  }

  if (!entry) {
    await sendCinemaMode(tabId, false, 0, '');
    return { ok: true, action: 'returned' };
  }

  notifyHelperState({ switching: true });
  await helperRequest('/unclip', 'POST', { tag: entry.miniTag || '[MiniScreen]' }).catch(() => {});
  await sendCinemaMode(tabId, false, entry.frameId, entry.miniTag);

  miniWindows.delete(tabId);
  updateBadge();
  persistSessionState();

  let destWindowId = null;
  const normalWindows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  if (entry.originWindowId && normalWindows.some((w) => w.id === entry.originWindowId)) {
    destWindowId = entry.originWindowId;
  } else if (normalWindows.length > 0) {
    destWindowId = normalWindows[0].id;
  }

  try {
    if (destWindowId !== null) {
      await chrome.tabs.move(tabId, { windowId: destWindowId, index: -1 });
      if (focusReturned) {
        await chrome.tabs.update(tabId, { active: true });
        await chrome.windows.update(destWindowId, { focused: true });
      }
    } else {
      await chrome.windows.create({ tabId, type: 'normal', focused: true });
    }
  } catch (_) {}

  notifyHelperState({ active: miniWindows.size > 0 || Boolean(activePipTarget) });
  return { ok: true, action: 'returned' };
}

async function closeSingleMiniWindow(tabId) {
  await hydrateSessionState();
  const entry = miniWindows.get(tabId);
  const tag = (entry && entry.miniTag) || '[MiniScreen]';

  await helperRequest('/unclip', 'POST', { tag }).catch(() => {});
  miniWindows.delete(tabId);
  updateBadge();
  persistSessionState();

  try {
    await chrome.tabs.remove(tabId);
  } catch (_) {
    if (entry && entry.windowId) {
      await chrome.windows.remove(entry.windowId).catch(() => {});
    }
  }

  notifyHelperState({ active: miniWindows.size > 0 || Boolean(activePipTarget) });
  return { ok: true, action: 'closed' };
}

async function closeAllWindowsAndPiP() {
  await hydrateSessionState();
  notifyHelperState({ active: false });
  savePipTarget(null);
  await exitPiPInAllTabs(null);

  const ids = Array.from(miniWindows.keys());
  for (const id of ids) {
    await returnMiniWindowToTab(id, false);
  }
  notifyHelperState({ active: false });
  return { ok: true, count: ids.length };
}

async function toggleMiniWindowForTab(tabId, frameId = 0, screenHint = null, focusNewWindow = true) {
  await hydrateSessionState();
  if (miniWindows.has(tabId)) {
    return returnMiniWindowToTab(tabId, true);
  }
  return openMiniWindowForTab(tabId, frameId, screenHint, focusNewWindow);
}

async function sendCinemaMode(tabId, enabled, videoFrameId = 0, miniTag = '[MiniScreen]') {
  // Automatically engage 480p Eco protection when 5+ mini-windows are open simultaneously
  // so integrated GPUs (e.g. AMD 780M 512MB) & hardware decoders don't exhaust sessions on 1080p60 x 10!
  const forceEco = enabled && miniWindows.size >= 5;
  const msg = {
    type: enabled ? 'ENTER_MINI_WINDOW_MODE' : 'EXIT_MINI_WINDOW_MODE',
    videoFrameId,
    miniTag,
    forceEco,
  };
  try {
    // Send to ALL frames so sub-frame iframes also hide the normal-tab hover pill!
    await chrome.tabs.sendMessage(tabId, msg);
  } catch (_) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ['content/content.js'],
      });
      await chrome.tabs.sendMessage(tabId, msg);
    } catch (_) {}
  }
}

// =========================================================================
// Installation, Context Menu & Keyboard Shortcuts
// =========================================================================

function setupContextMenu() {
  const title =
    cachedLanguage === 'ru'
      ? 'Открыть / вернуть мини-окно (MiniScreen)'
      : 'Open / return mini-window (MiniScreen)';
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'miniscreen-toggle-mini',
      title,
      contexts: ['page', 'video', 'frame'],
    });
  });
}

async function injectIntoExistingTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    for (const tab of tabs) {
      if (!tab.id || !isInjectableUrl(tab.url)) continue;
      chrome.scripting
        .executeScript({
          target: { tabId: tab.id, allFrames: false },
          files: ['content/autopip-main.js'],
          world: 'MAIN',
        })
        .catch(() => {});
      chrome.scripting
        .executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: ['content/content.js'],
        })
        .catch(() => {});
    }
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(DEFAULT_SETTINGS, (existing) => {
    const stored = existing || {};
    const cleaned = {
      language:
        stored.language === 'ru' || stored.language === 'en' ? stored.language : detectDefaultLang(),
      windowMode:
        stored.settingsVersion >= 6 && stored.windowMode === 'pip' ? 'pip' : 'multi',
      showHoverButton:
        typeof stored.showHoverButton === 'boolean' ? stored.showHoverButton : true,
      buttonPosition: stored.buttonPosition || 'top-center',
      ecoMode: Boolean(stored.ecoMode),
      disabledSites: Array.isArray(stored.disabledSites) ? stored.disabledSites : [],
      settingsVersion: 6,
    };
    cachedWindowMode = cleaned.windowMode;
    cachedLanguage = cleaned.language;
    chrome.storage.local.remove(['autoPip', 'autoExitOnReturn'], () => {
      chrome.storage.local.set(cleaned);
    });
  });
  setupContextMenu();
  injectIntoExistingTabs();
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenu();
  loadCachedSettings();
  hydrateSessionState();
});

loadCachedSettings();
hydrateSessionState();

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'miniscreen-toggle-mini' || !tab || !tab.id) return;
  if (miniWindows.has(tab.id)) {
    returnMiniWindowToTab(tab.id, true);
    return;
  }
  if (cachedWindowMode === 'multi') {
    const known = tabBestFrame.get(tab.id);
    const frameId =
      typeof info.frameId === 'number' && info.frameId >= 0
        ? info.frameId
        : known
        ? known.frameId
        : 0;
    openMiniWindowForTab(tab.id, frameId, null, true);
  } else {
    // Synchronous call preserves transient user activation for native borderless PiP!
    triggerNativePiPSynchronously(tab.id, info.frameId);
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-pip') {
    if (tab && tab.id) {
      if (miniWindows.has(tab.id)) {
        returnMiniWindowToTab(tab.id, true);
      } else if (cachedWindowMode === 'multi') {
        const known = tabBestFrame.get(tab.id);
        openMiniWindowForTab(tab.id, known ? known.frameId : 0, null, true);
      } else {
        triggerNativePiPSynchronously(tab.id, -1);
      }
    } else {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const t = tabs && tabs[0];
        if (!t || !t.id) return;
        if (miniWindows.has(t.id)) returnMiniWindowToTab(t.id, true);
        else if (cachedWindowMode === 'multi') openMiniWindowForTab(t.id, 0, null, true);
        else triggerNativePiPSynchronously(t.id, -1);
      });
    }
    return;
  }

  if (command === 'toggle-mute') {
    if (activePipTarget && activePipTarget.tabId) {
      chrome.tabs
        .sendMessage(
          activePipTarget.tabId,
          { type: 'MEDIA_CONTROL', action: 'muteToggle' },
          { frameId: activePipTarget.frameId }
        )
        .catch(() => {});
      return;
    }

    let targetTabId = tab && tab.id;
    if (targetTabId && !miniWindows.has(targetTabId) && !tabBestFrame.has(targetTabId)) {
      const openList = Array.from(miniWindows.values());
      if (openList.length > 0) targetTabId = openList[openList.length - 1].tabId;
    }
    if (!targetTabId) return;
    const known = tabBestFrame.get(targetTabId);
    chrome.tabs
      .sendMessage(
        targetTabId,
        { type: 'MEDIA_CONTROL', action: 'muteToggle' },
        known ? { frameId: known.frameId } : undefined
      )
      .catch(() => {});
  }
});

// =========================================================================
// Tab & Window Lifecycle
// =========================================================================

chrome.tabs.onRemoved.addListener((tabId) => {
  let changed = false;
  if (tabBestFrame.delete(tabId)) changed = true;
  if (activePipTarget && activePipTarget.tabId === tabId) {
    activePipTarget = null;
    changed = true;
  }
  if (miniWindows.delete(tabId)) changed = true;
  if (changed) {
    updateBadge();
    persistSessionState();
    notifyHelperState({ active: miniWindows.size > 0 || Boolean(activePipTarget) });
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    if (activePipTarget && activePipTarget.tabId === tabId) {
      savePipTarget(null);
      notifyHelperState({ active: miniWindows.size > 0 });
    }
  }
  if (changeInfo.status === 'complete' && miniWindows.has(tabId)) {
    const entry = miniWindows.get(tabId);
    sendCinemaMode(tabId, true, entry.frameId, entry.miniTag || '[MiniScreen]');
  }
});

chrome.windows.onRemoved.addListener((windowId) => {
  let changed = false;
  for (const [tabId, entry] of miniWindows.entries()) {
    if (entry.windowId === windowId) {
      miniWindows.delete(tabId);
      changed = true;
    }
  }
  if (changed) {
    updateBadge();
    persistSessionState();
    notifyHelperState({ active: miniWindows.size > 0 || Boolean(activePipTarget) });
  }
});

// =========================================================================
// Media Tab Inspection
// =========================================================================

async function inspectTabMedia(tab) {
  if (!tab || !tab.id || !isInjectableUrl(tab.url)) return null;

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: () => {
        const collect = (root, out = []) => {
          try {
            for (const v of root.querySelectorAll('video')) out.push(v);
            for (const el of root.querySelectorAll('*')) {
              if (el.shadowRoot && el.id !== 'miniscreen-pip-host') {
                collect(el.shadowRoot, out);
              }
            }
          } catch (_) {}
          return out;
        };

        const pipEl = document.pictureInPictureElement;
        const videos = collect(document);
        let best = pipEl || null;
        let bestScore = pipEl ? 1e8 : -1;

        if (!best) {
          for (const v of videos) {
            const r = v.getBoundingClientRect();
            if (r.width < 60 || r.height < 40) continue;
            if (v.readyState === 0 && !v.currentSrc && !v.srcObject) continue;
            let s = r.width * r.height;
            if (!v.paused && !v.ended) s += 1e7;
            if (!v.muted && v.volume > 0) s += 5e6;
            if (v.videoWidth > 0 && v.videoHeight > 0) s += 1e6;
            if (s > bestScore) {
              bestScore = s;
              best = v;
            }
          }
        }

        if (!best) return null;

        const rect = best.getBoundingClientRect();
        const host = (location.hostname || '').replace(/^www\./i, '').toLowerCase();
        const isLive =
          best.duration === Infinity ||
          Number.isNaN(best.duration) ||
          ((host.endsWith('twitch.tv') || host.endsWith('kick.com')) &&
            !location.pathname.includes('/videos/') &&
            !location.pathname.includes('/video/') &&
            !location.pathname.includes('/clip/'));

        return {
          hasVideo: true,
          inPiP: document.pictureInPictureElement === best,
          playing: !best.paused && !best.ended,
          muted: Boolean(best.muted || best.volume === 0),
          volume: Number.isFinite(best.volume) ? Math.round(best.volume * 100) : 100,
          playbackRate: Number.isFinite(best.playbackRate) ? best.playbackRate : 1,
          isLive,
          area: Math.round(rect.width * rect.height),
          host,
        };
      },
    });

    if (!results || results.length === 0) return null;

    let bestFrame = null;
    let bestRank = -1;
    for (const item of results) {
      if (!item || !item.result || !item.result.hasVideo) continue;
      const m = item.result;
      const rank =
        (m.inPiP ? 1e9 : 0) + (m.playing ? 1e7 : 0) + (!m.muted ? 1e6 : 0) + (m.area || 0);
      if (rank > bestRank) {
        bestRank = rank;
        bestFrame = { frameId: item.frameId, media: m };
      }
    }

    if (!bestFrame) return null;

    tabBestFrame.set(tab.id, {
      frameId: bestFrame.frameId,
      playing: bestFrame.media.playing,
      inPiP: bestFrame.media.inPiP,
      updatedAt: Date.now(),
    });
    if (bestFrame.media.inPiP) {
      savePipTarget({ tabId: tab.id, frameId: bestFrame.frameId });
    } else {
      persistSessionState();
    }

    let tabHost = '';
    try {
      tabHost = new URL(tab.url).hostname.replace(/^www\./i, '').toLowerCase();
    } catch (_) {}

    const cleanTitle = stripMiniTag(tab.title || tabHost || 'Видео');
    const inMiniWindow = miniWindows.has(tab.id);
    const inPiP = Boolean(bestFrame.media.inPiP);

    return {
      tabId: tab.id,
      windowId: tab.windowId,
      frameId: bestFrame.frameId,
      active: Boolean(tab.active),
      audible: Boolean(tab.audible),
      title: cleanTitle,
      favIconUrl: tab.favIconUrl || '',
      url: tab.url,
      host: tabHost,
      inMiniWindow,
      inPiP,
      media: {
        ...bestFrame.media,
        inMiniWindow,
        inPiP,
      },
    };
  } catch (_) {
    return null;
  }
}

const KNOWN_VIDEO_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'twitch.tv',
  'kick.com',
  'vk.com',
  'vkvideo.ru',
  'rutube.ru',
  'vimeo.com',
  'netflix.com',
  'kinopoisk.ru',
  'crunchyroll.com',
  'bilibili.com',
  'dailymotion.com',
];

function isLikelyMediaTab(tab) {
  if (!tab || !tab.id || !isInjectableUrl(tab.url)) return false;
  if (tab.active || tab.audible) return true;
  if (miniWindows.has(tab.id)) return true;
  if (activePipTarget && activePipTarget.tabId === tab.id) return true;
  if (tabBestFrame.has(tab.id)) return true;
  try {
    const h = new URL(tab.url).hostname.toLowerCase();
    return KNOWN_VIDEO_DOMAINS.some((d) => h === d || h.endsWith(`.${d}`));
  } catch (_) {
    return false;
  }
}

// =========================================================================
// Runtime Messages
// =========================================================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  if (message.type === 'GET_TAB_MINI_STATE') {
    const tabId = sender.tab && sender.tab.id;
    hydrateSessionState()
      .then(() => {
        const entry = tabId ? miniWindows.get(tabId) : null;
        sendResponse({
          inMiniWindow: Boolean(entry),
          videoFrameId: entry ? entry.frameId : 0,
          miniTag: entry ? entry.miniTag : '',
          forceEco: Boolean(entry) && miniWindows.size >= 5,
        });
      })
      .catch(() => sendResponse({ inMiniWindow: false, videoFrameId: 0, miniTag: '' }));
    return true;
  }

  if (message.type === 'REPORT_WINDOW_METRICS') {
    const tabId = sender.tab && sender.tab.id;
    const entry = tabId ? miniWindows.get(tabId) : null;
    const tag = message.tag || (entry && entry.miniTag) || '[MiniScreen]';
    helperRequest('/window-metrics', 'POST', {
      tag,
      innerW: Math.round(Number(message.innerW) || 0),
      innerH: Math.round(Number(message.innerH) || 0),
    }).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'DRAG_MINI_WINDOW') {
    const tabId = sender.tab && sender.tab.id;
    const entry = tabId ? miniWindows.get(tabId) : null;
    const tag = message.tag || (entry && entry.miniTag) || '[MiniScreen]';
    helperRequest('/drag-start', 'POST', { tag }, 300).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'RESIZE_MINI_WINDOW') {
    const tabId = sender.tab && sender.tab.id;
    const entry = tabId ? miniWindows.get(tabId) : null;
    const tag = message.tag || (entry && entry.miniTag) || '[MiniScreen]';
    helperRequest('/resize-start', 'POST', { tag }, 300).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'RESIZE_MINI_PRESET') {
    const tabId = sender.tab && sender.tab.id;
    const entry = tabId ? miniWindows.get(tabId) : null;
    const tag = message.tag || (entry && entry.miniTag) || '[MiniScreen]';
    helperRequest('/resize-preset', 'POST', {
      tag,
      width: Math.round(Number(message.width) || 480),
      height: Math.round(Number(message.height) || 270),
    }).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'SET_MINI_OPACITY') {
    const tabId = sender.tab && sender.tab.id;
    const entry = tabId ? miniWindows.get(tabId) : null;
    const tag = message.tag || (entry && entry.miniTag) || '[MiniScreen]';
    helperRequest('/window-opacity', 'POST', {
      tag,
      opacityPercent: Math.round(Number(message.opacityPercent) || 100),
    }).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'MINI_GEAR_RELAY') {
    const tabId = sender.tab && sender.tab.id;
    const targetFrameId = typeof message.frameId === 'number' ? message.frameId : 0;
    if (!tabId) {
      sendResponse({ ok: false });
      return;
    }
    chrome.tabs
      .sendMessage(tabId, message.payload, { frameId: targetFrameId })
      .then((res) => sendResponse(res || { ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  if (message.type === 'CLOSE_MINI_WINDOW') {
    const tabId = message.tabId || (sender.tab && sender.tab.id);
    closeSingleMiniWindow(tabId)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'TOGGLE_MINI_WINDOW') {
    const tabId = message.tabId || (sender.tab && sender.tab.id);
    const frameId =
      typeof message.frameId === 'number'
        ? message.frameId
        : typeof sender.frameId === 'number'
        ? sender.frameId
        : 0;
    const focusNewWindow =
      typeof message.focusNewWindow === 'boolean' ? message.focusNewWindow : true;
    toggleMiniWindowForTab(tabId, frameId, message.screenHint || null, focusNewWindow)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'RETURN_MINI_WINDOW') {
    const tabId = message.tabId || (sender.tab && sender.tab.id);
    const focusReturned = typeof message.focusReturned === 'boolean' ? message.focusReturned : true;
    returnMiniWindowToTab(tabId, focusReturned)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'RETURN_ALL_MINI_WINDOWS' || message.type === 'EXIT_ALL_PIP') {
    closeAllWindowsAndPiP()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'EXIT_OTHER_TABS_PIP') {
    const keepTabId = typeof message.keepTabId === 'number' ? message.keepTabId : null;
    (async () => {
      notifyHelperState({ switching: true });
      await exitPiPInAllTabs(keepTabId);
      sendResponse({ ok: true });
    })().catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'FOCUS_TAB_AND_PROMPT') {
    const { tabId, windowId, frameId } = message;
    (async () => {
      if (windowId) await chrome.windows.update(windowId, { focused: true });
      await chrome.tabs.update(tabId, { active: true });
      chrome.tabs
        .sendMessage(
          tabId,
          { type: 'MEDIA_CONTROL', action: 'showGesturePrompt' },
          typeof frameId === 'number' ? { frameId } : undefined
        )
        .catch(() => {});
      sendResponse({ ok: true });
    })().catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'FRAME_MEDIA_UPDATE') {
    const tabId = sender.tab && sender.tab.id;
    const frameId = typeof sender.frameId === 'number' ? sender.frameId : 0;
    const payload = message.payload || {};

    if (tabId) {
      if (payload.hasVideo) {
        const prev = tabBestFrame.get(tabId);
        if (!prev || payload.inPiP || payload.playing || prev.frameId === frameId) {
          tabBestFrame.set(tabId, {
            frameId,
            playing: Boolean(payload.playing),
            inPiP: Boolean(payload.inPiP),
            updatedAt: Date.now(),
          });
          persistSessionState();
        }
      }

      if (payload.inPiP) {
        const isNewOwner =
          !activePipTarget || activePipTarget.tabId !== tabId || activePipTarget.frameId !== frameId;
        savePipTarget({ tabId, frameId });
        if (isNewOwner) {
          exitPiPInAllTabs(tabId);
        }
        notifyHelperState({ active: true });
      } else if (
        activePipTarget &&
        activePipTarget.tabId === tabId &&
        activePipTarget.frameId === frameId
      ) {
        savePipTarget(null);
        notifyHelperState({ active: miniWindows.size > 0 });
      }
    }
    sendResponse({ ok: true });
    return;
  }

  if (message.type === 'GET_POPUP_STATE') {
    (async () => {
      await hydrateSessionState();
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const allTabs = await chrome.tabs.query({});
      const candidates = allTabs.filter(isLikelyMediaTab);

      if (
        activeTab &&
        isInjectableUrl(activeTab.url) &&
        !candidates.some((t) => t.id === activeTab.id)
      ) {
        candidates.unshift(activeTab);
      }

      const inspected = await Promise.all(candidates.map((t) => inspectTabMedia(t)));
      const mediaTabs = inspected.filter(Boolean);

      mediaTabs.sort((a, b) => {
        const rank = (x) =>
          (x.tabId === (activeTab && activeTab.id) ? 1000 : 0) +
          (x.inPiP ? 700 : 0) +
          (x.inMiniWindow ? 500 : 0) +
          (x.media.playing ? 200 : 0) +
          (x.audible ? 100 : 0);
        return rank(b) - rank(a);
      });

      const activePip = mediaTabs.find((m) => m.inPiP) || null;
      if (!activePip && activePipTarget) {
        savePipTarget(null);
      }

      const activeMiniWindows = mediaTabs.filter((m) => m.inMiniWindow);

      let activeHost = '';
      try {
        if (activeTab && isInjectableUrl(activeTab.url)) {
          activeHost = new URL(activeTab.url).hostname.replace(/^www\./i, '').toLowerCase();
        }
      } catch (_) {}

      sendResponse({
        workerVersion: WORKER_VERSION,
        activeTab: activeTab
          ? {
              tabId: activeTab.id,
              title: stripMiniTag(activeTab.title || ''),
              url: activeTab.url || '',
              host: activeHost,
              injectable: isInjectableUrl(activeTab.url),
              inMiniWindow: miniWindows.has(activeTab.id),
            }
          : null,
        activeTabMedia: mediaTabs.find((m) => activeTab && m.tabId === activeTab.id) || null,
        activePip,
        activeMiniWindows,
        mediaTabs,
      });
    })().catch((err) => sendResponse({ workerVersion: WORKER_VERSION, error: String(err), mediaTabs: [] }));
    return true;
  }

  if (message.type === 'CONTROL_TAB_MEDIA') {
    const { tabId, frameId, action, value } = message;
    if (!tabId) {
      sendResponse({ ok: false });
      return;
    }

    const opts = typeof frameId === 'number' ? { frameId } : undefined;
    chrome.tabs
      .sendMessage(tabId, { type: 'MEDIA_CONTROL', action, value }, opts)
      .then((res) => sendResponse(res || { ok: true }))
      .catch(async () => {
        try {
          await chrome.scripting.executeScript({
            target:
              typeof frameId === 'number'
                ? { tabId, frameIds: [frameId] }
                : { tabId, allFrames: true },
            files: ['content/content.js'],
          });
          const res = await chrome.tabs.sendMessage(
            tabId,
            { type: 'MEDIA_CONTROL', action, value },
            opts
          );
          sendResponse(res || { ok: true });
        } catch (err) {
          sendResponse({ ok: false, message: err.message });
        }
      });
    return true;
  }

  if (message.type === 'HELPER_GET_STATUS') {
    helperRequest('/status', 'GET').then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'HELPER_SET_CONFIG') {
    helperRequest('/config', 'POST', message.payload || {}).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'HELPER_PIN_NOW') {
    helperRequest('/pin-now', 'POST', { forceRescan: true }).then((res) => sendResponse(res));
    return true;
  }

  if (message.type === 'DISCARD_IDLE_TABS') {
    (async () => {
      await hydrateSessionState();
      const allTabs = await chrome.tabs.query({});
      let discarded = 0;
      for (const t of allTabs) {
        if (!t || !t.id) continue;
        if (t.active || t.audible || t.pinned || t.discarded) continue;
        if (miniWindows.has(t.id)) continue;
        if (activePipTarget && activePipTarget.tabId === t.id) continue;
        if (!isInjectableUrl(t.url)) continue;
        try {
          await chrome.tabs.discard(t.id);
          tabBestFrame.delete(t.id);
          discarded++;
        } catch (_) {}
      }
      await helperRequest('/trim-memory', 'POST', {}).catch(() => {});
      sendResponse({ ok: true, discarded });
    })().catch((err) => sendResponse({ ok: false, message: String(err) }));
    return true;
  }

  if (message.type === 'HELPER_SET_AUTOSTART') {
    helperRequest('/autostart', 'POST', { enabled: Boolean(message.enabled) }).then((res) =>
      sendResponse(res)
    );
    return true;
  }
});
