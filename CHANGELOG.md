# Changelog (Evolution `v1.0.0` → `v3.8.0`)

This document records the complete engineering evolution of **MiniScreen** — from an initial single-window Picture-in-Picture prototype to an optimized multi-window system supporting **unlimited 0-pixel-chrome borderless floating mini-windows**, deep CPU/GPU/RAM savings, and hardware VSync-locked dragging above browser tabs, desktop apps, and DirectX 12 borderless-windowed games on Windows 10/11.

---

## [3.8.0] — Full English Localization & Instant `EN / RU` UI Switcher

### What Changed
- **Instant `EN / RU` language switcher in the popup header:** One click switches the entire UI live across:
  - Extension popup (`popup/popup.html`, `popup/popup.js`) — all cards, controls, status badges, toasts, and tips.
  - In-window overlays (`content/content.js`) — video hover button (`Mini-window` / `Return`), top HUD bar (`Drag`, tooltips for `↻`/`⚙`/`↩`/`×`), entire Mini Gear (`⚙`) popover, and resize tooltip across all open tabs without reloading.
  - Right-click context menu (`background.js`) and Windows system tray menu + balloon notifications (`windows-helper/MiniScreenHelper.cs` v3.8.0, synced via `POST /config` and persisted in Registry).
  - Auto-detects browser/OS locale on fresh install (`en` default for non-Russian systems, `ru` for Russian systems).
- **Cleaned up UI copy & English launcher scripts:** Removed game-specific references in favor of universal `DX12 / borderless games` wording, translated `manifest.json` and `build_helper.bat`, and replaced Cyrillic batch scripts with `Start_AlwaysOnTop.bat` and `Toggle_Autostart.bat`.
- **Full English GitHub documentation:** Rewrote `README.md` with a step-by-step installation & usage guide, translated `CHANGELOG.md`, and updated GitHub releases to English.

---

## [3.7.0] — YouTube Black Screen Fix, Zero-Copy GPU Overlays & 5–11 Stream Stability

### Root Causes Diagnosed
1. **100% Black Screen on YouTube (with channel watermark still visible):** On YouTube, `<video class="video-stream html5-main-video">` (`position: absolute`) lives inside `<div class="html5-video-container">`, which defaults to **`position: relative; height: 0px`** (YouTube normally sizes `<video>` in explicit pixels via inline `style`). Applying `height: 100% !important` on `<video>` evaluated `100% × 0px = 0px`, collapsing every YouTube video to `480×0` while YouTube's inline `top`/`left` offsets shifted frames out of view.
2. **Stream decode failures at 8–11 simultaneous mini-windows:**
   - Unconditional `filter: brightness(var(--ms-bright, 1)) !important` remained active even at default `100%` brightness, disqualifying Windows DirectComposition zero-copy hardware video overlays and allocating an extra offscreen D3D11 render target per mini-window.
   - Running 8–11 concurrent `1080p60` streams on an integrated GPU (`512 MB` dedicated VRAM) exhausted `D3D11VideoDecoder` hardware sessions and VRAM (`> 1 GB` GPU process), triggering `MEDIA_ERR_DECODE` (Twitch `#3000`/`#4000` errors or black/stalled players).

### Fixes Implemented
- **Bulletproof YouTube & wrapper-player layout fix (`content/content.js`):** `tagPlayerForCinema()` tags the active `<video>` with `data-miniscreen-video` and all intermediate wrappers up to `[data-miniscreen-player]` (including YouTube `.html5-video-container`) with `data-miniscreen-video-wrap` (`width: 100%; height: 100%`), while pinning `<video>` to `position: absolute; inset: 0; top: 0; left: 0; width: 100%; height: 100%; transform: none`. `isTaggedPlayerHealthy()` now verifies the `<video>` element's own bounding rect (`>= 80×45`) and reacts to `loadeddata`, `canplay`, and `yt-navigate-finish`.
- **Zero-copy DirectComposition GPU overlays restored (`miniscreen-dimmed`):** `filter: brightness(...)` is now applied **only** when dimmed below `100%`; default `100%` uses `filter: none`.
- **Automatic multi-stream decoder protection at `5+` mini-windows (`background.js`, `autopip-main.js`, `content.js`):** Opening `5+` mini-windows simultaneously engages safe staggered `480p` Eco protection (waiting for `readyState >= 2`, reducing GPU/VRAM load 3–5×, and auto-restoring full quality on return), with extended 7-second self-healing retries for heavy tab loads.
- **In-window Reload (`↻`) button + seamless 2.5 s title grace period (`MiniScreenHelper.cs` v3.7.0):** Reloads any stalled stream in place via `↻` in `[ ⠿ Drag | ↻ | ⚙ | ↩ | × ]` without detaching the borderless host or tearing down its DXGI swapchain (explicit `/unclip` and window close still detach in `0 ms`).

