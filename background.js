'use strict';

const DEFAULT_SETTINGS = {
  showHoverButton: true,
  buttonPosition: 'top-center',
  disabledSites: [],
  settingsVersion: 4,
};

const WORKER_VERSION = '2.0.1';
const HELPER_URL = 'http://127.0.0.1:47891';
const MINI_WIN_WIDTH = 480;
const MINI_WIN_HEIGHT = 296;

async function helperRequest(path, method = 'GET', bodyObj = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 700);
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

// Tracks ALL simultaneously open MiniScreen floating windows:
// tabId -> { tabId, windowId, originWindowId, frameId, openedAt }
const miniWindows = new Map();
const tabBestFrame = new Map(); // tabId -> { frameId, playing, updatedAt }

function persistSessionState() {
  if (!chrome.storage || !chrome.storage.session) return;
  const mw = {};
  for (const [k, v] of miniWindows.entries()) mw[String(k)] = v;
  const bf = {};
  for (const [k, v] of tabBestFrame.entries()) bf[String(k)] = v;
  chrome.storage.session.set({ miniWindows: mw, tabBestFrames: bf }).catch(() => {});
}

function updateBadge() {
  try {
    const count = miniWindows.size;
    if (count > 0) {
      chrome.action.setBadgeText({ text: count > 1 ? String(count) : 'ON' });
      chrome.action.setBadgeBackgroundColor({ color: '#7c3aed' });
      if (chrome.action.setBadgeTextColor) {
        chrome.action.setBadgeTextColor({ color: '#ffffff' });
      }
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch (_) {}
}

let sessionReadyPromise = null;

function hydrateSessionState() {
  if (sessionReadyPromise) return sessionReadyPromise;
  sessionReadyPromise = new Promise((resolve) => {
    if (!chrome.storage || !chrome.storage.session) {
      resolve();
      return;
    }
    chrome.storage.session.get(['miniWindows', 'tabBestFrames'], async (data) => {
      if (chrome.runtime.lastError || !data) {
        resolve();
        return;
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
              miniWindows.set(tabId, v);
            }
          } catch (_) {
            // Tab no longer exists
          }
        }
      }

      // Also recover any open [MiniScreen] popup windows even if session storage was reset
      try {
        const popups = await chrome.windows.getAll({ populate: true, windowTypes: ['popup'] });
        for (const win of popups) {
          for (const t of win.tabs || []) {
            if (t.id && typeof t.title === 'string' && t.title.startsWith('[MiniScreen]')) {
              if (!miniWindows.has(t.id)) {
                miniWindows.set(t.id, {
                  tabId: t.id,
                  windowId: win.id,
                  originWindowId: null,
                  frameId: 0,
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
    });
  });
  return sessionReadyPromise;
}

function isInjectableUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

// Compute smart non-overlapping corner coordinates for 1st, 2nd, 3rd, 4th... mini-windows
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
    // 1st window: bottom-right
    {
      left: availLeft + availWidth - MINI_WIN_WIDTH - pad - cascade,
      top: availTop + availHeight - MINI_WIN_HEIGHT - pad - cascade,
    },
    // 2nd window: top-right
    {
      left: availLeft + availWidth - MINI_WIN_WIDTH - pad - cascade,
      top: availTop + pad + 32 + cascade,
    },
    // 3rd window: bottom-left
    {
      left: availLeft + pad + cascade,
      top: availTop + availHeight - MINI_WIN_HEIGHT - pad - cascade,
    },
    // 4th window: top-left
    {
      left: availLeft + pad + cascade,
      top: availTop + pad + 32 + cascade,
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

// Pop a tab out into its OWN independent floating MiniScreen window (zero reload!)
async function openMiniWindowForTab(tabId, frameId = 0, screenHint = null, focusNewWindow = true) {
  await hydrateSessionState();
  if (!tabId) return { ok: false, message: 'Вкладка не найдена' };

  // If already in a mini-window, just focus/raise it cleanly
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
  } catch (err) {
    return { ok: false, message: 'Вкладка закрыта' };
  }

  if (!tab || !isInjectableUrl(tab.url)) {
    return { ok: false, message: 'На этой странице нельзя открыть мини-окно' };
  }

  // Exit any stray native Chrome PiP on this tab first so video renders in the mini-window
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

  // 4-tier resilient creation so Chrome restrictions (bounds/pinned/tab-group/popup) never block multi-window!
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

  // Unpin first if pinned, as Chrome blocks moving pinned tabs into popup windows
  if (tab.pinned) {
    await chrome.tabs.update(tabId, { pinned: false }).catch(() => {});
  }

  // Tier 1: Direct compact popup with target bounds (zero reload)
  popupWin = await tryCreate({
    tabId,
    type: 'popup',
    left: bounds.left,
    top: bounds.top,
    width: bounds.width,
    height: bounds.height,
    focused,
  });

  // Tier 2: Compact popup without initial left/top/focused, then position via update()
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

  // Tier 3: Compact normal window with live tabId (zero reload)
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

  // Tier 4: Open URL directly in a new compact popup window if tab cannot be moved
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
    return { ok: false, message: lastErr || 'Не удалось создать мини-окно' };
  }

  const entry = {
    tabId: actualTabId,
    windowId: popupWin.id,
    originWindowId,
    frameId: typeof frameId === 'number' ? frameId : 0,
    openedAt: Date.now(),
  };
  miniWindows.set(actualTabId, entry);
  updateBadge();
  persistSessionState();

  // Enable edge-to-edge Cinema Fill mode on the tab's top frame
  await sendCinemaMode(actualTabId, true, entry.frameId);

  // Notify Windows helper twice so newly opened unfocused windows immediately lift above Chrome
  setTimeout(() => notifyHelperState({ active: true }), 100);
  setTimeout(() => notifyHelperState({ active: true }), 380);

  return { ok: true, action: 'opened', windowId: popupWin.id, tabId: actualTabId };
}

// Dock a mini-window tab cleanly back into the main Chrome browser window (zero reload!)
async function returnMiniWindowToTab(tabId, focusReturned = true) {
  await hydrateSessionState();
  let entry = miniWindows.get(tabId);

  // Always exit any stray native Chrome PiP on this tab as well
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

  // Recover if the tab is in a popup window with [MiniScreen] even if not in Map
  if (!entry) {
    try {
      const t = await chrome.tabs.get(tabId);
      const w = t ? await chrome.windows.get(t.windowId) : null;
      if (t && w && w.type === 'popup') {
        entry = { tabId, windowId: w.id, originWindowId: null, frameId: 0 };
      }
    } catch (_) {}
  }

  if (!entry) {
    await sendCinemaMode(tabId, false, 0);
    return { ok: true, action: 'returned' };
  }

  // Tell helper to pause briefly during window close so it never fights teardown
  notifyHelperState({ switching: true });

  // Restore full normal page layout first
  await sendCinemaMode(tabId, false, entry.frameId);

  miniWindows.delete(tabId);
  updateBadge();
  persistSessionState();

  // Find destination normal Chrome window (prefer original window, else any normal window)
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
  } catch (_) {
    // Tab may have been closed manually
  }

  notifyHelperState({ active: miniWindows.size > 0 });
  return { ok: true, action: 'returned' };
}

async function returnAllMiniWindows() {
  await hydrateSessionState();
  const ids = Array.from(miniWindows.keys());
  for (const id of ids) {
    await returnMiniWindowToTab(id, false);
  }
  // Also close any stray legacy native Chrome PiP across all tabs
  try {
    const allTabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
    await Promise.all(
      allTabs.map((t) =>
        chrome.scripting
          .executeScript({
            target: { tabId: t.id, allFrames: true },
            func: () => {
              if (document.pictureInPictureElement) {
                return document.exitPictureInPicture().catch(() => {});
              }
            },
          })
          .catch(() => {})
      )
    );
  } catch (_) {}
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

async function sendCinemaMode(tabId, enabled, videoFrameId = 0) {
  const msg = {
    type: enabled ? 'ENTER_MINI_WINDOW_MODE' : 'EXIT_MINI_WINDOW_MODE',
    videoFrameId,
  };
  try {
    await chrome.tabs.sendMessage(tabId, msg, { frameId: 0 });
  } catch (_) {
    // If content.js wasn't attached yet, inject and retry once
    try {
      await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        files: ['content/content.js'],
      });
      await chrome.tabs.sendMessage(tabId, msg, { frameId: 0 });
    } catch (_) {}
  }
}

// =========================================================================
// Installation, Context Menu & Keyboard Shortcuts
// =========================================================================

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'miniscreen-toggle-mini',
      title: 'Открыть / вернуть мини-окно (MiniScreen)',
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
      showHoverButton:
        typeof stored.showHoverButton === 'boolean' ? stored.showHoverButton : true,
      buttonPosition: stored.buttonPosition || 'top-center',
      disabledSites: Array.isArray(stored.disabledSites) ? stored.disabledSites : [],
      settingsVersion: 4,
    };
    chrome.storage.local.remove(['autoPip', 'autoExitOnReturn'], () => {
      chrome.storage.local.set(cleaned);
    });
  });
  setupContextMenu();
  injectIntoExistingTabs();
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenu();
  hydrateSessionState();
});

