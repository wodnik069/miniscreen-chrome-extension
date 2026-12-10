(() => {
  'use strict';

  if (window.__miniScreenContentLoaded) return;
  window.__miniScreenContentLoaded = true;

  const DEFAULT_SETTINGS = {
    windowMode: 'multi', // 'multi' (несколько безрамочных мини-окон) | 'pip' (1 окно Chrome PiP)
    showHoverButton: true,
    buttonPosition: 'top-center', // 'top-center' | 'top-right' | 'bottom-right'
    disabledSites: [],
  };

  const MINI_TAG_RE = /^\[MiniScreen(?:\s+#\d+)?\]\s*/i;
  const CINEMA_STYLE_ID = 'miniscreen-cinema-style';

  let settings = { ...DEFAULT_SETTINGS };
  let siteDisabled = false;
  let dismissedForSession = false;

  // Multi-window Cinema Fill & borderless mini-window state
  let inMiniWindow = false;
  let miniVideoFrameId = 0;
  let currentMiniTag = '[MiniScreen]';
  let activePlayerEl = null;
  let titleObserver = null;
  let metricsDebounceTimer = null;

  // Native PiP state
  const trackedVideos = new WeakSet();
  const pendingRestoreVideos = new Set();
  const videoLastPlayingAt = new WeakMap();
  const videoNeedsResumeOnReturn = new WeakMap();
  let activePipVideo = null;
  let lastManualPipRequestAt = 0;

  // Floating hover button, mini-window HUD & gesture prompt state
  let overlayHost = null;
  let overlayShadow = null;
  let hoverPill = null;
  let hoverLabel = null;
  let hoverIconEnter = null;
  let hoverIconExit = null;
  let miniTopZone = null;
  let miniBar = null;
  let resizeGrip = null;
  let gestureOverlay = null;
  let hoveredVideo = null;
  let isPointerOverPill = false;
  let isPointerOverHud = false;
  let hidePillTimer = null;
  let hideHudTimer = null;
  let gestureDismissTimer = null;
  let lastPointerMoveAt = 0;
  let lastPointer = { x: -1, y: -1 };
  let lastReportedSignature = '';

  const hostname = (() => {
    try {
      return (location.hostname || '').replace(/^www\./i, '').toLowerCase();
    } catch (_) {
      return '';
    }
  })();

  function isSiteEnabled() {
    if (!hostname) return true;
    const list = Array.isArray(settings.disabledSites) ? settings.disabledSites : [];
    return !list.includes(hostname);
  }

  function applySettings() {
    siteDisabled = !isSiteEnabled();
    if ((!settings.showHoverButton || siteDisabled) && !inMiniWindow) {
      hideHoverButton(true);
    }
    updateHoverButtonLabel();
  }

  function loadSettings() {
    try {
      chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
        if (chrome.runtime.lastError) return;
        settings = { ...DEFAULT_SETTINGS, ...(stored || {}) };
        applySettings();
      });
    } catch (_) {
      applySettings();
    }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      for (const [key, { newValue }] of Object.entries(changes)) {
        if (key in DEFAULT_SETTINGS) settings[key] = newValue;
      }
      applySettings();
      if (
        (inMiniWindow || hoveredVideo) &&
        (inMiniWindow || (settings.showHoverButton && !siteDisabled && !dismissedForSession))
      ) {
        positionHoverButton(hoveredVideo);
      }
    });
  } catch (_) {}

  // =========================================================================
  // Video Discovery & Surface Restoration (for Native PiP mode)
  // =========================================================================

  function collectVideos(root = document, out = []) {
    if (!root) return out;
    try {
      const vids = root.querySelectorAll('video');
      for (const v of vids) out.push(v);

      const elements = root.querySelectorAll('*');
      for (const el of elements) {
        if (el.shadowRoot && el.id !== 'miniscreen-pip-host') {
          collectVideos(el.shadowRoot, out);
        }
      }
    } catch (_) {}
    return out;
  }

  function restoreVideoSurface(video, opts = {}) {
    if (!video || !video.isConnected) return;
    if (document.pictureInPictureElement === video) return;

    const tryResume = Boolean(opts.tryResume);
    try {
      const prevTransform = video.style.transform;
      video.style.transform = 'translateZ(0.001px)';
      void video.offsetHeight;
      video.style.transform = prevTransform;
    } catch (_) {}

    try {
      window.dispatchEvent(new Event('resize'));
    } catch (_) {}

    const isLive = detectLiveStream(video);
    const lastPlayAt = videoLastPlayingAt.get(video) || 0;
    const shouldResume = Boolean(videoNeedsResumeOnReturn.get(video)) || Date.now() - lastPlayAt < 15000;

    if (video.paused && !video.ended && video.readyState >= 2) {
      if (tryResume && shouldResume) {
        videoNeedsResumeOnReturn.delete(video);
        video.play().catch(() => {});
      } else if (!isLive && Number.isFinite(video.currentTime)) {
        try {
          const t = video.currentTime;
          video.currentTime = t;
        } catch (_) {}
      }
    } else if (!video.paused) {
      videoNeedsResumeOnReturn.delete(video);
    }
  }

  function scheduleRestoreForVideo(video, tryResume = false) {
    if (!video || !video.isConnected) return;
    if (document.visibilityState === 'visible') {
      pendingRestoreVideos.delete(video);
      restoreVideoSurface(video, { tryResume });
      setTimeout(() => {
        if (document.visibilityState === 'visible' && document.pictureInPictureElement !== video) {
          restoreVideoSurface(video, { tryResume: false });
        }
      }, 160);
    } else {
      pendingRestoreVideos.add(video);
    }
  }

  function unlockVideo(video) {
    if (!video) return;
    try {
      if (video.disablePictureInPicture) video.disablePictureInPicture = false;
      if (video.hasAttribute('disablepictureinpicture')) {
        video.removeAttribute('disablepictureinpicture');
      }
    } catch (_) {}

    if (!video.paused && !video.ended) {
      videoLastPlayingAt.set(video, Date.now());
    }

    if (trackedVideos.has(video)) return;
    trackedVideos.add(video);

    video.addEventListener('enterpictureinpicture', () => {
      // Never allow Chrome's automatic hidden-tab Auto-PiP!
      if (document.visibilityState === 'hidden' && Date.now() - lastManualPipRequestAt > 3000) {
        document.exitPictureInPicture().catch(() => {});
        return;
      }
      activePipVideo = video;
      pendingRestoreVideos.delete(video);
      if (!video.paused && !video.ended) {
        videoLastPlayingAt.set(video, Date.now());
        videoNeedsResumeOnReturn.set(video, true);
      }
      dismissGesturePrompt();
      updateHoverButtonLabel();
      reportStateToBackground(true);
    });

    video.addEventListener('leavepictureinpicture', () => {
      if (activePipVideo === video) activePipVideo = null;
      updateHoverButtonLabel();
      reportStateToBackground(true);
      scheduleRestoreForVideo(video, true);
    });

    const markPlaying = () => {
      if (!video.paused && !video.ended) {
        videoLastPlayingAt.set(video, Date.now());
      }
    };
    const onMediaChange = () => {
      markPlaying();
      reportStateToBackground(false);
    };
    video.addEventListener('play', onMediaChange);
    video.addEventListener('playing', onMediaChange);
    video.addEventListener('timeupdate', markPlaying);
    video.addEventListener('pause', () => reportStateToBackground(false));
    video.addEventListener('ended', () => reportStateToBackground(false));
    video.addEventListener('volumechange', () => reportStateToBackground(false));
    video.addEventListener('loadedmetadata', () => reportStateToBackground(false));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (pendingRestoreVideos.size > 0) {
      const list = Array.from(pendingRestoreVideos);
      pendingRestoreVideos.clear();
      for (const v of list) scheduleRestoreForVideo(v, true);
    }
  });

  function isVideoVisible(video, minW = 80, minH = 50) {
    if (!video || !video.isConnected) return false;
    const rect = video.getBoundingClientRect();
    if (rect.width < minW || rect.height < minH) return false;
    const style = window.getComputedStyle(video);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      return false;
    }
    return true;
  }

  function scoreVideo(video) {
    if (!video || !video.isConnected) return -1;
    if (video === document.pictureInPictureElement) return 100_000_000;
    const rect = video.getBoundingClientRect();
    if (rect.width < 60 || rect.height < 40) return -1;
    if (video.readyState === 0 && !video.currentSrc && !video.srcObject) return -1;

    let score = rect.width * rect.height;
    if (!video.paused && !video.ended) score += 10_000_000;
    if (!video.muted && video.volume > 0) score += 5_000_000;
    if (video.videoWidth > 0 && video.videoHeight > 0) score += 1_000_000;

    const inViewport =
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth;
    if (inViewport) score += 300_000;

    return score;
  }

  function findBestVideo() {
    const videos = collectVideos(document);
    let best = null;
    let bestScore = -1;
    for (const v of videos) {
      unlockVideo(v);
      const s = scoreVideo(v);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  }

  function detectLiveStream(video) {
    if (!video) return false;
    if (video.duration === Infinity || Number.isNaN(video.duration)) return true;
    if (hostname.endsWith('twitch.tv') || hostname.endsWith('kick.com')) {
      const path = location.pathname || '';
      if (!path.includes('/videos/') && !path.includes('/video/') && !path.includes('/clip/')) {
        return true;
      }
    }
    return false;
  }

  function getBestVideoSummary() {
    const pipEl = document.pictureInPictureElement;
    const video = pipEl || findBestVideo();
    if (!video) {
      return { hasVideo: false, inPiP: false, inMiniWindow, host: hostname };
    }

    const rect = video.getBoundingClientRect();
    return {
      hasVideo: true,
      inPiP: document.pictureInPictureElement === video,
      inMiniWindow,
      playing: !video.paused && !video.ended,
      muted: Boolean(video.muted || video.volume === 0),
      volume: Number.isFinite(video.volume) ? Math.round(video.volume * 100) : 100,
      playbackRate: Number.isFinite(video.playbackRate) ? video.playbackRate : 1,
      isLive: detectLiveStream(video),
      currentTime: Number.isFinite(video.currentTime) ? Math.floor(video.currentTime) : 0,
      duration: Number.isFinite(video.duration) ? Math.floor(video.duration) : 0,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      area: Math.round(rect.width * rect.height),
      title: (document.title || hostname).replace(MINI_TAG_RE, ''),
      host: hostname,
      isTopFrame: window === window.top,
    };
  }

  function reportStateToBackground(force = false) {
    try {
      const summary = getBestVideoSummary();
      const signature = `${summary.hasVideo}|${summary.inPiP}|${summary.playing}|${summary.muted}`;
      if (!force && signature === lastReportedSignature) return;
      lastReportedSignature = signature;
      chrome.runtime.sendMessage({ type: 'FRAME_MEDIA_UPDATE', payload: summary }).catch(() => {});
    } catch (_) {}
  }

  // Synchronous native borderless PiP toggle (preserves transient user activation!)
  function toggleNativePiP(targetVideo) {
    if (!document.pictureInPictureEnabled) {
      return Promise.resolve({
        ok: false,
        reason: 'unsupported',
        message: 'Picture-in-Picture отключён в браузере',
        hadVideo: Boolean(targetVideo),
      });
    }

    const currentPip = document.pictureInPictureElement;
    if (currentPip && (!targetVideo || targetVideo === currentPip)) {
      return document
        .exitPictureInPicture()
        .then(() => {
          scheduleRestoreForVideo(currentPip, true);
          chrome.runtime.sendMessage({ type: 'EXIT_ALL_PIP' }).catch(() => {});
          return { ok: true, action: 'exited', hadVideo: true };
        })
        .catch((err) => ({
          ok: false,
          reason: err.name || 'Error',
          message: err.message,
          hadVideo: true,
        }));
    }

    const video = targetVideo || findBestVideo();
    if (!video) {
      return Promise.resolve({
        ok: false,
        reason: 'no-video',
        message: 'Видео на странице не найдено',
        hadVideo: false,
      });
    }

    unlockVideo(video);
    lastManualPipRequestAt = Date.now();

    let promise;
    try {
      promise = video.requestPictureInPicture();
    } catch (err) {
      if (err && err.name === 'NotAllowedError') showGesturePrompt(video);
      return Promise.resolve({
        ok: false,
        reason: (err && err.name) || 'Error',
        message: (err && err.message) || String(err),
        promptShown: err && err.name === 'NotAllowedError',
        hadVideo: true,
      });
    }

    return promise
      .then(() => ({ ok: true, action: 'entered', hadVideo: true }))
      .catch((err) => {
        if (err && err.name === 'NotAllowedError') showGesturePrompt(video);
        return {
          ok: false,
          reason: (err && err.name) || 'Error',
          message: (err && err.message) || String(err),
          promptShown: err && err.name === 'NotAllowedError',
          hadVideo: true,
        };
      });
  }

  window.__miniScreenTriggerFromGesture = function () {
    return toggleNativePiP(null);
  };

  window.__miniScreenForceRestoreAfterExit = function (vid) {
    const target = vid || activePipVideo || findBestVideo();
    if (target) scheduleRestoreForVideo(target, true);
    updateHoverButtonLabel();
    reportStateToBackground(true);
  };

  // =========================================================================
  // Cinema Fill Mode (Multi-Window Mode)
  // =========================================================================

  function findPlayerContainer(video) {
    if (!video || !video.isConnected) return null;
    const known = video.closest(
      '#movie_player, [data-a-target="video-player"], .video-player__container, #video-player, [data-testid="video-player"], .video-js, .html5-video-player, .plyr, .jwplayer'
    );
    if (known) return known;

    const vRect = video.getBoundingClientRect();
    if (vRect.width < 60 || vRect.height < 40) return video;

    let best = video;
    let cur = video.parentElement;
    let depth = 0;
    while (cur && cur !== document.body && cur !== document.documentElement && depth < 6) {
      const r = cur.getBoundingClientRect();
      if (
        r.width >= vRect.width * 0.92 &&
        r.width <= vRect.width * 1.15 &&
        r.height >= vRect.height * 0.92 &&
        r.height <= vRect.height * 1.25
      ) {
        best = cur;
        cur = cur.parentElement;
        depth++;
      } else {
        break;
      }
    }
    return best;
  }

  function findLargestIframe() {
    const frames = Array.from(document.querySelectorAll('iframe'));
    let best = null;
    let bestArea = 0;
    for (const f of frames) {
      const r = f.getBoundingClientRect();
      if (r.width >= 200 && r.height >= 120) {
        const area = r.width * r.height;
        if (area > bestArea) {
          bestArea = area;
          best = f;
        }
      }
    }
    return best;
  }

  function clearCinemaTags() {
    for (const el of document.querySelectorAll('[data-miniscreen-player]')) {
      el.removeAttribute('data-miniscreen-player');
    }
    for (const el of document.querySelectorAll('[data-miniscreen-ancestor]')) {
      el.removeAttribute('data-miniscreen-ancestor');
    }
    activePlayerEl = null;
  }

  function ensureCinemaStyle() {
    if (document.getElementById(CINEMA_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = CINEMA_STYLE_ID;
    style.textContent = `
      html.miniscreen-mini,
      html.miniscreen-mini body {
        overflow: hidden !important;
        background: #000 !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
      }
      html.miniscreen-mini body *:not([data-miniscreen-ancestor]):not([data-miniscreen-player]):not([data-miniscreen-player] *):not(#miniscreen-pip-host) {
        visibility: hidden !important;
        pointer-events: none !important;
      }
      html.miniscreen-mini [data-miniscreen-ancestor] {
        position: static !important;
        transform: none !important;
        filter: none !important;
        perspective: none !important;
        contain: none !important;
        overflow: visible !important;
        z-index: auto !important;
      }
      html.miniscreen-mini [data-miniscreen-player] {
        position: fixed !important;
        inset: 0 !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
        min-width: 0 !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        z-index: 2147483640 !important;
        background: #000 !important;
        visibility: visible !important;
        pointer-events: auto !important;
      }
      html.miniscreen-mini [data-miniscreen-player] video {
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        object-fit: contain !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function applyMiniTitle() {
    if (!inMiniWindow || window !== window.top) return;
    const prefix = `${currentMiniTag || '[MiniScreen]'} `;
    if (!document.title.startsWith(prefix)) {
      const clean = (document.title || hostname || 'Видео').replace(MINI_TAG_RE, '');
      document.title = prefix + clean;
    }
  }

  function removeMiniTitle() {
    if (window !== window.top) return;
    if (titleObserver) {
      titleObserver.disconnect();
      titleObserver = null;
    }
    if (MINI_TAG_RE.test(document.title)) {
      document.title = document.title.replace(MINI_TAG_RE, '');
    }
  }

  function watchMiniTitle() {
    if (window !== window.top) return;
    applyMiniTitle();
    if (titleObserver) titleObserver.disconnect();
    const titleEl = document.querySelector('title');
    if (titleEl) {
      titleObserver = new MutationObserver(() => {
        if (inMiniWindow) applyMiniTitle();
      });
      titleObserver.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
  }

  function reportMiniWindowMetrics() {
    if (!inMiniWindow || window !== window.top) return;
    const dpr = window.devicePixelRatio || 1;
    const innerW = Math.round(window.innerWidth * dpr);
    const innerH = Math.round(window.innerHeight * dpr);
    if (innerW < 100 || innerH < 60) return;
    try {
      chrome.runtime
        .sendMessage({
          type: 'REPORT_WINDOW_METRICS',
          tag: currentMiniTag,
          innerW,
          innerH,
        })
        .catch(() => {});
    } catch (_) {}
  }

  function scheduleReportMetrics() {
    clearTimeout(metricsDebounceTimer);
    metricsDebounceTimer = setTimeout(() => {
      reportMiniWindowMetrics();
    }, 55);
  }

  function tagPlayerForCinema() {
    clearCinemaTags();
    let target = null;
    const video = findBestVideo();
    if (video && miniVideoFrameId === 0) target = findPlayerContainer(video);
    if (!target) target = findLargestIframe() || (video ? findPlayerContainer(video) : null);
    if (!target) return false;

    activePlayerEl = target;
    target.setAttribute('data-miniscreen-player', '1');
    let p = target.parentElement;
    while (p && p !== document.documentElement) {
      p.setAttribute('data-miniscreen-ancestor', '1');
      p = p.parentElement;
    }
    return true;
  }

  function enterMiniWindowMode(videoFrameId = 0, miniTag = '[MiniScreen]') {
    if (window !== window.top) return;
    inMiniWindow = true;
    miniVideoFrameId = typeof videoFrameId === 'number' ? videoFrameId : 0;
    currentMiniTag = miniTag || '[MiniScreen]';

    ensureCinemaStyle();
    tagPlayerForCinema();
    document.documentElement.classList.add('miniscreen-mini');
    watchMiniTitle();
    ensureOverlayUI();
    hideHoverButton(true);
    setMiniHudEnabled(true);
    showMiniHud();

    reportMiniWindowMetrics();
    const triggerResize = () => {
      try {
        window.dispatchEvent(new Event('resize'));
      } catch (_) {}
    };
    triggerResize();
    setTimeout(() => {
      triggerResize();
      reportMiniWindowMetrics();
    }, 120);
    setTimeout(() => {
      reportMiniWindowMetrics();
    }, 340);
    setTimeout(() => {
      if (inMiniWindow && (!activePlayerEl || !activePlayerEl.isConnected)) {
        tagPlayerForCinema();
        triggerResize();
      }
      reportMiniWindowMetrics();
    }, 680);
  }

  function exitMiniWindowMode() {
    if (window !== window.top) return;
    inMiniWindow = false;
    clearTimeout(metricsDebounceTimer);
    document.documentElement.classList.remove('miniscreen-mini');
    clearCinemaTags();
    const style = document.getElementById(CINEMA_STYLE_ID);
    if (style) style.remove();
    removeMiniTitle();
    setMiniHudEnabled(false);
    hideHoverButton(true);
    updateHoverButtonLabel();

    const triggerResize = () => {
      try {
        window.dispatchEvent(new Event('resize'));
      } catch (_) {}
    };
    triggerResize();
    setTimeout(triggerResize, 120);
  }

  function requestToggleMultiWindow() {
    const screenHint = {
      availLeft: typeof window.screen.availLeft === 'number' ? window.screen.availLeft : 0,
      availTop: typeof window.screen.availTop === 'number' ? window.screen.availTop : 0,
      availWidth: window.screen.availWidth || window.screen.width || 1920,
      availHeight: window.screen.availHeight || window.screen.height || 1040,
    };
    chrome.runtime
      .sendMessage({
        type: inMiniWindow ? 'RETURN_MINI_WINDOW' : 'TOGGLE_MINI_WINDOW',
        screenHint,
      })
      .catch(() => {});
  }

  // =========================================================================
  // Shadow DOM Floating Hover Button & Gesture Fallback Banner
  // =========================================================================

  function ensureOverlayUI() {
    if (overlayHost && overlayHost.isConnected) return;

    overlayHost = document.createElement('div');
    overlayHost.id = 'miniscreen-pip-host';
    overlayHost.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:2147483647;margin:0;padding:0;border:0;background:transparent;';

    overlayShadow = overlayHost.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; }
      .ms-pill {
        position: fixed;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 34px;
        padding: 0 12px 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(15, 17, 28, 0.86);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12.5px;
        font-weight: 600;
        letter-spacing: 0.01em;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(145, 70, 255, 0.22);
        cursor: pointer;
        user-select: none;
        pointer-events: auto;
        opacity: 0;
        transform: translateY(-4px) scale(0.96);
        transition: opacity 160ms ease, transform 160ms ease, background 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
        visibility: hidden;
      }
      .ms-pill.visible {
        opacity: 1;
        transform: translateY(0) scale(1);
        visibility: visible;
      }
      .ms-pill:hover {
        background: rgba(24, 27, 46, 0.96);
        border-color: rgba(167, 139, 250, 0.65);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55), 0 0 16px rgba(139, 92, 246, 0.35);
      }
      .ms-pill:active { transform: scale(0.97); }
      .ms-pill.active-mini {
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.92), rgba(14, 165, 233, 0.92));
        border-color: rgba(255, 255, 255, 0.35);
      }
      .ms-icon { width: 16px; height: 16px; display: block; flex-shrink: 0; }
      .ms-dismiss {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        margin-left: 2px;
        margin-right: -4px;
        border-radius: 50%;
        border: none;
        background: transparent;
        color: rgba(255, 255, 255, 0.55);
        font-size: 14px;
        line-height: 1;
        cursor: pointer;
        padding: 0;
      }
      .ms-dismiss:hover { background: rgba(255, 255, 255, 0.16); color: #ffffff; }
      .ms-gesture {
        position: fixed;
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 12px 18px;
        border-radius: 14px;
        border: 1px solid rgba(167, 139, 250, 0.7);
        background: linear-gradient(135deg, rgba(17, 20, 36, 0.96), rgba(34, 24, 62, 0.96));
        backdrop-filter: blur(14px);
        color: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13.5px;
        font-weight: 600;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.6), 0 0 24px rgba(139, 92, 246, 0.45);
        cursor: pointer;
        pointer-events: auto;
        user-select: none;
        z-index: 2147483647;
      }
      .ms-gesture:hover { border-color: #38bdf8; }

      /* Borderless Multi-Mini-Window HUD (only active inside mini-windows) */
      .ms-top-zone {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 22px;
        background: transparent;
        pointer-events: auto;
        display: none;
      }
      .ms-top-zone.enabled { display: block; }

      .ms-minibar {
        position: fixed;
        top: 7px;
        left: 50%;
        display: none;
        align-items: center;
        gap: 3px;
        height: 28px;
        padding: 0 5px 0 9px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(14, 16, 28, 0.84);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(139, 92, 246, 0.26);
        pointer-events: auto;
        user-select: none;
        opacity: 0;
        transform: translateX(-50%) translateY(-6px) scale(0.96);
        transition: opacity 150ms ease, transform 150ms ease;
        visibility: hidden;
      }
      .ms-minibar.enabled { display: inline-flex; }
      .ms-minibar.visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0) scale(1);
        visibility: visible;
      }
      .ms-drag-handle {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 22px;
        padding: 0 6px 0 2px;
        color: rgba(248, 250, 252, 0.92);
        cursor: grab;
        white-space: nowrap;
      }
      .ms-drag-handle:active { cursor: grabbing; }
      .ms-bar-sep {
        width: 1px;
        height: 14px;
        background: rgba(255, 255, 255, 0.16);
        margin: 0 2px;
      }
      .ms-bar-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        border: none;
        background: transparent;
        color: rgba(248, 250, 252, 0.82);
        cursor: pointer;
        padding: 0;
        transition: background 120ms ease, color 120ms ease;
      }
      .ms-bar-btn:hover {
        background: rgba(139, 92, 246, 0.35);
        color: #ffffff;
      }
      .ms-bar-btn.ms-close-btn:hover {
        background: rgba(244, 63, 94, 0.72);
        color: #ffffff;
      }

      .ms-resize-grip {
        position: fixed;
        right: 0;
        bottom: 0;
        width: 16px;
        height: 16px;
        border-radius: 6px 0 0 0;
        display: none;
        align-items: flex-end;
        justify-content: flex-end;
        padding: 2px;
        cursor: nwse-resize;
        pointer-events: auto;
        user-select: none;
        opacity: 0;
        transition: opacity 150ms ease, background 150ms ease;
      }
      .ms-resize-grip.enabled { display: flex; }
      .ms-resize-grip.visible { opacity: 0.72; }
      .ms-resize-grip:hover {
        opacity: 1 !important;
        background: rgba(139, 92, 246, 0.38);
      }
    `;

    hoverPill = document.createElement('div');
    hoverPill.className = 'ms-pill';
    hoverPill.setAttribute('role', 'button');
    hoverPill.setAttribute('tabindex', '0');
    hoverPill.setAttribute('title', 'Открыть видео в мини-окне (Alt+P)');

    hoverIconEnter = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    hoverIconEnter.setAttribute('viewBox', '0 0 24 24');
    hoverIconEnter.setAttribute('fill', 'none');
    hoverIconEnter.setAttribute('stroke', 'currentColor');
    hoverIconEnter.setAttribute('stroke-width', '2');
    hoverIconEnter.setAttribute('stroke-linecap', 'round');
    hoverIconEnter.setAttribute('stroke-linejoin', 'round');
    hoverIconEnter.setAttribute('class', 'ms-icon');
    hoverIconEnter.innerHTML = `
      <rect x="2" y="4" width="20" height="15" rx="2.5"></rect>
      <rect x="12" y="10.5" width="8" height="6" rx="1.4" fill="currentColor" stroke="none"></rect>
    `;

    hoverIconExit = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    hoverIconExit.setAttribute('viewBox', '0 0 24 24');
    hoverIconExit.setAttribute('fill', 'none');
    hoverIconExit.setAttribute('stroke', 'currentColor');
    hoverIconExit.setAttribute('stroke-width', '2');
    hoverIconExit.setAttribute('stroke-linecap', 'round');
    hoverIconExit.setAttribute('stroke-linejoin', 'round');
    hoverIconExit.setAttribute('class', 'ms-icon');
    hoverIconExit.style.display = 'none';
    hoverIconExit.innerHTML = `
      <rect x="2" y="4" width="20" height="15" rx="2.5"></rect>
      <path d="M15 14l-4-4m0 0h3.5M11 10v3.5"></path>
    `;

    hoverLabel = document.createElement('span');
    hoverLabel.textContent = 'Мини-окно';

    const dismissBtn = document.createElement('button');
    dismissBtn.className = 'ms-dismiss';
    dismissBtn.type = 'button';
    dismissBtn.textContent = '×';
    dismissBtn.setAttribute('title', 'Скрыть кнопку до обновления страницы');

    hoverPill.appendChild(hoverIconEnter);
    hoverPill.appendChild(hoverIconExit);
    hoverPill.appendChild(hoverLabel);
    hoverPill.appendChild(dismissBtn);

    // Borderless mini-window HUD elements (active only inside [MiniScreen #N] windows)
    miniTopZone = document.createElement('div');
    miniTopZone.className = 'ms-top-zone';

    miniBar = document.createElement('div');
    miniBar.className = 'ms-minibar';

    const dragHandle = document.createElement('div');
    dragHandle.className = 'ms-drag-handle';
    dragHandle.setAttribute('title', 'Зажми, чтобы перетащить мини-окно');
    dragHandle.innerHTML = `
      <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" opacity="0.75">
        <circle cx="5" cy="4" r="1.4"></circle><circle cx="11" cy="4" r="1.4"></circle>
        <circle cx="5" cy="8" r="1.4"></circle><circle cx="11" cy="8" r="1.4"></circle>
        <circle cx="5" cy="12" r="1.4"></circle><circle cx="11" cy="12" r="1.4"></circle>
      </svg>
      <span>Перетащить</span>
    `;

    const sep = document.createElement('span');
    sep.className = 'ms-bar-sep';

    const returnBtn = document.createElement('button');
    returnBtn.type = 'button';
    returnBtn.className = 'ms-bar-btn ms-return-btn';
    returnBtn.setAttribute('title', 'Вернуть во вкладку без перезагрузки');
    returnBtn.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 14 4 9 9 4"></polyline>
        <path d="M20 20v-7a4 4 0 0 0-4-4H4"></path>
      </svg>
    `;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ms-bar-btn ms-close-btn';
    closeBtn.setAttribute('title', 'Закрыть мини-окно');
    closeBtn.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18"></line>
        <line x1="6" y1="6" x2="18" y2="18"></line>
      </svg>
    `;

    miniBar.appendChild(dragHandle);
    miniBar.appendChild(sep);
    miniBar.appendChild(returnBtn);
    miniBar.appendChild(closeBtn);

    resizeGrip = document.createElement('div');
    resizeGrip.className = 'ms-resize-grip';
    resizeGrip.setAttribute('title', 'Потяни, чтобы изменить размер мини-окна');
    resizeGrip.innerHTML = `
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="1.6" stroke-linecap="round">
        <line x1="4" y1="11" x2="11" y2="4"></line>
        <line x1="8" y1="11" x2="11" y2="8"></line>
      </svg>
    `;

    overlayShadow.appendChild(style);
    overlayShadow.appendChild(hoverPill);
    overlayShadow.appendChild(miniTopZone);
    overlayShadow.appendChild(miniBar);
    overlayShadow.appendChild(resizeGrip);
    (document.documentElement || document.body).appendChild(overlayHost);

    // Wire borderless mini-window HUD events
    miniTopZone.addEventListener('mouseenter', () => showMiniHud());
    miniTopZone.addEventListener('mousemove', () => showMiniHud());

    miniBar.addEventListener('mouseenter', () => {
      isPointerOverHud = true;
      clearTimeout(hideHudTimer);
      showMiniHud();
    });
    miniBar.addEventListener('mouseleave', () => {
      isPointerOverHud = false;
      scheduleHideHud();
    });

    dragHandle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime.sendMessage({ type: 'DRAG_MINI_WINDOW', tag: currentMiniTag }).catch(() => {});
    });

    returnBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    returnBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime.sendMessage({ type: 'RETURN_MINI_WINDOW' }).catch(() => {});
    });

    closeBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime.sendMessage({ type: 'CLOSE_MINI_WINDOW' }).catch(() => {});
    });

    resizeGrip.addEventListener('mouseenter', () => {
      isPointerOverHud = true;
      clearTimeout(hideHudTimer);
      showMiniHud();
    });
    resizeGrip.addEventListener('mouseleave', () => {
      isPointerOverHud = false;
      scheduleHideHud();
    });
    resizeGrip.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      chrome.runtime
        .sendMessage({ type: 'RESIZE_MINI_WINDOW', tag: currentMiniTag })
        .catch(() => {});
    });

    hoverPill.addEventListener('mouseenter', () => {
      isPointerOverPill = true;
      clearTimeout(hidePillTimer);
    });

    hoverPill.addEventListener('mouseleave', () => {
      isPointerOverPill = false;
      scheduleHidePill();
    });

    const stopBubble = (e) => e.stopPropagation();
    hoverPill.addEventListener('mousedown', stopBubble);
    hoverPill.addEventListener('pointerdown', stopBubble);

    dismissBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dismissedForSession = true;
      hideHoverButton(true);
    });

    hoverPill.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (inMiniWindow) {
        requestToggleMultiWindow();
        return;
      }
      if (document.pictureInPictureElement) {
        toggleNativePiP(document.pictureInPictureElement);
        return;
      }
      if (settings.windowMode === 'pip') {
        const target = hoveredVideo && hoveredVideo.isConnected ? hoveredVideo : findBestVideo();
        toggleNativePiP(target);
      } else {
        // Default 'multi' mode: opens true borderless floating mini-window (can open 2, 3, 4+!)
        requestToggleMultiWindow();
      }
    });
  }

  function setMiniHudEnabled(enabled) {
    if (!miniTopZone || !miniBar || !resizeGrip) return;
    miniTopZone.classList.toggle('enabled', enabled);
    miniBar.classList.toggle('enabled', enabled);
    resizeGrip.classList.toggle('enabled', enabled);
    if (!enabled) {
      clearTimeout(hideHudTimer);
      isPointerOverHud = false;
      miniBar.classList.remove('visible');
      resizeGrip.classList.remove('visible');
    }
  }

  function showMiniHud() {
    if (!inMiniWindow || !miniBar || !resizeGrip) return;
    if (document.fullscreenElement) return;
    miniBar.classList.add('visible');
    resizeGrip.classList.add('visible');
    scheduleHideHud();
  }

  function hideMiniHud() {
    clearTimeout(hideHudTimer);
    if (miniBar) miniBar.classList.remove('visible');
    if (resizeGrip) resizeGrip.classList.remove('visible');
  }

  function scheduleHideHud() {
    clearTimeout(hideHudTimer);
    hideHudTimer = setTimeout(() => {
      if (!isPointerOverHud) hideMiniHud();
    }, 1800);
  }

  function updateHoverButtonLabel() {
    if (!hoverPill || !hoverLabel) return;
    const isInPip =
      Boolean(document.pictureInPictureElement) &&
      (!hoveredVideo || document.pictureInPictureElement === hoveredVideo);

    if (isInPip) {
      hoverPill.classList.add('active-mini');
      hoverLabel.textContent = 'Вернуть';
      hoverIconEnter.style.display = 'none';
      hoverIconExit.style.display = 'block';
    } else {
      hoverPill.classList.remove('active-mini');
      hoverLabel.textContent = 'Мини-окно';
      hoverIconEnter.style.display = 'block';
      hoverIconExit.style.display = 'none';
    }
  }

  function positionHoverButton(video) {
    if (!hoverPill) return;
    if (document.fullscreenElement) {
      hideHoverButton(true);
      return;
    }

    const pillWidth = hoverPill.offsetWidth || (inMiniWindow ? 168 : 126);
    const pillHeight = hoverPill.offsetHeight || 34;
    const margin = 12;

    let left;
    let top;

    if (inMiniWindow) {
      left = (window.innerWidth - pillWidth) / 2;
      top = 10;
    } else {
      if (!video || !video.isConnected) return;
      const rect = video.getBoundingClientRect();
      if (rect.width < 200 || rect.height < 120) {
        hideHoverButton(true);
        return;
      }

      if (settings.buttonPosition === 'top-right') {
        left = rect.right - pillWidth - margin;
        top = rect.top + margin;
      } else if (settings.buttonPosition === 'bottom-right') {
        left = rect.right - pillWidth - margin;
        top = rect.bottom - pillHeight - 56;
      } else {
        left = rect.left + (rect.width - pillWidth) / 2;
        top = rect.top + margin;
      }
    }

    left = Math.max(8, Math.min(window.innerWidth - pillWidth - 8, left));
    top = Math.max(8, Math.min(window.innerHeight - pillHeight - 8, top));

    hoverPill.style.left = `${Math.round(left)}px`;
    hoverPill.style.top = `${Math.round(top)}px`;
    updateHoverButtonLabel();
    hoverPill.classList.add('visible');
  }

  function hideHoverButton(clearTarget = false) {
    clearTimeout(hidePillTimer);
    if (hoverPill) hoverPill.classList.remove('visible');
    if (clearTarget) hoveredVideo = null;
  }

  function scheduleHidePill() {
    clearTimeout(hidePillTimer);
    hidePillTimer = setTimeout(() => {
      if (!isPointerOverPill) hideHoverButton(false);
    }, 2200);
  }

  function findVideoAtPoint(x, y) {
    const videos = collectVideos(document);
    let candidate = null;
    let bestArea = -1;
    for (const v of videos) {
      if (!isVideoVisible(v, 200, 120)) continue;
      if (v.readyState === 0 && !v.currentSrc && !v.srcObject) continue;
      const r = v.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        unlockVideo(v);
        const area = r.width * r.height;
        if (area > bestArea) {
          bestArea = area;
          candidate = v;
        }
      }
    }
    return candidate;
  }

  function handlePointerMove() {
    if (document.fullscreenElement) {
      hideHoverButton(true);
      hideMiniHud();
      return;
    }

    if (inMiniWindow && window === window.top) {
      ensureOverlayUI();
      setMiniHudEnabled(true);
      showMiniHud();
      return;
    }

    if (isPointerOverPill) return;
    if (!settings.showHoverButton || siteDisabled || dismissedForSession) return;

    const vid = findVideoAtPoint(lastPointer.x, lastPointer.y);
    if (vid) {
      hoveredVideo = vid;
      ensureOverlayUI();
      positionHoverButton(vid);
      scheduleHidePill();
    } else if (hoveredVideo) {
      hideHoverButton(true);
    }
  }

  document.addEventListener(
    'mousemove',
    (e) => {
      if (!inMiniWindow && (!settings.showHoverButton || siteDisabled || dismissedForSession)) return;
      lastPointer.x = e.clientX;
      lastPointer.y = e.clientY;
      const now = Date.now();
      if (now - lastPointerMoveAt >= 32) {
        lastPointerMoveAt = now;
        handlePointerMove();
      }
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    if (!isPointerOverPill) hideHoverButton(true);
    if (!isPointerOverHud) hideMiniHud();
  });

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      hideHoverButton(true);
      hideMiniHud();
    }
  });

  window.addEventListener(
    'scroll',
    () => {
      if (!inMiniWindow && hoveredVideo && hoverPill && hoverPill.classList.contains('visible')) {
        positionHoverButton(hoveredVideo);
      }
    },
    { passive: true, capture: true }
  );

  window.addEventListener(
    'resize',
    () => {
      if (inMiniWindow && window === window.top) {
        scheduleReportMetrics();
      } else if (hoveredVideo && hoverPill && hoverPill.classList.contains('visible')) {
        positionHoverButton(hoveredVideo);
      }
    },
    { passive: true }
  );

  function dismissGesturePrompt() {
    clearTimeout(gestureDismissTimer);
    if (gestureOverlay && gestureOverlay.isConnected) gestureOverlay.remove();
    gestureOverlay = null;
  }

  function showGesturePrompt(video) {
    ensureOverlayUI();
    dismissGesturePrompt();

    const target = video || findBestVideo();
    const rect = target && target.isConnected ? target.getBoundingClientRect() : null;
    const cx = rect && rect.width > 80 ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect && rect.height > 60 ? rect.top + rect.height / 2 : window.innerHeight / 2;

    gestureOverlay = document.createElement('button');
    gestureOverlay.type = 'button';
    gestureOverlay.className = 'ms-gesture';
    gestureOverlay.style.left = `${Math.round(Math.max(140, Math.min(window.innerWidth - 140, cx)))}px`;
    gestureOverlay.style.top = `${Math.round(Math.max(50, Math.min(window.innerHeight - 50, cy)))}px`;
    gestureOverlay.style.transform = 'translate(-50%, -50%)';
    gestureOverlay.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="2" y="4" width="20" height="15" rx="2.5"></rect>
        <rect x="12" y="10.5" width="8" height="6" rx="1.4" fill="currentColor" stroke="none"></rect>
      </svg>
      <span>Нажмите, чтобы открыть мини-окно</span>
    `;

    gestureOverlay.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dismissGesturePrompt();
      toggleNativePiP(target);
    });

    overlayShadow.appendChild(gestureOverlay);

    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        dismissGesturePrompt();
        document.removeEventListener('keydown', onKey, true);
      }
    };
    document.addEventListener('keydown', onKey, true);

    gestureDismissTimer = setTimeout(() => {
      dismissGesturePrompt();
      document.removeEventListener('keydown', onKey, true);
    }, 8000);
  }

  // =========================================================================
  // DOM Video Observer
  // =========================================================================

  let scanTimer = null;
  function scanVideosDebounced() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      const vids = collectVideos(document);
      for (const v of vids) unlockVideo(v);
      if (inMiniWindow && window === window.top && (!activePlayerEl || !activePlayerEl.isConnected)) {
        tagPlayerForCinema();
      }
      reportStateToBackground(false);
    }, 450);
  }

  document.addEventListener(
    'play',
    (e) => {
      if (e.target && e.target.tagName === 'VIDEO') {
        videoLastPlayingAt.set(e.target, Date.now());
        unlockVideo(e.target);
        reportStateToBackground(true);
      }
    },
    true
  );

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length > 0) {
        scanVideosDebounced();
        break;
      }
    }
  });

  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  // =========================================================================
  // Extension Messaging
  // =========================================================================

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'ENTER_MINI_WINDOW_MODE') {
      enterMiniWindowMode(message.videoFrameId || 0, message.miniTag || '[MiniScreen]');
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'EXIT_MINI_WINDOW_MODE') {
      exitMiniWindowMode();
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'GET_FRAME_MEDIA') {
      sendResponse(getBestVideoSummary());
      return;
    }

    if (message.type === 'MEDIA_CONTROL') {
      const video = document.pictureInPictureElement || findBestVideo();
      const action = message.action;

      if (action === 'exitPiP') {
        if (document.pictureInPictureElement) {
          const exitingVid = document.pictureInPictureElement;
          document
            .exitPictureInPicture()
            .then(() => {
              scheduleRestoreForVideo(exitingVid, true);
              sendResponse({ ok: true, media: getBestVideoSummary() });
            })
            .catch((e) => sendResponse({ ok: false, message: e.message }));
          return true;
        }
        sendResponse({ ok: false, reason: 'not-in-pip' });
        return;
      }

      if (action === 'showGesturePrompt') {
        if (video) {
          showGesturePrompt(video);
          sendResponse({ ok: true });
        } else {
          sendResponse({ ok: false, reason: 'no-video' });
        }
        return;
      }

      if (!video) {
        sendResponse({ ok: false, reason: 'no-video' });
        return;
      }

      try {
        switch (action) {
          case 'playPause':
            if (video.paused || video.ended) video.play().catch(() => {});
            else video.pause();
            break;
          case 'muteToggle':
            video.muted = !video.muted;
            if (!video.muted && video.volume === 0) video.volume = 0.5;
            break;
          case 'setVolume': {
            const vol = Math.max(0, Math.min(1, Number(message.value) / 100));
            video.volume = vol;
            video.muted = vol === 0;
            break;
          }
          case 'setRate': {
            const rate = Math.max(0.25, Math.min(3, Number(message.value)));
            if (Number.isFinite(rate)) video.playbackRate = rate;
            break;
          }
          case 'seekBy': {
            const delta = Number(message.value) || 0;
            if (Number.isFinite(video.currentTime)) {
              const maxT = Number.isFinite(video.duration) ? video.duration : Infinity;
              video.currentTime = Math.max(0, Math.min(maxT, video.currentTime + delta));
            }
            break;
          }
          default:
            sendResponse({ ok: false, reason: 'unknown-action' });
            return;
        }

        reportStateToBackground(true);
        sendResponse({ ok: true, media: getBestVideoSummary() });
      } catch (err) {
        sendResponse({ ok: false, message: err.message });
      }
      return;
    }
  });

  // Boot
  loadSettings();
  if (window === window.top) {
    try {
      chrome.runtime.sendMessage({ type: 'GET_TAB_MINI_STATE' }, (res) => {
        if (chrome.runtime.lastError || !res) return;
        if (res.inMiniWindow) enterMiniWindowMode(res.videoFrameId || 0, res.miniTag || '[MiniScreen]');
      });
    } catch (_) {}
  }
  scanVideosDebounced();
})();
