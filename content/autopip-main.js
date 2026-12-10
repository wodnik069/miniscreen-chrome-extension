(() => {
  'use strict';

  const MAIN_VERSION = '3.7.0';
  if (window.__miniScreenMainVersion === MAIN_VERSION) return;
  window.__miniScreenMainVersion = MAIN_VERSION;

  // =========================================================================
  // 1. Block Automatic Picture-in-Picture (Manual-Only Policy, install once)
  // =========================================================================
  if (!window.__miniScreenPipBlocked) {
    window.__miniScreenPipBlocked = true;
    const origSetActionHandler =
      typeof MediaSession !== 'undefined' &&
      MediaSession.prototype &&
      typeof MediaSession.prototype.setActionHandler === 'function'
        ? MediaSession.prototype.setActionHandler
        : null;

    const clearAutoPipHandler = () => {
      if (!origSetActionHandler || !('mediaSession' in navigator)) return;
      try {
        origSetActionHandler.call(navigator.mediaSession, 'enterpictureinpicture', null);
      } catch (_) {}
    };

    if (origSetActionHandler) {
      try {
        MediaSession.prototype.setActionHandler = function (action, handler) {
          if (action === 'enterpictureinpicture') {
            return origSetActionHandler.call(this, 'enterpictureinpicture', null);
          }
          return origSetActionHandler.call(this, action, handler);
        };
      } catch (_) {}
    }

    const onPlayback = (event) => {
      const target = event.target;
      if (target && target.tagName === 'VIDEO') {
        try {
          if (target.disablePictureInPicture) target.disablePictureInPicture = false;
          if (target.hasAttribute('disablepictureinpicture')) {
            target.removeAttribute('disablepictureinpicture');
          }
        } catch (_) {}
        clearAutoPipHandler();
      }
    };

    document.addEventListener('play', onPlayback, true);
    document.addEventListener('playing', onPlayback, true);
    clearAutoPipHandler();
  }

  // =========================================================================
  // 2. Universal MAIN-World Video Quality & Player Discovery Bridge
  //    Supports YouTube (#movie_player), Twitch/Kick (Amazon IVS via React/Vue/DOM),
  //    HLS.js, Video.js qualityLevels, and native player gear fallback.
  // =========================================================================

  const YT_LABELS = {
    highres: '4K+',
    hd2880: '2880p',
    hd2160: '4K',
    hd1440: '1440p',
    hd1080: '1080p',
    hd720: '720p',
    large: '480p',
    medium: '360p',
    small: '240p',
    tiny: '144p',
    auto: 'Авто',
  };

  let ytManualChoice = 'auto';
  let savedPreEcoQuality = null;

  function findBestVideoMain() {
    const videos = Array.from(document.querySelectorAll('video'));
    let best = null;
    let bestScore = -1;
    for (const v of videos) {
      const r = v.getBoundingClientRect();
      if (r.width < 40 || r.height < 30) continue;
      let s = r.width * r.height;
      if (!v.paused && !v.ended) s += 1e7;
      if (v.videoWidth > 0) s += 1e6;
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best || videos[0] || null;
  }

  function isIvsPlayerLike(obj) {
    return (
      obj &&
      typeof obj === 'object' &&
      typeof obj.getQualities === 'function' &&
      typeof obj.setQuality === 'function'
    );
  }

  function isHlsLike(obj) {
    return (
      obj &&
      typeof obj === 'object' &&
      Array.isArray(obj.levels) &&
      obj.levels.length > 0 &&
      ('currentLevel' in obj || 'nextLevel' in obj)
    );
  }

  function isVideoJsQualityLike(obj) {
    return (
      obj &&
      typeof obj === 'object' &&
      typeof obj.qualityLevels === 'function'
    );
  }

  function unwrapPlayerCandidate(rootObj) {
    if (!rootObj || typeof rootObj !== 'object') return null;
    if (isIvsPlayerLike(rootObj)) return { kind: 'ivs', player: rootObj };
    if (isHlsLike(rootObj)) return { kind: 'hls', player: rootObj };
    if (isVideoJsQualityLike(rootObj)) return { kind: 'vjs', player: rootObj };

    const subKeys = [
      'mediaPlayerInstance',
      'player',
      'ivsPlayer',
      'core',
      'hls',
      '_hls',
      'hlsPlayer',
      'videoPlayer',
      'playerRef',
      'current',
      'tech_',
    ];
    for (const k of subKeys) {
      let sub;
      try {
        sub = rootObj[k];
      } catch (_) {
        continue;
      }
      if (!sub || typeof sub !== 'object') continue;
      if (isIvsPlayerLike(sub)) return { kind: 'ivs', player: sub };
      if (isHlsLike(sub)) return { kind: 'hls', player: sub };
      if (isVideoJsQualityLike(sub)) return { kind: 'vjs', player: sub };
      if (sub.current && typeof sub.current === 'object') {
        if (isIvsPlayerLike(sub.current)) return { kind: 'ivs', player: sub.current };
        if (isHlsLike(sub.current)) return { kind: 'hls', player: sub.current };
      }
      if (sub.core && isIvsPlayerLike(sub.core)) return { kind: 'ivs', player: sub.core };
    }
    return null;
  }

  function scanObjectGraph(seedObjects) {
    const visited = new WeakSet();
    const queue = [];
    for (const s of seedObjects) {
      if (s && typeof s === 'object' && !visited.has(s)) {
        visited.add(s);
        queue.push({ obj: s, depth: 0 });
      }
    }

    let steps = 0;
    const MAX_STEPS = 280;
    const MAX_DEPTH = 4;

    while (queue.length > 0 && steps < MAX_STEPS) {
      const { obj, depth } = queue.shift();
      steps++;

      const hit = unwrapPlayerCandidate(obj);
      if (hit) return hit;
      if (depth >= MAX_DEPTH) continue;

      let keys;
      try {
        keys = Object.keys(obj);
      } catch (_) {
        continue;
      }

      for (let i = 0; i < keys.length && i < 40; i++) {
        const k = keys[i];
        if (k === 'window' || k === 'self' || k === 'parent' || k === 'top' || k === 'document') {
          continue;
        }
        let val;
        try {
          val = obj[k];
        } catch (_) {
          continue;
        }
        if (
          val &&
          typeof val === 'object' &&
          !(val instanceof Node) &&
          !(val instanceof Window) &&
          !visited.has(val)
        ) {
          visited.add(val);
          queue.push({ obj: val, depth: depth + 1 });
        }
      }
    }
    return null;
  }

  let cachedEngine = null;
  let cachedEngineAt = 0;
  let cachedEngineClearTimer = null;

  function findEngineInstance() {
    if (cachedEngine && Date.now() - cachedEngineAt < 2000) {
      return cachedEngine;
    }
    const found = findEngineInstanceUncached();
    cachedEngine = found;
    cachedEngineAt = Date.now();
    // Auto-release strong reference after 2.5s so old SPA player/React fibers can be GC'd!
    clearTimeout(cachedEngineClearTimer);
    cachedEngineClearTimer = setTimeout(() => {
      cachedEngine = null;
    }, 2500);
    return found;
  }

  function findEngineInstanceUncached() {
    // 1. YouTube native #movie_player API
    const yt = document.getElementById('movie_player') || document.querySelector('.html5-video-player');
    if (yt && typeof yt.getAvailableQualityLevels === 'function') {
      return { kind: 'youtube', player: yt };
    }

    // 2. Video.js global registry (often used on Kick / custom HLS sites)
    try {
      if (typeof window.videojs === 'function' && typeof window.videojs.getAllPlayers === 'function') {
        const players = window.videojs.getAllPlayers() || [];
        for (const p of players) {
          const hit = unwrapPlayerCandidate(p);
          if (hit) return hit;
          if (p && p.tech_ && p.tech_.vhs) {
            const h2 = unwrapPlayerCandidate(p.tech_);
            if (h2) return h2;
          }
        }
      }
    } catch (_) {}

    // 3. Collect DOM & React/Vue fiber seeds around <video> and player containers
    const seeds = [];
    const video = findBestVideoMain();
    const domNodes = [];
    if (video) {
      let cur = video;
      for (let d = 0; d < 10 && cur && cur !== document.documentElement; d++) {
        domNodes.push(cur);
        cur = cur.parentElement;
      }
    }
    const extraSel = [
      '[data-a-target="video-player"]',
      '.video-player__container',
      '#video-player',
      '[data-testid="video-player"]',
      '.video-js',
    ];
    for (const sel of extraSel) {
      const el = document.querySelector(sel);
      if (el && !domNodes.includes(el)) domNodes.push(el);
    }

    for (const node of domNodes) {
      try {
        const ownKeys = Object.keys(node);
        for (const k of ownKeys) {
          const val = node[k];
          if (!val || typeof val !== 'object') continue;
          if (
            k.startsWith('__reactFiber$') ||
            k.startsWith('__reactInternalInstance$')
          ) {
            let fiber = val;
            for (let hops = 0; hops < 45 && fiber; hops++) {
              if (fiber.memoizedProps) seeds.push(fiber.memoizedProps);
              if (fiber.stateNode && !(fiber.stateNode instanceof Node)) {
                seeds.push(fiber.stateNode);
              }
              let st = fiber.memoizedState;
              let stGuard = 0;
              while (st && stGuard++ < 8) {
                if (st.memoizedState && typeof st.memoizedState === 'object') {
                  seeds.push(st.memoizedState);
                }
                st = st.next;
              }
              fiber = fiber.return;
            }
          } else if (
            k.startsWith('__reactProps$') ||
            k === '__vue__' ||
            k === '__vueParentComponent' ||
            k === 'player' ||
            k === 'hls' ||
            k === '_hls'
          ) {
            seeds.push(val);
          }
        }
      } catch (_) {}
    }

    const found = scanObjectGraph(seeds);
    if (found) return found;

    return null;
  }

  function formatIvsLabel(q) {
    if (!q) return '';
    if (q.name && typeof q.name === 'string') return q.name;
    const h = q.height || 0;
    const fps = q.framerate ? Math.round(q.framerate) : 0;
    if (h > 0) return fps >= 48 ? `${h}p${fps}` : `${h}p`;
    return 'HD';
  }

  function getQualityState() {
    const video = findBestVideoMain();
    const resLabel =
      video && video.videoHeight > 0 ? `${video.videoHeight}p` : '';

    const engine = findEngineInstance();
    if (engine) {
      try {
        if (engine.kind === 'youtube') {
          const yt = engine.player;
          const raw = yt.getAvailableQualityLevels() || [];
          const levels = [];
          const seen = new Set();
          levels.push({ id: 'auto', label: 'Авто' });
          seen.add('auto');
          for (const q of raw) {
            if (!q || seen.has(q)) continue;
            seen.add(q);
            levels.push({ id: q, label: YT_LABELS[q] || q });
          }
          const actual =
            typeof yt.getPlaybackQuality === 'function' ? yt.getPlaybackQuality() : '';
          const current = ytManualChoice === 'auto' ? 'auto' : actual || ytManualChoice;
          return {
            supported: levels.length > 1,
            source: 'youtube',
            levels,
            current,
            actualLabel: YT_LABELS[actual] || resLabel,
            hasNativeMenu: hasLikelyNativeMenu(),
          };
        }

        if (engine.kind === 'ivs') {
          const p = engine.player;
          const raw = p.getQualities() || [];
          const sorted = raw
            .slice()
            .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0));
          const levels = [{ id: 'auto', label: 'Авто' }];
          const seenNames = new Set();
          for (const q of sorted) {
            const lbl = formatIvsLabel(q);
            if (!lbl || seenNames.has(lbl)) continue;
            seenNames.add(lbl);
            levels.push({ id: lbl, label: lbl });
          }
          const isAuto =
            typeof p.isAutoQualityMode === 'function' ? Boolean(p.isAutoQualityMode()) : false;
          const curObj = typeof p.getQuality === 'function' ? p.getQuality() : null;
          const curLbl = formatIvsLabel(curObj);
          return {
            supported: levels.length > 1,
            source: 'ivs',
            levels,
            current: isAuto ? 'auto' : curLbl || 'auto',
            actualLabel: curLbl || resLabel,
            hasNativeMenu: hasLikelyNativeMenu(),
          };
        }

        if (engine.kind === 'hls') {
          const hls = engine.player;
          const byHeight = new Map();
          hls.levels.forEach((lvl, idx) => {
            const h = lvl.height || 0;
            const lbl = lvl.name || (h > 0 ? `${h}p` : `Уровень ${idx + 1}`);
            if (!byHeight.has(lbl)) byHeight.set(lbl, { id: String(idx), label: lbl, height: h });
          });
          const sorted = Array.from(byHeight.values()).sort((a, b) => b.height - a.height);
          const levels = [{ id: 'auto', label: 'Авто' }, ...sorted.map(({ id, label }) => ({ id, label }))];
          const isAuto = hls.autoLevelEnabled || hls.currentLevel === -1;
          const curIdx = hls.currentLevel;
          const curLvl = curIdx >= 0 && hls.levels[curIdx] ? hls.levels[curIdx] : null;
          const curLbl = curLvl ? curLvl.name || (curLvl.height ? `${curLvl.height}p` : '') : resLabel;
          return {
            supported: levels.length > 1,
            source: 'hls',
            levels,
            current: isAuto ? 'auto' : String(curIdx),
            actualLabel: curLbl || resLabel,
            hasNativeMenu: hasLikelyNativeMenu(),
          };
        }

        if (engine.kind === 'vjs') {
          const ql = engine.player.qualityLevels();
          const items = [];
          let enabledCount = 0;
          let singleEnabledId = 'auto';
          for (let i = 0; i < ql.length; i++) {
            const item = ql[i];
            if (item.enabled) {
              enabledCount++;
              singleEnabledId = String(i);
            }
            const h = item.height || 0;
            items.push({ id: String(i), label: h > 0 ? `${h}p` : `Q${i + 1}`, height: h });
          }
          items.sort((a, b) => b.height - a.height);
          const levels = [{ id: 'auto', label: 'Авто' }, ...items.map(({ id, label }) => ({ id, label }))];
          return {
            supported: levels.length > 1,
            source: 'vjs',
            levels,
            current: enabledCount === 1 ? singleEnabledId : 'auto',
            actualLabel: resLabel,
            hasNativeMenu: hasLikelyNativeMenu(),
          };
        }
      } catch (_) {}
    }

    return {
      supported: false,
      source: 'none',
      levels: [],
      current: 'auto',
      actualLabel: resLabel,
      hasNativeMenu: hasLikelyNativeMenu(),
    };
  }

  function setQuality(qualityId) {
    const engine = findEngineInstance();
    if (!engine) return { ok: false, reason: 'no-engine' };

    try {
      if (engine.kind === 'youtube') {
        const yt = engine.player;
        ytManualChoice = qualityId;
        if (qualityId === 'auto') {
          if (typeof yt.setPlaybackQualityRange === 'function') {
            yt.setPlaybackQualityRange('tiny', 'highres');
          }
          if (typeof yt.setPlaybackQuality === 'function') {
            yt.setPlaybackQuality('auto');
          }
        } else {
          if (typeof yt.setPlaybackQualityRange === 'function') {
            yt.setPlaybackQualityRange(qualityId, qualityId);
          }
          if (typeof yt.setPlaybackQuality === 'function') {
            yt.setPlaybackQuality(qualityId);
          }
        }
        return { ok: true, state: getQualityState() };
      }

      if (engine.kind === 'ivs') {
        const p = engine.player;
        if (qualityId === 'auto') {
          if (typeof p.setAutoQualityMode === 'function') p.setAutoQualityMode(true);
        } else {
          const list = p.getQualities() || [];
          const match = list.find((q) => formatIvsLabel(q) === qualityId);
          if (!match) return { ok: false, reason: 'not-found' };
          if (typeof p.setAutoQualityMode === 'function') {
            try { p.setAutoQualityMode(false); } catch (_) {}
          }
          p.setQuality(match);
        }
        return { ok: true, state: getQualityState() };
      }

      if (engine.kind === 'hls') {
        const hls = engine.player;
        const idx = qualityId === 'auto' ? -1 : Number(qualityId);
        if (Number.isFinite(idx)) {
          if ('currentLevel' in hls) hls.currentLevel = idx;
          if ('nextLevel' in hls) hls.nextLevel = idx;
        }
        return { ok: true, state: getQualityState() };
      }

      if (engine.kind === 'vjs') {
        const ql = engine.player.qualityLevels();
        const target = qualityId === 'auto' ? -1 : Number(qualityId);
        for (let i = 0; i < ql.length; i++) {
          ql[i].enabled = target === -1 || i === target;
        }
        return { ok: true, state: getQualityState() };
      }
    } catch (err) {
      return { ok: false, reason: err && err.message ? err.message : 'error' };
    }

    return { ok: false, reason: 'unsupported' };
  }

  function findNativeSettingsButton() {
    const selectors = [
      'button[data-a-target="player-settings-button"]', // Twitch
      '.ytp-settings-button', // YouTube
      'button[aria-label*="Settings" i]', // Kick / generic EN
      'button[aria-label*="Настройк" i]', // Kick / VK / generic RU
      'button[aria-label*="Quality" i]',
      'button[aria-label*="Качеств" i]',
      '[data-testid*="settings" i]',
      '[data-testid*="quality" i]',
      '.vjs-quality-selector button',
    ];
    for (const sel of selectors) {
      const candidates = document.querySelectorAll(sel);
      for (const el of candidates) {
        if (!el || !el.isConnected) continue;
        if (
          sel.includes('player-settings-button') ||
          sel.includes('ytp-settings-button') ||
          el.closest(
            '[data-miniscreen-player], #movie_player, [data-a-target="video-player"], .video-player__container, .video-player, #video-player, [data-testid="video-player"], .video-js'
          )
        ) {
          return el;
        }
      }
    }
    return null;
  }

  function hasLikelyNativeMenu() {
    if (findNativeSettingsButton()) return true;
    const h = (location.hostname || '').toLowerCase();
    return h.endsWith('twitch.tv') || h.endsWith('kick.com') || h.endsWith('youtube.com');
  }

  function openNativeSettingsMenu() {
    const wakePlayer = () => {
      const target =
        document.querySelector('[data-miniscreen-player], [data-a-target="video-player"], #movie_player, video') ||
        document.body;
      if (target) {
        const r = target.getBoundingClientRect();
        target.dispatchEvent(
          new MouseEvent('mousemove', {
            bubbles: true,
            clientX: r.left + r.width / 2,
            clientY: r.top + r.height / 2,
          })
        );
      }
    };

    const tryClick = () => {
      const btn = findNativeSettingsButton();
      if (!btn) return false;
      try {
        btn.click();
        if (btn.getAttribute('data-a-target') === 'player-settings-button') {
          setTimeout(() => {
            const qItem = document.querySelector('button[data-a-target="player-settings-menu-item-quality"]');
            if (qItem) qItem.click();
          }, 80);
        }
        return true;
      } catch (_) {
        return false;
      }
    };

    wakePlayer();
    if (tryClick()) return { ok: true };
    setTimeout(() => {
      wakePlayer();
      tryClick();
    }, 90);
    return { ok: true };
  }

  function pickEcoQualityId(qState) {
    if (!qState || !qState.supported || !Array.isArray(qState.levels)) return null;
    // Pick highest quality with height <= 480p (ideal sharp 1:1 quality for 480x270 mini-window at 3x lower CPU!)
    let bestId = null;
    let bestHeight = 0;
    for (const lvl of qState.levels) {
      if (!lvl || lvl.id === 'auto') continue;
      const m = String(lvl.label || '').match(/(\d{3,4})p/i);
      const h = m ? Number(m[1]) : 0;
      if (h > 0 && h <= 480 && h > bestHeight) {
        bestHeight = h;
        bestId = lvl.id;
      }
    }
    return bestId;
  }

  function applyEcoQuality() {
    const v = findBestVideoMain();
    // Avoid disturbing a player whose manifest/decoder hasn't settled yet (wait for readyState >= 2)
    if (v && v.readyState < 2 && !(v.videoWidth > 0)) {
      return { ok: false, reason: 'not-ready' };
    }
    const cur = getQualityState();
    if (!cur || !cur.supported) return { ok: false, reason: 'unsupported' };
    const targetId = pickEcoQualityId(cur);
    if (!targetId) return { ok: false, reason: 'no-eco-level' };
    if (savedPreEcoQuality === null) {
      savedPreEcoQuality = cur.current || 'auto';
    }
    if (cur.current === targetId) return { ok: true, state: cur };
    return setQuality(targetId);
  }

  function restorePreEcoQuality() {
    if (savedPreEcoQuality === null) return { ok: false, reason: 'none-saved' };
    const restoreId = savedPreEcoQuality;
    savedPreEcoQuality = null;
    return setQuality(restoreId);
  }

  // Upgrade-safe listener registration (replaces older versions cleanly on extension reload!)
  if (typeof window.__miniScreenMainListener === 'function') {
    window.removeEventListener('__MS_MAIN_REQ__', window.__miniScreenMainListener);
  }
  window.__miniScreenMainListener = (ev) => {
    const detail = ev && ev.detail;
    if (!detail || !detail.reqId || !detail.action) return;
    let result = null;
    try {
      if (detail.action === 'GET_QUALITY') {
        result = getQualityState();
      } else if (detail.action === 'SET_QUALITY') {
        savedPreEcoQuality = null;
        result = setQuality(detail.qualityId);
      } else if (detail.action === 'SET_ECO_QUALITY') {
        result = applyEcoQuality();
      } else if (detail.action === 'RESTORE_QUALITY') {
        result = restorePreEcoQuality();
      } else if (detail.action === 'OPEN_NATIVE_MENU') {
        result = openNativeSettingsMenu();
      }
    } catch (err) {
      result = { ok: false, error: String(err) };
    }
    window.dispatchEvent(
      new CustomEvent('__MS_MAIN_RES__', {
        detail: { reqId: detail.reqId, result },
      })
    );
  };
  window.addEventListener('__MS_MAIN_REQ__', window.__miniScreenMainListener);
})();