---

## [3.6.0] — Deep RAM Audit & Reduction (Chrome + MiniScreenHelper)

### Profiling Findings (16 GB RAM, 6–7 Simultaneous Streams)
- Chrome consumed **`6,982 MB` Working Set (`6,742 MB` Private)**: GPU process **`987 MB`** + 8 Twitch/Kick stream tabs at **`372–537 MB` each**.
- `MiniScreenHelper.exe` held **`49.8 MB`** Working Set from one-time WinForms/JIT startup pages and per-tick watchdog allocations.
- CSS `content-visibility: hidden` (v3.5.0) eliminated CPU layout/paint work but did not unmount live React chat trees, 7TV/BTTV emote caches, chat WebSockets, or YouTube's separate `iframe#chatframe` process.

### Optimizations Implemented
- **Automatic heavy-panel collapse on enter & restore on exit (`collapseHeavySitePanels` / `restoreHeavySitePanels` + `PREPARE_MINI_RAM`):**
  - **Twitch:** Collapses the right chat column (`right-column__toggle-collapse-btn`) and left sidebar (`side-nav-toggle-button`) *before* Chrome shrinks the tab to `480×270`, unmounting React chat + 7TV/BTTV emotes and disconnecting chat WebSockets (**~150–250 MB saved per Twitch mini-window**), restoring both on return.
  - **Kick:** Collapses `#channel-chatroom` without retaining any detached DOM references, restoring via live DOM query + retry on return.
  - **YouTube:** Suspends live chat `iframe#chatframe` (`about:blank`, freeing **100–180 MB** of separate chat renderer RAM) and restores `src` on return.
- **One-click "Free RAM of background tabs" button (`DISCARD_IDLE_TABS`):** Unloads idle non-active, non-audible, non-pinned, non-mini-window tabs via `chrome.tabs.discard()` and triggers `POST /trim-memory` on the helper.
- **Leak-free JS references:** `autopip-main.js` auto-clears strong `cachedEngine` references after `2.5 s`; `content.js` prunes detached `<video>` refs and skips `MutationObserver` & boot IPC in tiny ad/tracking sub-frames (`< 120×80` with no videos).
- **Minimal RAM footprint in `MiniScreenHelper.exe` v3.6.0:** Zero-allocation watchdog (reusable collections, cached `EnumWindowsProc` delegate, character-level `IsChromeWidgetWin1()` check), `_metricsByTag` cleanup on `ReleaseHost`, and automatic `SetProcessWorkingSetSizeEx(-1, -1)` — trimming Working Set from **~50 MB** down to **~1–2 MB** (`0.00 ms` idle CPU).

---

## [3.5.1] — Fix Blank/Black 6th–7th Window During Rapid Multi-Stream Opening

### Root Causes
1. `miniscreen-mini` (`content-visibility: hidden`) was added even when `tagPlayerForCinema()` returned `false` on throttled background tabs, deadlocking the DOM at `0×0`.
2. `findLargestIframe()` could mistakenly grab non-video Cloudflare/chat iframes while `<video>` was still mounting.
3. The secondary-video pauser could pause the primary video when `mainVid` was `null`.

