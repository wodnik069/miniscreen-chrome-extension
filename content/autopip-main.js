(() => {
  'use strict';

  if (window.__miniScreenMainLoaded) return;
  window.__miniScreenMainLoaded = true;

  // Block sites and Chrome from automatically triggering Picture-in-Picture on tab switch.
  // Mini-windows only open manually when the user clicks the MiniScreen button or presses Alt+P.
  const origSetActionHandler =
    typeof MediaSession !== 'undefined' &&
    MediaSession.prototype &&
    typeof MediaSession.prototype.setActionHandler === 'function'
      ? MediaSession.prototype.setActionHandler
      : null;

  function clearAutoPipHandler() {
    if (!origSetActionHandler || !('mediaSession' in navigator)) return;
    try {
      origSetActionHandler.call(navigator.mediaSession, 'enterpictureinpicture', null);
    } catch (_) {}
  }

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
})();
