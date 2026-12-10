(() => {
  'use strict';

  if (window.__miniScreenContentLoaded) return;
  window.__miniScreenContentLoaded = true;

  const DEFAULT_SETTINGS = {
    autoPip: false,
    autoExitOnReturn: false,
    showHoverButton: true,
    buttonPosition: 'top-center', // 'top-center' | 'top-right' | 'bottom-right'
    disabledSites: [],
  };

  let settings = { ...DEFAULT_SETTINGS };
  let siteDisabled = false;
  let dismissedForSession = false;

  // Multi-tab coordination state synced from background.js
  let ownedByOtherTab = false;
  let suppressAutoPipUntil = 0;
  let ignoreAutoExitUntil = 0;

  const trackedVideos = new WeakSet();
  const pendingRestoreVideos = new Set();
  const videoLastPlayingAt = new WeakMap();
  const videoNeedsResumeOnReturn = new WeakMap();
  let lastAutoPipSignalAt = 0;
  let lastManualPipRequestAt = 0;
  let pipTriggerMode = 'manual'; // 'auto' | 'manual'
  let activePipVideo = null;

  // Floating hover button state
  let overlayHost = null;
  let overlayShadow = null;
  let hoverPill = null;
  let hoverLabel = null;
  let hoverIconEnter = null;
  let hoverIconExit = null;
  let gestureOverlay = null;
  let hoveredVideo = null;
  let isPointerOverPill = false;
  let hidePillTimer = null;
  let gestureDismissTimer = null;
  let pointerRaf = null;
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

  function syncConfigToMainWorld() {
    siteDisabled = !isSiteEnabled();
    if (window === window.top) {
      document.dispatchEvent(
        new CustomEvent('miniscreen:config', {
          detail: {
            autoPip: Boolean(settings.autoPip),
            enabledForSite: !siteDisabled,
            ownedByOtherTab: Boolean(ownedByOtherTab),
            suppressUntil: suppressAutoPipUntil,
          },
        })
      );
    }
    if (!settings.showHoverButton || siteDisabled) {
      hideHoverButton(true);
    }
  }

  function hydrateGlobalPipState() {
    try {
      chrome.runtime.sendMessage({ type: 'GET_GLOBAL_PIP_STATE' }, (res) => {
        if (chrome.runtime.lastError || !res) return;
        ownedByOtherTab = Boolean(res.ownedByOtherTab);
        if (typeof res.suppressAutoPipUntil === 'number') {
          suppressAutoPipUntil = Math.max(suppressAutoPipUntil, res.suppressAutoPipUntil);
        }
        syncConfigToMainWorld();
      });
    } catch (_) {}
  }

  function loadSettings() {
    try {
      chrome.storage.local.get(DEFAULT_SETTINGS, (stored) => {
        if (chrome.runtime.lastError) return;
        settings = { ...DEFAULT_SETTINGS, ...(stored || {}) };
        syncConfigToMainWorld();
      });
    } catch (_) {
      syncConfigToMainWorld();
    }
  }

  // Listen for live setting changes
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      for (const [key, { newValue }] of Object.entries(changes)) {
        if (key in DEFAULT_SETTINGS) {
          settings[key] = newValue;
        }
      }
      syncConfigToMainWorld();
      if (hoveredVideo && settings.showHoverButton && !siteDisabled && !dismissedForSession) {
        positionHoverButton(hoveredVideo);
      }
    });
  } catch (_) {
    // Context invalidated
  }

  // Track Auto-PiP entry signal from MAIN world
  document.addEventListener('miniscreen:auto-pip-entering', () => {
    lastAutoPipSignalAt = Date.now();
  });

  // Collect all <video> elements including open Shadow DOM
  function collectVideos(root = document, out = []) {
    if (!root) return out;
    try {
      const vids = root.querySelectorAll('video');
      for (const v of vids) out.push(v);

      // Walk potential shadow hosts
      const elements = root.querySelectorAll('*');
      for (const el of elements) {
        if (el.shadowRoot && el.id !== 'miniscreen-pip-host') {
          collectVideos(el.shadowRoot, out);
        }
      }
    } catch (_) {
      // Ignore DOM access errors
    }
    return out;
  }

  // Force Chromium's GPU video layer to cleanly rebind back into the page player
  // after leaving PiP (especially when evicted in a background tab by another tab).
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
    const wasPlayingRecently = Date.now() - lastPlayAt < 15000;
    const shouldResume = Boolean(videoNeedsResumeOnReturn.get(video)) || wasPlayingRecently;

    if (video.paused && !video.ended && video.readyState >= 2) {
      if (tryResume && shouldResume && !ownedByOtherTab) {
        videoNeedsResumeOnReturn.delete(video);
        video.play().catch(() => {});
      } else if (!isLive && Number.isFinite(video.currentTime)) {
        // Nudge decoder to repaint the paused frame on the page canvas instead of a black box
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
      if (video.disablePictureInPicture) {
        video.disablePictureInPicture = false;
      }
      if (video.hasAttribute('disablepictureinpicture')) {
        video.removeAttribute('disablepictureinpicture');
      }
    } catch (_) {
      // Ignore
    }

    if (!video.paused && !video.ended) {
      videoLastPlayingAt.set(video, Date.now());
    }

    if (trackedVideos.has(video)) return;
    trackedVideos.add(video);

    video.addEventListener('enterpictureinpicture', () => {
      // Block browser-initiated Auto-PiP on tab switch when autoPip is disabled
      const isHiddenAutoEntry =
        !settings.autoPip &&
        document.visibilityState === 'hidden' &&
        Date.now() - lastManualPipRequestAt > 3000;
      if (isHiddenAutoEntry) {
        document.exitPictureInPicture().catch(() => {});
        return;
      }

      activePipVideo = video;
      pendingRestoreVideos.delete(video);
      if (!video.paused && !video.ended) {
        videoLastPlayingAt.set(video, Date.now());
        videoNeedsResumeOnReturn.set(video, true);
      }
      if (Date.now() - lastAutoPipSignalAt < 2500) {
        pipTriggerMode = 'auto';
      } else {
        pipTriggerMode = 'manual';
      }
      dismissGesturePrompt();
      updateHoverButtonLabel();
      reportStateToBackground(true);
    });

    video.addEventListener('leavepictureinpicture', () => {
      if (activePipVideo === video) {
        activePipVideo = null;
      }
      const wasActive =
        !video.paused ||
        Date.now() - (videoLastPlayingAt.get(video) || 0) < 15000 ||
        Boolean(videoNeedsResumeOnReturn.get(video));
      if (wasActive) {
        videoNeedsResumeOnReturn.set(video, true);
      }
      pipTriggerMode = 'manual';
      updateHoverButtonLabel();
      reportStateToBackground(true);
      scheduleRestoreForVideo(video, !ownedByOtherTab);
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

  function findBestVideo(options = {}) {
    const videos = collectVideos(document);
    let best = null;
    let bestScore = -1;

    for (const v of videos) {
      unlockVideo(v);
      if (options.requirePlaying && (v.paused || v.ended)) continue;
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
    // Twitch / Kick live streams sometimes expose rolling DVR buffer window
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
      return {
        hasVideo: false,
        inPiP: false,
        host: hostname,
      };
    }

    const rect = video.getBoundingClientRect();
    return {
      hasVideo: true,
      inPiP: document.pictureInPictureElement === video,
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
      title: document.title || hostname,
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

      chrome.runtime.sendMessage({
        type: 'FRAME_MEDIA_UPDATE',
        payload: summary,
      }).catch(() => {});
    } catch (_) {
      // Extension context may be invalidated after reload
    }
  }

  // Toggle PiP directly with zero awaits before requestPictureInPicture()
  function togglePiP(targetVideo, mode = 'manual') {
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
    if (mode === 'manual') {
      lastAutoPipSignalAt = 0;
      lastManualPipRequestAt = Date.now();
    }
    pipTriggerMode = mode;

    // Call requestPictureInPicture synchronously to preserve transient user activation
    let promise;
    try {
      promise = video.requestPictureInPicture();
    } catch (err) {
      if (err && err.name === 'NotAllowedError') {
        showGesturePrompt(video);
      }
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
        if (err && err.name === 'NotAllowedError') {
          showGesturePrompt(video);
        }
        return {
          ok: false,
          reason: (err && err.name) || 'Error',
          message: (err && err.message) || String(err),
          promptShown: err && err.name === 'NotAllowedError',
          hadVideo: true,
        };
      });
  }

  // Expose synchronous entry point for chrome.scripting.executeScript (same ISOLATED world)
  window.__miniScreenTriggerFromGesture = function () {
    return togglePiP(null, 'manual');
  };

  window.__miniScreenForceRestoreAfterExit = function (vid) {
    const target = vid || activePipVideo || findBestVideo();
    if (target) {
      scheduleRestoreForVideo(target, !ownedByOtherTab);
    }
    updateHoverButtonLabel();
    reportStateToBackground(true);
  };

  // On returning to this tab:
  // 1) Restore any video surface that was evicted from PiP while hidden so picture always returns cleanly
  // 2) Only auto-exit PiP if explicitly enabled, opened via Auto-PiP, and NOT triggered by closing another tab
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;

    if (pendingRestoreVideos.size > 0) {
      const toRestore = Array.from(pendingRestoreVideos);
      pendingRestoreVideos.clear();
      for (const v of toRestore) {
        scheduleRestoreForVideo(v, !ownedByOtherTab);
      }
    }

    if (
      document.pictureInPictureElement &&
      settings.autoExitOnReturn &&
      pipTriggerMode === 'auto' &&
      Date.now() >= ignoreAutoExitUntil
    ) {
      document.exitPictureInPicture().catch(() => {});
    }
  });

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
      :host {
        all: initial;
      }
      .ms-pill {
        position: fixed;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 34px;
        padding: 0 12px 0 10px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(15, 17, 28, 0.84);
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
      .ms-pill:active {
        transform: scale(0.97);
      }
      .ms-pill.active-pip {
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.92), rgba(14, 165, 233, 0.92));
        border-color: rgba(255, 255, 255, 0.35);
      }
      .ms-icon {
        width: 16px;
        height: 16px;
        display: block;
        flex-shrink: 0;
      }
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
        transition: background 120ms ease, color 120ms ease;
      }
      .ms-dismiss:hover {
        background: rgba(255, 255, 255, 0.16);
        color: #ffffff;
      }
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
        -webkit-backdrop-filter: blur(14px);
        color: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13.5px;
        font-weight: 600;
        box-shadow: 0 14px 40px rgba(0, 0, 0, 0.6), 0 0 24px rgba(139, 92, 246, 0.45);
        cursor: pointer;
        pointer-events: auto;
        user-select: none;
        z-index: 2147483647;
        animation: ms-pop 180ms cubic-bezier(0.2, 0.9, 0.3, 1.15);
      }
      .ms-gesture:hover {
        border-color: #38bdf8;
        box-shadow: 0 16px 44px rgba(0, 0, 0, 0.68), 0 0 28px rgba(56, 189, 248, 0.5);
      }
      @keyframes ms-pop {
        from { opacity: 0; transform: translate(-50%, -50%) scale(0.9); }
        to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      }
    `;

    hoverPill = document.createElement('div');
    hoverPill.className = 'ms-pill';
    hoverPill.setAttribute('role', 'button');
    hoverPill.setAttribute('tabindex', '0');
    hoverPill.setAttribute('title', 'Открыть видео в плавающем мини-окне (Alt+P)');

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

    overlayShadow.appendChild(style);
    overlayShadow.appendChild(hoverPill);
    (document.documentElement || document.body).appendChild(overlayHost);

    hoverPill.addEventListener('mouseenter', () => {
      isPointerOverPill = true;
      clearTimeout(hidePillTimer);
    });

    hoverPill.addEventListener('mouseleave', () => {
      isPointerOverPill = false;
      scheduleHidePill();
    });

    const stopBubble = (e) => {
      e.stopPropagation();
    };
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
      const target = hoveredVideo && hoveredVideo.isConnected ? hoveredVideo : findBestVideo();
      togglePiP(target, 'manual');
    });
  }

  function updateHoverButtonLabel() {
    if (!hoverPill || !hoverLabel) return;
    const isInPip =
      Boolean(document.pictureInPictureElement) &&
      (!hoveredVideo || document.pictureInPictureElement === hoveredVideo);

    if (isInPip) {
      hoverPill.classList.add('active-pip');
      hoverLabel.textContent = 'Вернуть';
      hoverIconEnter.style.display = 'none';
      hoverIconExit.style.display = 'block';
    } else {
      hoverPill.classList.remove('active-pip');
      hoverLabel.textContent = 'Мини-окно';
      hoverIconEnter.style.display = 'block';
      hoverIconExit.style.display = 'none';
    }
  }

  function positionHoverButton(video) {
    if (!video || !video.isConnected || !hoverPill) return;
    if (document.fullscreenElement) {
      hideHoverButton(true);
      return;
    }

    const rect = video.getBoundingClientRect();
    if (rect.width < 200 || rect.height < 120) {
      hideHoverButton(true);
      return;
    }

    const pillWidth = hoverPill.offsetWidth || 126;
    const pillHeight = hoverPill.offsetHeight || 34;
    const margin = 12;

    let left;
    let top;

    if (settings.buttonPosition === 'top-right') {
      left = rect.right - pillWidth - margin;
      top = rect.top + margin;
    } else if (settings.buttonPosition === 'bottom-right') {
      left = rect.right - pillWidth - margin;
      top = rect.bottom - pillHeight - 56;
    } else {
      // 'top-center' (cleanest across YouTube, Twitch, and Kick)
      left = rect.left + (rect.width - pillWidth) / 2;
      top = rect.top + margin;
    }

    // Clamp inside visible viewport
    left = Math.max(8, Math.min(window.innerWidth - pillWidth - 8, left));
    top = Math.max(8, Math.min(window.innerHeight - pillHeight - 8, top));

    hoverPill.style.left = `${Math.round(left)}px`;
    hoverPill.style.top = `${Math.round(top)}px`;
    updateHoverButtonLabel();
    hoverPill.classList.add('visible');
  }

  function hideHoverButton(clearTarget = false) {
    clearTimeout(hidePillTimer);
    if (hoverPill) {
      hoverPill.classList.remove('visible');
    }
    if (clearTarget) {
      hoveredVideo = null;
    }
  }

  function scheduleHidePill() {
    clearTimeout(hidePillTimer);
    hidePillTimer = setTimeout(() => {
      if (!isPointerOverPill) {
        hideHoverButton(false);
      }
    }, 2400);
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
    pointerRaf = null;
    if (!settings.showHoverButton || siteDisabled || dismissedForSession) return;
    if (document.fullscreenElement) {
      hideHoverButton(true);
      return;
    }
    if (isPointerOverPill) return;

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
      if (!settings.showHoverButton || siteDisabled || dismissedForSession) return;
      lastPointer.x = e.clientX;
      lastPointer.y = e.clientY;
      if (!pointerRaf) {
        pointerRaf = requestAnimationFrame(handlePointerMove);
      }
    },
    { passive: true }
  );

  document.addEventListener('mouseleave', () => {
    if (!isPointerOverPill) hideHoverButton(true);
  });

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) hideHoverButton(true);
  });

  window.addEventListener(
    'scroll',
    () => {
      if (hoveredVideo && hoverPill && hoverPill.classList.contains('visible')) {
        positionHoverButton(hoveredVideo);
      }
    },
    { passive: true, capture: true }
  );

  window.addEventListener(
    'resize',
    () => {
      if (hoveredVideo && hoverPill && hoverPill.classList.contains('visible')) {
        positionHoverButton(hoveredVideo);
      }
    },
    { passive: true }
  );

  // Fallback 1-click gesture banner when Chrome blocks PiP without in-page click
  function dismissGesturePrompt() {
    clearTimeout(gestureDismissTimer);
    if (gestureOverlay && gestureOverlay.isConnected) {
      gestureOverlay.remove();
    }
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
      togglePiP(target, 'manual');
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
  // DOM Video Discovery Observer
  // =========================================================================

  let scanTimer = null;
  function scanVideosDebounced() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      const vids = collectVideos(document);
      for (const v of vids) unlockVideo(v);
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
  // Extension Messaging (Popup & Background Control)
  // =========================================================================

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'GLOBAL_PIP_STATE') {
      ownedByOtherTab = Boolean(message.ownedByOtherTab);
      if (typeof message.suppressAutoPipUntil === 'number') {
        suppressAutoPipUntil = Math.max(suppressAutoPipUntil, message.suppressAutoPipUntil);
      }
      syncConfigToMainWorld();
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'SUPPRESS_AUTOPIP') {
      const ms = Math.max(500, Number(message.durationMs) || 3000);
      suppressAutoPipUntil = Math.max(suppressAutoPipUntil, Date.now() + ms);
      syncConfigToMainWorld();
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'OTHER_TAB_CLOSED') {
      ignoreAutoExitUntil = Date.now() + 2500;
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'RESTORE_AFTER_PIP_HANDOFF') {
      const target = activePipVideo || findBestVideo();
      if (document.pictureInPictureElement) {
        document.exitPictureInPicture().catch(() => {});
      }
      if (target) {
        if (
          !target.paused ||
          Date.now() - (videoLastPlayingAt.get(target) || 0) < 15000 ||
          Boolean(videoNeedsResumeOnReturn.get(target))
        ) {
          videoNeedsResumeOnReturn.set(target, true);
        }
        scheduleRestoreForVideo(target, false);
      }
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
            if (video.paused || video.ended) {
              video.play().catch(() => {});
            } else {
              video.pause();
            }
            break;
          case 'muteToggle':
            video.muted = !video.muted;
            if (!video.muted && video.volume === 0) {
              video.volume = 0.5;
            }
            break;
          case 'setVolume': {
            const vol = Math.max(0, Math.min(1, Number(message.value) / 100));
            video.volume = vol;
            video.muted = vol === 0;
            break;
          }
          case 'setRate': {
            const rate = Math.max(0.25, Math.min(3, Number(message.value)));
            if (Number.isFinite(rate)) {
              video.playbackRate = rate;
            }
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
  hydrateGlobalPipState();
  scanVideosDebounced();
})();
