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

        public const int GWL_STYLE = -16;
        public const int GWL_EXSTYLE = -20;

        public const long WS_CAPTION = 0x00C00000L;
        public const long WS_EX_TOPMOST = 0x00000008L;
        public const long WS_EX_TRANSPARENT = 0x00000020L;
        public const long WS_EX_TOOLWINDOW = 0x00000080L;
        public const long WS_EX_APPWINDOW = 0x00040000L;
        public const long WS_EX_LAYERED = 0x00080000L;
        public const long WS_EX_NOACTIVATE = 0x08000000L;

        public const uint LWA_ALPHA = 0x00000002;
        public const uint GW_HWNDPREV = 3;
        public const int VK_LBUTTON = 0x01;

        public const uint EVENT_SYSTEM_FOREGROUND = 0x0003;
        public const uint EVENT_SYSTEM_MINIMIZEEND = 0x0017;
        public const uint WINEVENT_OUTOFCONTEXT = 0x0000;
        public const uint WINEVENT_SKIPOWNPROCESS = 0x0002;

        public const uint MOD_ALT = 0x0001;
        public const uint MOD_CONTROL = 0x0002;
        public const uint MOD_NOREPEAT = 0x4000;
        public const int WM_HOTKEY = 0x0312;
        public const int WM_NCHITTEST = 0x0084;
        public const int HTCAPTION = 2;
        public const int HTBOTTOMRIGHT = 17;

        public const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
        public const int DWMWA_CLOAKED = 14;
        public const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
        public const int DWMWCP_ROUND = 2;

        public const uint DWM_TNP_RECTDESTINATION = 0x00000001;
        public const uint DWM_TNP_RECTSOURCE = 0x00000002;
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
        public struct POINT
        {
            public int X;
            public int Y;
        }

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
        public static extern bool GetCursorPos(out POINT lpPoint);

        [DllImport("user32.dll")]
        public static extern short GetAsyncKeyState(int vKey);

        [DllImport("user32.dll")]
        public static extern uint GetDpiForWindow(IntPtr hwnd);

        [DllImport("user32.dll")]
        public static extern bool SetWindowPos(
            IntPtr hWnd,
            IntPtr hWndInsertAfter,
            int X,
            int Y,
            int cx,
            int cy,
            uint uFlags);

        [DllImport("user32.dll")]
        public static extern int SetWindowRgn(IntPtr hWnd, IntPtr hRgn, bool bRedraw);

        [DllImport("gdi32.dll")]
        public static extern IntPtr CreateRoundRectRgn(int x1, int y1, int x2, int y2, int cx, int cy);

        [DllImport("gdi32.dll")]
        public static extern bool DeleteObject(IntPtr hObject);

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

        [DllImport("dwmapi.dll")]
        public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

        [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")]
        public static extern int DwmGetWindowRectAttribute(IntPtr hwnd, int dwAttribute, out RECT pvAttribute, int cbAttribute);

        [DllImport("dwmapi.dll")]
        public static extern int DwmSetWindowAttribute(IntPtr hwnd, int dwAttribute, ref int pvAttribute, int cbAttribute);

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

    class ViewportMetrics
    {
        public int InnerW;
        public int InnerH;
        public double Dpr;
        public DateTime UpdatedAt;
    }

    /// <summary>
    /// Borderless GPU DWM Thumbnail Overlay (used in DWM Overlay mode for Hunt: Showdown / DX12 MPO).
    /// Crops out Chrome's title & URL bar cleanly via DWM_TNP_RECTSOURCE and uses Windows 11 rounded corners.
    /// </summary>
    class DwmMirrorOverlay : Form
    {
        private IntPtr _sourceHwnd = IntPtr.Zero;
        private IntPtr _thumb = IntPtr.Zero;
        private Native.RECT _cropRect;
        private bool _hasCrop = false;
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

        protected override bool ShowWithoutActivation { get { return true; } }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ExStyle |= (int)(Native.WS_EX_TOPMOST | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE | Native.WS_EX_LAYERED);
                if (_clickThrough) cp.ExStyle |= (int)Native.WS_EX_TRANSPARENT;
                return cp;
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            try
            {
                int round = Native.DWMWCP_ROUND;
                Native.DwmSetWindowAttribute(Handle, Native.DWMWA_WINDOW_CORNER_PREFERENCE, ref round, 4);
            }
            catch { }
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
            if (Visible && !_suppressMoveSync) _userMoved = true;
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            if (Visible && !_suppressMoveSync)
            {
                _userMoved = true;
                UpdateThumbnail();
            }
        }

        public void Configure(bool clickThrough, int opacityPercent)
        {
            _clickThrough = clickThrough;
            int clamped = Math.Max(30, Math.Min(100, opacityPercent));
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

        public void AttachTo(IntPtr sourceHwnd, Native.RECT cropRect, bool useCrop)
        {
            if (sourceHwnd == IntPtr.Zero || !Native.IsWindow(sourceHwnd) || !Native.IsWindowVisible(sourceHwnd))
            {
                Detach();
                return;
            }

            Native.RECT srcRect;
            if (!Native.GetWindowRect(sourceHwnd, out srcRect) || srcRect.Width < 80 || srcRect.Height < 50)
            {
                return;
            }

            _cropRect = cropRect;
            _hasCrop = useCrop && cropRect.Width >= 80 && cropRect.Height >= 50;

            int targetX = _hasCrop ? (srcRect.Left + cropRect.Left) : srcRect.Left;
            int targetY = _hasCrop ? (srcRect.Top + cropRect.Top) : srcRect.Top;
            int targetW = _hasCrop ? cropRect.Width : srcRect.Width;
            int targetH = _hasCrop ? cropRect.Height : srcRect.Height;

            bool sourceChanged = (_sourceHwnd != sourceHwnd || _thumb == IntPtr.Zero);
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
                    Bounds = new Rectangle(targetX, targetY, targetW, targetH);
                    Show();
                    Configure(_clickThrough, _opacityByte >= 254 ? 100 : (int)Math.Round(_opacityByte / 2.55));
                }
                finally { _suppressMoveSync = false; }
            }
            else if (!_userMoved)
            {
                if (Left != targetX || Top != targetY || Width != targetW || Height != targetH)
                {
                    _suppressMoveSync = true;
                    try
                    {
                        Native.SetWindowPos(
                            Handle,
                            Native.HWND_TOPMOST,
                            targetX,
                            targetY,
                            targetW,
                            targetH,
                            Native.SWP_NOACTIVATE);
                    }
                    finally { _suppressMoveSync = false; }
                }
            }

            if (sourceChanged)
            {
                IntPtr thumb;
                if (Native.DwmRegisterThumbnail(Handle, _sourceHwnd, out thumb) == 0)
                {
                    _thumb = thumb;
                }
            }

            UpdateThumbnail();
        }

        public void SyncSourceBehindOverlay()
        {
            if (_sourceHwnd != IntPtr.Zero && Native.IsWindow(_sourceHwnd) && IsHandleCreated && Visible)
            {
                Native.SetWindowPos(
                    _sourceHwnd,
                    Handle,
                    0, 0, 0, 0,
                    Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            }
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
            props.opacity = 255;
            props.rcDestination = new Native.RECT
            {
                Left = 0,
                Top = 0,
                Right = Math.Max(1, ClientSize.Width),
                Bottom = Math.Max(1, ClientSize.Height)
            };

            if (_hasCrop)
            {
                props.dwFlags |= Native.DWM_TNP_RECTSOURCE;
                props.fSourceClientAreaOnly = false;
                props.rcSource = _cropRect;
            }
            else
            {
                props.fSourceClientAreaOnly = true;
            }

            Native.DwmUpdateThumbnailProperties(_thumb, ref props);
        }

        protected override void Dispose(bool disposing)
        {
            UnregisterThumb();
            base.Dispose(disposing);
        }
    }

    /// <summary>
    /// v3.0.0: True Borderless Multi-Mini-Window Manager!
    /// Clips Chrome's title/URL bar cleanly off EVERY [MiniScreen #N] window via SetWindowRgn
    /// (zero browser frame, interactive video controls, smooth 120Hz Win32 drag & resize),
    /// keeps all mini-windows HWND_TOPMOST over tabs, apps, and DX12 games,
    /// and supports cropped DWM overlays + click-through mode.
    /// </summary>
    class HelperContext : ApplicationContext
    {
        private const int HTTP_PORT = 47891;
        private const string AUTOSTART_NAME = "MiniScreenHelper";
        private const string REG_CONFIG_PATH = @"Software\MiniScreenHelper";
        private const string REG_RUN_PATH = @"Software\Microsoft\Windows\CurrentVersion\Run";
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
        private readonly System.Windows.Forms.Timer _interactTimer;
        private readonly List<IntPtr> _hooks = new List<IntPtr>();
        private readonly Native.WinEventDelegate _winEventProc;
        private HttpListener _http;
        private Thread _httpThread;

        private bool _topmostLock = true;
        private bool _dwmOverlayMode = false;
        private bool _forceDwmLayer = false;
        private bool _clickThrough = false;
        private int _opacityPercent = 100;

        // Multi-window tracking
        private readonly HashSet<IntPtr> _activeWindows = new HashSet<IntPtr>();
        private readonly Dictionary<IntPtr, long> _originalExStyles = new Dictionary<IntPtr, long>();
        private readonly Dictionary<IntPtr, string> _appliedRegionKey = new Dictionary<IntPtr, string>();
        private readonly Dictionary<IntPtr, DwmMirrorOverlay> _dwmOverlays = new Dictionary<IntPtr, DwmMirrorOverlay>();
        private readonly Dictionary<string, ViewportMetrics> _metricsByTag = new Dictionary<string, ViewportMetrics>(StringComparer.OrdinalIgnoreCase);

        // Smooth 120Hz native drag & resize state
        private IntPtr _interactHwnd = IntPtr.Zero;
        private string _interactMode = ""; // "drag" | "resize"
        private Native.POINT _interactStartCursor;
        private Native.RECT _interactStartRect;
        private int _interactChromeTopPx = 76;

        private DateTime _lastRaiseUtc = DateTime.MinValue;
        private DateTime _pauseUntilUtc = DateTime.MinValue;
        private int _raiseCount = 0;

        private ToolStripMenuItem _miStatus;
        private ToolStripMenuItem _miTopmost;
        private ToolStripMenuItem _miForceDwmLayer;
        private ToolStripMenuItem _miDwmOverlay;
        private ToolStripMenuItem _miClickThrough;
        private ToolStripMenuItem _miAutostart;
        private readonly Dictionary<int, ToolStripMenuItem> _opacityItems = new Dictionary<int, ToolStripMenuItem>();

        class MessageWindow : NativeWindow
        {
            public event Action<int> HotkeyPressed;
            public MessageWindow() { CreateHandle(new CreateParams()); }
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

            _tray = BuildTrayIcon();

            Native.RegisterHotKey(_msgWin.Handle, HOTKEY_RAISE, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, (uint)Keys.T);
            Native.RegisterHotKey(_msgWin.Handle, HOTKEY_CLICKTHROUGH, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, (uint)Keys.L);
            Native.RegisterHotKey(_msgWin.Handle, HOTKEY_DWM_OVERLAY, Native.MOD_CONTROL | Native.MOD_ALT | Native.MOD_NOREPEAT, (uint)Keys.O);

            _winEventProc = OnWinEvent;
            uint flags = Native.WINEVENT_OUTOFCONTEXT | Native.WINEVENT_SKIPOWNPROCESS;
            TryHook(Native.EVENT_SYSTEM_FOREGROUND, Native.EVENT_SYSTEM_FOREGROUND, flags);
            TryHook(Native.EVENT_SYSTEM_MINIMIZEEND, Native.EVENT_SYSTEM_MINIMIZEEND, flags);

            _watchdog = new System.Windows.Forms.Timer { Interval = 180 };
            _watchdog.Tick += (s, e) => TickWatchdog(false);
            _watchdog.Start();

            _interactTimer = new System.Windows.Forms.Timer { Interval = 8 };
            _interactTimer.Tick += (s, e) => TickInteract();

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

            _miStatus = new ToolStripMenuItem("MiniScreen: ожидание мини-окон...");
            _miStatus.Enabled = false;
            menu.Items.Add(_miStatus);
            menu.Items.Add(new ToolStripSeparator());

            _miTopmost = new ToolStripMenuItem("Удерживать все мини-окна поверх", null, (s, e) =>
            {
                SetConfig(topmostLock: !_topmostLock);
            });
            menu.Items.Add(_miTopmost);

            _miForceDwmLayer = new ToolStripMenuItem("Анти-MPO слой (фикс Windows 11 / DX12)", null, (s, e) =>
            {
                SetConfig(forceDwmLayer: !_forceDwmLayer);
            });
            menu.Items.Add(_miForceDwmLayer);

            _miDwmOverlay = new ToolStripMenuItem("Усиленный DWM-оверлей (Ctrl+Alt+O)", null, (s, e) =>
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
            menu.Items.Add(new ToolStripMenuItem("Поднять все мини-окна поверх (Ctrl+Alt+T)", null, (s, e) =>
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
                Text = "MiniScreen v3.0 — Несколько мини-окон",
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

            int cnt = _activeWindows.Count;
            if (cnt > 0)
            {
                string mode = _dwmOverlayMode ? "DWM-оверлей" : "Мини-окна";
                _miStatus.Text = string.Format("Активно мини-окон: {0} ({1})", cnt, mode);
                _tray.Text = string.Format("MiniScreen: {0} ({1})", cnt, mode);
            }
            else
            {
                _miStatus.Text = "Ожидание мини-окон Chrome...";
                _tray.Text = "MiniScreen v3.0 — Поверх окон и игр";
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
                    _clickThrough ? "ВКЛ — клики проходят сквозь все мини-окна в игру" : "ВЫКЛ — мини-окна снова кликабельны");
            }
            else if (id == HOTKEY_DWM_OVERLAY)
            {
                SetConfig(dwmOverlayMode: !_dwmOverlayMode);
                ShowBalloon(
                    "Усиленный DWM-оверлей",
                    _dwmOverlayMode ? "ВКЛ — безрамочные GPU-оверлеи поверх Hunt / DX12" : "ВЫКЛ — прямые безрамочные мини-окна");
            }
        }

        private void ShowBalloon(string title, string text)
        {
            try { _tray.ShowBalloonTip(1800, title, text, ToolTipIcon.Info); } catch { }
        }

        private void OnWinEvent(IntPtr hHook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint thread, uint time)
        {
            if (!_topmostLock) return;
            if (idObject != 0) return;
            if (DateTime.UtcNow < _pauseUntilUtc) return;

            if (eventType == Native.EVENT_SYSTEM_FOREGROUND ||
                eventType == Native.EVENT_SYSTEM_MINIMIZEEND)
            {
                if (_activeWindows.Contains(hwnd)) return;
                if ((DateTime.UtcNow - _lastRaiseUtc).TotalMilliseconds < 60) return;
                TickWatchdog(true);
            }
        }

        // =====================================================================
        // Smooth 120Hz Drag & Resize for Borderless Mini-Windows
        // =====================================================================

        private void StartInteract(string tag, string mode)
        {
            IntPtr hwnd = FindMiniWindowByTagOrCursor(tag);
            if (hwnd == IntPtr.Zero || !Native.IsWindow(hwnd)) return;

            Native.POINT cur;
            Native.RECT rect;
            if (!Native.GetCursorPos(out cur) || !Native.GetWindowRect(hwnd, out rect)) return;

            string title = GetWindowTitle(hwnd);
            Native.RECT crop = ComputeVideoCropRect(hwnd, title);
            if (mode == "resize")
            {
                string actualTag = ExtractMiniTag(title);
                if (!string.IsNullOrEmpty(actualTag)) _metricsByTag.Remove(actualTag);
                if (!string.IsNullOrEmpty(tag)) _metricsByTag.Remove(tag);
            }
            _interactHwnd = hwnd;
            _interactMode = mode;
            _interactStartCursor = cur;
            _interactStartRect = rect;
            _interactChromeTopPx = Math.Max(40, crop.Top);
            _interactTimer.Start();
        }

        private void TickInteract()
        {
            if (_interactHwnd == IntPtr.Zero || !Native.IsWindow(_interactHwnd))
            {
                _interactTimer.Stop();
                _interactHwnd = IntPtr.Zero;
                return;
            }

            // Stop immediately when user releases left mouse button
            if ((Native.GetAsyncKeyState(Native.VK_LBUTTON) & 0x8000) == 0)
            {
                _interactTimer.Stop();
                IntPtr finished = _interactHwnd;
                _interactHwnd = IntPtr.Zero;
                ApplyBorderlessCrop(finished, GetWindowTitle(finished), true);
                return;
            }

            Native.POINT cur;
            if (!Native.GetCursorPos(out cur)) return;
            int dx = cur.X - _interactStartCursor.X;
            int dy = cur.Y - _interactStartCursor.Y;

            if (_interactMode == "drag")
            {
                Native.SetWindowPos(
                    _interactHwnd,
                    Native.HWND_TOPMOST,
                    _interactStartRect.Left + dx,
                    _interactStartRect.Top + dy,
                    0, 0,
                    Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            }
            else if (_interactMode == "resize")
            {
                int newW = Math.Max(296, _interactStartRect.Width + dx);
                int newH = Math.Max(166 + _interactChromeTopPx, _interactStartRect.Height + dy);
                Native.SetWindowPos(
                    _interactHwnd,
                    Native.HWND_TOPMOST,
                    _interactStartRect.Left,
                    _interactStartRect.Top,
                    newW,
                    newH,
                    Native.SWP_NOACTIVATE);
                // Re-apply borderless crop live while resizing so Chrome's top bar never flashes!
                ApplyBorderlessCrop(_interactHwnd, GetWindowTitle(_interactHwnd), true);
            }
        }

        // =====================================================================
        // Window Discovery & Exact Borderless Video Crop Calculation
        // =====================================================================

        private bool IsOwnOverlay(IntPtr h)
        {
            foreach (var ov in _dwmOverlays.Values)
            {
                if (ov.IsHandleCreated && ov.Handle == h) return true;
            }
            return false;
        }

        private static string GetWindowTitle(IntPtr hwnd)
        {
            StringBuilder sb = new StringBuilder(256);
            Native.GetWindowText(hwnd, sb, sb.Capacity);
            return sb.ToString();
        }

        private static bool IsMiniPopupTitle(string title)
        {
            if (string.IsNullOrEmpty(title)) return false;
            return title.IndexOf("[MiniScreen", StringComparison.OrdinalIgnoreCase) >= 0;
        }

        private static bool IsNativePipTitle(string title)
        {
            if (string.IsNullOrEmpty(title)) return false;
            string t = title.ToLowerInvariant();
            return t.Contains("картинка в картинке") ||
                   t.Contains("picture in picture") ||
                   t.Contains("picture-in-picture");
        }

        private static bool MatchesMiniTitle(string title)
        {
            return IsMiniPopupTitle(title) || IsNativePipTitle(title);
        }

        private static string ExtractMiniTag(string title)
        {
            if (string.IsNullOrEmpty(title)) return "";
            int start = title.IndexOf("[MiniScreen", StringComparison.OrdinalIgnoreCase);
            if (start < 0) return "";
            int end = title.IndexOf(']', start);
            if (end < 0) return "";
            return title.Substring(start, end - start + 1);
        }

        private bool IsBrowserWindow(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero) return false;
            uint pid;
            Native.GetWindowThreadProcessId(hwnd, out pid);
            if (pid == 0) return false;
            try { return BrowserProcs.Contains(Process.GetProcessById((int)pid).ProcessName); }
            catch { return false; }
        }

        private IntPtr FindMiniWindowByTag(string tag)
        {
            if (string.IsNullOrEmpty(tag)) return IntPtr.Zero;
            foreach (IntPtr h in FindAllMiniWindows())
            {
                string title = GetWindowTitle(h);
                if (title.IndexOf(tag, StringComparison.OrdinalIgnoreCase) >= 0) return h;
            }
            return IntPtr.Zero;
        }

        private IntPtr FindMiniWindowByTagOrCursor(string tag)
        {
            IntPtr byTag = FindMiniWindowByTag(tag);
            if (byTag != IntPtr.Zero) return byTag;

            Native.POINT pt;
            if (Native.GetCursorPos(out pt))
            {
                foreach (IntPtr h in FindAllMiniWindows())
                {
                    if (!IsMiniPopupTitle(GetWindowTitle(h))) continue;
                    Native.RECT r;
                    if (Native.GetWindowRect(h, out r) &&
                        pt.X >= r.Left && pt.X <= r.Right &&
                        pt.Y >= r.Top && pt.Y <= r.Bottom)
                    {
                        return h;
                    }
                }
            }
            return IntPtr.Zero;
        }

        private List<IntPtr> FindAllMiniWindows()
        {
            List<IntPtr> found = new List<IntPtr>();

            Native.EnumWindows((h, l) =>
            {
                if (!Native.IsWindowVisible(h) || Native.IsIconic(h)) return true;
                if (IsOwnOverlay(h)) return true;

                int cloaked = 0;
                if (Native.DwmGetWindowAttribute(h, Native.DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0)
                    return true;

                uint pid;
                Native.GetWindowThreadProcessId(h, out pid);
                string procName;
                try { procName = Process.GetProcessById((int)pid).ProcessName; }
                catch { return true; }

                if (!BrowserProcs.Contains(procName)) return true;

                StringBuilder sbCls = new StringBuilder(128);
                Native.GetClassName(h, sbCls, sbCls.Capacity);
                if (!sbCls.ToString().Equals("Chrome_WidgetWin_1", StringComparison.OrdinalIgnoreCase))
                    return true;

                string title = GetWindowTitle(h);
                if (MatchesMiniTitle(title))
                {
                    found.Add(h);
                }

                return true;
            }, IntPtr.Zero);

            return found;
        }

        /// <summary>
        /// Computes exact pixel rectangle of the video viewport inside a Chrome [MiniScreen] popup window,
        /// stripping off Chrome's top title/URL bar and Windows 11 invisible resize borders.
        /// </summary>
        private Native.RECT ComputeVideoCropRect(IntPtr hwnd, string title)
        {
            Native.RECT wr;
            Native.GetWindowRect(hwnd, out wr);
            int winW = Math.Max(1, wr.Width);
            int winH = Math.Max(1, wr.Height);

            Native.RECT ext;
            bool hasExt = Native.DwmGetWindowRectAttribute(
                hwnd,
                Native.DWMWA_EXTENDED_FRAME_BOUNDS,
                out ext,
                Marshal.SizeOf(typeof(Native.RECT))) == 0;

            int shadowL = hasExt ? Math.Max(0, ext.Left - wr.Left) : 7;
            int shadowR = hasExt ? Math.Max(0, wr.Right - ext.Right) : 7;
            int shadowT = hasExt ? Math.Max(0, ext.Top - wr.Top) : 0;
            int shadowB = hasExt ? Math.Max(0, wr.Bottom - ext.Bottom) : 7;

            // Use exact viewport metrics reported by content.js when available (and not actively mid-resize)
            string tag = ExtractMiniTag(title);
            ViewportMetrics m = null;
            if (!string.IsNullOrEmpty(tag) && _interactHwnd != hwnd)
            {
                _metricsByTag.TryGetValue(tag, out m);
            }

            int visibleW = Math.Max(1, winW - shadowL - shadowR);
            int cropL, cropT, cropR, cropB;
            if (m != null &&
                m.InnerW >= 120 &&
                m.InnerH >= 80 &&
                m.InnerW <= winW &&
                m.InnerH <= winH &&
                Math.Abs(m.InnerW - visibleW) <= 24)
            {
                cropL = Math.Max(shadowL, (winW - m.InnerW) / 2);
                cropR = Math.Min(winW - shadowR, cropL + m.InnerW);
                cropB = Math.Max(1, winH - shadowB - 1);
                cropT = Math.Max(shadowT, cropB - m.InnerH);
            }
            else
            {
                double scale = 1.0;
                try
                {
                    uint dpi = Native.GetDpiForWindow(hwnd);
                    if (dpi >= 96) scale = dpi / 96.0;
                }
                catch { }

                // Fallback when metrics haven't arrived yet or during live drag-resize
                int topBar = _interactHwnd == hwnd ? _interactChromeTopPx : (int)Math.Round(76.0 * scale);
                cropL = shadowL + 1;
                cropR = Math.Max(cropL + 80, winW - shadowR - 1);
                cropB = Math.Max(topBar + 60, winH - shadowB - 1);
                cropT = Math.Min(cropB - 60, shadowT + topBar);
            }

            return new Native.RECT { Left = cropL, Top = cropT, Right = cropR, Bottom = cropB };
        }

        private void ApplyBorderlessCrop(IntPtr hwnd, string title, bool force)
        {
            if (!IsMiniPopupTitle(title)) return;
            if (!Native.IsWindow(hwnd) || !Native.IsWindowVisible(hwnd)) return;

            Native.RECT crop = ComputeVideoCropRect(hwnd, title);
            if (crop.Width < 100 || crop.Height < 60) return;

            string key = string.Format("{0},{1},{2},{3}", crop.Left, crop.Top, crop.Right, crop.Bottom);
            string prevKey;
            if (!force && _appliedRegionKey.TryGetValue(hwnd, out prevKey) && prevKey == key)
            {
                return;
            }

            // Clip away Chrome's top URL/title bar and side borders leaving a sleek rounded-corner mini-window!
            IntPtr rgn = Native.CreateRoundRectRgn(crop.Left, crop.Top, crop.Right + 1, crop.Bottom + 1, 18, 18);
            if (rgn != IntPtr.Zero)
            {
                int res = Native.SetWindowRgn(hwnd, rgn, true);
                if (res == 0)
                {
                    Native.DeleteObject(rgn);
                }
                else
                {
                    _appliedRegionKey[hwnd] = key;
                }
            }
        }

        private bool IsCoveredInZOrder(IntPtr targetHwnd, HashSet<IntPtr> ownHandles)
        {
            Native.RECT targetRect;
            if (!Native.GetWindowRect(targetHwnd, out targetRect)) return false;

            IntPtr cur = Native.GetWindow(targetHwnd, Native.GW_HWNDPREV);
            int guard = 0;
            while (cur != IntPtr.Zero && guard++ < 256)
            {
                if (!ownHandles.Contains(cur) && Native.IsWindowVisible(cur) && !Native.IsIconic(cur))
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
                        StringBuilder cls = new StringBuilder(64);
                        Native.GetClassName(cur, cls, cls.Capacity);
                        string c = cls.ToString();

                        if (c.Equals("tooltips_class32", StringComparison.OrdinalIgnoreCase) ||
                            c.Equals("Windows.UI.Core.CoreWindow", StringComparison.OrdinalIgnoreCase) ||
                            c.Equals("Shell_TrayWnd", StringComparison.OrdinalIgnoreCase))
                        {
                            cur = Native.GetWindow(cur, Native.GW_HWNDPREV);
                            continue;
                        }

                        if (c.Equals("Chrome_WidgetWin_1", StringComparison.OrdinalIgnoreCase))
                        {
                            long st = Native.GetStyle(cur);
                            if ((st & Native.WS_CAPTION) == 0 && r.Width < 550 && r.Height < 700)
                            {
                                cur = Native.GetWindow(cur, Native.GW_HWNDPREV);
                                continue;
                            }
                        }

                        return true;
                    }
                }
                cur = Native.GetWindow(cur, Native.GW_HWNDPREV);
            }
            return false;
        }

        private void ForceRaiseWindow(IntPtr hwnd, HashSet<IntPtr> ownHandles, bool forceReset)
        {
            if (hwnd == IntPtr.Zero || !Native.IsWindow(hwnd) || !Native.IsWindowVisible(hwnd)) return;

            const uint baseFlags = Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE;
            Native.SetWindowPos(hwnd, Native.HWND_TOPMOST, 0, 0, 0, 0, baseFlags);

            if (Native.IsWindowVisible(hwnd) && (forceReset || IsCoveredInZOrder(hwnd, ownHandles)))
            {
                Native.SetWindowPos(
                    hwnd,
                    Native.HWND_NOTOPMOST,
                    0, 0, 0, 0,
                    Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE | Native.SWP_NOREDRAW);
                if (Native.IsWindowVisible(hwnd))
                {
                    Native.SetWindowPos(hwnd, Native.HWND_TOPMOST, 0, 0, 0, 0, baseFlags);
                }
            }

            _lastRaiseUtc = DateTime.UtcNow;
            _raiseCount++;
        }

        private void ApplyWindowStyles(IntPtr hwnd, bool isMiniPopup)
        {
            if (hwnd == IntPtr.Zero || !Native.IsWindow(hwnd)) return;

            long origEx;
            if (!_originalExStyles.TryGetValue(hwnd, out origEx))
            {
                origEx = Native.GetExStyle(hwnd);
                _originalExStyles[hwnd] = origEx;
            }

            bool needLayered = !_dwmOverlayMode && (_forceDwmLayer || _clickThrough || _opacityPercent < 100);
            bool needClickThrough = !_dwmOverlayMode && _clickThrough;

            long cur = Native.GetExStyle(hwnd);
            long desired = cur;

            // Hide [MiniScreen] mini-windows from taskbar/Alt-Tab clutter like true PiP windows!
            if (isMiniPopup)
            {
                desired |= Native.WS_EX_TOOLWINDOW;
                desired &= ~Native.WS_EX_APPWINDOW;
            }

            if (needLayered) desired |= Native.WS_EX_LAYERED;
            else if ((origEx & Native.WS_EX_LAYERED) == 0) desired &= ~Native.WS_EX_LAYERED;

            if (needClickThrough) desired |= (Native.WS_EX_TRANSPARENT | Native.WS_EX_NOACTIVATE);
            else
            {
                if ((origEx & Native.WS_EX_TRANSPARENT) == 0) desired &= ~Native.WS_EX_TRANSPARENT;
                if ((origEx & Native.WS_EX_NOACTIVATE) == 0) desired &= ~Native.WS_EX_NOACTIVATE;
            }

            if (desired != cur)
            {
                Native.SetExStyle(hwnd, desired);
            }

            if (needLayered)
            {
                int clamped = Math.Max(30, Math.Min(100, _opacityPercent));
                byte alpha = clamped >= 100 ? (byte)254 : (byte)Math.Round(clamped * 2.55);
                Native.SetLayeredWindowAttributes(hwnd, 0, alpha, Native.LWA_ALPHA);
            }
        }

        private void RestoreSingleWindow(IntPtr hwnd, bool removeTopmost)
        {
            if (_appliedRegionKey.Remove(hwnd) && Native.IsWindow(hwnd))
            {
                try { Native.SetWindowRgn(hwnd, IntPtr.Zero, true); } catch { }
            }

            long origEx;
            if (_originalExStyles.TryGetValue(hwnd, out origEx))
            {
                _originalExStyles.Remove(hwnd);
                if (Native.IsWindow(hwnd))
                {
                    try
                    {
                        Native.SetExStyle(hwnd, origEx);
                        if (removeTopmost && (origEx & Native.WS_EX_TOPMOST) == 0)
                        {
                            Native.SetWindowPos(
                                hwnd,
                                Native.HWND_NOTOPMOST,
                                0, 0, 0, 0,
                                Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                        }
                    }
                    catch { }
                }
            }

            DwmMirrorOverlay ov;
            if (_dwmOverlays.TryGetValue(hwnd, out ov))
            {
                _dwmOverlays.Remove(hwnd);
                try { ov.Detach(); ov.Dispose(); } catch { }
            }
        }

        private void RestoreAllWindows(bool removeTopmost)
        {
            HashSet<IntPtr> all = new HashSet<IntPtr>(_originalExStyles.Keys);
            foreach (IntPtr h in _appliedRegionKey.Keys) all.Add(h);
            foreach (IntPtr h in _dwmOverlays.Keys) all.Add(h);
            foreach (IntPtr h in all) RestoreSingleWindow(h, removeTopmost);
        }

        private void TickWatchdog(bool forceNow)
        {
            if (DateTime.UtcNow < _pauseUntilUtc && !forceNow) return;

            List<IntPtr> current = FindAllMiniWindows();
            HashSet<IntPtr> currentSet = new HashSet<IntPtr>(current);

            bool changed = (currentSet.Count != _activeWindows.Count);
            List<IntPtr> removed = new List<IntPtr>();
            foreach (IntPtr prev in _activeWindows)
            {
                if (!currentSet.Contains(prev))
                {
                    removed.Add(prev);
                    changed = true;
                }
            }
            foreach (IntPtr prev in removed)
            {
                _activeWindows.Remove(prev);
                RestoreSingleWindow(prev, true);
            }
            foreach (IntPtr h in current)
            {
                if (_activeWindows.Add(h)) changed = true;
            }

            if (changed) SyncMenuChecks();
            if (current.Count == 0) return;

            if (!_topmostLock)
            {
                // Still keep [MiniScreen] windows borderless, only release HWND_TOPMOST & DWM overlays
                foreach (IntPtr hwnd in current)
                {
                    string title = GetWindowTitle(hwnd);
                    if (IsMiniPopupTitle(title)) ApplyBorderlessCrop(hwnd, title, false);
                    DwmMirrorOverlay ov;
                    if (_dwmOverlays.TryGetValue(hwnd, out ov))
                    {
                        _dwmOverlays.Remove(hwnd);
                        try { ov.Detach(); ov.Dispose(); } catch { }
                    }
                    if ((Native.GetExStyle(hwnd) & Native.WS_EX_TOPMOST) != 0)
                    {
                        Native.SetWindowPos(
                            hwnd,
                            Native.HWND_NOTOPMOST,
                            0, 0, 0, 0,
                            Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                    }
                }
                return;
            }

            HashSet<IntPtr> ownHandles = new HashSet<IntPtr>(current);
            foreach (var ov in _dwmOverlays.Values)
            {
                if (ov.IsHandleCreated) ownHandles.Add(ov.Handle);
            }

            IntPtr fg = Native.GetForegroundWindow();
            bool browserActive = IsBrowserWindow(fg);

            foreach (IntPtr hwnd in current)
            {
                if (!Native.IsWindow(hwnd) || !Native.IsWindowVisible(hwnd)) continue;
                string title = GetWindowTitle(hwnd);
                bool isMiniPopup = IsMiniPopupTitle(title);
                bool isNativePip = !isMiniPopup && IsNativePipTitle(title);

                // Always keep [MiniScreen] windows clipped borderless so NO Chrome bar ever shows!
                if (isMiniPopup)
                {
                    ApplyBorderlessCrop(hwnd, title, false);
                }

                if (_dwmOverlayMode)
                {
                    long origEx;
                    if (_originalExStyles.TryGetValue(hwnd, out origEx))
                    {
                        Native.SetExStyle(hwnd, isMiniPopup ? ((origEx | Native.WS_EX_TOOLWINDOW) & ~Native.WS_EX_APPWINDOW) : origEx);
                    }

                    DwmMirrorOverlay ov;
                    if (!_dwmOverlays.TryGetValue(hwnd, out ov))
                    {
                        ov = new DwmMirrorOverlay();
                        _dwmOverlays[hwnd] = ov;
                    }
                    ov.Configure(_clickThrough, _opacityPercent);
                    Native.RECT crop = isMiniPopup ? ComputeVideoCropRect(hwnd, title) : new Native.RECT();
                    ov.AttachTo(hwnd, crop, isMiniPopup);

                    if (ov.IsHandleCreated)
                    {
                        ownHandles.Add(ov.Handle);
                        if (isNativePip && browserActive && !forceNow) continue;
                        bool covered = IsCoveredInZOrder(ov.Handle, ownHandles);
                        if (forceNow || covered)
                        {
                            ForceRaiseWindow(ov.Handle, ownHandles, forceNow);
                            ov.SyncSourceBehindOverlay();
                        }
                    }
                }
                else
                {
                    DwmMirrorOverlay ov;
                    if (_dwmOverlays.TryGetValue(hwnd, out ov))
                    {
                        _dwmOverlays.Remove(hwnd);
                        try { ov.Detach(); ov.Dispose(); } catch { }
                    }

                    ApplyWindowStyles(hwnd, isMiniPopup);

                    if (isNativePip && browserActive && !forceNow) continue;

                    bool notTopmostYet = (Native.GetExStyle(hwnd) & Native.WS_EX_TOPMOST) == 0;
                    bool covered = (fg != hwnd) && IsCoveredInZOrder(hwnd, ownHandles);
                    if (notTopmostYet || forceNow || covered)
                    {
                        ForceRaiseWindow(hwnd, ownHandles, forceNow && !notTopmostYet);
                    }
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
            SyncMenuChecks();
            TickWatchdog(true);
        }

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
                    if (IsAutostartEnabled()) key.DeleteValue(AUTOSTART_NAME, false);
                    else key.SetValue(AUTOSTART_NAME, "\"" + Application.ExecutablePath + "\"");
                }
            }
            catch { }
            SyncMenuChecks();
        }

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
            catch { _http = null; }
        }

        private void HttpLoop()
        {
            while (_http != null && _http.IsListening)
            {
                HttpListenerContext ctx;
                try { ctx = _http.GetContext(); }
                catch { break; }

                try { HandleHttpRequest(ctx); }
                catch { try { ctx.Response.StatusCode = 500; ctx.Response.Close(); } catch { } }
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

            _uiInvoker.BeginInvoke((Action)(() =>
            {
                try
                {
                    if (path == "/window-metrics" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        int? iw = ParseIntField(body, "innerW");
                        int? ih = ParseIntField(body, "innerH");
                        if (!string.IsNullOrEmpty(tag) && iw.HasValue && ih.HasValue)
                        {
                            _metricsByTag[tag] = new ViewportMetrics
                            {
                                InnerW = iw.Value,
                                InnerH = ih.Value,
                                Dpr = 1.0,
                                UpdatedAt = DateTime.UtcNow
                            };
                            IntPtr target = FindMiniWindowByTag(tag);
                            if (target != IntPtr.Zero)
                            {
                                ApplyBorderlessCrop(target, GetWindowTitle(target), true);
                            }
                        }
                    }
                    else if (path == "/drag-start" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        StartInteract(tag, "drag");
                    }
                    else if (path == "/resize-start" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        StartInteract(tag, "resize");
                    }
                    else if (path == "/unclip" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        IntPtr target = FindMiniWindowByTag(tag);
                        if (target != IntPtr.Zero)
                        {
                            _activeWindows.Remove(target);
                            RestoreSingleWindow(target, true);
                            SyncMenuChecks();
                        }
                    }
                    else if (path == "/pip-state" && req.HttpMethod == "POST")
                    {
                        bool? active = ParseBoolField(body, "active");
                        bool? switching = ParseBoolField(body, "switching");
                        if (switching.HasValue && switching.Value)
                        {
                            _pauseUntilUtc = DateTime.UtcNow.AddMilliseconds(400);
                        }
                        else if (active.HasValue && !active.Value)
                        {
                            _pauseUntilUtc = DateTime.UtcNow.AddMilliseconds(400);
                            RestoreAllWindows(true);
                            _activeWindows.Clear();
                            SyncMenuChecks();
                        }
                        else if (active.HasValue && active.Value)
                        {
                            _pauseUntilUtc = DateTime.MinValue;
                            TickWatchdog(true);
                        }
                    }
                    else if (path == "/pin-now")
                    {
                        _pauseUntilUtc = DateTime.MinValue;
                        TickWatchdog(true);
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

                    int count = _activeWindows.Count;
                    json = string.Format(
                        "{{\"ok\":true,\"version\":\"3.0.0\",\"windowCount\":{0},\"pipDetected\":{1},\"topmostLock\":{2},\"dwmOverlayMode\":{3},\"forceDwmLayer\":{4},\"clickThrough\":{5},\"opacityPercent\":{6},\"autostart\":{7},\"raiseCount\":{8}}}",
                        count,
                        count > 0 ? "true" : "false",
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

        private static string ParseStringField(string json, string name)
        {
            string key = "\"" + name + "\"";
            int idx = json.IndexOf(key, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return "";
            int colon = json.IndexOf(':', idx + key.Length);
            if (colon < 0) return "";
            int q1 = json.IndexOf('"', colon + 1);
            if (q1 < 0) return "";
            int q2 = json.IndexOf('"', q1 + 1);
            if (q2 < 0) return "";
            return json.Substring(q1 + 1, q2 - q1 - 1);
        }

        private void ExitCleanly()
        {
            _watchdog.Stop();
            _interactTimer.Stop();
            foreach (IntPtr h in _hooks)
            {
                try { Native.UnhookWinEvent(h); } catch { }
            }
            _hooks.Clear();

            Native.UnregisterHotKey(_msgWin.Handle, HOTKEY_RAISE);
            Native.UnregisterHotKey(_msgWin.Handle, HOTKEY_CLICKTHROUGH);
            Native.UnregisterHotKey(_msgWin.Handle, HOTKEY_DWM_OVERLAY);

            try { if (_http != null) _http.Stop(); } catch { }
            RestoreAllWindows(true);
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
            try { Native.SetProcessDpiAwarenessContext(new IntPtr(-4)); }
            catch { try { Native.SetProcessDPIAware(); } catch { } }

            bool createdNew;
            using (Mutex mutex = new Mutex(true, "Local\\MiniScreenHelper_SingleInstance_v1", out createdNew))
            {
                if (!createdNew)
                {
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