### Fixes
- Delayed applying `miniscreen-mini` until a real video/player is confirmed, temporarily removing it before re-discovery.
- Added `isTaggedPlayerHealthy()` + `ensureMiniPlayerReady()` self-healing retries (`160 / 450 / 1000 / 2100 ms`, `play`, `MutationObserver`) for background tabs and React `<768px` remounts.
- Added `NON_VIDEO_IFRAME_RE` filtering and guarded secondary-video pausing strictly to confirmed non-primary videos.

---

## [3.5.0] — Deep Browser CPU/GPU Optimization & Eco Mode (480p)

- **Froze hidden non-player subtrees (`content-visibility: hidden; contain: strict; animation: none`):** Stopped Blink layout, style recalc, paint, and animated 7TV/BTTV/GIF decoding for hidden chat and sidebars without mutating React/Vue DOM (40–70% lower renderer CPU).
- **Removed hidden GPU blur (`backdrop-filter`)** when HUD/pill are invisible and removed the 4 Hz `timeupdate` listener across all tabs.
- **Auto-paused secondary preview `<video>` elements** outside the active player.
- **Added Eco Mode (`480p` in mini-windows):** Automatically lowers stream decode to `<= 480p` in compact `480×270` windows (3–4× lower decode load) and restores original quality on exit.
- **Adaptive `450 ms / 1000 ms` watchdog** in `MiniScreenHelper.exe` v3.5.0 + emergency tray action to detach all hosted mini-windows back into Chrome.

---

## [3.4.1] — Fix Missing Top HUD Bar After Drag Release

- Fixed `isInteractingMini` staying stuck at `true` when releasing LMB outside an unfocused `SWP_NOACTIVATE` mini-window by adding `(e.buttons & 1) === 0` self-healing on pointer motion, `pointerup`/`pointercancel` listeners, and `overlayHost.isConnected` checks for SPA redraws.

---

## [3.4.0] — Code Audit, Optimization & Hardware VSync-Locked Dragging (`DwmFlush`)

- **Dedicated VSync drag & resize worker thread (`DwmFlush()` + `timeBeginPeriod(1)`):** Replaced 64 Hz WinForms `WM_TIMER` with 1:1 monitor refresh rate motion (60–240 Hz), `SWP_NOZORDER`, coordinate deduplication, and watchdog pause during motion.
- **Eliminated handle leaks & background churn in `MiniScreenHelper.exe`:** Added `Chrome_WidgetWin_1` class pre-filtering (~1 µs, skips >95% of windows), `_pidIsBrowserCache` with `using (Process)`, dirty-checked appearance/DWM updates, and `using (ManualResetEventSlim)`.
- **>95% lower DOM overhead in `content.js`:** Replaced `querySelectorAll('*')` with fast light-DOM `querySelectorAll('video')` and made `MutationObserver` ignore live chat churn once the player is connected.

---

## [3.3.0] — Instant 16:9 Without Black Bars, Hidden Hover Pill & Hot-Upgradeable Quality Bridge

- Snapped initial `MiniWindowHost` bounds immediately to exact 16:9 `480×270` (zero top/bottom black bars on open).
- Strictly hid the normal-tab hover pill inside mini-windows across all frames (including orphaned hosts after extension reload).
- Upgraded `autopip-main.js` to versioned hot-upgrade (`__miniScreenMainVersion`) so quality controls work on already-open tabs right after updating.

---

## [3.2.0] — In-Window Mini Gear (`⚙`) Quick-Settings Popover

- Added a compact `⚙` popover right inside the top hover capsule (`[ ⠿ Drag | ⚙ | ↩ | × ]`): Play/Pause, Mute, Volume `0–100%`, Catch up (LIVE) or `-10s/+10s` + playback speed, universal MAIN-world quality selector (YouTube `#movie_player`, Twitch & Kick Amazon IVS via React/Vue fiber, HLS.js, Video.js + unlocked Radix/Floating-UI native portals), S/M/L window size presets (`POST /resize-preset`), Fit/Fill toggle, night brightness dimmer (`100/80/60%`), and per-window opacity (`POST /window-opacity`).

---

