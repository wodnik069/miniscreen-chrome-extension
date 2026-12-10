'use strict';

const DEFAULT_SETTINGS = {
  autoPip: false,
  autoExitOnReturn: false,
  showHoverButton: true,
  buttonPosition: 'top-center',
  disabledSites: [],
  settingsVersion: 3,
};

const HELPER_URL = 'http://127.0.0.1:47891';

async function helperRequest(path, method = 'GET', bodyObj = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 700);
  try {
    const opts = {
      method,
      signal: controller.signal,
    };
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

function notifyHelperPinNow(forceRescan = false) {
  helperRequest('/pin-now', 'POST', { forceRescan: Boolean(forceRescan) }).catch(() => {});
}

function notifyHelperPipState(payload) {
  helperRequest('/pip-state', 'POST', payload || {}).catch(() => {});
}

// Guarantees NO stale or duplicate document.pictureInPictureElement remains in other tabs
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

// In-memory cache synced with chrome.storage.session so synchronous handlers
// (like chrome.commands & chrome.contextMenus) never await before executeScript.
let activePipTarget = null; // { tabId, frameId } | null
let globalSuppressAutoPipUntil = 0;
const tabBestFrame = new Map(); // tabId -> { frameId, playing, inPiP, updatedAt }

function hydrateSessionState() {
  if (!chrome.storage || !chrome.storage.session) return;
  chrome.storage.session.get(['activePipTarget', 'tabBestFrames'], (data) => {
    if (chrome.runtime.lastError || !data) return;
    if (data.activePipTarget) {
      activePipTarget = data.activePipTarget;
      updateBadge(true);
    }
    if (data.tabBestFrames && typeof data.tabBestFrames === 'object') {
      for (const [k, v] of Object.entries(data.tabBestFrames)) {
        const id = Number(k);
        if (Number.isFinite(id) && v && typeof v.frameId === 'number') {
          tabBestFrame.set(id, v);
        }
      }
    }
  });
}

function persistTabBestFrames() {
  if (!chrome.storage || !chrome.storage.session) return;
  const obj = {};
  for (const [k, v] of tabBestFrame.entries()) {
    obj[String(k)] = v;
  }
  chrome.storage.session.set({ tabBestFrames: obj }).catch(() => {});
}

function broadcastGlobalPipState(extraSuppressMs = 0) {
  if (extraSuppressMs > 0) {
    globalSuppressAutoPipUntil = Math.max(globalSuppressAutoPipUntil, Date.now() + extraSuppressMs);
  }
  const pipTabId = activePipTarget ? activePipTarget.tabId : null;
  chrome.tabs
    .query({ url: ['http://*/*', 'https://*/*'] })
    .then((tabs) => {
      for (const tab of tabs) {
        if (!tab.id) continue;
        chrome.tabs
          .sendMessage(
            tab.id,
            {
              type: 'GLOBAL_PIP_STATE',
              pipActive: Boolean(pipTabId),
              ownedByOtherTab: Boolean(pipTabId && tab.id !== pipTabId),
              suppressAutoPipUntil: globalSuppressAutoPipUntil,
            },
            { frameId: 0 }
          )
          .catch(() => {});
      }
    })
    .catch(() => {});
}

function savePipTarget(target) {
  const prev = activePipTarget;
  const switchedTabs = Boolean(prev && target && prev.tabId !== target.tabId);
  activePipTarget = target;
  updateBadge(Boolean(target));
  if (chrome.storage && chrome.storage.session) {
    chrome.storage.session.set({ activePipTarget: target || null }).catch(() => {});
  }

  broadcastGlobalPipState(switchedTabs ? 1200 : 0);

  // If PiP moved from Tab 1 to Tab 2, ensure Tab 1 restores its in-page video cleanly
  if (switchedTabs && prev && prev.tabId) {
    chrome.tabs
      .sendMessage(
        prev.tabId,
        { type: 'RESTORE_AFTER_PIP_HANDOFF' },
        typeof prev.frameId === 'number' ? { frameId: prev.frameId } : undefined
      )
      .catch(() => {});
  }
}

function updateBadge(isActive) {
  try {
    if (isActive) {
      chrome.action.setBadgeText({ text: 'PiP' });
      chrome.action.setBadgeBackgroundColor({ color: '#7c3aed' });
      if (chrome.action.setBadgeTextColor) {
        chrome.action.setBadgeTextColor({ color: '#ffffff' });
      }
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch (_) {
    // Ignore
  }
}

// Self-contained function injected into target page frames on user gesture.
// Calls content.js synchronous trigger if present, otherwise runs direct PiP fallback.
function injectedTogglePiP() {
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

  const score = (v) => {
    const r = v.getBoundingClientRect();
    return (
      (!v.paused && !v.ended ? 1e7 : 0) +
      (!v.muted && v.volume > 0 ? 5e6 : 0) +
      r.width * r.height
    );
  };
  videos.sort((a, b) => score(b) - score(a));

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

function isInjectableUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

// Trigger PiP synchronously inside a user gesture handler (commands / contextMenus)
function triggerPiPSynchronously(tabId, preferredFrameId) {
  if (!tabId) return;

  // Non-blocking: tell Windows helper to pause briefly if switching from another PiP tab
  if (activePipTarget && activePipTarget.tabId !== tabId) {
    notifyHelperPipState({ switching: true });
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
      func: injectedTogglePiP,
    })
    .then((results) => {
      const anySuccess = results && results.some((r) => r && r.result && r.result.ok);
      const anyHadVideo = results && results.some((r) => r && r.result && r.result.hadVideo);

      // If preferred frame had no video, retry across all frames
      if (!anyHadVideo && frameId !== null) {
        return chrome.scripting.executeScript({
          target: { tabId, allFrames: true },
          func: injectedTogglePiP,
        });
      }

      // If current tab has NO video at all, but another tab has an active PiP window, close ALL PiP cleanly
      if (!anySuccess && !anyHadVideo && activePipTarget && activePipTarget.tabId !== tabId) {
        notifyHelperPipState({ active: false });
        savePipTarget(null);
        exitPiPInAllTabs(null);
      }
    })
    .catch(() => {
      // Restricted chrome:// page; if another tab is in PiP, exit ALL PiP cleanly
      if (activePipTarget && activePipTarget.tabId !== tabId) {
        notifyHelperPipState({ active: false });
        savePipTarget(null);
        exitPiPInAllTabs(null);
      }
    });
}

// =========================================================================
// Installation & Context Menu
// =========================================================================

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'miniscreen-toggle-pip',
      title: 'Открыть видео в мини-окне (MiniScreen)',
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
  } catch (_) {
    // Ignore
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(DEFAULT_SETTINGS, (existing) => {
    const stored = existing || {};
    const merged = { ...DEFAULT_SETTINGS, ...stored };
    // Migrate previous installs so mini-window only opens manually on button click
    if (!stored.settingsVersion || stored.settingsVersion < 3) {
      merged.autoPip = false;
      merged.autoExitOnReturn = false;
      merged.settingsVersion = 3;
    }
    chrome.storage.local.set(merged);
  });
  setupContextMenu();
  injectIntoExistingTabs();
});

chrome.runtime.onStartup.addListener(() => {
  setupContextMenu();
  hydrateSessionState();
});

hydrateSessionState();

// =========================================================================
// Context Menu & Keyboard Shortcuts (Commands)
// =========================================================================

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'miniscreen-toggle-pip' || !tab || !tab.id) return;
  triggerPiPSynchronously(tab.id, info.frameId);
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'toggle-pip') {
    if (tab && tab.id) {
      triggerPiPSynchronously(tab.id, -1);
    } else {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs && tabs[0] && tabs[0].id) {
          triggerPiPSynchronously(tabs[0].id, -1);
        }
      });
    }
    return;
  }

  if (command === 'toggle-mute') {
    // Prefer muting the active PiP video (even while on another tab or app!)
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

    const targetTabId = tab && tab.id;
    if (targetTabId) {
      const known = tabBestFrame.get(targetTabId);
      chrome.tabs
        .sendMessage(
          targetTabId,
          { type: 'MEDIA_CONTROL', action: 'muteToggle' },
          known ? { frameId: known.frameId } : undefined
        )
        .catch(() => {});
    }
  }
});

