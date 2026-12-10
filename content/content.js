(() => {
  'use strict';

  if (window.__miniScreenContentLoaded) return;
  window.__miniScreenContentLoaded = true;

  function detectDefaultLang() {
    try {
      return /^ru/i.test(navigator.language || '') ? 'ru' : 'en';
    } catch (_) {
      return 'en';
    }
  }

  const DEFAULT_SETTINGS = {
    language: detectDefaultLang(), // 'en' | 'ru'
    windowMode: 'multi', // 'multi' (multiple borderless mini-windows) | 'pip' (single Chrome PiP)
    showHoverButton: true,
    buttonPosition: 'top-center', // 'top-center' | 'top-right' | 'bottom-right'
    ecoMode: false, // Auto 480p in mini-windows to save CPU/GPU/RAM
    disabledSites: [],
  };

  const CONTENT_I18N = {
    en: {
      miniWindow: 'Mini-window',
      returnLabel: 'Return',
      hoverTitle: 'Open video in mini-window (Alt+P)',
      dismissTitle: 'Hide button until page reload',
      drag: 'Drag',
      dragTitle: 'Hold to drag mini-window',
      reloadTitle: 'Reload video / stream (if stalled or errored)',
      gearTitle: 'Mini-window settings: audio, quality, size, brightness',
      returnTitle: 'Return to tab without reloading',
      closeTitle: 'Close mini-window',
      resizeTitle: 'Drag to resize mini-window',
      secSound: 'Audio & Player',
      playTitle: 'Play / Pause',
      muteTitle: 'Mute / Unmute',
      volAria: 'Volume',
      seekLive: '● Catch up (LIVE)',
      seekBack: '-10s',
      seekFwd: '+10s',
      secQuality: 'Video Quality',
      loading: 'Loading...',
      nowPrefix: (v) => `now ${v}`,
      auto: 'Auto',
      openNativeMenu: 'Open player quality menu ↗',
      streamManaged: (v) => `Stream ${v} — controlled by player`,
      siteManaged: 'Quality is managed by site player',
      secSize: 'Mini-window Size',
      secPicture: 'Picture & Brightness',
      fitContain: 'Fit',
      fitContainTitle: 'Show full video',
      fitCover: 'Fill',
      fitCoverTitle: 'Crop black bars',
      bright100Title: 'Brightness 100%',
      bright80Title: 'Dim brightness',
      bright60Title: 'Night mode for dark games',
      secOpacity: 'This Window Opacity',
      gesturePrompt: 'Click to open mini-window',
    },
    ru: {
      miniWindow: 'Мини-окно',
      returnLabel: 'Вернуть',
      hoverTitle: 'Открыть видео в мини-окне (Alt+P)',
      dismissTitle: 'Скрыть кнопку до обновления страницы',
      drag: 'Перетащить',
      dragTitle: 'Зажми, чтобы перетащить мини-окно',
      reloadTitle: 'Перезагрузить видео / стрим (если сбой или завис)',
      gearTitle: 'Настройки мини-окна: звук, качество, размер, яркость',
      returnTitle: 'Вернуть во вкладку без перезагрузки',
      closeTitle: 'Закрыть мини-окно',
      resizeTitle: 'Потяни, чтобы изменить размер мини-окна',
      secSound: 'Звук и плеер',
      playTitle: 'Пауза / Плей',
      muteTitle: 'Звук вкл / выкл',
      volAria: 'Громкость',
      seekLive: '● Догнать эфир (LIVE)',
      seekBack: '-10с',
      seekFwd: '+10с',
      secQuality: 'Качество видео',
      loading: 'Загрузка...',
      nowPrefix: (v) => `сейчас ${v}`,
      auto: 'Авто',
      openNativeMenu: 'Открыть меню качества плеера ↗',
      streamManaged: (v) => `Поток ${v} — качество задаётся плеером`,
      siteManaged: 'Качество управляется плеером сайта',
      secSize: 'Размер мини-окна',
      secPicture: 'Картинка и яркость',
      fitContain: 'Вписать',
      fitContainTitle: 'Показать целиком',
      fitCover: 'Заполнить',
      fitCoverTitle: 'Убрать чёрные полосы',
      bright100Title: 'Яркость 100%',
      bright80Title: 'Приглушить яркость',
      bright60Title: 'Ночной режим для игр',
      secOpacity: 'Прозрачность этого окна',
      gesturePrompt: 'Нажмите, чтобы открыть мини-окно',
    },
  };

  function ct(key, ...args) {
    const lang = settings.language === 'ru' ? 'ru' : 'en';
    const dict = CONTENT_I18N[lang] || CONTENT_I18N.en;
    const val = key in dict ? dict[key] : CONTENT_I18N.en[key];
    return typeof val === 'function' ? val(...args) : val || '';
  }

  const MINI_TAG_RE = /^\[MiniScreen(?:\s+#\d+)?\]\s*/i;
  const CINEMA_STYLE_ID = 'miniscreen-cinema-style';

  let settings = { ...DEFAULT_SETTINGS };
  let siteDisabled = false;
  let dismissedForSession = false;

  // Multi-window Cinema Fill & borderless mini-window state
  let inMiniWindow = false;
  let miniVideoFrameId = 0;
  let currentMiniTag = '[MiniScreen]';
  let miniAutoEco = false;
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

  // Floating hover button, mini-window HUD, Mini Gear popover & gesture prompt state
  let overlayHost = null;
  let overlayShadow = null;
  let hoverPill = null;
  let hoverLabel = null;
  let hoverIconEnter = null;
  let hoverIconExit = null;
  let miniTopZone = null;
  let miniBar = null;
  let gearBtn = null;
  let gearPop = null;
  let resizeGrip = null;
  let gestureOverlay = null;
  let hoveredVideo = null;
  let isPointerOverPill = false;
  let isPointerOverHud = false;
  let isGearOpen = false;
  let miniFitMode = 'contain'; // 'contain' | 'cover'
  let miniBrightness = 100; // 100 | 80 | 60
  let miniOpacity = 100; // 100 | 85 | 70 | 50
  let hidePillTimer = null;
  let hideHudTimer = null;
  let gestureDismissTimer = null;
  let lastPointerMoveAt = 0;
  let lastPointer = { x: -1, y: -1 };
  let lastReportedSignature = '';
  let mainReqSeq = 0;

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

  function applyOverlayLanguage() {
    if (!overlayShadow) return;
    if (hoverPill) hoverPill.setAttribute('title', ct('hoverTitle'));
    const dismiss = overlayShadow.querySelector('.ms-dismiss');
    if (dismiss) dismiss.setAttribute('title', ct('dismissTitle'));
    const dragH = overlayShadow.querySelector('.ms-drag-handle');
    if (dragH) {
      dragH.setAttribute('title', ct('dragTitle'));
      const sp = dragH.querySelector('span');
      if (sp) sp.textContent = ct('drag');
    }
    const reloadB = overlayShadow.querySelector('.ms-reload-btn');
    if (reloadB) reloadB.setAttribute('title', ct('reloadTitle'));
    if (gearBtn) gearBtn.setAttribute('title', ct('gearTitle'));
    const returnB = overlayShadow.querySelector('.ms-return-btn');
    if (returnB) returnB.setAttribute('title', ct('returnTitle'));
    const closeB = overlayShadow.querySelector('.ms-close-btn');
    if (closeB) closeB.setAttribute('title', ct('closeTitle'));
    if (resizeGrip) resizeGrip.setAttribute('title', ct('resizeTitle'));

    if (gearPop) {
      const setTxt = (sel, key) => {
        const el = gearPop.querySelector(sel);
        if (el) el.textContent = ct(key);
      };
      const setTtl = (sel, key) => {
        const el = gearPop.querySelector(sel);
        if (el) el.setAttribute('title', ct(key));
      };
      setTxt('[data-i18n="secSound"]', 'secSound');
      setTtl('[data-gp="play"]', 'playTitle');
      setTtl('[data-gp="mute"]', 'muteTitle');
      const vol = gearPop.querySelector('[data-gp="vol"]');
      if (vol) vol.setAttribute('aria-label', ct('volAria'));
      setTxt('[data-gp="seek-live"]', 'seekLive');
      setTxt('[data-gp="seek-back"]', 'seekBack');
      setTxt('[data-gp="seek-fwd"]', 'seekFwd');
      setTxt('[data-i18n="secQuality"]', 'secQuality');
      setTxt('[data-i18n="secSize"]', 'secSize');
      setTxt('[data-i18n="secPicture"]', 'secPicture');
      setTxt('[data-fit="contain"]', 'fitContain');
      setTtl('[data-fit="contain"]', 'fitContainTitle');
      setTxt('[data-fit="cover"]', 'fitCover');
      setTtl('[data-fit="cover"]', 'fitCoverTitle');
      setTtl('[data-bright="100"]', 'bright100Title');
      setTtl('[data-bright="80"]', 'bright80Title');
      setTtl('[data-bright="60"]', 'bright60Title');
      setTxt('[data-i18n="secOpacity"]', 'secOpacity');
      if (isGearOpen) refreshMiniGear();
    }
  }

  function applySettings() {
    siteDisabled = !isSiteEnabled();
    if ((!settings.showHoverButton || siteDisabled) && !inMiniWindow) {
      hideHoverButton(true);
    }
    applyOverlayLanguage();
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
        !inMiniWindow &&
        hoveredVideo &&
        settings.showHoverButton &&
        !siteDisabled &&
        !dismissedForSession
      ) {
        positionHoverButton(hoveredVideo);
      }
    });
  } catch (_) {}

  // =========================================================================
  // Video Discovery & Surface Restoration (for Native PiP mode)
  // =========================================================================

  let lastShadowScanAt = 0;
  let primaryKnownVideo = null;
  let isInteractingMini = false;

  function collectVideos(root = document, out = [], allowShadow = true) {
    if (!root) return out;
    try {
      const vids = root.querySelectorAll('video');
      for (const v of vids) out.push(v);

      // Fast-path: 99% of sites (Twitch, Kick, YouTube) have <video> in light DOM.
      // Never walk all 8,000+ Twitch chat nodes via querySelectorAll('*') when light DOM already has videos!
      if (out.length > 0 && root === document) {
        return out;
      }

      if (allowShadow && root === document) {
        const now = Date.now();
        if (now - lastShadowScanAt < 3000) return out;
        lastShadowScanAt = now;
      }

      if (allowShadow) {
        const elements = root.querySelectorAll('*');
        for (const el of elements) {
          if (el.shadowRoot && el.id !== 'miniscreen-pip-host') {
            collectVideos(el.shadowRoot, out, true);
          }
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

  function scoreVideo(video, allowCollapsed = false) {
    if (!video || !video.isConnected) return -1;
    if (video === document.pictureInPictureElement) return 100_000_000;
    const rect = video.getBoundingClientRect();
    const hasMedia = Boolean(video.readyState >= 1 || video.currentSrc || video.srcObject);

    if (!allowCollapsed) {
      if (rect.width < 60 || rect.height < 40) return -1;
      if (!hasMedia) return -1;
    }

    let score = Math.max(0, rect.width * rect.height);
    if (allowCollapsed) score += 100;
    if (hasMedia) score += 200_000;
    if (!video.paused && !video.ended) score += 10_000_000;
    if (!video.muted && video.volume > 0) score += 5_000_000;
    if (video.videoWidth > 0 && video.videoHeight > 0) score += 1_000_000;

    const inViewport =
      rect.width >= 60 &&
      rect.height >= 40 &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth;
    if (inViewport) score += 300_000;

    return score;
  }

  function findBestVideo(allowCollapsed = false) {
    const videos = collectVideos(document);
    let best = null;
    let bestScore = -1;
    for (const v of videos) {
      unlockVideo(v);
      const s = scoreVideo(v, allowCollapsed);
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

  const NON_VIDEO_IFRAME_RE = /cloudflare|captcha|hcaptcha|recaptcha|doubleclick|googlesyndication|analytics|stripe|accounts\.|login|chat/i;

  function findLargestIframe() {
    const frames = Array.from(document.querySelectorAll('iframe'));
    let best = null;
    let bestArea = 0;
    for (const f of frames) {
      const src = f.getAttribute('src') || '';
      if (src && NON_VIDEO_IFRAME_RE.test(src)) continue;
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
    for (const el of document.querySelectorAll('[data-miniscreen-video-wrap]')) {
      el.removeAttribute('data-miniscreen-video-wrap');
    }
    for (const el of document.querySelectorAll('[data-miniscreen-video]')) {
      el.removeAttribute('data-miniscreen-video');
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
      html.miniscreen-mini body *:not([data-miniscreen-ancestor]):not([data-miniscreen-player]):not([data-miniscreen-player] *):not(#miniscreen-pip-host):not([data-radix-popper-content-wrapper]):not([data-radix-popper-content-wrapper] *):not([data-floating-ui-portal]):not([data-floating-ui-portal] *):not([role="menu"]):not([role="menu"] *):not([role="listbox"]):not([role="listbox"] *) {
        visibility: hidden !important;
        pointer-events: none !important;
      }
      /* Deep CPU Optimization: freeze layout, style recalc, CSS animations & 7TV/BTTV emote decoding
         for all hidden non-player subtrees (live chat, sidebars, comments) without mutating React/Vue DOM! */
      html.miniscreen-mini body > *:not([data-miniscreen-ancestor]):not([data-miniscreen-player]):not(#miniscreen-pip-host):not([data-radix-popper-content-wrapper]):not([data-floating-ui-portal]):not([role="menu"]):not([role="listbox"]):not(:has([role="menu"])):not(:has([role="listbox"])),
      html.miniscreen-mini [data-miniscreen-ancestor] > *:not([data-miniscreen-ancestor]):not([data-miniscreen-player]):not(#miniscreen-pip-host):not([data-radix-popper-content-wrapper]):not([data-floating-ui-portal]):not([role="menu"]):not([role="listbox"]):not(:has([role="menu"])):not(:has([role="listbox"])) {
        content-visibility: hidden !important;
        contain: strict !important;
        animation: none !important;
        transition: none !important;
      }
      html.miniscreen-mini #miniscreen-pip-host:not([data-miniscreen-hud="active"]) {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }
      html.miniscreen-mini [data-radix-popper-content-wrapper],
      html.miniscreen-mini [data-floating-ui-portal] {
        z-index: 2147483644 !important;
        visibility: visible !important;
        pointer-events: auto !important;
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
        contain: layout style size !important;
      }
      /* Apply brightness filter ONLY when dimmed (< 100%) so 100% brightness keeps
         zero-copy DirectComposition GPU video overlays (critical for 6-11 streams on iGPU!) */
      html.miniscreen-mini.miniscreen-dimmed [data-miniscreen-player] {
        filter: brightness(var(--ms-bright, 1)) !important;
      }
      /* Fix YouTube .html5-video-container (height: 0px by default!) and any wrapper-based player
         so absolute <video> never collapses to 0px height or gets shifted off-screen by inline top/left! */
      html.miniscreen-mini [data-miniscreen-video-wrap],
      html.miniscreen-mini [data-miniscreen-player] .html5-video-container {
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        min-width: 0 !important;
        min-height: 0 !important;
        top: 0 !important;
        left: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        transform: none !important;
      }
      html.miniscreen-mini [data-miniscreen-player] video[data-miniscreen-video],
      html.miniscreen-mini [data-miniscreen-player] video.html5-main-video {
        position: absolute !important;
        inset: 0 !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        min-width: 0 !important;
        min-height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        transform: none !important;
        object-fit: var(--ms-fit, contain) !important;
      }
      html.miniscreen-mini [data-miniscreen-player] video {
        width: 100% !important;
        height: 100% !important;
        max-width: 100% !important;
        max-height: 100% !important;
        object-fit: var(--ms-fit, contain) !important;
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

  function isTaggedPlayerHealthy() {
    if (!activePlayerEl || !activePlayerEl.isConnected) return false;
    const r = activePlayerEl.getBoundingClientRect();
    if (r.width < 100 || r.height < 80) return false;
    if (miniVideoFrameId === 0) {
      const vid =
        activePlayerEl.tagName === 'VIDEO'
          ? activePlayerEl
          : activePlayerEl.querySelector('video[data-miniscreen-video]') ||
            activePlayerEl.querySelector('video');
      if (!vid || !vid.isConnected) return false;
      if (!vid.hasAttribute('data-miniscreen-video')) return false;
      const vr = vid.getBoundingClientRect();
      if (vr.width < 80 || vr.height < 45) return false;
    } else {
      const hasFrame =
        activePlayerEl.tagName === 'IFRAME' || Boolean(activePlayerEl.querySelector('iframe'));
      if (!hasFrame) return false;
    }
    return true;
  }

  function tagPlayerForCinema() {
    // Temporarily remove miniscreen-mini so content-visibility: hidden never blinds DOM discovery!
    document.documentElement.classList.remove('miniscreen-mini');
    clearCinemaTags();

    let target = null;
    let video = null;
    if (miniVideoFrameId === 0) {
      video = findBestVideo(false) || findBestVideo(true);
      if (video) target = findPlayerContainer(video);
      // Only fall back to iframe if literally NO <video> element exists anywhere on the page
      if (!target) target = findLargestIframe();
    } else {
      target = findLargestIframe();
      if (!target) {
        video = findBestVideo(false) || findBestVideo(true);
        if (video) target = findPlayerContainer(video);
      }
    }

    if (!target) {
      // Leave miniscreen-mini OFF until the video finishes mounting (prevents 0x0 deadlock!)
      return false;
    }

    activePlayerEl = target;
    target.setAttribute('data-miniscreen-player', '1');
    if (video && video.isConnected && (video === target || target.contains(video))) {
      video.setAttribute('data-miniscreen-video', '1');
      let wrap = video.parentElement;
      while (wrap && wrap !== target && wrap !== document.documentElement) {
        wrap.setAttribute('data-miniscreen-video-wrap', '1');
        wrap = wrap.parentElement;
      }
    }
    let p = target.parentElement;
    while (p && p !== document.documentElement) {
      p.setAttribute('data-miniscreen-ancestor', '1');
      p = p.parentElement;
    }
    document.documentElement.classList.add('miniscreen-mini');

    // Only pause strictly secondary background preview videos once main video & player are verified!
    if (video && activePlayerEl) {
      for (const v of collectVideos(document, [], false)) {
        if (v !== video && !v.paused && !activePlayerEl.contains(v)) {
          try {
            v.pause();
          } catch (_) {}
        }
      }
    }
    return true;
  }

  function ensureMiniPlayerReady() {
    if (!inMiniWindow || window !== window.top) return false;
    if (isTaggedPlayerHealthy()) {
      document.documentElement.classList.add('miniscreen-mini');
      return true;
    }
    const ok = tagPlayerForCinema();
    if (ok) {
      try {
        window.dispatchEvent(new Event('resize'));
      } catch (_) {}
      const vid = findBestVideo(false);
      if (vid && vid.readyState >= 2) {
        restoreVideoSurface(vid, { tryResume: false });
      }
    }
    return ok;
  }

  function removeStaleOverlayHosts() {
    for (const el of document.querySelectorAll('#miniscreen-pip-host')) {
      if (el !== overlayHost) {
        try {
          el.remove();
        } catch (_) {}
      }
    }
  }

  // RAM-saving state: tracks auto-collapsed chat/sidebars & suspended YouTube chat iframe
  // using primitives only (ZERO strong DOM refs!) so unmounted React/Vue trees are GC'd immediately!
  let autoCollapsedTwitchChat = false;
  let autoCollapsedTwitchSide = false;
  let autoCollapsedKickChat = false;
  let savedYoutubeChatSrc = '';

  function findKickChatToggleButton(mode) {
    const btns = document.querySelectorAll('button[aria-label], button[data-testid], button[title]');
    const actionRe =
      mode === 'collapse'
        ? /collapse|hide|close|toggle|сверн|скр/i
        : /expand|show|open|toggle|разверн|показ|откр/i;
    for (const b of btns) {
      const meta = `${b.getAttribute('aria-label') || ''} ${b.getAttribute('data-testid') || ''} ${b.getAttribute('title') || ''}`;
      if (
        /chat|чат/i.test(meta) &&
        actionRe.test(meta) &&
        !/send|отправ|emote|смайл|gift|sub|подар|правил|rule|mod|модер|pin|закреп|setting|настрой/i.test(meta)
      ) {
        return b;
      }
    }
    return null;
  }

  function collapseHeavySitePanels() {
    if (window !== window.top) return;
    try {
      // 1. Twitch: officially collapse chatroom & left sidebar (unmounts React chat + 7TV/BTTV + disconnects chat WS!)
      if (hostname.endsWith('twitch.tv')) {
        const chatVisible = Boolean(
          document.querySelector(
            '[data-a-target="chat-scroller"], [data-test-selector="chat-room-component-layout"], .chat-room__content'
          )
        );
        const chatToggle = document.querySelector(
          'button[data-a-target="right-column__toggle-collapse-btn"]'
        );
        if (chatVisible && chatToggle && !autoCollapsedTwitchChat) {
          chatToggle.click();
          autoCollapsedTwitchChat = true;
        }

        const sideNav = document.querySelector('[data-test-selector="side-nav"], .side-nav');
        const sideToggle = document.querySelector(
          'button[data-a-target="side-nav-arrow-tooltip"], button[data-test-selector="side-nav-toggle-button"]'
        );
        if (sideNav && sideToggle && !autoCollapsedTwitchSide) {
          const sr = sideNav.getBoundingClientRect();
          if (sr.width > 80 || sideToggle.getAttribute('aria-expanded') === 'true') {
            sideToggle.click();
            autoCollapsedTwitchSide = true;
          }
        }
      }

      // 2. Kick: officially collapse live chatroom (unmounts Kick chat React tree + frees emote bitmaps & WS!)
      if (hostname.endsWith('kick.com')) {
        const chatRoom = document.querySelector(
          '#channel-chatroom, [data-testid="chatroom"], [id*="chatroom" i]'
        );
        if (chatRoom && chatRoom.getBoundingClientRect().width > 100 && !autoCollapsedKickChat) {
          const btn = findKickChatToggleButton('collapse');
          if (btn) {
            btn.click();
            autoCollapsedKickChat = true;
          }
        }
      }

      // 3. YouTube: suspend live chat iframe#chatframe (instantly frees 100-180 MB of separate chat renderer RAM!)
      if (hostname.endsWith('youtube.com')) {
        const chatFrame = document.querySelector('iframe#chatframe');
        if (chatFrame && chatFrame.src && chatFrame.src !== 'about:blank' && !savedYoutubeChatSrc) {
          savedYoutubeChatSrc = chatFrame.src;
          chatFrame.src = 'about:blank';
        }
      }
    } catch (_) {}
  }

  function restoreHeavySitePanels(isRetry = false) {
    if (window !== window.top || inMiniWindow) return;
    let needRetry = false;
    try {
      if (autoCollapsedTwitchChat) {
        const chatPresent = Boolean(
          document.querySelector(
            '[data-a-target="chat-scroller"], [data-test-selector="chat-room-component-layout"]'
          )
        );
        if (chatPresent) {
          autoCollapsedTwitchChat = false;
        } else {
          const chatToggle = document.querySelector(
            'button[data-a-target="right-column__toggle-collapse-btn"]'
          );
          if (chatToggle) {
            chatToggle.click();
            autoCollapsedTwitchChat = false;
          } else {
            needRetry = true;
          }
        }
      }

      if (autoCollapsedTwitchSide) {
        const sideNav = document.querySelector('[data-test-selector="side-nav"], .side-nav');
        const sideToggle = document.querySelector(
          'button[data-a-target="side-nav-arrow-tooltip"], button[data-test-selector="side-nav-toggle-button"]'
        );
        if (sideToggle) {
          const collapsed =
            sideToggle.getAttribute('aria-expanded') === 'false' ||
            !sideNav ||
            sideNav.getBoundingClientRect().width <= 80;
          if (collapsed) sideToggle.click();
          autoCollapsedTwitchSide = false;
        } else {
          needRetry = true;
        }
      }

      if (autoCollapsedKickChat) {
        const chatRoom = document.querySelector(
          '#channel-chatroom, [data-testid="chatroom"], [id*="chatroom" i]'
        );
        if (chatRoom && chatRoom.getBoundingClientRect().width > 100) {
          autoCollapsedKickChat = false;
        } else {
          const btn = findKickChatToggleButton('expand');
          if (btn) {
            btn.click();
            autoCollapsedKickChat = false;
          } else {
            needRetry = true;
          }
        }
      }

      if (savedYoutubeChatSrc) {
        const frame = document.querySelector('iframe#chatframe');
        if (frame) {
          frame.src = savedYoutubeChatSrc;
          savedYoutubeChatSrc = '';
        } else if (!isRetry) {
          needRetry = true;
        } else {
          savedYoutubeChatSrc = '';
        }
      }
    } catch (_) {}

    if (needRetry && !isRetry) {
      setTimeout(() => restoreHeavySitePanels(true), 300);
    } else if (isRetry) {
      autoCollapsedTwitchChat = false;
      autoCollapsedTwitchSide = false;
      autoCollapsedKickChat = false;
      savedYoutubeChatSrc = '';
    }
  }

  function enterMiniWindowMode(videoFrameId = 0, miniTag = '[MiniScreen]', forceEco = false) {
    inMiniWindow = true;
    isInteractingMini = false;
    miniVideoFrameId = typeof videoFrameId === 'number' ? videoFrameId : 0;
    currentMiniTag = miniTag || '[MiniScreen]';
    miniAutoEco = Boolean(forceEco || settings.ecoMode);

    // Always hide the normal-tab "Мини-окно" hover pill in ALL frames (including iframes!)
    removeStaleOverlayHosts();
    hideHoverButton(true);
    if (hoverPill) hoverPill.style.display = 'none';

    if (window !== window.top) return;

    ensureCinemaStyle();
    collapseHeavySitePanels();
    tagPlayerForCinema();
    watchMiniTitle();
    ensureOverlayUI();
    removeStaleOverlayHosts();
    if (hoverPill) hoverPill.style.display = 'none';
    setMiniHudEnabled(true);
    showMiniHud();

    // Safe staggered Eco Mode (when user enabled Eco Mode OR 5+ mini-windows are open simultaneously
    // to protect AMD/Intel/NVIDIA hardware decoders & VRAM from 1080p60 x 10 overload!)
    if (miniAutoEco) {
      let ecoApplied = false;
      const tryApplyEco = async () => {
        if (!inMiniWindow || ecoApplied) return;
        const res =
          miniVideoFrameId === 0
            ? await requestMainWorld('SET_ECO_QUALITY')
            : await relayToVideoFrame({ type: 'SET_ECO_QUALITY' });
        if (res && res.ok) ecoApplied = true;
      };
      for (const delay of [450, 1300, 2600]) {
        setTimeout(tryApplyEco, delay);
      }
    }

    reportMiniWindowMetrics();
    const triggerResize = () => {
      try {
        window.dispatchEvent(new Event('resize'));
      } catch (_) {}
    };
    triggerResize();

    // Self-healing retries for background/throttled tabs (e.g. 6th-11th simultaneous stream)
    // and sites that remount their React/Polymer player on narrow <768px layout transitions
    for (const delay of [160, 450, 1000, 2100, 4000, 7000]) {
      setTimeout(() => {
        if (!inMiniWindow) return;
        ensureMiniPlayerReady();
        if (delay <= 450) {
          triggerResize();
          reportMiniWindowMetrics();
        }
      }, delay);
    }
  }

  function exitMiniWindowMode() {
    const shouldRestoreEco = Boolean(settings.ecoMode || miniAutoEco);
    inMiniWindow = false;
    miniAutoEco = false;
    isInteractingMini = false;
    if (hoverPill) hoverPill.style.display = '';
    if (window !== window.top) return;

    clearTimeout(metricsDebounceTimer);
    closeMiniGear();
    miniFitMode = 'contain';
    miniBrightness = 100;
    miniOpacity = 100;
    document.documentElement.style.removeProperty('--ms-fit');
    document.documentElement.style.removeProperty('--ms-bright');
    document.documentElement.classList.remove('miniscreen-dimmed');
    document.documentElement.classList.remove('miniscreen-mini');
    clearCinemaTags();
    restoreHeavySitePanels();
    const style = document.getElementById(CINEMA_STYLE_ID);
    if (style) style.remove();
    removeMiniTitle();
    setMiniHudEnabled(false);
    hideHoverButton(true);
    updateHoverButtonLabel();

    if (shouldRestoreEco) {
      if (miniVideoFrameId === 0) requestMainWorld('RESTORE_QUALITY');
      else relayToVideoFrame({ type: 'RESTORE_QUALITY' });
    }

    const triggerResize = () => {
      try {
        window.dispatchEvent(new Event('resize'));
      } catch (_) {}
    };
    triggerResize();
    setTimeout(triggerResize, 120);
  }

  // Bridge to MAIN world (autopip-main.js) for YouTube / Twitch / Kick / IVS / HLS quality APIs
  function requestMainWorld(action, payload = {}) {
    return new Promise((resolve) => {
      const reqId = `ms_${Date.now()}_${++mainReqSeq}`;
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          window.removeEventListener('__MS_MAIN_RES__', onRes);
          resolve(null);
        }
      }, 280);

      function onRes(ev) {
        const d = ev && ev.detail;
        if (!d || d.reqId !== reqId) return;
        settled = true;
        clearTimeout(timer);
        window.removeEventListener('__MS_MAIN_RES__', onRes);
        resolve(d.result);
      }

      window.addEventListener('__MS_MAIN_RES__', onRes);
      window.dispatchEvent(
        new CustomEvent('__MS_MAIN_REQ__', {
          detail: { reqId, action, ...payload },
        })
      );
    });
  }

  function applyLocalVideoVisuals(fit, brightness) {
    document.documentElement.style.setProperty('--ms-fit', fit === 'cover' ? 'cover' : 'contain');
    const bVal = Math.max(40, Math.min(100, Number(brightness) || 100)) / 100;
    document.documentElement.style.setProperty('--ms-bright', String(bVal));
    document.documentElement.classList.toggle('miniscreen-dimmed', bVal < 0.99);
    if (window !== window.top) {
      const v = findBestVideo();
      if (v) v.style.objectFit = fit === 'cover' ? 'cover' : 'contain';
    }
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

    // Clean up any orphaned #miniscreen-pip-host left by a prior extension reload
    removeStaleOverlayHosts();

    overlayHost = document.createElement('div');
    overlayHost.id = 'miniscreen-pip-host';
    overlayHost.setAttribute('data-miniscreen-hud', 'active');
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
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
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
        top: 5px;
        left: 50%;
        display: none;
        align-items: center;
        gap: 2px;
        height: 24px;
        padding: 0 4px 0 7px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(14, 16, 28, 0.8);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11px;
        font-weight: 600;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(139, 92, 246, 0.24);
        pointer-events: auto;
        user-select: none;
        opacity: 0;
        transform: translateX(-50%) translateY(-5px) scale(0.96);
        transition: opacity 140ms ease, transform 140ms ease;
        visibility: hidden;
      }
      .ms-minibar.enabled { display: inline-flex; }
      .ms-minibar.visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0) scale(1);
        visibility: visible;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
      }
      .ms-drag-handle {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 20px;
        padding: 0 5px 0 1px;
        color: rgba(248, 250, 252, 0.92);
        cursor: grab;
        white-space: nowrap;
      }
      .ms-drag-handle:active { cursor: grabbing; }
      .ms-bar-sep {
        width: 1px;
        height: 12px;
        background: rgba(255, 255, 255, 0.16);
        margin: 0 2px;
      }
      .ms-bar-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        border: none;
        background: transparent;
        color: rgba(248, 250, 252, 0.84);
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
      .ms-bar-btn.ms-gear-btn.open {
        background: rgba(139, 92, 246, 0.55);
        color: #ffffff;
      }

      /* Mini Gear Quick-Settings Popover */
      .ms-gear-pop {
        position: fixed;
        top: 32px;
        left: 50%;
        width: 292px;
        max-width: calc(100vw - 14px);
        max-height: calc(100vh - 38px);
        overflow-y: auto;
        display: none;
        flex-direction: column;
        gap: 5px;
        padding: 7px 9px;
        border-radius: 11px;
        border: 1px solid rgba(167, 139, 250, 0.36);
        background: rgba(13, 16, 28, 0.94);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 10.5px;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(255, 255, 255, 0.06);
        pointer-events: auto;
        user-select: none;
        transform: translateX(-50%);
        box-sizing: border-box;
      }
      .ms-gear-pop.open { display: flex; }
      .ms-gear-pop::-webkit-scrollbar { width: 4px; }
      .ms-gear-pop::-webkit-scrollbar-thumb {
        background: rgba(148, 163, 184, 0.35);
        border-radius: 99px;
      }
      .ms-gp-row {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .ms-gp-sec {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding-top: 5px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      .ms-gp-sec.first { padding-top: 0; border-top: none; }
      .ms-gp-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 9px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #94a3b8;
      }
      .ms-gp-badge {
        font-size: 9px;
        font-weight: 700;
        color: #a5f3fc;
        text-transform: none;
        letter-spacing: 0;
      }
      .ms-gp-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 3px;
        height: 21px;
        min-width: 22px;
        padding: 0 6px;
        border-radius: 6px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(30, 36, 58, 0.85);
        color: #e2e8f0;
        font-family: inherit;
        font-size: 10px;
        font-weight: 600;
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease, color 120ms ease;
      }
      .ms-gp-btn:hover {
        background: rgba(139, 92, 246, 0.28);
        border-color: rgba(167, 139, 250, 0.55);
        color: #ffffff;
      }
      .ms-gp-btn.active {
        background: linear-gradient(135deg, rgba(124, 58, 237, 0.88), rgba(14, 165, 233, 0.78));
        border-color: rgba(255, 255, 255, 0.3);
        color: #ffffff;
      }
      .ms-gp-btn.icon-only { width: 24px; padding: 0; flex-shrink: 0; }
      .ms-gp-btn.flex1 { flex: 1; }
      .ms-gp-btn.live-btn {
        background: rgba(244, 63, 94, 0.18);
        border-color: rgba(244, 63, 94, 0.42);
        color: #fda4af;
      }
      .ms-gp-btn.live-btn:hover {
        background: rgba(244, 63, 94, 0.34);
        color: #ffffff;
      }
      .ms-gp-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .ms-gp-vol {
        flex: 1;
        min-width: 60px;
        appearance: none;
        height: 4px;
        border-radius: 99px;
        background: rgba(255, 255, 255, 0.18);
        outline: none;
        cursor: pointer;
      }
      .ms-gp-vol::-webkit-slider-thumb {
        appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #c4b5fd;
        border: 2px solid #7c3aed;
        box-shadow: 0 0 6px rgba(139, 92, 246, 0.65);
        cursor: pointer;
      }
      .ms-gp-vol-val {
        min-width: 28px;
        text-align: right;
        font-size: 10.5px;
        font-weight: 600;
        color: #cbd5e1;
        font-variant-numeric: tabular-nums;
      }
      .ms-gp-note {
        font-size: 10px;
        color: #94a3b8;
      }
      .ms-gp-hidden { display: none !important; }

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

    const reloadBtn = document.createElement('button');
    reloadBtn.type = 'button';
    reloadBtn.className = 'ms-bar-btn ms-reload-btn';
    reloadBtn.setAttribute('title', 'Перезагрузить видео / стрим (если сбой или завис)');
    reloadBtn.innerHTML = `
      <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="23 4 23 10 17 10"></polyline>
        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
      </svg>
    `;

    gearBtn = document.createElement('button');
    gearBtn.type = 'button';
    gearBtn.className = 'ms-bar-btn ms-gear-btn';
    gearBtn.setAttribute('title', 'Настройки мини-окна: звук, качество, размер, яркость');
    gearBtn.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
      </svg>
    `;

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
    miniBar.appendChild(reloadBtn);
    miniBar.appendChild(gearBtn);
    miniBar.appendChild(returnBtn);
    miniBar.appendChild(closeBtn);

    // Compact Mini Gear Quick-Settings Popover
    gearPop = document.createElement('div');
    gearPop.className = 'ms-gear-pop';
    gearPop.innerHTML = `
      <div class="ms-gp-sec first">
        <div class="ms-gp-head">
          <span data-i18n="secSound"></span>
          <span class="ms-gp-badge" data-gp="res"></span>
        </div>
        <div class="ms-gp-row">
          <button type="button" class="ms-gp-btn icon-only" data-gp="play">⏸</button>
          <button type="button" class="ms-gp-btn icon-only" data-gp="mute">🔊</button>
          <input type="range" class="ms-gp-vol" data-gp="vol" min="0" max="100" value="100" />
          <span class="ms-gp-vol-val" data-gp="vol-val">100%</span>
        </div>
        <div class="ms-gp-row ms-gp-hidden" data-gp="live-row">
          <button type="button" class="ms-gp-btn live-btn flex1" data-gp="seek-live"></button>
        </div>
        <div class="ms-gp-row ms-gp-hidden" data-gp="vod-row">
          <button type="button" class="ms-gp-btn" data-gp="seek-back"></button>
          <button type="button" class="ms-gp-btn" data-gp="seek-fwd"></button>
          <button type="button" class="ms-gp-btn flex1" data-rate="1">1×</button>
          <button type="button" class="ms-gp-btn flex1" data-rate="1.25">1.25×</button>
          <button type="button" class="ms-gp-btn flex1" data-rate="1.5">1.5×</button>
          <button type="button" class="ms-gp-btn flex1" data-rate="2">2×</button>
        </div>
      </div>

      <div class="ms-gp-sec">
        <div class="ms-gp-head">
          <span data-i18n="secQuality"></span>
          <span class="ms-gp-badge" data-gp="q-active"></span>
        </div>
        <div class="ms-gp-chips" data-gp="q-list">
          <span class="ms-gp-note">...</span>
        </div>
      </div>

      <div class="ms-gp-sec">
        <div class="ms-gp-head"><span data-i18n="secSize"></span></div>
        <div class="ms-gp-row">
          <button type="button" class="ms-gp-btn flex1" data-size="360x202">S (360)</button>
          <button type="button" class="ms-gp-btn flex1" data-size="480x270">M (480)</button>
          <button type="button" class="ms-gp-btn flex1" data-size="640x360">L (640)</button>
        </div>
      </div>

      <div class="ms-gp-sec">
        <div class="ms-gp-head"><span data-i18n="secPicture"></span></div>
        <div class="ms-gp-row">
          <button type="button" class="ms-gp-btn flex1 active" data-fit="contain"></button>
          <button type="button" class="ms-gp-btn flex1" data-fit="cover"></button>
          <button type="button" class="ms-gp-btn active" data-bright="100">☀100</button>
          <button type="button" class="ms-gp-btn" data-bright="80">80</button>
          <button type="button" class="ms-gp-btn" data-bright="60">60</button>
        </div>
      </div>

      <div class="ms-gp-sec">
        <div class="ms-gp-head"><span data-i18n="secOpacity"></span></div>
        <div class="ms-gp-row">
          <button type="button" class="ms-gp-btn flex1 active" data-op="100">100%</button>
          <button type="button" class="ms-gp-btn flex1" data-op="85">85%</button>
          <button type="button" class="ms-gp-btn flex1" data-op="70">70%</button>
          <button type="button" class="ms-gp-btn flex1" data-op="50">50%</button>
        </div>
      </div>
    `;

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
    overlayShadow.appendChild(gearPop);
    overlayShadow.appendChild(resizeGrip);
    (document.documentElement || document.body).appendChild(overlayHost);
    applyOverlayLanguage();

    // Wire borderless mini-window HUD events
    const wakeMiniHud = (e) => {
      if (isInteractingMini && (!e || (e.buttons & 1) === 0)) {
        isInteractingMini = false;
      }
      if (!isInteractingMini) showMiniHud();
    };
    miniTopZone.addEventListener('mouseenter', wakeMiniHud);
    miniTopZone.addEventListener('mousemove', wakeMiniHud);

    miniBar.addEventListener('mouseenter', () => {
      isPointerOverHud = true;
      clearTimeout(hideHudTimer);
      showMiniHud();
    });
    miniBar.addEventListener('mouseleave', () => {
      isPointerOverHud = false;
      scheduleHideHud();
    });

    gearPop.addEventListener('mouseenter', () => {
      isPointerOverHud = true;
      clearTimeout(hideHudTimer);
    });
    gearPop.addEventListener('mouseleave', () => {
      isPointerOverHud = false;
      scheduleHideHud();
    });
    gearPop.addEventListener('mousedown', (e) => e.stopPropagation());
    gearPop.addEventListener('pointerdown', (e) => e.stopPropagation());
    gearPop.addEventListener('click', (e) => e.stopPropagation());

    dragHandle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      closeMiniGear();
      isInteractingMini = true;
      chrome.runtime.sendMessage({ type: 'DRAG_MINI_WINDOW', tag: currentMiniTag }).catch(() => {});
    });

    gearBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    reloadBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    reloadBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMiniGear();
      try {
        location.reload();
      } catch (_) {}
    });

    gearBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isGearOpen) closeMiniGear();
      else openMiniGear();
    });

    returnBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    returnBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMiniGear();
      chrome.runtime.sendMessage({ type: 'RETURN_MINI_WINDOW' }).catch(() => {});
    });

    closeBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeMiniGear();
      chrome.runtime.sendMessage({ type: 'CLOSE_MINI_WINDOW' }).catch(() => {});
    });

    wireMiniGearEvents();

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
      closeMiniGear();
      isInteractingMini = true;
      chrome.runtime
        .sendMessage({ type: 'RESIZE_MINI_WINDOW', tag: currentMiniTag })
        .catch(() => {});
    });

    const endInteract = () => {
      if (!isInteractingMini) return;
      isInteractingMini = false;
      if (inMiniWindow && window === window.top) scheduleReportMetrics();
    };
    window.addEventListener('mouseup', endInteract, { passive: true, capture: true });
    window.addEventListener('pointerup', endInteract, { passive: true, capture: true });
    window.addEventListener('pointercancel', endInteract, { passive: true, capture: true });
    window.addEventListener('blur', endInteract, { passive: true });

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
      closeMiniGear();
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
    if (isGearOpen) return;
    clearTimeout(hideHudTimer);
    if (miniBar) miniBar.classList.remove('visible');
    if (resizeGrip) resizeGrip.classList.remove('visible');
  }

  function scheduleHideHud() {
    clearTimeout(hideHudTimer);
    hideHudTimer = setTimeout(() => {
      if (!isPointerOverHud && !isGearOpen) hideMiniHud();
    }, 1800);
  }

  // =========================================================================
  // Mini Gear Popover Logic (Sound, Quality, Size Presets, Fit, Brightness, Opacity)
  // =========================================================================

  function relayToVideoFrame(payload) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(
          { type: 'MINI_GEAR_RELAY', frameId: miniVideoFrameId, payload },
          (res) => {
            if (chrome.runtime.lastError) resolve(null);
            else resolve(res || null);
          }
        );
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function runGearMediaAction(action, value) {
    const localVid = miniVideoFrameId === 0 ? findBestVideo() : null;
    if (localVid) {
      applyMediaControlToVideo(localVid, action, value);
      renderGearMediaUI(getBestVideoSummary());
      return;
    }
    const res = await relayToVideoFrame({ type: 'MEDIA_CONTROL', action, value });
    if (res && res.media) renderGearMediaUI(res.media);
  }

  async function queryGearState() {
    const localVid = miniVideoFrameId === 0 ? findBestVideo() : null;
    if (localVid || miniVideoFrameId === 0) {
      const media = getBestVideoSummary();
      const quality = (await requestMainWorld('GET_QUALITY')) || {
        supported: false,
        levels: [],
        current: 'auto',
        actualLabel: localVid && localVid.videoHeight ? `${localVid.videoHeight}p` : '',
        hasNativeMenu: false,
      };
      return { media, quality };
    }
    const remote = await relayToVideoFrame({ type: 'GET_GEAR_STATE' });
    return (
      remote || {
        media: { hasVideo: false },
        quality: { supported: false, levels: [], current: 'auto', actualLabel: '', hasNativeMenu: false },
      }
    );
  }

  async function applyGearQuality(qualityId) {
    if (miniVideoFrameId === 0) {
      const res = await requestMainWorld('SET_QUALITY', { qualityId });
      if (res && res.state) renderGearQualityUI(res.state);
      else refreshMiniGear();
    } else {
      const res = await relayToVideoFrame({ type: 'SET_FRAME_QUALITY', qualityId });
      if (res && res.state) renderGearQualityUI(res.state);
      else refreshMiniGear();
    }
  }

  async function openNativeSiteMenu() {
    closeMiniGear();
    if (miniVideoFrameId === 0) {
      await requestMainWorld('OPEN_NATIVE_MENU');
    } else {
      await relayToVideoFrame({ type: 'OPEN_NATIVE_MENU' });
    }
  }

  function renderGearMediaUI(media) {
    if (!gearPop || !media) return;
    const playBtn = gearPop.querySelector('[data-gp="play"]');
    const muteBtn = gearPop.querySelector('[data-gp="mute"]');
    const volSlider = gearPop.querySelector('[data-gp="vol"]');
    const volVal = gearPop.querySelector('[data-gp="vol-val"]');
    const liveRow = gearPop.querySelector('[data-gp="live-row"]');
    const vodRow = gearPop.querySelector('[data-gp="vod-row"]');

    if (playBtn) playBtn.textContent = media.playing ? '⏸' : '▶';
    if (muteBtn) muteBtn.textContent = media.muted ? '🔇' : '🔊';
    const v = media.muted ? 0 : typeof media.volume === 'number' ? media.volume : 100;
    if (volSlider) volSlider.value = String(v);
    if (volVal) volVal.textContent = `${v}%`;

    if (liveRow) liveRow.classList.toggle('ms-gp-hidden', !media.isLive);
    if (vodRow) vodRow.classList.toggle('ms-gp-hidden', Boolean(media.isLive));

    const curRate = Number(media.playbackRate || 1);
    for (const btn of gearPop.querySelectorAll('[data-rate]')) {
      btn.classList.toggle('active', Math.abs(Number(btn.dataset.rate) - curRate) < 0.05);
    }
  }

  function renderGearQualityUI(quality) {
    if (!gearPop) return;
    const list = gearPop.querySelector('[data-gp="q-list"]');
    const qActive = gearPop.querySelector('[data-gp="q-active"]');
    const resBadge = gearPop.querySelector('[data-gp="res"]');
    if (!list) return;

    const actual = (quality && quality.actualLabel) || '';
    if (resBadge) resBadge.textContent = actual;
    if (qActive) qActive.textContent = actual ? ct('nowPrefix', actual) : '';

    list.innerHTML = '';
    if (quality && quality.supported && Array.isArray(quality.levels) && quality.levels.length > 0) {
      for (const lvl of quality.levels) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ms-gp-btn' + (quality.current === lvl.id ? ' active' : '');
        btn.textContent = lvl.id === 'auto' ? ct('auto') : lvl.label;
        btn.dataset.quality = lvl.id;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          applyGearQuality(lvl.id);
        });
        list.appendChild(btn);
      }
      return;
    }

    if (quality && quality.hasNativeMenu) {
      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'ms-gp-btn flex1';
      openBtn.textContent = ct('openNativeMenu');
      openBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openNativeSiteMenu();
      });
      list.appendChild(openBtn);
    } else {
      const note = document.createElement('span');
      note.className = 'ms-gp-note';
      note.textContent = actual ? ct('streamManaged', actual) : ct('siteManaged');
      list.appendChild(note);
    }
  }

  function renderGearVisualPills() {
    if (!gearPop) return;
    for (const btn of gearPop.querySelectorAll('[data-fit]')) {
      btn.classList.toggle('active', btn.dataset.fit === miniFitMode);
    }
    for (const btn of gearPop.querySelectorAll('[data-bright]')) {
      btn.classList.toggle('active', Number(btn.dataset.bright) === miniBrightness);
    }
    for (const btn of gearPop.querySelectorAll('[data-op]')) {
      btn.classList.toggle('active', Number(btn.dataset.op) === miniOpacity);
    }
    const w = window.innerWidth;
    for (const btn of gearPop.querySelectorAll('[data-size]')) {
      const [tw] = btn.dataset.size.split('x').map(Number);
      btn.classList.toggle('active', Math.abs(w - tw) <= 24);
    }
  }

  async function refreshMiniGear() {
    if (!gearPop) return;
    renderGearVisualPills();
    const { media, quality } = await queryGearState();
    renderGearMediaUI(media);
    renderGearQualityUI(quality);
  }

  function openMiniGear() {
    if (!inMiniWindow || !gearPop || !gearBtn) return;
    isGearOpen = true;
    clearTimeout(hideHudTimer);
    gearBtn.classList.add('open');
    gearPop.classList.add('open');
    if (miniBar) miniBar.classList.add('visible');
    refreshMiniGear();
  }

  function closeMiniGear() {
    if (!isGearOpen) return;
    isGearOpen = false;
    if (gearBtn) gearBtn.classList.remove('open');
    if (gearPop) gearPop.classList.remove('open');
    scheduleHideHud();
  }

  function wireMiniGearEvents() {
    if (!gearPop) return;

    const playBtn = gearPop.querySelector('[data-gp="play"]');
    const muteBtn = gearPop.querySelector('[data-gp="mute"]');
    const volSlider = gearPop.querySelector('[data-gp="vol"]');
    const volVal = gearPop.querySelector('[data-gp="vol-val"]');
    const seekLive = gearPop.querySelector('[data-gp="seek-live"]');
    const seekBack = gearPop.querySelector('[data-gp="seek-back"]');
    const seekFwd = gearPop.querySelector('[data-gp="seek-fwd"]');

    playBtn.addEventListener('click', () => runGearMediaAction('playPause'));
    muteBtn.addEventListener('click', () => runGearMediaAction('muteToggle'));
    volSlider.addEventListener('input', () => {
      const val = Number(volSlider.value);
      volVal.textContent = `${val}%`;
      runGearMediaAction('setVolume', val);
    });
    seekLive.addEventListener('click', () => runGearMediaAction('seekLive'));
    seekBack.addEventListener('click', () => runGearMediaAction('seekBy', -10));
    seekFwd.addEventListener('click', () => runGearMediaAction('seekBy', 10));

    for (const btn of gearPop.querySelectorAll('[data-rate]')) {
      btn.addEventListener('click', () => {
        runGearMediaAction('setRate', Number(btn.dataset.rate));
      });
    }

    for (const btn of gearPop.querySelectorAll('[data-size]')) {
      btn.addEventListener('click', () => {
        const [width, height] = btn.dataset.size.split('x').map(Number);
        chrome.runtime
          .sendMessage({ type: 'RESIZE_MINI_PRESET', tag: currentMiniTag, width, height })
          .catch(() => {});
        for (const b of gearPop.querySelectorAll('[data-size]')) {
          b.classList.toggle('active', b === btn);
        }
      });
    }

    for (const btn of gearPop.querySelectorAll('[data-fit]')) {
      btn.addEventListener('click', () => {
        miniFitMode = btn.dataset.fit === 'cover' ? 'cover' : 'contain';
        applyLocalVideoVisuals(miniFitMode, miniBrightness);
        if (miniVideoFrameId !== 0) {
          relayToVideoFrame({ type: 'SET_VIDEO_VISUAL', fit: miniFitMode, brightness: miniBrightness });
        }
        renderGearVisualPills();
      });
    }

    for (const btn of gearPop.querySelectorAll('[data-bright]')) {
      btn.addEventListener('click', () => {
        miniBrightness = Number(btn.dataset.bright) || 100;
        applyLocalVideoVisuals(miniFitMode, miniBrightness);
        renderGearVisualPills();
      });
    }

    for (const btn of gearPop.querySelectorAll('[data-op]')) {
      btn.addEventListener('click', () => {
        miniOpacity = Number(btn.dataset.op) || 100;
        chrome.runtime
          .sendMessage({
            type: 'SET_MINI_OPACITY',
            tag: currentMiniTag,
            opacityPercent: miniOpacity,
          })
          .catch(() => {});
        renderGearVisualPills();
      });
    }

    // Close gear popover when clicking outside HUD or pressing Escape
    document.addEventListener(
      'mousedown',
      (e) => {
        if (!isGearOpen) return;
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
        if (path.includes(gearPop) || path.includes(gearBtn)) return;
        closeMiniGear();
      },
      true
    );

    document.addEventListener(
      'keydown',
      (e) => {
        if (isGearOpen && e.key === 'Escape') {
          e.stopPropagation();
          closeMiniGear();
        }
      },
      true
    );
  }

  function updateHoverButtonLabel() {
    if (!hoverPill || !hoverLabel) return;
    const isInPip =
      Boolean(document.pictureInPictureElement) &&
      (!hoveredVideo || document.pictureInPictureElement === hoveredVideo);

    if (isInPip) {
      hoverPill.classList.add('active-mini');
      hoverLabel.textContent = ct('returnLabel');
      hoverIconEnter.style.display = 'none';
      hoverIconExit.style.display = 'block';
    } else {
      hoverPill.classList.remove('active-mini');
      hoverLabel.textContent = ct('miniWindow');
      hoverIconEnter.style.display = 'block';
      hoverIconExit.style.display = 'none';
    }
  }

  function positionHoverButton(video) {
    if (!hoverPill) return;
    if (inMiniWindow || document.documentElement.classList.contains('miniscreen-mini') || document.fullscreenElement) {
      hoverPill.style.display = 'none';
      hideHoverButton(true);
      return;
    }
    hoverPill.style.display = '';

    const pillWidth = hoverPill.offsetWidth || 126;
    const pillHeight = hoverPill.offsetHeight || 34;
    const margin = 12;

    if (!video || !video.isConnected) return;
    const rect = video.getBoundingClientRect();
    if (rect.width < 200 || rect.height < 120) {
      hideHoverButton(true);
      return;
    }

    let left;
    let top;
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
    if (isInteractingMini) return;
    if (document.fullscreenElement) {
      hideHoverButton(true);
      hideMiniHud();
      return;
    }

    if (inMiniWindow || document.documentElement.classList.contains('miniscreen-mini')) {
      // Fast-path: if host is connected and HUD is already visible, only refresh the hide timer
      if (
        window === window.top &&
        overlayHost &&
        overlayHost.isConnected &&
        miniBar &&
        miniBar.classList.contains('visible')
      ) {
        scheduleHideHud();
        return;
      }
      hideHoverButton(true);
      if (hoverPill) hoverPill.style.display = 'none';
      if (window === window.top) {
        ensureOverlayUI();
        setMiniHudEnabled(true);
        showMiniHud();
      }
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
      // Self-heal if mouseup/blur was missed when releasing outside an unfocused mini-window!
      if (isInteractingMini) {
        if ((e.buttons & 1) === 0) {
          isInteractingMini = false;
          if (inMiniWindow && window === window.top) scheduleReportMetrics();
        } else {
          return;
        }
      }
      if (!inMiniWindow && (!settings.showHoverButton || siteDisabled || dismissedForSession)) return;
      lastPointer.x = e.clientX;
      lastPointer.y = e.clientY;
      const now = Date.now();
      if (now - lastPointerMoveAt >= 48) {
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
        if (!isInteractingMini) scheduleReportMetrics();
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
      <span>${ct('gesturePrompt')}</span>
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
      // Prune stale detached references so old DOM/React subtrees can be GC'd cleanly
      if (primaryKnownVideo && !primaryKnownVideo.isConnected) primaryKnownVideo = null;
      if (hoveredVideo && !hoveredVideo.isConnected) hoveredVideo = null;
      if (activePipVideo && !activePipVideo.isConnected) activePipVideo = null;
      for (const pv of Array.from(pendingRestoreVideos)) {
        if (!pv.isConnected) pendingRestoreVideos.delete(pv);
      }

      const vids = collectVideos(document);
      for (const v of vids) unlockVideo(v);
      if (vids.length > 0) primaryKnownVideo = vids[0];
      if (inMiniWindow && window === window.top && !isTaggedPlayerHealthy()) {
        ensureMiniPlayerReady();
      }
      reportStateToBackground(false);
    }, 450);
  }

  const onVideoReadyEvent = (e) => {
    if (e.target && e.target.tagName === 'VIDEO') {
      primaryKnownVideo = e.target;
      if (e.type === 'play') videoLastPlayingAt.set(e.target, Date.now());
      unlockVideo(e.target);
      if (inMiniWindow && window === window.top && !isTaggedPlayerHealthy()) {
        ensureMiniPlayerReady();
      }
      if (e.type === 'play') reportStateToBackground(true);
    }
  };
  document.addEventListener('play', onVideoReadyEvent, true);
  document.addEventListener('loadeddata', onVideoReadyEvent, true);
  document.addEventListener('canplay', onVideoReadyEvent, true);
  window.addEventListener('yt-navigate-finish', () => {
    if (inMiniWindow && window === window.top) {
      setTimeout(() => ensureMiniPlayerReady(), 120);
      setTimeout(() => ensureMiniPlayerReady(), 600);
    }
  });

  const observer = new MutationObserver((mutations) => {
    // Skip high-frequency Twitch/Kick chat DOM churn once video & player are healthy!
    const hasStableVideo = Boolean(primaryKnownVideo && primaryKnownVideo.isConnected);
    const hasStableMini = !inMiniWindow || isTaggedPlayerHealthy();
    if (hasStableVideo && hasStableMini) {
      for (const m of mutations) {
        if (!m.addedNodes) continue;
        for (const n of m.addedNodes) {
          if (n.nodeType === 1 && (n.tagName === 'VIDEO' || n.tagName === 'IFRAME')) {
            scanVideosDebounced();
            return;
          }
        }
      }
      return;
    }
    for (const m of mutations) {
      if (m.addedNodes && m.addedNodes.length > 0) {
        scanVideosDebounced();
        break;
      }
    }
  });

  // Avoid allocating MutationObserver in tiny ad/tracking sub-frames that have no videos!
  const isTinySubframe =
    window !== window.top &&
    window.innerWidth < 120 &&
    window.innerHeight < 80 &&
    document.querySelectorAll('video').length === 0;

  if (document.documentElement && !isTinySubframe) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  // =========================================================================
  // Extension Messaging
  // =========================================================================

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'ENTER_MINI_WINDOW_MODE') {
      enterMiniWindowMode(
        message.videoFrameId || 0,
        message.miniTag || '[MiniScreen]',
        Boolean(message.forceEco)
      );
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'PREPARE_MINI_RAM') {
      collapseHeavySitePanels();
      sendResponse({ ok: true });
      return;
    }

    if (message.type === 'RESTORE_MINI_RAM') {
      restoreHeavySitePanels();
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

    if (message.type === 'GET_GEAR_STATE') {
      (async () => {
        const media = getBestVideoSummary();
        const quality = (await requestMainWorld('GET_QUALITY')) || {
          supported: false,
          levels: [],
          current: 'auto',
          actualLabel: '',
          hasNativeMenu: false,
        };
        sendResponse({ media, quality });
      })();
      return true;
    }

    if (message.type === 'SET_FRAME_QUALITY') {
      requestMainWorld('SET_QUALITY', { qualityId: message.qualityId }).then((res) =>
        sendResponse(res || { ok: false })
      );
      return true;
    }

    if (message.type === 'SET_ECO_QUALITY') {
      requestMainWorld('SET_ECO_QUALITY').then((res) => sendResponse(res || { ok: false }));
      return true;
    }

    if (message.type === 'RESTORE_QUALITY') {
      requestMainWorld('RESTORE_QUALITY').then((res) => sendResponse(res || { ok: false }));
      return true;
    }

    if (message.type === 'OPEN_NATIVE_MENU') {
      requestMainWorld('OPEN_NATIVE_MENU').then((res) => sendResponse(res || { ok: false }));
      return true;
    }

    if (message.type === 'SET_VIDEO_VISUAL') {
      applyLocalVideoVisuals(message.fit || 'contain', message.brightness || 100);
      sendResponse({ ok: true });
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
        const applied = applyMediaControlToVideo(video, action, message.value);
        if (!applied) {
          sendResponse({ ok: false, reason: 'unknown-action' });
          return;
        }
        sendResponse({ ok: true, media: getBestVideoSummary() });
      } catch (err) {
        sendResponse({ ok: false, message: err.message });
      }
      return;
    }
  });

  function applyMediaControlToVideo(video, action, value) {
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
        const vol = Math.max(0, Math.min(1, Number(value) / 100));
        video.volume = vol;
        video.muted = vol === 0;
        break;
      }
      case 'setRate': {
        const rate = Math.max(0.25, Math.min(3, Number(value)));
        if (Number.isFinite(rate)) video.playbackRate = rate;
        break;
      }
      case 'seekBy': {
        const delta = Number(value) || 0;
        if (Number.isFinite(video.currentTime)) {
          const maxT = Number.isFinite(video.duration) ? video.duration : Infinity;
          video.currentTime = Math.max(0, Math.min(maxT, video.currentTime + delta));
        }
        break;
      }
      case 'seekLive': {
        if (video.buffered && video.buffered.length > 0) {
          const liveEdge = video.buffered.end(video.buffered.length - 1);
          if (Number.isFinite(liveEdge) && liveEdge > 1) {
            video.currentTime = Math.max(0, liveEdge - 0.35);
          }
        }
        if (video.paused) video.play().catch(() => {});
        break;
      }
      default:
        return false;
    }
    reportStateToBackground(true);
    return true;
  }

  // Boot (skip IPC in tiny ad/tracking sub-frames with zero videos to save memory)
  loadSettings();
  if (!isTinySubframe) {
    try {
      chrome.runtime.sendMessage({ type: 'GET_TAB_MINI_STATE' }, (res) => {
        if (chrome.runtime.lastError || !res) return;
        if (res.inMiniWindow) {
          enterMiniWindowMode(
            res.videoFrameId || 0,
            res.miniTag || '[MiniScreen]',
            Boolean(res.forceEco)
          );
        }
      });
    } catch (_) {}
    scanVideosDebounced();
  }
})();
