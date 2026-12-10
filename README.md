# MiniScreen — Multiple Borderless Floating Mini-Windows for Chrome

A **Google Chrome (Manifest V3)** extension paired with a lightweight native Windows companion (**MiniScreenHelper**, C# / Win32 / DWM — **0% game-process injection**). Open **2, 3, 5, or 10+ simultaneous live streams or videos** (Twitch, Kick, YouTube, and any HTML5 video site) in clean, **0-pixel-chrome borderless floating mini-windows** that stay on top of browser tabs, desktop apps, and DirectX 12 borderless-windowed games — without reloading your streams.

---

## Key Features (`v3.8.0`)

- **Multiple True Borderless Mini-Windows (0 px Chrome Bar):** Open as many simultaneous Twitch, Kick, YouTube, or HTML5 video mini-windows as you need — with **zero** title bar, **zero** address bar, **zero** Windows gray frame, and no taskbar clutter (`MiniWindowHost` + `SetParent` + Windows 11 rounded corners `DWMWCP_ROUND` + non-destructive CSS Cinema Fill at an exact 16:9 `480×270` default).
- **Hardware VSync-Locked Drag & Resize (60–240 Hz):** Smooth, stutter-free dragging and corner resizing synchronized 1:1 with your monitor refresh rate via `DwmFlush()`.
- **Built-in Mini Gear (`⚙`) & Hover HUD Inside Every Mini-Window:** Hover the top edge of any mini-window to reveal the slim capsule (`[ ⠿ Drag | ↻ | ⚙ | ↩ | × ]`):
  - **Drag (`⠿`)**, **In-place Reload (`↻`)** (fixes a stalled stream without leaving the mini-window), **Return to Tab (`↩`)** without reloading, and **Close (`×`)**.
  - **Mini Gear (`⚙`) Popover:** Play/Pause, Mute, Volume `0–100%`, **Catch up (LIVE)** for livestreams or `-10s / +10s` & speed `1×–2×` for VODs/videos, **Video Quality Selector** (YouTube, Twitch, Kick Amazon IVS, HLS.js, Video.js + native menu portal), **Window Size Presets** (`S 360` / `M 480` / `L 640`), **Picture Fit** (`Fit` / `Fill`), **Night Dimmer** (`☀100 / 80 / 60%`), and **Per-Window Opacity** (`100 / 85 / 70 / 50%`).
- **Always On Top Over Apps & Games (Windows 10/11):** `MiniScreenHelper.exe` keeps every open mini-window above browser tabs, desktop apps, and borderless-windowed games (including DirectX 12 titles).
- **Gaming Mode Features:**
  - **Enhanced DWM Overlay (`Ctrl + Alt + O`):** GPU-composited mirror (`DwmRegisterThumbnail`) that bypasses Windows 11 MPO / Independent Flip conflicts over DX12 games.
  - **Click-Through Mode (`Ctrl + Alt + L`):** Mouse clicks pass right through mini-windows into your game.
  - **Global & Per-Window Opacity (`100% / 85% / 70% / 50%`)**.
- **Anti-Cheat Safe (EAC / Vanguard / BattlEye):** `MiniScreenHelper.exe` **never** injects into game processes, reads game memory, or hooks graphics APIs — it only uses standard Win32/DWM window APIs on Chrome windows and its own overlay containers.
- **Deep CPU, GPU & RAM Optimization:**
  - Automatically collapses Twitch chat/sidebar, Kick chat, and suspends YouTube live chat `iframe#chatframe` while in mini-window mode (restored cleanly on return), freeing **~150–250 MB RAM per stream**.
  - Freezes hidden page subtrees (`content-visibility: hidden; contain: strict`) and preserves zero-copy DirectComposition GPU video overlays at 100% brightness.
  - **Eco Mode (`480p`)** + automatic decoder protection when `5+` mini-windows are open simultaneously (3–5× less VRAM/CPU decode load, auto-restores full quality on return).
  - **One-Click "Free RAM of background tabs"** button (`chrome.tabs.discard()`) + automatic Working Set trimming (`~1–2 MB` RAM footprint for `MiniScreenHelper.exe`, `0.00 ms` idle CPU).
- **Built-in `EN / RU` Language Switcher:** Switch the entire extension UI (popup, in-window HUD, Mini Gear, right-click menu, and Windows tray menu) between **English** and **Russian** in one click.
- **Manual-Only Control:** Mini-windows only open when you click — browser and site Auto-PiP on tab switch is completely blocked. Includes a toggle to switch back to classic **Single window (PiP)** mode if you ever want to run without the Windows helper.

---

## Step-by-Step Installation Guide

### Option 1: Pre-Built Release ZIP (Recommended)

1. **Download the latest release:**
   - Go to [Releases](../../releases) and download **`MiniScreen-v3.8.0.zip`**.
   - Extract the ZIP archive into a permanent folder (for example, `C:\Tools\MiniScreen`). *Do not delete this folder after loading it in Chrome.*
2. **Load the extension in Google Chrome:**
   - Open `chrome://extensions` in your Chrome address bar.
   - Toggle **Developer mode** ON in the top-right corner.
   - Click **Load unpacked** (top-left) and select the extracted folder (the one containing `manifest.json`).
   - *(Optional)* Click the puzzle icon in Chrome's toolbar and **pin MiniScreen** for quick access.
3. **Start the Windows Always-On-Top Helper (for borderless multi-windows & games):**
   - Open the `windows-helper` folder inside your extracted directory.
   - Double-click **`Start_AlwaysOnTop.bat`**.
   - A MiniScreen icon will appear in your Windows system tray, and the extension popup will show **Active** under *Always On Top & Games (Windows)*.
   - *(Optional)* Turn on **Start with Windows** directly inside the extension popup (or run `windows-helper\Toggle_Autostart.bat`) so the helper starts automatically on login.

### Option 2: Build From Source (`git clone`)

1. Clone this repository:
   ```bash
   git clone https://github.com/wodnik069/miniscreen-chrome-extension.git
   ```
2. Load the cloned folder in `chrome://extensions` via **Developer mode → Load unpacked**.
3. Double-click **`windows-helper\Start_AlwaysOnTop.bat`** — if `MiniScreenHelper.exe` is not present, it automatically compiles the x64 binary in ~1 second using Windows' built-in `.NET Framework 4` compiler (`build_helper.bat` / `csc.exe`, no Visual Studio or SDK required) and launches it in the tray.

---

## How to Use

1. **Open a mini-window:**
   - Hover over any video on Twitch, Kick, YouTube, or any HTML5 video site and click the floating **Mini-window** pill — **or** press **`Alt + P`** — **or** open the MiniScreen popup and click **Open in mini-window**.
2. **Open multiple mini-windows at once:**
   - Open the MiniScreen popup and click **`+ Mini-window`** next to each video tab you want to pop out (you can open 2, 3, 5, or 10+ streams at once without closing the popup).
3. **Move, resize, and control any mini-window:**
   - **Move:** Hover the top edge of the mini-window, grab **`⠿ Drag`**, and move it anywhere on your screen (even to the very top edge).
   - **Resize:** Drag the subtle grip in the **bottom-right corner** (`◢`), or pick **`S (360)` / `M (480)` / `L (640)`** inside **`⚙`**.
   - **Settings (`⚙`):** Adjust volume, mute, play/pause, catch up to LIVE, switch video quality, toggle Fit/Fill, dim brightness for dark games, or set individual window opacity.
   - **Reload (`↻`):** Reload a single stream right inside its mini-window if it buffers or errors.
   - **Return (`↩`) / Close (`×`):** Click **`↩`** to dock the stream back into your main Chrome window without reloading, or **`×`** to close that mini-window.
4. **Watch over games:**
   - Set your game's display mode to **Borderless Windowed** (or **Windowed**).
   - Keep `MiniScreenHelper.exe` running in the tray.
   - If a DirectX 12 game still draws over the mini-window, press **`Ctrl + Alt + O`** to enable **Enhanced DWM Overlay**.
   - Press **`Ctrl + Alt + L`** to toggle **Click-Through Mode** so mouse clicks go straight into your game.
5. **Switch language (`EN` / `RU`):**
   - Click **`EN`** or **`RU`** in the top-right corner of the extension popup — the popup, in-window HUD, Mini Gear, context menu, and Windows tray menu switch immediately.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Alt + P` | Open / return mini-window for the current tab |
| `Alt + M` | Mute / unmute active video |
| `Ctrl + Alt + T` | Force-raise all mini-windows above games and apps |
| `Ctrl + Alt + O` | Toggle **Enhanced DWM Overlay** (for DirectX 12 / borderless games) |
| `Ctrl + Alt + L` | Toggle **Click-Through Gaming Mode** (mouse clicks pass into the game) |

> You can customize `Alt + P` and `Alt + M` anytime by clicking the keyboard icon in the popup header (`chrome://extensions/shortcuts`).

---

## Tips & Troubleshooting

- **Watching 6–10+ simultaneous streams on a dual-GPU laptop (iGPU + NVIDIA/AMD dGPU):**
  - Windows runs Chrome on the integrated GPU by default (often limited to `512 MB` dedicated VRAM and ~6–8 concurrent hardware decode sessions).
  - MiniScreen automatically engages `480p` Eco Mode at `5+` open mini-windows to prevent decoder crashes, and you can also enable **Eco Mode (CPU & RAM)** permanently in Settings.
  - For maximum multi-stream headroom, open **Windows Settings → System → Display → Graphics**, select **Google Chrome (`chrome.exe`)**, and set it to **High Performance (dedicated GPU)**, then restart Chrome.
- **Mini-windows still show Chrome's title/address bar:**
  - Make sure `windows-helper\Start_AlwaysOnTop.bat` is running and the popup shows **Active** under *Always On Top & Games (Windows)*.
- **Need to detach all mini-windows back into Chrome at once:**
  - Click **Return all** in the popup, or right-click the MiniScreen tray icon and choose **Detach all mini-windows back to Chrome**.

---

## Project Evolution: `v1.0.0` → `v3.8.0`

Read the full engineering breakdown in [CHANGELOG.md](./CHANGELOG.md), or view the live diff on GitHub via [`v1.0.0...v3.8.0`](../../compare/v1.0.0...v3.8.0).

```mermaid
flowchart LR
    v10["v1.0.0<br/>Chrome PiP MV3<br/>Single Window"] --> v11["v1.1.0<br/>+ MiniScreenHelper.exe<br/>Win32 Topmost & DWM<br/>Over DX12 Games"]
    v11 --> v13["v1.2.0–v1.3.0<br/>Multi-Tab PiP Fixes<br/>Manual-Only Mode"]
    v13 --> v21["v2.0.0–v2.1.0<br/>Multi-Window Cinema Fill<br/>+ Mode Switcher"]
    v21 --> v32["v3.0.0–v3.2.0<br/>0px Borderless Hosts<br/>+ In-Window Mini Gear"]
    v32 --> v35["v3.3.0–v3.5.1<br/>VSync 240Hz Drag<br/>CPU Eco & 6+ Recovery"]
    v35 --> v38["v3.6.0–v3.8.0<br/>RAM Auto-Collapse<br/>YouTube Fix & EN/RU UI"]
```

| Version | Milestone | Problem Solved |
| :--- | :--- | :--- |
| **`v1.0.0`** | Initial MV3 Extension | Standard `requestPictureInPicture()`, `disablePictureInPicture` bypass, Shadow DOM hover button, popup media remote. |
| **`v1.1.0`** | Native Windows Helper (`MiniScreenHelper.exe`) | DirectX 12 borderless games on Windows 11 covered Chrome PiP windows. Added Win32 Topmost Lock, DWM Overlay (`DwmRegisterThumbnail`), click-through mode, and `127.0.0.1:47891` bridge. |
| **`v1.2.0`** | Multi-Tab PiP Coordination | Prevented sibling tabs from hijacking PiP (`GLOBAL_PIP_STATE`) and restored frozen `<video>` GPU surfaces (`restoreVideoSurface`). |
| **`v1.2.1`** | Manual-Only Trigger | Disabled auto-PiP by default and blocked hidden browser/site Auto-PiP. |
| **`v1.3.0`** | Zombie PiP Window Fix | Removed `SWP_SHOWWINDOW` resurrection bug and added `EXIT_ALL_PIP`. |
| **`v2.0.0`** | Multi-Window Architecture | Overcame Chrome's 1-window PiP limit via independent `chrome.windows` popups with non-destructive CSS Cinema Fill + multi-window `MiniScreenHelper.exe`. |
| **`v2.1.0`** | Window Mode Switcher | One-click toggle between Multiple Mini-Windows and Single Window (PiP). |
| **`v3.0.0`** | Borderless Multi-Windows | First chrome-cropping pass via `SetWindowRgn` + hover HUD (120 Hz drag, corner resize, `↩`, `×`). |
| **`v3.1.0`** | True `0 px` Chrome Header | Replaced `SetWindowRgn` (which left a 30 px Win11 gray bar) with native `MiniWindowHost` (`SetParent` + `WS_CHILD` + `DWMWCP_ROUND`), exact 16:9 `480×270`, and a 24 px HUD capsule. |
| **`v3.2.0`** | In-Window Mini Gear (`⚙`) | Built-in quick controls inside every mini-window: volume, play/pause, Catch up LIVE / speed, universal quality selector (YouTube / Twitch / Kick IVS / HLS / Video.js), S/M/L presets, Fit/Fill, brightness dimmer, and per-window opacity. |
| **`v3.3.0`** | Instant 16:9 & Clean HUD | Zero black bars immediately on open, hover pill strictly hidden inside all frames of mini-windows, hot-upgradeable MAIN-world quality bridge. |
| **`v3.4.0`** | Audit & Hardware VSync Drag | Dedicated `DwmFlush()` VSync drag/resize thread (`SWP_NOZORDER`), eliminated `Process`/`ManualResetEventSlim` handle leaks, cached PID lookup, removed `querySelectorAll('*')` and chat DOM storms. |
| **`v3.4.1`** | HUD Recovery Fix | Fixed stuck interaction state after unfocused `SWP_NOACTIVATE` drag release via `e.buttons` self-healing. |
| **`v3.5.0`** | Deep CPU/GPU Optimization | Froze hidden chat/sidebar DOM subtrees (`content-visibility: hidden; contain: strict`), removed hidden `backdrop-filter` and 4 Hz `timeupdate`, added Eco Mode (`480p`) and adaptive `450/1000 ms` watchdog. |
| **`v3.5.1`** | 6th–7th+ Window Recovery | Fixed `content-visibility: hidden` deadlock on background tabs and React `<768px` remounts via `isTaggedPlayerHealthy()` / `ensureMiniPlayerReady()`. |
| **`v3.6.0`** | Deep RAM Reduction | Auto-collapsed Twitch/Kick chat & sidebars and suspended YouTube `iframe#chatframe` in mini-windows (~150–250 MB saved/tab), added 1-click background tab RAM discard, zero-alloc watchdog, and Working Set trim (~50 MB → ~1–2 MB). |
| **`v3.7.0`** | YouTube Black Screen & 5–11 Stream Stability | Fixed YouTube `.html5-video-container` `height: 0px` collapse and inline offsets, restored zero-copy DirectComposition overlays (removed default `filter: brightness(1)`), added auto-480p decoder protection at 5+ windows, in-window `↻` reload button, and 2.5 s reload grace period. |
| **`v3.8.0`** | Full English Localization & `EN / RU` UI Switcher | Added 1-click `EN / RU` language switcher across popup, in-window HUD, Mini Gear, context menu, and Windows tray menu; renamed batch scripts to clean English; translated full GitHub documentation and releases. |

---

## Project Structure

```text
├── manifest.json                         # Chrome Extension Manifest V3
├── background.js                         # Multi-window manager, hotkeys, RAM discard, helper bridge
├── content/
│   ├── autopip-main.js                   # MAIN world: Auto-PiP block & universal quality API bridge
│   └── content.js                        # Cinema Fill, chat auto-collapse, hover pill, HUD & Mini Gear
├── popup/
│   ├── popup.html / popup.css / popup.js # Bilingual (EN/RU) control panel for windows, tabs & helper
├── icons/                                # Vector-rendered PNG icons (16/32/48/128 px)
├── windows-helper/
│   ├── MiniScreenHelper.cs               # Native C# Win32/DWM helper (0px borderless hosts + DWM overlay)
│   ├── MiniScreenHelper.exe              # Pre-compiled x64 Windows helper binary
│   ├── MiniScreenHelper.ico              # Tray & application icon
│   ├── build_helper.bat                  # Compiles MiniScreenHelper.exe (x64) via built-in csc.exe
│   ├── Start_AlwaysOnTop.bat             # Auto-builds (if needed) and launches the helper in tray
│   └── Toggle_Autostart.bat              # Toggles Windows startup entry (HKCU\...\Run)
└── CHANGELOG.md                          # Detailed engineering history (v1.0.0 → v3.8.0)
```

---

## License

This project is licensed under the [MIT License](./LICENSE).