## [3.1.0] — True `0 px` Header via Native `MiniWindowHost` (`SetParent` + `WS_CHILD`)

- Replaced `SetWindowRgn` (on Windows 11, DWM still painted a 30 px `#202020` classic ToolWindow bar with `×`) with native borderless `MiniWindowHost` (`FormBorderStyle.None` + `SetParent` + `WS_CHILD` + `DWMWCP_ROUND`), achieving **0 px chrome** on any DPI.
- Added exact 16:9 sizing (`494×342` → `480×270`), graceful `DetachAndRestore()` + `POST /shutdown` so live Chrome tabs are never lost, and a slim 24 px hover HUD bar.

---

## [3.0.0] — Multiple True Borderless Mini-Windows Simultaneously

- First multi-mini-window borderless architecture cropping Chrome's popup frame via `SetWindowRgn` + `WS_EX_TOOLWINDOW` + DWM source rect clipping (`DWM_TNP_RECTSOURCE`).
- Built-in hover HUD with smooth native drag (`POST /drag-start`), corner resize (`POST /resize-start`), return (`↩`), and close (`×`), defaulting to Multi-Window mode (`settingsVersion: 6`).

---

## [2.1.0] — Window Mode Switcher (`Multi-Window` / `Single PiP`)

- Added mode selector in Settings to switch between native single-window Chrome PiP and multi-window Cinema Fill mode, plus distinct helper behavior for Chrome PiP vs `[MiniScreen]` popups.

---

## [2.0.1] — Multi-Window Creation Fallback & Stale Service Worker Detection

- Added 4-tier `openMiniWindowForTab` fallback (auto-unpinning pinned tabs), background popup opening (`focused: false`) so multiple streams can be popped out without closing the popup, and automatic Service Worker version mismatch detection with a one-click Reload banner.

---

## [2.0.0] — Multi-Window Architecture (Cinema Fill)

- Removed problematic `autoPip` and `autoExitOnReturn` settings completely.
- Introduced independent multi-window popups (`chrome.windows.create({ tabId, type: 'popup' })`) with reversible pure-CSS Cinema Fill (`100vw × 100vh`) and zero stream reloads, backed by multi-window `MiniScreenHelper.exe` v2.0.0 and `hydrateSessionState()` MV3 resilience.

---

## [1.3.0] — Fix Stuck "Zombie" PiP Windows & Dual-Tab Lockups

- Removed `SWP_SHOWWINDOW` from `ForceRaiseWindow` (which resurrected closing Chrome PiP windows), removed noisy `EVENT_OBJECT_REORDER/SHOW` hooks, and added `/pip-state` + `EXIT_ALL_PIP`.

---

## [1.2.1] — Manual-Only Activation

- Disabled `autoPip` by default and blocked hidden browser/site Auto-PiP (`enterpictureinpicture` interception in MAIN world + hidden-tab guard).

---

## [1.2.0] — Two-Tab PiP Coordination & Video Surface Recovery

- Added `GLOBAL_PIP_STATE` coordination across tabs, `restoreVideoSurface()` GPU repaint after PiP exit, and `forceRescan` in `MiniScreenHelper`.

---

## [1.1.0] — Native Windows Always-On-Top Helper Over DirectX 12 Games

- Built native x64 C# `.NET Framework 4` helper (`MiniScreenHelper.exe`) with zero game-process injection (Anti-Cheat safe for EAC / Vanguard / BattlEye): Win32 `SetWinEventHook` + `HWND_TOPMOST` lock, Enhanced DWM Overlay (`DwmRegisterThumbnail`, `Ctrl+Alt+O`), click-through gaming mode (`Ctrl+Alt+L`), opacity control, Windows autostart, and local loopback HTTP bridge (`127.0.0.1:47891`).

---

## [1.0.0] — Initial Manifest V3 Release

- Initial Chrome Manifest V3 extension with smart `<video>` discovery across Light DOM / Shadow DOM / iframes, `disablePictureInPicture` bypass, Shadow DOM hover pill, popup media remote, and `Alt+P` / `Alt+M` shortcuts.