hydrateSessionState();

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'miniscreen-toggle-mini' || !tab || !tab.id) return;
  const known = tabBestFrame.get(tab.id);
  const frameId =
    typeof info.frameId === 'number' && info.frameId >= 0
      ? info.frameId
      : known
      ? known.frameId
      : 0;
  toggleMiniWindowForTab(tab.id, frameId);
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  const activeTab =
    tab && tab.id
      ? tab
      : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];

  if (command === 'toggle-pip') {
    if (!activeTab || !activeTab.id) return;
    if (miniWindows.has(activeTab.id)) {
      await returnMiniWindowToTab(activeTab.id);
      return;
    }
    const known = tabBestFrame.get(activeTab.id);
    await openMiniWindowForTab(activeTab.id, known ? known.frameId : 0);
    return;
  }

  if (command === 'toggle-mute') {
    // Mute the focused tab if it has video, otherwise mute the most recently opened mini-window
    let targetTabId = activeTab && activeTab.id;
    if (targetTabId && !miniWindows.has(targetTabId) && !tabBestFrame.has(targetTabId)) {
      const openList = Array.from(miniWindows.values());
      if (openList.length > 0) {
        targetTabId = openList[openList.length - 1].tabId;
      }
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
// Tab & Window Lifecycle Cleanup
// =========================================================================

chrome.tabs.onRemoved.addListener((tabId) => {
  let changed = false;
  if (tabBestFrame.delete(tabId)) changed = true;
  if (miniWindows.delete(tabId)) {
    changed = true;
    updateBadge();
    notifyHelperState({ active: miniWindows.size > 0 });
  }
  if (changed) persistSessionState();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' && miniWindows.has(tabId)) {
    // Re-apply Cinema Fill if the user navigated inside a mini-window
    const entry = miniWindows.get(tabId);
    sendCinemaMode(tabId, true, entry.frameId);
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
    notifyHelperState({ active: miniWindows.size > 0 });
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

        const videos = collect(document);
        let best = null;
        let bestScore = -1;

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
      const rank = (m.playing ? 1e7 : 0) + (!m.muted ? 1e6 : 0) + (m.area || 0);
      if (rank > bestRank) {
        bestRank = rank;
        bestFrame = { frameId: item.frameId, media: m };
      }
    }

    if (!bestFrame) return null;

    tabBestFrame.set(tab.id, {
      frameId: bestFrame.frameId,
      playing: bestFrame.media.playing,
      updatedAt: Date.now(),
    });
    persistSessionState();

    let tabHost = '';
    try {
      tabHost = new URL(tab.url).hostname.replace(/^www\./i, '').toLowerCase();
    } catch (_) {}

    const cleanTitle = (tab.title || tabHost || 'Видео').replace(/^\[MiniScreen\]\s*/i, '');
    const inMiniWindow = miniWindows.has(tab.id);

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
      media: {
        ...bestFrame.media,
        inMiniWindow,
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
    hydrateSessionState().then(() => {
      const entry = tabId ? miniWindows.get(tabId) : null;
      sendResponse({
        inMiniWindow: Boolean(entry),
        videoFrameId: entry ? entry.frameId : 0,
      });
    });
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

  if (message.type === 'RETURN_ALL_MINI_WINDOWS') {
    returnAllMiniWindows()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, message: (err && err.message) || String(err) }));
    return true;
  }

  if (message.type === 'FRAME_MEDIA_UPDATE') {
    const tabId = sender.tab && sender.tab.id;
    const frameId = typeof sender.frameId === 'number' ? sender.frameId : 0;
    const payload = message.payload || {};

    if (tabId && payload.hasVideo) {
      const prev = tabBestFrame.get(tabId);
      if (!prev || payload.playing || prev.frameId === frameId) {
        tabBestFrame.set(tabId, {
          frameId,
          playing: Boolean(payload.playing),
          updatedAt: Date.now(),
        });
        persistSessionState();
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
          (x.inMiniWindow ? 500 : 0) +
          (x.media.playing ? 200 : 0) +
          (x.audible ? 100 : 0);
        return rank(b) - rank(a);
      });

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
              title: (activeTab.title || '').replace(/^\[MiniScreen\]\s*/i, ''),
              url: activeTab.url || '',
              host: activeHost,
              injectable: isInjectableUrl(activeTab.url),
              inMiniWindow: miniWindows.has(activeTab.id),
            }
          : null,
        activeTabMedia: mediaTabs.find((m) => activeTab && m.tabId === activeTab.id) || null,
        activeMiniWindows,
        mediaTabs,
      });
    })();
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

  if (message.type === 'HELPER_SET_AUTOSTART') {
    helperRequest('/autostart', 'POST', { enabled: Boolean(message.enabled) }).then((res) =>
      sendResponse(res)
    );
    return true;
  }
});
