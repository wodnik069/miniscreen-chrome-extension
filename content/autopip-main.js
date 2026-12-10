(() => {
  'use strict';

  if (window.__miniScreenMainLoaded) return;
  window.__miniScreenMainLoaded = true;

  const state = {
    autoPip: false,
    enabledForSite: true,
    ownedByOtherTab: false,
    suppressUntil: 0,
    siteHandler: null,
  };

  let suppressRestoreTimer = null;

  function isAutoPipAllowed() {
    return (
      state.autoPip &&
      state.enabledForSite &&
      !state.ownedByOtherTab &&
      Date.now() >= state.suppressUntil
    );
  }

  function collectVideos(root, result = []) {
    if (!root) return result;
    try {
      const vids = root.querySelectorAll('video');
      for (const v of vids) result.push(v);
      const all = root.querySelectorAll('*');
      for (const el of all) {
        if (el.shadowRoot) {
          collectVideos(el.shadowRoot, result);
        }
      }
    } catch (_) {
      // Ignore closed/inaccessible roots
    }
    return result;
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
      // Ignore read-only edge cases
    }
  }

  function scoreVideo(video) {
    const rect = video.getBoundingClientRect();
    if (rect.width < 60 || rect.height < 40) return -1;
    if (video.readyState === 0) return -1;

    let score = rect.width * rect.height;
    if (!video.paused && !video.ended) score += 10_000_000;
    if (!video.muted && video.volume > 0) score += 5_000_000;
    if (video.videoWidth > 0 && video.videoHeight > 0) score += 1_000_000;

    const inView =
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth;
    if (inView) score += 250_000;

    return score;
  }

  function findBestPlayingVideo() {
    const videos = collectVideos(document);
    let best = null;
    let bestScore = -1;

    for (const v of videos) {
      unlockVideo(v);
      if (v.paused || v.ended || v.readyState < 2) continue;
      const s = scoreVideo(v);
      if (s > bestScore) {
        bestScore = s;
        best = v;
      }
    }
    return best;
  }

  const origSetActionHandler =
    typeof MediaSession !== 'undefined' &&
    MediaSession.prototype &&
    typeof MediaSession.prototype.setActionHandler === 'function'
      ? MediaSession.prototype.setActionHandler
      : null;

  async function miniScreenAutoPipHandler(details) {
    // Never hijack an active PiP window owned by another tab or during an intentional tab switch
    if (!isAutoPipAllowed()) return;
    if (document.pictureInPictureElement) return;

    // Notify isolated content script that PiP is being entered automatically
    document.dispatchEvent(new CustomEvent('miniscreen:auto-pip-entering'));

    // If the site itself provided an enterpictureinpicture handler, try it first
    if (typeof state.siteHandler === 'function') {
      try {
        await state.siteHandler(details);
        if (document.pictureInPictureElement) return;
      } catch (_) {
        // Fall back to direct video PiP below
      }
    }

    const video = findBestPlayingVideo();
    if (!video) return;

    unlockVideo(video);
    try {
      await video.requestPictureInPicture();
    } catch (_) {
      // Browser may block auto-PiP if site permission or MEI threshold isn't met
    }
  }

  function applyAutoPipRegistration() {
    if (!origSetActionHandler || !('mediaSession' in navigator)) return;
    try {
      if (isAutoPipAllowed()) {
        origSetActionHandler.call(
          navigator.mediaSession,
          'enterpictureinpicture',
          miniScreenAutoPipHandler
        );
      } else {
        // Explicitly unregister so Chrome cannot trigger Auto-PiP on this tab
        // while another tab owns the mini-window or during tab handoff!
        origSetActionHandler.call(
          navigator.mediaSession,
          'enterpictureinpicture',
          null
        );
      }
    } catch (_) {
      // Older Chrome versions without MediaSession 'enterpictureinpicture' support
    }
  }

  // Intercept MediaSession.setActionHandler so sites (YouTube/Twitch/Kick)
  // respect our multi-tab PiP coordination.
  if (origSetActionHandler) {
    try {
      MediaSession.prototype.setActionHandler = function (action, handler) {
        if (action === 'enterpictureinpicture') {
          state.siteHandler = typeof handler === 'function' ? handler : null;
          if (isAutoPipAllowed()) {
            return origSetActionHandler.call(
              this,
              'enterpictureinpicture',
              miniScreenAutoPipHandler
            );
          }
          // When another tab owns PiP or Auto-PiP is disabled/suppressed, block site Auto-PiP hijack too
          if (state.ownedByOtherTab || Date.now() < state.suppressUntil || !state.autoPip) {
            return origSetActionHandler.call(this, 'enterpictureinpicture', null);
          }
        }
        return origSetActionHandler.call(this, action, handler);
      };
    } catch (_) {
      // Ignore if MediaSession prototype is non-configurable
    }
  }

  // Listen for configuration & global multi-tab state updates from isolated content script
  document.addEventListener('miniscreen:config', (event) => {
    const detail = event && event.detail;
    if (!detail || typeof detail !== 'object') return;
    if (typeof detail.autoPip === 'boolean') state.autoPip = detail.autoPip;
    if (typeof detail.enabledForSite === 'boolean') {
      state.enabledForSite = detail.enabledForSite;
    }
    if (typeof detail.ownedByOtherTab === 'boolean') {
      state.ownedByOtherTab = detail.ownedByOtherTab;
    }
    if (typeof detail.suppressUntil === 'number') {
      state.suppressUntil = Math.max(state.suppressUntil, detail.suppressUntil);
    }

    clearTimeout(suppressRestoreTimer);
    const remaining = state.suppressUntil - Date.now();
    if (remaining > 0) {
      suppressRestoreTimer = setTimeout(() => {
        applyAutoPipRegistration();
      }, remaining + 50);
    }

    applyAutoPipRegistration();
  });

  // Unlock videos & refresh Auto-PiP registration as soon as playback starts
  const onVideoPlayback = (event) => {
    const target = event.target;
    if (target && target.tagName === 'VIDEO') {
      unlockVideo(target);
      applyAutoPipRegistration();
    }
  };

  document.addEventListener('play', onVideoPlayback, true);
  document.addEventListener('playing', onVideoPlayback, true);
  document.addEventListener('loadedmetadata', onVideoPlayback, true);

  applyAutoPipRegistration();
})();
