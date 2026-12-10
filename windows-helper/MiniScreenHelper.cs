using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace MiniScreenHelper
{
    static class Native
    {
        public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        public static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);

        public const uint SWP_NOSIZE = 0x0001;
        public const uint SWP_NOMOVE = 0x0002;
        public const uint SWP_NOZORDER = 0x0004;
        public const uint SWP_NOREDRAW = 0x0008;
        public const uint SWP_NOACTIVATE = 0x0010;
        public const uint SWP_FRAMECHANGED = 0x0020;
        public const uint SWP_SHOWWINDOW = 0x0040;
        public const uint SWP_ASYNCWINDOWPOS = 0x4000;

        public const int GWL_STYLE = -16;
        public const int GWL_EXSTYLE = -20;

        public const long WS_CAPTION = 0x00C00000L;
        public const long WS_EX_TOPMOST = 0x00000008L;
        public const long WS_EX_TRANSPARENT = 0x00000020L;
        public const long WS_EX_TOOLWINDOW = 0x00000080L;
        public const long WS_EX_LAYERED = 0x00080000L;
        public const long WS_EX_NOACTIVATE = 0x08000000L;

        public const uint LWA_ALPHA = 0x00000002;
        public const uint GW_HWNDPREV = 3;

        public const uint EVENT_SYSTEM_FOREGROUND = 0x0003;
        public const uint EVENT_SYSTEM_MOVESIZEEND = 0x000B;
        public const uint EVENT_SYSTEM_MINIMIZEEND = 0x0017;
        public const uint EVENT_OBJECT_SHOW = 0x8002;
        public const uint EVENT_OBJECT_REORDER = 0x8004;
        public const uint WINEVENT_OUTOFCONTEXT = 0x0000;
        public const uint WINEVENT_SKIPOWNPROCESS = 0x0002;

        public const uint MOD_ALT = 0x0001;
        public const uint MOD_CONTROL = 0x0002;
        public const uint MOD_NOREPEAT = 0x4000;
        public const int WM_HOTKEY = 0x0312;
        public const int WM_NCHITTEST = 0x0084;
        public const int HTCAPTION = 2;
        public const int HTBOTTOMRIGHT = 17;

        public const uint DWM_TNP_RECTDESTINATION = 0x00000001;
        public const uint DWM_TNP_OPACITY = 0x00000004;
        public const uint DWM_TNP_VISIBLE = 0x00000008;
        public const uint DWM_TNP_SOURCECLIENTAREAONLY = 0x00000010;

        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
        public delegate void WinEventDelegate(
            IntPtr hWinEventHook,
            uint eventType,
            IntPtr hwnd,
            int idObject,
            int idChild,
            uint dwEventThread,
            uint dwmsEventTime);

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;

            public int Width { get { return Right - Left; } }
            public int Height { get { return Bottom - Top; } }

            public bool Intersects(RECT other)
            {
                return Left < other.Right && Right > other.Left && Top < other.Bottom && Bottom > other.Top;
            }
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct DWM_THUMBNAIL_PROPERTIES
        {
            public uint dwFlags;
            public RECT rcDestination;
            public RECT rcSource;
            public byte opacity;
            [MarshalAs(UnmanagedType.Bool)]
            public bool fVisible;
            [MarshalAs(UnmanagedType.Bool)]
            public bool fSourceClientAreaOnly;
        }

        [DllImport("user32.dll")]
        public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool IsWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool IsIconic(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        public static extern bool SetWindowPos(
            IntPtr hWnd,
            IntPtr hWndInsertAfter,
            int X,
            int Y,
            int cx,
            int cy,
            uint uFlags);

        [DllImport("user32.dll", EntryPoint = "GetWindowLongW")]
        public static extern int GetWindowLong32(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", EntryPoint = "SetWindowLongW")]
        public static extern int SetWindowLong32(IntPtr hWnd, int nIndex, int dwNewLong);

        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
        public static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
        public static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

        [DllImport("user32.dll")]
        public static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);

        [DllImport("user32.dll")]
        public static extern IntPtr SetWinEventHook(
            uint eventMin,
            uint eventMax,
            IntPtr hmodWinEventProc,
            WinEventDelegate lpfnWinEventProc,
            uint idProcess,
            uint idThread,
            uint dwFlags);

        [DllImport("user32.dll")]
        public static extern bool UnhookWinEvent(IntPtr hWinEventHook);

        [DllImport("user32.dll")]
        public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

        [DllImport("user32.dll")]
        public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDPIAware();

        [DllImport("user32.dll")]
        public static extern IntPtr SetProcessDpiAwarenessContext(IntPtr value);

        [DllImport("user32.dll")]
        public static extern bool DestroyIcon(IntPtr handle);

        public const int DWMWA_CLOAKED = 14;

        [DllImport("dwmapi.dll")]
        public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

        [DllImport("dwmapi.dll")]
        public static extern int DwmRegisterThumbnail(IntPtr dest, IntPtr src, out IntPtr thumb);

        [DllImport("dwmapi.dll")]
        public static extern int DwmUnregisterThumbnail(IntPtr thumb);

        [DllImport("dwmapi.dll")]
        public static extern int DwmUpdateThumbnailProperties(IntPtr hThumb, ref DWM_THUMBNAIL_PROPERTIES props);

        public static long GetExStyle(IntPtr hwnd)
        {
            return IntPtr.Size == 8 ? GetWindowLongPtr64(hwnd, GWL_EXSTYLE).ToInt64() : GetWindowLong32(hwnd, GWL_EXSTYLE);
        }

        public static void SetExStyle(IntPtr hwnd, long exStyle)
        {
            if (IntPtr.Size == 8) SetWindowLongPtr64(hwnd, GWL_EXSTYLE, new IntPtr(exStyle));
            else SetWindowLong32(hwnd, GWL_EXSTYLE, unchecked((int)exStyle));
        }

        public static long GetStyle(IntPtr hwnd)
        {
            return IntPtr.Size == 8 ? GetWindowLongPtr64(hwnd, GWL_STYLE).ToInt64() : GetWindowLong32(hwnd, GWL_STYLE);
        }
    }

    /// <summary>
    /// Native DWM Thumbnail Mirror Overlay window.
    /// Renders Chrome's PiP window in an independent WS_EX_TOPMOST | WS_EX_TOOLWINDOW |
    /// WS_EX_NOACTIVATE | WS_EX_LAYERED surface so Windows 11 MPO / DX12 games cannot occlude it.
    /// </summary>
    class DwmMirrorOverlay : Form
    {
        private IntPtr _sourceHwnd = IntPtr.Zero;
        private IntPtr _thumb = IntPtr.Zero;
        private bool _clickThrough = false;
        private byte _opacityByte = 254;
        private bool _userMoved = false;
        private bool _suppressMoveSync = false;

        public DwmMirrorOverlay()
        {
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            BackColor = Color.Black;
            DoubleBuffered = true;
        }

        protected override bool ShowWithoutActivation
        {
            get { return true; }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ExStyle |= (int)(Native.WS_EX_TOPMOST | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE | Native.WS_EX_LAYERED);
                if (_clickThrough)
                {
                    cp.ExStyle |= (int)Native.WS_EX_TRANSPARENT;
                }
                return cp;
            }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == Native.WM_NCHITTEST && !_clickThrough)
            {
                Point pt = PointToClient(new Point(m.LParam.ToInt32()));
                if (pt.X >= ClientSize.Width - 18 && pt.Y >= ClientSize.Height - 18)
                {
                    m.Result = (IntPtr)Native.HTBOTTOMRIGHT;
                    return;
                }
                m.Result = (IntPtr)Native.HTCAPTION;
                return;
            }
            base.WndProc(ref m);
        }

        protected override void OnMove(EventArgs e)
        {
            base.OnMove(e);
            if (Visible && !_suppressMoveSync)
            {
                _userMoved = true;
                SyncSourceBehindOverlay();
            }
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (Visible && !_suppressMoveSync)
            {
                _userMoved = true;
                SyncSourceBehindOverlay();
                UpdateThumbnail();
            }
        }

        public void SyncSourceBehindOverlay()
        {
            if (_sourceHwnd != IntPtr.Zero && Native.IsWindow(_sourceHwnd) && IsHandleCreated && Visible)
            {
                Native.SetWindowPos(
                    _sourceHwnd,
                    Handle,
                    Left,
                    Top,
                    Width,
                    Height,
                    Native.SWP_NOACTIVATE);
            }
        }

        public void Configure(bool clickThrough, int opacityPercent)
        {
            _clickThrough = clickThrough;
            int clamped = Math.Max(30, Math.Min(100, opacityPercent));
            // 254 (~99.6%) forces DWM alpha composition out of MPO Independent Flip while looking 100% opaque
            _opacityByte = clamped >= 100 ? (byte)254 : (byte)Math.Round(clamped * 2.55);

            if (IsHandleCreated)
            {
                long ex = Native.GetExStyle(Handle);
                ex |= Native.WS_EX_TOPMOST | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE | Native.WS_EX_LAYERED;
                if (_clickThrough) ex |= Native.WS_EX_TRANSPARENT;
                else ex &= ~Native.WS_EX_TRANSPARENT;
                Native.SetExStyle(Handle, ex);
                Native.SetLayeredWindowAttributes(Handle, 0, _opacityByte, Native.LWA_ALPHA);
                UpdateThumbnail();
            }
        }

        public void AttachTo(IntPtr sourceHwnd, bool forceRebind = false)
        {
            if (sourceHwnd == IntPtr.Zero || !Native.IsWindow(sourceHwnd))
            {
                Detach();
                return;
            }

            Native.RECT srcRect;
            if (!Native.GetWindowRect(sourceHwnd, out srcRect) || srcRect.Width < 80 || srcRect.Height < 50)
            {
                return;
            }

            bool sourceChanged = (forceRebind || _sourceHwnd != sourceHwnd || _thumb == IntPtr.Zero);
            if (sourceChanged)
            {
                UnregisterThumb();
                if (_sourceHwnd != sourceHwnd) _userMoved = false;
                _sourceHwnd = sourceHwnd;
            }

            if (!Visible)
            {
                _suppressMoveSync = true;
                try
                {
                    Bounds = new Rectangle(srcRect.Left, srcRect.Top, srcRect.Width, srcRect.Height);
                    Show();
                    Configure(_clickThrough, _opacityByte >= 254 ? 100 : (int)Math.Round(_opacityByte / 2.55));
                }
                finally
                {
                    _suppressMoveSync = false;
                }
            }
            else if (!_userMoved)
            {
                if (Left != srcRect.Left || Top != srcRect.Top || Width != srcRect.Width || Height != srcRect.Height)
                {
                    _suppressMoveSync = true;
                    try
                    {
                        Native.SetWindowPos(
                            Handle,
                            Native.HWND_TOPMOST,
                            srcRect.Left,
                            srcRect.Top,
                            srcRect.Width,
                            srcRect.Height,
                            Native.SWP_NOACTIVATE | Native.SWP_SHOWWINDOW);
                    }
                    finally
                    {
                        _suppressMoveSync = false;
                    }
                }
            }

            if (sourceChanged)
            {
                IntPtr thumb;
                int hr = Native.DwmRegisterThumbnail(Handle, _sourceHwnd, out thumb);
                if (hr == 0)
                {
                    _thumb = thumb;
                }
            }

            UpdateThumbnail();
        }

        public void Detach()
        {
            UnregisterThumb();
            _sourceHwnd = IntPtr.Zero;
            _userMoved = false;
            if (Visible) Hide();
        }

        private void UnregisterThumb()
        {
            if (_thumb != IntPtr.Zero)
            {
                try { Native.DwmUnregisterThumbnail(_thumb); } catch { }
                _thumb = IntPtr.Zero;
            }
        }

        private void UpdateThumbnail()
        {
            if (_thumb == IntPtr.Zero || !Visible) return;
            Native.DWM_THUMBNAIL_PROPERTIES props = new Native.DWM_THUMBNAIL_PROPERTIES();
            props.dwFlags =
                Native.DWM_TNP_RECTDESTINATION |
                Native.DWM_TNP_VISIBLE |
                Native.DWM_TNP_OPACITY |
                Native.DWM_TNP_SOURCECLIENTAREAONLY;
            props.fVisible = true;
            props.fSourceClientAreaOnly = true;
            props.opacity = 255;
            props.rcDestination = new Native.RECT
            {
                Left = 0,
                Top = 0,
                Right = Math.Max(1, ClientSize.Width),
                Bottom = Math.Max(1, ClientSize.Height)
            };
            Native.DwmUpdateThumbnailProperties(_thumb, ref props);
        }

        protected override void Dispose(bool disposing)
        {
            UnregisterThumb();
            base.Dispose(disposing);
        }
    }

    /// <summary>
    /// Hidden message window that owns WinEvent hooks, global hotkeys, watchdog timer,
    /// tray icon, and loopback HTTP control API for the Chrome extension.
    /// </summary>
    class HelperContext : ApplicationContext
    {
        private const int HTTP_PORT = 47891;
        private const string AUTOSTART_NAME = "MiniScreenHelper";
        private const int HOTKEY_RAISE = 101;
        private const int HOTKEY_CLICKTHROUGH = 102;
        private const int HOTKEY_DWM_OVERLAY = 103;

        private static readonly HashSet<string> BrowserProcs = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "chrome", "msedge", "brave", "opera", "vivaldi", "browser", "yandex"
        };

        private readonly MessageWindow _msgWin;
        private readonly Control _uiInvoker;
        private readonly NotifyIcon _tray;
        private readonly System.Windows.Forms.Timer _watchdog;
        private readonly DwmMirrorOverlay _dwmOverlay;
        private readonly List<IntPtr> _hooks = new List<IntPtr>();
        private readonly Native.WinEventDelegate _winEventProc;
        private HttpListener _http;
        private Thread _httpThread;

        private bool _topmostLock = true;
        private bool _dwmOverlayMode = false;
        private bool _forceDwmLayer = false;
        private bool _clickThrough = false;
        private int _opacityPercent = 100;

        private IntPtr _currentPipHwnd = IntPtr.Zero;
        private IntPtr _styledPipHwnd = IntPtr.Zero;
        private long _originalPipExStyle = 0;
        private DateTime _lastRaiseUtc = DateTime.MinValue;
        private DateTime _pauseUntilUtc = DateTime.MinValue;
        private int _raiseCount = 0;

        private ToolStripMenuItem _miStatus;
        private ToolStripMenuItem _miTopmost;
        private ToolStripMenuItem _miDwmOverlay;
        private ToolStripMenuItem _miForceDwmLayer;
        private ToolStripMenuItem _miClickThrough;
        private ToolStripMenuItem _miAutostart;
        private readonly Dictionary<int, ToolStripMenuItem> _opacityItems = new Dictionary<int, ToolStripMenuItem>();

        class MessageWindow : NativeWindow
        {
            public event Action<int> HotkeyPressed;
            public MessageWindow()
            {
                CreateHandle(new CreateParams());
            }
            protected override void WndProc(ref Message m)
            {
                if (m.Msg == Native.WM_HOTKEY && HotkeyPressed != null)
                {
                    HotkeyPressed(m.WParam.ToInt32());
                }
                base.WndProc(ref m);
            }
        }

        public HelperContext()
        {
            LoadPersistedConfig();

            _msgWin = new MessageWindow();
            _msgWin.HotkeyPressed += OnHotkey;

            _uiInvoker = new Control();
            _uiInvoker.CreateControl();

            _dwmOverlay = new DwmMirrorOverlay();
            _dwmOverlay.Configure(_clickThrough, _opacityPercent);

            _tray = BuildTrayIcon();

            // Register global hotkeys (work even inside games!)
            Native.RegisterHotKey(_msgWin.Handle, HOTKEY_RAISE, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, (uint)Keys.T);
            Native.RegisterHotKey(_msgWin.Handle, HOTKEY_CLICKTHROUGH, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, (uint)Keys.L);
            Native.RegisterHotKey(_msgWin.Handle, HOTKEY_DWM_OVERLAY, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, (uint)Keys.O);

            // Hook ONLY foreground / unminimize events — never EVENT_OBJECT_REORDER/SHOW
            // (which fire during Chrome PiP teardown and extension popups).
            _winEventProc = OnWinEvent;
            uint flags = Native.WINEVENT_OUTOFCONTEXT | Native.WINEVENT_SKIPOWNPROCESS;
            TryHook(Native.EVENT_SYSTEM_FOREGROUND, Native.EVENT_SYSTEM_FOREGROUND, flags);
            TryHook(Native.EVENT_SYSTEM_MINIMIZEEND, Native.EVENT_SYSTEM_MINIMIZEEND, flags);

            // Lightweight Z-order watchdog (250ms) when a non-browser app/game covers PiP
            _watchdog = new System.Windows.Forms.Timer();
            _watchdog.Interval = 250;
            _watchdog.Tick += (s, e) => TickWatchdog(false);
            _watchdog.Start();

            StartHttpServer();
            SyncMenuChecks();
            TickWatchdog(true);
        }

        private void TryHook(uint min, uint max, uint flags)
        {
            IntPtr h = Native.SetWinEventHook(min, max, IntPtr.Zero, _winEventProc, 0, 0, flags);
            if (h != IntPtr.Zero) _hooks.Add(h);
        }

        private Icon LoadAppIcon()
        {
            try
            {
                string exeDir = AppDomain.CurrentDomain.BaseDirectory;
                string[] candidates = new[]
                {
                    Path.Combine(exeDir, "..", "icons", "icon32.png"),
                    Path.Combine(exeDir, "icons", "icon32.png"),
                    Path.Combine(exeDir, "icon32.png")
                };
                foreach (string path in candidates)
                {
                    string full = Path.GetFullPath(path);
                    if (File.Exists(full))
                    {
                        using (Bitmap bmp = new Bitmap(full))
                        {
                            IntPtr hIcon = bmp.GetHicon();
                            Icon cloned = (Icon)Icon.FromHandle(hIcon).Clone();
                            Native.DestroyIcon(hIcon);
                            return cloned;
                        }
                    }
                }
            }
            catch { }
            return SystemIcons.Application;
        }

        private NotifyIcon BuildTrayIcon()
        {
            ContextMenuStrip menu = new ContextMenuStrip();

            _miStatus = new ToolStripMenuItem("MiniScreen: ожидание мини-окна...");
            _miStatus.Enabled = false;
            menu.Items.Add(_miStatus);
            menu.Items.Add(new ToolStripSeparator());

            _miTopmost = new ToolStripMenuItem("Удерживать поверх игр (Topmost Lock)", null, (s, e) =>
            {
                SetConfig(topmostLock: !_topmostLock);
            });
            menu.Items.Add(_miTopmost);

            _miForceDwmLayer = new ToolStripMenuItem("Анти-MPO слой (фикс Windows 11 / DX12)", null, (s, e) =>
            {
                SetConfig(forceDwmLayer: !_forceDwmLayer);
            });
            menu.Items.Add(_miForceDwmLayer);

            _miDwmOverlay = new ToolStripMenuItem("Независимый DWM-оверлей (Ctrl+Alt+O)", null, (s, e) =>
            {
                SetConfig(dwmOverlayMode: !_dwmOverlayMode);
            });
            menu.Items.Add(_miDwmOverlay);

            _miClickThrough = new ToolStripMenuItem("Сквозной клик в играх (Ctrl+Alt+L)", null, (s, e) =>
            {
                SetConfig(clickThrough: !_clickThrough);
            });
            menu.Items.Add(_miClickThrough);

            ToolStripMenuItem miOpacity = new ToolStripMenuItem("Прозрачность");
            foreach (int pct in new[] { 100, 85, 70, 50 })
            {
                int val = pct;
                ToolStripMenuItem item = new ToolStripMenuItem(val + "%", null, (s, e) =>
                {
                    SetConfig(opacityPercent: val);
                });
                _opacityItems[val] = item;
                miOpacity.DropDownItems.Add(item);
            }
            menu.Items.Add(miOpacity);

            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(new ToolStripMenuItem("Поднять поверх сейчас (Ctrl+Alt+T)", null, (s, e) =>
            {
                TickWatchdog(true);
            }));

            _miAutostart = new ToolStripMenuItem("Автозапуск с Windows", null, (s, e) =>
            {
                ToggleAutostart();
            });
            menu.Items.Add(_miAutostart);

            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(new ToolStripMenuItem("Выход", null, (s, e) => ExitCleanly()));

            NotifyIcon tray = new NotifyIcon
            {
                Icon = LoadAppIcon(),
                Text = "MiniScreen — Поверх игр",
                Visible = true,
                ContextMenuStrip = menu
            };
            tray.DoubleClick += (s, e) => TickWatchdog(true);
            return tray;
        }

        private void SyncMenuChecks()
        {
            if (_miTopmost == null) return;
            _miTopmost.Checked = _topmostLock;
            _miForceDwmLayer.Checked = _forceDwmLayer;
            _miDwmOverlay.Checked = _dwmOverlayMode;
            _miClickThrough.Checked = _clickThrough;
            _miAutostart.Checked = IsAutostartEnabled();

            foreach (var kv in _opacityItems)
            {
                kv.Value.Checked = (kv.Key == _opacityPercent);
            }

            if (_currentPipHwnd != IntPtr.Zero && Native.IsWindow(_currentPipHwnd))
            {
                string mode = _dwmOverlayMode ? "DWM-оверлей" : "Topmost Lock";
                _miStatus.Text = "Мини-окно активно (" + mode + ")";
                _tray.Text = "MiniScreen: поверх игр (" + mode + ")";
            }
            else
            {
                _miStatus.Text = "Ожидание мини-окна Chrome...";
                _tray.Text = "MiniScreen — Поверх игр (готов)";
            }
        }

        private void OnHotkey(int id)
        {
            if (id == HOTKEY_RAISE)
            {
                TickWatchdog(true);
            }
            else if (id == HOTKEY_CLICKTHROUGH)
            {
                SetConfig(clickThrough: !_clickThrough);
                ShowBalloon(
                    "Игровой режим (сквозной клик)",
                    _clickThrough ? "ВКЛ — клики проходят сквозь мини-окно в игру" : "ВЫКЛ — мини-окно можно двигать мышкой");
            }
            else if (id == HOTKEY_DWM_OVERLAY)
            {
                SetConfig(dwmOverlayMode: !_dwmOverlayMode);
                ShowBalloon(
                    "Независимый DWM-оверлей",
                    _dwmOverlayMode ? "ВКЛ — зеркальный оверлей поверх DX12/игр" : "ВЫКЛ — прямое удержание окна Chrome PiP");
            }
        }

        private void ShowBalloon(string title, string text)
        {
            try
            {
                _tray.ShowBalloonTip(1800, title, text, ToolTipIcon.Info);
            }
            catch { }
        }

        private bool IsBrowserWindow(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero) return false;
            uint pid;
            Native.GetWindowThreadProcessId(hwnd, out pid);
            if (pid == 0) return false;
            try
            {
                string procName = Process.GetProcessById((int)pid).ProcessName;
                return BrowserProcs.Contains(procName);
            }
            catch { return false; }
        }

        private void OnWinEvent(IntPtr hHook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint thread, uint time)
        {
            if (!_topmostLock) return;
            if (idObject != 0) return; // OBJID_WINDOW only
            if (DateTime.UtcNow < _pauseUntilUtc) return;

            if (eventType == Native.EVENT_SYSTEM_FOREGROUND ||
                eventType == Native.EVENT_SYSTEM_MINIMIZEEND)
            {
                // Hands-off while user is interacting inside Chrome itself (switching tabs, popups, closing PiP)
                if (IsBrowserWindow(hwnd)) return;
                if ((DateTime.UtcNow - _lastRaiseUtc).TotalMilliseconds < 80) return;
                TickWatchdog(true, false);
            }
        }

        private IntPtr FindChromePipWindow(bool forceRescan = false)
        {
            // Fast path: check cached HWND first unless a tab switch / rescan was requested
            if (!forceRescan && _currentPipHwnd != IntPtr.Zero && IsChromePipCandidate(_currentPipHwnd))
            {
                return _currentPipHwnd;
            }

            IntPtr found = IntPtr.Zero;
            IntPtr overlayHandle = _dwmOverlay.IsHandleCreated ? _dwmOverlay.Handle : IntPtr.Zero;

            Native.EnumWindows((h, l) =>
            {
                if (!Native.IsWindowVisible(h) || Native.IsIconic(h)) return true;
                if (overlayHandle != IntPtr.Zero && h == overlayHandle) return true;

                int cloaked = 0;
                if (Native.DwmGetWindowAttribute(h, Native.DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0)
                {
                    return true;
                }

                uint pid;
                Native.GetWindowThreadProcessId(h, out pid);
                string procName;
                try
                {
                    procName = Process.GetProcessById((int)pid).ProcessName;
                }
                catch { return true; }

                if (!BrowserProcs.Contains(procName)) return true;

                StringBuilder sbCls = new StringBuilder(128);
                Native.GetClassName(h, sbCls, sbCls.Capacity);
                string cls = sbCls.ToString();
                if (!cls.Equals("Chrome_WidgetWin_1", StringComparison.OrdinalIgnoreCase)) return true;

                StringBuilder sbTitle = new StringBuilder(256);
                Native.GetWindowText(h, sbTitle, sbTitle.Capacity);
                string title = sbTitle.ToString();

                // Match ONLY real Picture-in-Picture windows by title (never Chrome popups/menus!)
                if (MatchesPipTitle(title))
                {
                    found = h;
                    return false;
                }

                return true;
            }, IntPtr.Zero);

            return found;
        }

        private bool IsChromePipCandidate(IntPtr h)
        {
            if (h == IntPtr.Zero || !Native.IsWindow(h) || !Native.IsWindowVisible(h) || Native.IsIconic(h))
                return false;

            int cloaked = 0;
            if (Native.DwmGetWindowAttribute(h, Native.DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0)
                return false;

            StringBuilder sbCls = new StringBuilder(128);
            Native.GetClassName(h, sbCls, sbCls.Capacity);
            if (!sbCls.ToString().Equals("Chrome_WidgetWin_1", StringComparison.OrdinalIgnoreCase))
                return false;

            StringBuilder sbTitle = new StringBuilder(256);
            Native.GetWindowText(h, sbTitle, sbTitle.Capacity);
            return MatchesPipTitle(sbTitle.ToString());
        }

        private static bool MatchesPipTitle(string title)
        {
            if (string.IsNullOrEmpty(title)) return false;
            string t = title.ToLowerInvariant();
            return t.Contains("картинка в картинке") ||
                   t.Contains("picture in picture") ||
                   t.Contains("picture-in-picture");
        }

        /// <summary>
        /// Checks whether any other visible window intersecting targetHwnd sits ABOVE it in Z-order.
        /// </summary>
        private bool IsCoveredInZOrder(IntPtr targetHwnd, IntPtr ignoreHwnd)
        {
            Native.RECT targetRect;
            if (!Native.GetWindowRect(targetHwnd, out targetRect)) return false;

            IntPtr cur = Native.GetWindow(targetHwnd, Native.GW_HWNDPREV);
            int guard = 0;
            while (cur != IntPtr.Zero && guard++ < 256)
            {
                if (cur != ignoreHwnd && Native.IsWindowVisible(cur) && !Native.IsIconic(cur))
                {
                    int cloaked = 0;
                    if (Native.DwmGetWindowAttribute(cur, Native.DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0)
                    {
                        cur = Native.GetWindow(cur, Native.GW_HWNDPREV);
                        continue;
                    }

                    Native.RECT r;
                    if (Native.GetWindowRect(cur, out r) && r.Width > 20 && r.Height > 20 && r.Intersects(targetRect))
                    {
                        // Ignore invisible shell tooltip/cloak zero-area helpers
                        StringBuilder cls = new StringBuilder(64);
                        Native.GetClassName(cur, cls, cls.Capacity);
                        string c = cls.ToString();
                        if (!c.Equals("tooltips_class32", StringComparison.OrdinalIgnoreCase) &&
                            !c.Equals("Windows.UI.Core.CoreWindow", StringComparison.OrdinalIgnoreCase) &&
                            !c.Equals("Shell_TrayWnd", StringComparison.OrdinalIgnoreCase))
                        {
                            return true;
                        }
                    }
                }
                cur = Native.GetWindow(cur, Native.GW_HWNDPREV);
            }
            return false;
        }

        private void ForceRaiseWindow(IntPtr hwnd, bool forceReset)
        {
            // NEVER pass SWP_SHOWWINDOW — if Chrome is hiding/closing its PiP window,
            // SWP_SHOWWINDOW would resurrect it and leave a zombie window stuck on screen!
            if (hwnd == IntPtr.Zero || !Native.IsWindow(hwnd) || !Native.IsWindowVisible(hwnd)) return;

            const uint baseFlags = Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE;
            Native.SetWindowPos(hwnd, Native.HWND_TOPMOST, 0, 0, 0, 0, baseFlags);

            // If Windows 11 fullscreen/borderless Z-order promotion ignored redundant HWND_TOPMOST,
            // execute PowerToys-style NOTOPMOST -> TOPMOST reset without stealing focus or forcing visibility!
            IntPtr overlayHandle = _dwmOverlay.IsHandleCreated ? _dwmOverlay.Handle : IntPtr.Zero;
            if (Native.IsWindowVisible(hwnd) &&
                (forceReset || IsCoveredInZOrder(hwnd, hwnd == overlayHandle ? IntPtr.Zero : overlayHandle)))
            {
                Native.SetWindowPos(
                    hwnd,
                    Native.HWND_NOTOPMOST,
                    0, 0, 0, 0,
                    Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE | Native.SWP_NOREDRAW);
                if (Native.IsWindowVisible(hwnd))
                {
                    Native.SetWindowPos(
                        hwnd,
                        Native.HWND_TOPMOST,
                        0, 0, 0, 0,
                        baseFlags);
                }
            }

            _lastRaiseUtc = DateTime.UtcNow;
            _raiseCount++;
        }

        private void ApplyPipWindowStyles(IntPtr pipHwnd)
        {
            if (pipHwnd == IntPtr.Zero || !Native.IsWindow(pipHwnd)) return;

            if (_styledPipHwnd != pipHwnd)
            {
                RestorePipWindowStyles();
                _styledPipHwnd = pipHwnd;
                _originalPipExStyle = Native.GetExStyle(pipHwnd);
            }

            bool needLayered = !_dwmOverlayMode && (_forceDwmLayer || _clickThrough || _opacityPercent < 100);
            bool needClickThrough = !_dwmOverlayMode && _clickThrough;

            long cur = Native.GetExStyle(pipHwnd);
            long desired = cur | Native.WS_EX_TOPMOST;

            if (needLayered) desired |= Native.WS_EX_LAYERED;
            else if ((_originalPipExStyle & Native.WS_EX_LAYERED) == 0) desired &= ~Native.WS_EX_LAYERED;

            if (needClickThrough) desired |= (Native.WS_EX_TRANSPARENT | Native.WS_EX_NOACTIVATE);
            else
            {
                if ((_originalPipExStyle & Native.WS_EX_TRANSPARENT) == 0) desired &= ~Native.WS_EX_TRANSPARENT;
                if ((_originalPipExStyle & Native.WS_EX_NOACTIVATE) == 0) desired &= ~Native.WS_EX_NOACTIVATE;
            }

            if (desired != cur)
            {
                Native.SetExStyle(pipHwnd, desired);
            }

            if (needLayered)
            {
                int clamped = Math.Max(30, Math.Min(100, _opacityPercent));
                // 254 forces DWM alpha composition so Windows 11 MPO Independent Flip does not swallow Chrome PiP
                byte alpha = clamped >= 100 ? (byte)254 : (byte)Math.Round(clamped * 2.55);
                Native.SetLayeredWindowAttributes(pipHwnd, 0, alpha, Native.LWA_ALPHA);
            }
        }

        private void RestorePipWindowStyles()
        {
            if (_styledPipHwnd != IntPtr.Zero && Native.IsWindow(_styledPipHwnd))
            {
                try
                {
                    Native.SetExStyle(_styledPipHwnd, _originalPipExStyle | Native.WS_EX_TOPMOST);
                }
                catch { }
            }
            _styledPipHwnd = IntPtr.Zero;
            _originalPipExStyle = 0;
        }

        private void TickWatchdog(bool forceNow, bool forceRescan = false)
        {
            if (DateTime.UtcNow < _pauseUntilUtc && !forceNow) return;

            IntPtr pip = FindChromePipWindow(forceRescan);
            bool stateChanged = (pip != _currentPipHwnd);
            _currentPipHwnd = pip;

            if (pip == IntPtr.Zero)
            {
                RestorePipWindowStyles();
                _dwmOverlay.Detach();
                if (stateChanged) SyncMenuChecks();
                return;
            }

            if (stateChanged) SyncMenuChecks();

            if (!_topmostLock)
            {
                _dwmOverlay.Detach();
                return;
            }

            IntPtr fg = Native.GetForegroundWindow();
            bool browserActive = IsBrowserWindow(fg);

            if (_dwmOverlayMode)
            {
                RestorePipWindowStyles();
                _dwmOverlay.Configure(_clickThrough, _opacityPercent);
                _dwmOverlay.AttachTo(pip, forceRescan);

                if (!browserActive && (forceNow || forceRescan || IsCoveredInZOrder(_dwmOverlay.Handle, IntPtr.Zero)))
                {
                    ForceRaiseWindow(_dwmOverlay.Handle, forceNow || forceRescan);
                    _dwmOverlay.SyncSourceBehindOverlay();
                }
            }
            else
            {
                _dwmOverlay.Detach();
                ApplyPipWindowStyles(pip);

                // While user is working inside Chrome itself, let Chrome manage its own PiP & popups cleanly.
                // Only raise over other apps/games (or when user explicitly presses Ctrl+Alt+T / Pin Now).
                if (browserActive && !forceNow) return;

                IntPtr overlayHandle = _dwmOverlay.IsHandleCreated ? _dwmOverlay.Handle : IntPtr.Zero;
                bool covered = (fg != pip) && IsCoveredInZOrder(pip, overlayHandle);
                if (forceNow || covered)
                {
                    ForceRaiseWindow(pip, forceNow);
                }
            }
        }

        private void SetConfig(
            bool? topmostLock = null,
            bool? dwmOverlayMode = null,
            bool? forceDwmLayer = null,
            bool? clickThrough = null,
            int? opacityPercent = null)
        {
            if (topmostLock.HasValue) _topmostLock = topmostLock.Value;
            if (dwmOverlayMode.HasValue) _dwmOverlayMode = dwmOverlayMode.Value;
            if (forceDwmLayer.HasValue) _forceDwmLayer = forceDwmLayer.Value;
            if (clickThrough.HasValue) _clickThrough = clickThrough.Value;
            if (opacityPercent.HasValue) _opacityPercent = Math.Max(30, Math.Min(100, opacityPercent.Value));

            SavePersistedConfig();
            _dwmOverlay.Configure(_clickThrough, _opacityPercent);
            SyncMenuChecks();
            TickWatchdog(true);
        }

        // =====================================================================
        // Config Persistence & Windows Autostart (HKCU only, no admin required)
        // =====================================================================

        private const string REG_CONFIG_PATH = @"Software\MiniScreenHelper";
        private const string REG_RUN_PATH = @"Software\Microsoft\Windows\CurrentVersion\Run";

        private void LoadPersistedConfig()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(REG_CONFIG_PATH))
                {
                    if (key == null) return;
                    _topmostLock = Convert.ToInt32(key.GetValue("TopmostLock", 1)) != 0;
                    _dwmOverlayMode = Convert.ToInt32(key.GetValue("DwmOverlayMode", 0)) != 0;
                    _forceDwmLayer = Convert.ToInt32(key.GetValue("ForceDwmLayer", 0)) != 0;
                    _clickThrough = Convert.ToInt32(key.GetValue("ClickThrough", 0)) != 0;
                    _opacityPercent = Math.Max(30, Math.Min(100, Convert.ToInt32(key.GetValue("OpacityPercent", 100))));
                }
            }
            catch { }
        }

        private void SavePersistedConfig()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.CreateSubKey(REG_CONFIG_PATH))
                {
                    if (key == null) return;
                    key.SetValue("TopmostLock", _topmostLock ? 1 : 0, RegistryValueKind.DWord);
                    key.SetValue("DwmOverlayMode", _dwmOverlayMode ? 1 : 0, RegistryValueKind.DWord);
                    key.SetValue("ForceDwmLayer", _forceDwmLayer ? 1 : 0, RegistryValueKind.DWord);
                    key.SetValue("ClickThrough", _clickThrough ? 1 : 0, RegistryValueKind.DWord);
                    key.SetValue("OpacityPercent", _opacityPercent, RegistryValueKind.DWord);
                }
            }
            catch { }
        }

        private bool IsAutostartEnabled()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(REG_RUN_PATH))
                {
                    object val = key != null ? key.GetValue(AUTOSTART_NAME) : null;
                    return val != null && !string.IsNullOrEmpty(val.ToString());
                }
            }
            catch { return false; }
        }

        private void ToggleAutostart()
        {
            try
            {
                using (RegistryKey key = Registry.CurrentUser.OpenSubKey(REG_RUN_PATH, true))
                {
                    if (key == null) return;
                    if (IsAutostartEnabled())
                    {
                        key.DeleteValue(AUTOSTART_NAME, false);
                    }
                    else
                    {
                        key.SetValue(AUTOSTART_NAME, "\"" + Application.ExecutablePath + "\"");
                    }
                }
            }
            catch { }
            SyncMenuChecks();
        }

        // =====================================================================
        // Local Loopback Control Server (127.0.0.1:47891) for Chrome Extension
        // =====================================================================

        private void StartHttpServer()
        {
            try
            {
                _http = new HttpListener();
                _http.Prefixes.Add("http://127.0.0.1:" + HTTP_PORT + "/");
                _http.Start();
                _httpThread = new Thread(HttpLoop) { IsBackground = true };
                _httpThread.Start();
            }
            catch
            {
                _http = null;
            }
        }

        private void HttpLoop()
        {
            while (_http != null && _http.IsListening)
            {
                HttpListenerContext ctx;
                try
                {
                    ctx = _http.GetContext();
                }
                catch
                {
                    break;
                }

                try
                {
                    HandleHttpRequest(ctx);
                }
                catch
                {
                    try { ctx.Response.StatusCode = 500; ctx.Response.Close(); } catch { }
                }
            }
        }

        private void HandleHttpRequest(HttpListenerContext ctx)
        {
            HttpListenerRequest req = ctx.Request;
            HttpListenerResponse res = ctx.Response;

            string origin = req.Headers["Origin"] ?? "";
            if (origin.StartsWith("chrome-extension://", StringComparison.OrdinalIgnoreCase))
            {
                res.AddHeader("Access-Control-Allow-Origin", origin);
            }
            res.AddHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            res.AddHeader("Access-Control-Allow-Headers", "Content-Type");

            if (req.HttpMethod == "OPTIONS")
            {
                res.StatusCode = 204;
                res.Close();
                return;
            }

            string path = (req.Url != null ? req.Url.AbsolutePath : "/").TrimEnd('/').ToLowerInvariant();
            string body = "";
            if (req.HasEntityBody)
            {
                using (StreamReader sr = new StreamReader(req.InputStream, Encoding.UTF8))
                {
                    body = sr.ReadToEnd();
                }
            }

            ManualResetEventSlim done = new ManualResetEventSlim(false);
            string json = "{}";

            // Marshal state mutation/read to UI thread cleanly
            _uiInvoker.BeginInvoke((Action)(() =>
            {
                try
                {
                    if (path == "/pip-state" && req.HttpMethod == "POST")
                    {
                        bool? active = ParseBoolField(body, "active");
                        bool? switching = ParseBoolField(body, "switching");
                        if (switching.HasValue && switching.Value)
                        {
                            // Hands-off while Chrome tears down Tab 1's PiP and opens Tab 2's PiP
                            _pauseUntilUtc = DateTime.UtcNow.AddMilliseconds(600);
                            _currentPipHwnd = IntPtr.Zero;
                            RestorePipWindowStyles();
                            _dwmOverlay.Detach();
                            SyncMenuChecks();
                        }
                        else if (active.HasValue && !active.Value)
                        {
                            // Hands-off during close teardown so Chrome finishes closing PiP cleanly
                            _pauseUntilUtc = DateTime.UtcNow.AddMilliseconds(900);
                            _currentPipHwnd = IntPtr.Zero;
                            RestorePipWindowStyles();
                            _dwmOverlay.Detach();
                            SyncMenuChecks();
                        }
                        else if (active.HasValue && active.Value)
                        {
                            _pauseUntilUtc = DateTime.MinValue;
                            TickWatchdog(false, true);
                        }
                    }
                    else if (path == "/pin-now")
                    {
                        _pauseUntilUtc = DateTime.MinValue;
                        bool? rescan = ParseBoolField(body, "forceRescan");
                        TickWatchdog(true, rescan.HasValue && rescan.Value);
                    }
                    else if (path == "/config" && req.HttpMethod == "POST")
                    {
                        bool? tLock = ParseBoolField(body, "topmostLock");
                        bool? dwmMode = ParseBoolField(body, "dwmOverlayMode");
                        bool? dwmLayer = ParseBoolField(body, "forceDwmLayer");
                        bool? click = ParseBoolField(body, "clickThrough");
                        int? op = ParseIntField(body, "opacityPercent");
                        SetConfig(tLock, dwmMode, dwmLayer, click, op);
                    }
                    else if (path == "/autostart" && req.HttpMethod == "POST")
                    {
                        bool? enable = ParseBoolField(body, "enabled");
                        if (enable.HasValue && enable.Value != IsAutostartEnabled())
                        {
                            ToggleAutostart();
                        }
                    }

                    bool hasPip = _currentPipHwnd != IntPtr.Zero && Native.IsWindow(_currentPipHwnd);
                    json = string.Format(
                        "{{\"ok\":true,\"version\":\"1.3.0\",\"pipDetected\":{0},\"topmostLock\":{1},\"dwmOverlayMode\":{2},\"forceDwmLayer\":{3},\"clickThrough\":{4},\"opacityPercent\":{5},\"autostart\":{6},\"raiseCount\":{7}}}",
                        hasPip ? "true" : "false",
                        _topmostLock ? "true" : "false",
                        _dwmOverlayMode ? "true" : "false",
                        _forceDwmLayer ? "true" : "false",
                        _clickThrough ? "true" : "false",
                        _opacityPercent,
                        IsAutostartEnabled() ? "true" : "false",
                        _raiseCount);
                }
                finally
                {
                    done.Set();
                }
            }));

            done.Wait(2000);
            byte[] data = Encoding.UTF8.GetBytes(json);
            res.ContentType = "application/json; charset=utf-8";
            res.ContentLength64 = data.Length;
            res.OutputStream.Write(data, 0, data.Length);
            res.Close();
        }

        private static bool? ParseBoolField(string json, string name)
        {
            string key = "\"" + name + "\"";
            int idx = json.IndexOf(key, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return null;
            int colon = json.IndexOf(':', idx + key.Length);
            if (colon < 0) return null;
            string rest = json.Substring(colon + 1).TrimStart();
            if (rest.StartsWith("true", StringComparison.OrdinalIgnoreCase)) return true;
            if (rest.StartsWith("false", StringComparison.OrdinalIgnoreCase)) return false;
            return null;
        }

        private static int? ParseIntField(string json, string name)
        {
            string key = "\"" + name + "\"";
            int idx = json.IndexOf(key, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return null;
            int colon = json.IndexOf(':', idx + key.Length);
            if (colon < 0) return null;
            string rest = json.Substring(colon + 1).TrimStart();
            StringBuilder digits = new StringBuilder();
            foreach (char c in rest)
            {
                if (char.IsDigit(c)) digits.Append(c);
                else break;
            }
            int v;
            return int.TryParse(digits.ToString(), out v) ? (int?)v : null;
        }

        private void ExitCleanly()
        {
            _watchdog.Stop();
            foreach (IntPtr h in _hooks)
            {
                try { Native.UnhookWinEvent(h); } catch { }
            }
            _hooks.Clear();

            Native.UnregisterHotKey(_msgWin.Handle, HOTKEY_RAISE);
            Native.UnregisterHotKey(_msgWin.Handle, HOTKEY_CLICKTHROUGH);
            Native.UnregisterHotKey(_msgWin.Handle, HOTKEY_DWM_OVERLAY);

            try { if (_http != null) _http.Stop(); } catch { }
            RestorePipWindowStyles();
            _dwmOverlay.Detach();
            _dwmOverlay.Dispose();
            _uiInvoker.Dispose();

            _tray.Visible = false;
            _tray.Dispose();
            ExitThread();
        }
    }

    static class Program
    {
        [STAThread]
        static void Main()
        {
            // Per-Monitor DPI v2 awareness for accurate Windows 11 scaling
            try
            {
                Native.SetProcessDpiAwarenessContext(new IntPtr(-4)); // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2
            }
            catch
            {
                try { Native.SetProcessDPIAware(); } catch { }
            }

            bool createdNew;
            using (Mutex mutex = new Mutex(true, "Local\\MiniScreenHelper_SingleInstance_v1", out createdNew))
            {
                if (!createdNew)
                {
                    // Already running: ping it to immediately raise any open PiP window
                    try
                    {
                        using (WebClient wc = new WebClient())
                        {
                            wc.UploadString("http://127.0.0.1:47891/pin-now", "POST", "{}");
                        }
                    }
                    catch { }
                    return;
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new HelperContext());
            }
        }
    }
}