// =========================================================================
// Tab Lifecycle & Frame Media Tracking
// =========================================================================

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabBestFrame.delete(tabId)) {
    persistTabBestFrames();
  }
  if (activePipTarget && activePipTarget.tabId === tabId) {
    savePipTarget(null);
    notifyHelperPipState({ active: false });
  } else if (activePipTarget && activePipTarget.tabId) {
    // Another tab was closed: prevent the PiP tab from auto-exiting if Chrome shifts focus to it
    chrome.tabs
      .sendMessage(
        activePipTarget.tabId,
        { type: 'OTHER_TAB_CLOSED' },
        typeof activePipTarget.frameId === 'number' ? { frameId: activePipTarget.frameId } : undefined
      )
      .catch(() => {});
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    if (tabBestFrame.delete(tabId)) {
      persistTabBestFrames();
    }
    if (activePipTarget && activePipTarget.tabId === tabId) {
      savePipTarget(null);
    }
  }
});

// Query all frames of a tab to find the best media element
async function inspectTabMedia(tab) {
  if (!tab || !tab.id || !isInjectableUrl(tab.url)) return null;

  try {
    // Query via executeScript across all frames so we get exact frameId for every frame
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
        (m.inPiP ? 1e9 : 0) +
        (m.playing ? 1e7 : 0) +
        (!m.muted ? 1e6 : 0) +
        (m.area || 0);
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
    persistTabBestFrames();

    if (bestFrame.media.inPiP) {
      savePipTarget({ tabId: tab.id, frameId: bestFrame.frameId });
    }

    let tabHost = '';
    try {
      tabHost = new URL(tab.url).hostname.replace(/^www\./i, '').toLowerCase();
    } catch (_) {}

    return {
      tabId: tab.id,
      windowId: tab.windowId,
      frameId: bestFrame.frameId,
      active: Boolean(tab.active),
      audible: Boolean(tab.audible),
      title: tab.title || tabHost || 'Видео',
      favIconUrl: tab.favIconUrl || '',
      url: tab.url,
      host: tabHost,
      media: bestFrame.media,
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

  if (message.type === 'GET_GLOBAL_PIP_STATE') {
    const tabId = sender.tab && sender.tab.id;
    const pipTabId = activePipTarget ? activePipTarget.tabId : null;
    sendResponse({
      pipActive: Boolean(pipTabId),
      ownedByOtherTab: Boolean(pipTabId && tabId && tabId !== pipTabId),
      suppressAutoPipUntil: globalSuppressAutoPipUntil,
    });
    return;
  }

  if (message.type === 'FRAME_MEDIA_UPDATE') {
    const tabId = sender.tab && sender.tab.id;
    const frameId = typeof sender.frameId === 'number' ? sender.frameId : 0;
    const payload = message.payload || {};

    if (tabId) {
      if (payload.hasVideo) {
        const prev = tabBestFrame.get(tabId);
        // Prefer PiP frame or playing frame over idle subframes
        if (!prev || payload.inPiP || payload.playing || prev.frameId === frameId) {
          tabBestFrame.set(tabId, {
            frameId,
            playing: Boolean(payload.playing),
            inPiP: Boolean(payload.inPiP),
            updatedAt: Date.now(),
          });
          persistTabBestFrames();
        }
      }

      if (payload.inPiP) {
        const isNewOwner =
          !activePipTarget || activePipTarget.tabId !== tabId || activePipTarget.frameId !== frameId;
        savePipTarget({ tabId, frameId });
        if (isNewOwner) {
          // Ensure NO other tab remains stuck with a duplicate PiP state
          exitPiPInAllTabs(tabId);
        }
        notifyHelperPipState({ active: true });
      } else if (
        activePipTarget &&
        activePipTarget.tabId === tabId &&
        activePipTarget.frameId === frameId
      ) {
        savePipTarget(null);
        notifyHelperPipState({ active: false });
      }
    }
    sendResponse({ ok: true });
    return;
  }

  if (message.type === 'GET_POPUP_STATE') {
    (async () => {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const allTabs = await chrome.tabs.query({});
      const candidates = allTabs.filter(isLikelyMediaTab);

      // Ensure active tab is inspected even if non-standard site
      if (activeTab && isInjectableUrl(activeTab.url) && !candidates.some((t) => t.id === activeTab.id)) {
        candidates.unshift(activeTab);
      }

      const inspected = await Promise.all(candidates.map((t) => inspectTabMedia(t)));
      const mediaTabs = inspected.filter(Boolean);

      // Sort: active PiP first, then current active tab, then playing, then audible
      mediaTabs.sort((a, b) => {
        const rank = (x) =>
          (x.media.inPiP ? 1000 : 0) +
          (x.tabId === (activeTab && activeTab.id) ? 500 : 0) +
          (x.media.playing ? 200 : 0) +
          (x.audible ? 100 : 0);
        return rank(b) - rank(a);
      });

      const pipEntry = mediaTabs.find((m) => m.media.inPiP) || null;
      if (!pipEntry && activePipTarget) {
        savePipTarget(null);
      }

      let activeHost = '';
      try {
        if (activeTab && isInjectableUrl(activeTab.url)) {
          activeHost = new URL(activeTab.url).hostname.replace(/^www\./i, '').toLowerCase();
        }
      } catch (_) {}

      sendResponse({
        activeTab: activeTab
          ? {
              tabId: activeTab.id,
              title: activeTab.title || '',
              url: activeTab.url || '',
              host: activeHost,
              injectable: isInjectableUrl(activeTab.url),
            }
          : null,
        activeTabMedia: mediaTabs.find((m) => activeTab && m.tabId === activeTab.id) || null,
        activePip: pipEntry,
        mediaTabs,
      });
    })();
    return true;
  }

  if (message.type === 'EXIT_ALL_PIP') {
    (async () => {
      notifyHelperPipState({ active: false });
      savePipTarget(null);
      await exitPiPInAllTabs(null);
      sendResponse({ ok: true });
    })();
    return true;
  }

  if (message.type === 'EXIT_OTHER_TABS_PIP') {
    const keepTabId = typeof message.keepTabId === 'number' ? message.keepTabId : null;
    (async () => {
      notifyHelperPipState({ switching: true });
      await exitPiPInAllTabs(keepTabId);
      sendResponse({ ok: true });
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
        // Fallback if content script wasn't attached yet: inject content.js then retry
        try {
          await chrome.scripting.executeScript({
            target: typeof frameId === 'number' ? { tabId, frameIds: [frameId] } : { tabId, allFrames: true },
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
    helperRequest('/pin-now', 'POST', { forceRescan: Boolean(message.forceRescan) }).then((res) =>
      sendResponse(res)
    );
    return true;
  }

  if (message.type === 'HELPER_SET_AUTOSTART') {
    helperRequest('/autostart', 'POST', { enabled: Boolean(message.enabled) }).then((res) =>
      sendResponse(res)
    );
    return true;
  }

  if (message.type === 'FOCUS_TAB_AND_PROMPT') {
    const { tabId, windowId, frameId } = message;
    (async () => {
      try {
        // Suppress Auto-PiP on currently active tab BEFORE switching so leaving Tab 1 doesn't hijack Tab 2!
        broadcastGlobalPipState(3500);
        const [curTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (curTab && curTab.id && curTab.id !== tabId) {
          await chrome.tabs
            .sendMessage(
              curTab.id,
              { type: 'SUPPRESS_AUTOPIP', durationMs: 3500 },
              { frameId: 0 }
            )
            .catch(() => {});
        }

        if (windowId) {
          await chrome.windows.update(windowId, { focused: true });
        }
        await chrome.tabs.update(tabId, { active: true });
        // Show 1-click PiP prompt directly over the video on the chosen tab
        chrome.tabs
          .sendMessage(
            tabId,
            { type: 'MEDIA_CONTROL', action: 'showGesturePrompt' },
            typeof frameId === 'number' ? { frameId } : undefined
          )
          .catch(() => {});
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, message: err.message });
      }
    })();
    return true;
  }
});
