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

        public const int GWL_STYLE = -16;
        public const int GWL_EXSTYLE = -20;

        public const long WS_BORDER = 0x00800000L;
        public const long WS_DLGFRAME = 0x00400000L;
        public const long WS_CAPTION = 0x00C00000L;
        public const long WS_SYSMENU = 0x00080000L;
        public const long WS_THICKFRAME = 0x00040000L;
        public const long WS_CHILD = 0x40000000L;
        public const long WS_POPUP = unchecked((long)0x80000000L);
        public const long WS_CLIPCHILDREN = 0x02000000L;
        public const long WS_CLIPSIBLINGS = 0x04000000L;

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
        public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

        [DllImport("user32.dll")]
        public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);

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

        [DllImport("dwmapi.dll")]
        public static extern int DwmFlush();

        [DllImport("winmm.dll")]
        public static extern uint timeBeginPeriod(uint uPeriod);

        [DllImport("winmm.dll")]
        public static extern uint timeEndPeriod(uint uPeriod);

        [DllImport("kernel32.dll")]
        public static extern IntPtr GetCurrentProcess();

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool SetProcessWorkingSetSizeEx(
            IntPtr hProcess,
            IntPtr dwMinimumWorkingSetSize,
            IntPtr dwMaximumWorkingSetSize,
            uint Flags);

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

        public static void SetStyle(IntPtr hwnd, long style)
        {
            if (IntPtr.Size == 8) SetWindowLongPtr64(hwnd, GWL_STYLE, new IntPtr(style));
            else SetWindowLong32(hwnd, GWL_STYLE, unchecked((int)style));
        }
    }

    class ViewportMetrics
    {
        public int InnerW;
        public int InnerH;
        public DateTime UpdatedAt;
    }

    /// <summary>
    /// True 0-pixel-chrome borderless host container for a Chrome [MiniScreen #N] popup window.
    /// Reparents the Chrome HWND as a WS_CHILD shifted by (-CropL, -CropT) inside a native
    /// Windows 11 rounded-corner FormBorderStyle.None window, completely eliminating the Windows 11
    /// non-client caption bar and classic close button while preserving 100% live video interaction!
    /// </summary>
    class MiniWindowHost : Form
    {
        public IntPtr ChromeHwnd { get; private set; }
        public string MiniTag { get; set; }
        public long OrigStyle { get; private set; }
        public long OrigExStyle { get; private set; }

        public int CropL { get; private set; }
        public int CropT { get; private set; }
        public int CropR { get; private set; }
        public int CropB { get; private set; }
        public int? CustomOpacityPercent { get; set; }
        public DateTime? MissingTitleSinceUtc { get; set; }

        private bool _attached = false;
        private bool _detached = false;
        private int _shadowB = 7;
        private bool _hasAppliedAppearance = false;
        private bool _lastLayered = false;
        private bool _lastClickThrough = false;
        private byte _lastAlpha = 255;

        public MiniWindowHost(IntPtr chromeHwnd, string miniTag, int cropL, int cropT, int cropR, int cropB, int shadowB, Rectangle initialBounds)
        {
            ChromeHwnd = chromeHwnd;
            MiniTag = miniTag ?? "";
            CropL = cropL;
            CropT = cropT;
            CropR = cropR;
            CropB = cropB;
            _shadowB = shadowB;

            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            TopMost = true;
            BackColor = Color.Black;
            Bounds = initialBounds;
        }

        protected override bool ShowWithoutActivation { get { return true; } }

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.Style |= (int)(Native.WS_CLIPCHILDREN | Native.WS_CLIPSIBLINGS);
                cp.ExStyle |= (int)(Native.WS_EX_TOPMOST | Native.WS_EX_TOOLWINDOW);
                cp.ExStyle &= ~(int)Native.WS_EX_APPWINDOW;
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

        public bool AttachChild()
        {
            if (_attached || ChromeHwnd == IntPtr.Zero || !Native.IsWindow(ChromeHwnd)) return false;

            OrigStyle = Native.GetStyle(ChromeHwnd);
            OrigExStyle = Native.GetExStyle(ChromeHwnd);

            Show();

            long childStyle =
                (OrigStyle & ~(Native.WS_CAPTION | Native.WS_THICKFRAME | Native.WS_SYSMENU | Native.WS_BORDER | Native.WS_DLGFRAME | Native.WS_POPUP))
                | Native.WS_CHILD;

            Native.SetStyle(ChromeHwnd, childStyle);
            Native.SetParent(ChromeHwnd, Handle);
            _attached = true;

            SyncChildLayout();
            return true;
        }

        public void SyncChildLayout()
        {
            if (!_attached || _detached || ChromeHwnd == IntPtr.Zero || !Native.IsWindow(ChromeHwnd)) return;
            int childW = Math.Max(160, Width + CropL + CropR);
            int childH = Math.Max(120, Height + CropT + CropB);
            Native.MoveWindow(ChromeHwnd, -CropL, -CropT, childW, childH, true);
        }

        /// <summary>
        /// Snaps this mini-window cleanly to a preset size (S / M / L) while keeping it
        /// anchored inside the current monitor's working area (expands inward from edges).
        /// </summary>
        public void ResizeTo(int targetW, int targetH, bool topmost)
        {
            if (_detached || IsDisposed || !IsHandleCreated) return;
            int w = Math.Max(240, Math.Min(1280, targetW));
            int h = Math.Max(135, Math.Min(720, targetH));

            Rectangle wa = Screen.FromControl(this).WorkingArea;
            int newX = Left;
            int newY = Top;

            // Keep anchored near right/bottom edges if already positioned there
            if (newX + w > wa.Right - 8) newX = Math.Max(wa.Left + 8, wa.Right - w - 12);
            if (newY + h > wa.Bottom - 8) newY = Math.Max(wa.Top + 8, wa.Bottom - h - 12);
            if (newX < wa.Left) newX = wa.Left + 8;
            if (newY < wa.Top) newY = wa.Top + 8;

            Native.SetWindowPos(
                Handle,
                topmost ? Native.HWND_TOPMOST : Native.HWND_NOTOPMOST,
                newX,
                newY,
                w,
                h,
                Native.SWP_NOACTIVATE);
            SyncChildLayout();
        }

        /// <summary>
        /// Refines CropT/CropL/CropR dynamically from Chrome's exact reported innerWidth/innerHeight
        /// so there are literally 0 pixels of Chrome top bar on any DPI or Chrome update.
        /// </summary>
        public void RefineCropFromMetrics(int innerW, int innerH)
        {
            if (!_attached || _detached || ChromeHwnd == IntPtr.Zero || !Native.IsWindow(ChromeHwnd)) return;
            if (innerW < 120 || innerH < 80) return;

            int childW = Width + CropL + CropR;
            int childH = Height + CropT + CropB;

            // Validate metrics correspond to current child size (not stale from before a resize)
            if (innerW > childW + 4 || innerH > childH + 4) return;
            if (Math.Abs((childW - innerW) - (CropL + CropR)) > 24) return;

            int totalHoriz = Math.Max(0, childW - innerW);
            int newL = totalHoriz / 2;
            int newR = totalHoriz - newL;
            int newB = Math.Max(0, Math.Min(_shadowB, childH - innerH));
            int newT = Math.Max(0, childH - newB - innerH);

            // Guard against wild values (Chrome popup top chrome is normally 28..160px)
            if (newT < 24 || newT > 180) return;

            if (newL != CropL || newT != CropT || newR != CropR || newB != CropB)
            {
                CropL = newL;
                CropT = newT;
                CropR = newR;
                CropB = newB;
                SyncChildLayout();
            }
        }

        public void ConfigureAppearance(bool forceDwmLayer, bool clickThrough, int opacityPercent, bool dwmOverlayMode)
        {
            if (!IsHandleCreated) return;

            bool needLayered = !dwmOverlayMode && (forceDwmLayer || clickThrough || opacityPercent < 100);
            bool needClickThrough = !dwmOverlayMode && clickThrough;
            int clamped = Math.Max(30, Math.Min(100, opacityPercent));
            byte alpha = clamped >= 100 ? (byte)254 : (byte)Math.Round(clamped * 2.55);

            // Fast-path: skip Win32 style & layered calls when nothing changed
            if (_hasAppliedAppearance &&
                needLayered == _lastLayered &&
                needClickThrough == _lastClickThrough &&
                (!needLayered || alpha == _lastAlpha))
            {
                return;
            }

            long cur = Native.GetExStyle(Handle);
            long desired = (cur | Native.WS_EX_TOOLWINDOW) & ~Native.WS_EX_APPWINDOW;

            if (needLayered) desired |= Native.WS_EX_LAYERED;
            else desired &= ~Native.WS_EX_LAYERED;

            if (needClickThrough) desired |= (Native.WS_EX_TRANSPARENT | Native.WS_EX_NOACTIVATE);
            else desired &= ~(Native.WS_EX_TRANSPARENT | Native.WS_EX_NOACTIVATE);

            if (desired != cur)
            {
                Native.SetExStyle(Handle, desired);
            }

            if (needLayered && (!_hasAppliedAppearance || !_lastLayered || alpha != _lastAlpha))
            {
                Native.SetLayeredWindowAttributes(Handle, 0, alpha, Native.LWA_ALPHA);
            }

            _hasAppliedAppearance = true;
            _lastLayered = needLayered;
            _lastClickThrough = needClickThrough;
            _lastAlpha = alpha;
        }

        /// <summary>
        /// Safely detaches ChromeHwnd back to a normal top-level Chrome window BEFORE closing the host,
        /// so Chrome's live tab is NEVER destroyed when returning to tab or exiting the helper!
        /// </summary>
        public void DetachAndRestore()
        {
            if (_detached) return;
            _detached = true;

            if (_attached && ChromeHwnd != IntPtr.Zero && Native.IsWindow(ChromeHwnd))
            {
                try
                {
                    int restoreX = Left - CropL;
                    int restoreY = Math.Max(0, Top - CropT);
                    int restoreW = Width + CropL + CropR;
                    int restoreH = Height + CropT + CropB;

                    Native.SetParent(ChromeHwnd, IntPtr.Zero);
                    Native.SetStyle(ChromeHwnd, OrigStyle);
                    Native.SetExStyle(ChromeHwnd, OrigExStyle);
                    Native.SetWindowPos(
                        ChromeHwnd,
                        Native.HWND_NOTOPMOST,
                        restoreX,
                        restoreY,
                        restoreW,
                        restoreH,
                        Native.SWP_NOACTIVATE | Native.SWP_FRAMECHANGED);
                }
                catch { }
            }

            _attached = false;
            try
            {
                if (Visible) Hide();
                Dispose();
            }
            catch { }
        }

        protected override void Dispose(bool disposing)
        {
            if (!_detached && _attached)
            {
                // Safety net: never let Form.Dispose destroy a still-parented Chrome window!
                if (ChromeHwnd != IntPtr.Zero && Native.IsWindow(ChromeHwnd))
                {
                    try
                    {
                        Native.SetParent(ChromeHwnd, IntPtr.Zero);
                        Native.SetStyle(ChromeHwnd, OrigStyle);
                        Native.SetExStyle(ChromeHwnd, OrigExStyle);
                    }
                    catch { }
                }
                _detached = true;
                _attached = false;
            }
            base.Dispose(disposing);
        }
    }

    /// <summary>
    /// Borderless GPU DWM Thumbnail Overlay (used in DWM Overlay mode for DX12 / borderless games MPO).
    /// Because MiniWindowHost is already 100% borderless pure video, the thumbnail mirrors it cleanly 1:1.
    /// </summary>
    class DwmMirrorOverlay : Form
    {
        private IntPtr _sourceHwnd = IntPtr.Zero;
        private IntPtr _thumb = IntPtr.Zero;
        private bool _clickThrough = false;
        private byte _opacityByte = 254;
        private bool _configuredOnce = false;
        private bool _appliedClickThrough = false;
        private byte _appliedOpacityByte = 0;
        private int _lastThumbW = -1;
        private int _lastThumbH = -1;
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
                if (_configuredOnce && _appliedClickThrough == _clickThrough && _appliedOpacityByte == _opacityByte)
                    return;

                long ex = Native.GetExStyle(Handle);
                long desired = ex | Native.WS_EX_TOPMOST | Native.WS_EX_TOOLWINDOW | Native.WS_EX_NOACTIVATE | Native.WS_EX_LAYERED;
                if (_clickThrough) desired |= Native.WS_EX_TRANSPARENT;
                else desired &= ~Native.WS_EX_TRANSPARENT;
                if (desired != ex) Native.SetExStyle(Handle, desired);

                Native.SetLayeredWindowAttributes(Handle, 0, _opacityByte, Native.LWA_ALPHA);
                _configuredOnce = true;
                _appliedClickThrough = _clickThrough;
                _appliedOpacityByte = _opacityByte;
                UpdateThumbnail(true);
            }
        }

        public void AttachTo(IntPtr sourceHwnd)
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
                    Bounds = new Rectangle(srcRect.Left, srcRect.Top, srcRect.Width, srcRect.Height);
                    Show();
                    Configure(_clickThrough, _opacityByte >= 254 ? 100 : (int)Math.Round(_opacityByte / 2.55));
                }
                finally { _suppressMoveSync = false; }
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
                    _lastThumbW = -1;
                    _lastThumbH = -1;
                }
            }

            UpdateThumbnail(sourceChanged);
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

        private void UpdateThumbnail(bool force = false)
        {
            if (_thumb == IntPtr.Zero || !Visible) return;
            int w = Math.Max(1, ClientSize.Width);
            int h = Math.Max(1, ClientSize.Height);
            if (!force && w == _lastThumbW && h == _lastThumbH) return;
            _lastThumbW = w;
            _lastThumbH = h;
            Native.DWM_THUMBNAIL_PROPERTIES props = new Native.DWM_THUMBNAIL_PROPERTIES
            {
                dwFlags =
                    Native.DWM_TNP_RECTDESTINATION |
                    Native.DWM_TNP_VISIBLE |
                    Native.DWM_TNP_OPACITY |
                    Native.DWM_TNP_SOURCECLIENTAREAONLY,
                fVisible = true,
                opacity = 255,
                fSourceClientAreaOnly = true,
                rcDestination = new Native.RECT
                {
                    Left = 0,
                    Top = 0,
                    Right = w,
                    Bottom = h
                }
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
    /// v3.8.0: True 0-Pixel-Chrome Multi-Mini-Window Manager!
    /// Wraps every Chrome [MiniScreen #N] popup inside a native Windows 11 borderless rounded-corner
    /// MiniWindowHost via SetParent (0px gray bar, 0px classic close button, 100% live interaction,
    /// hardware VSync drag & resize, clean instant detach on return-to-tab), plus full native Chrome PiP
    /// and GPU DWM-overlay support over DX12 / borderless-windowed games.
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
        private readonly List<IntPtr> _hooks = new List<IntPtr>();
        private readonly Native.WinEventDelegate _winEventProc;
        private HttpListener _http;
        private Thread _httpThread;

        private bool _topmostLock = true;
        private bool _dwmOverlayMode = false;
        private bool _forceDwmLayer = false;
        private bool _clickThrough = false;
        private int _opacityPercent = 100;
        private string _language = System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName.Equals("ru", StringComparison.OrdinalIgnoreCase) ? "ru" : "en";

        // Hosted [MiniScreen #N] borderless mini-windows (keyed by child Chrome HWND)
        private readonly Dictionary<IntPtr, MiniWindowHost> _hosts = new Dictionary<IntPtr, MiniWindowHost>();
        // Native Chrome PiP windows (non-hosted top-level HWNDs)
        private readonly HashSet<IntPtr> _nativePipWindows = new HashSet<IntPtr>();
        private readonly Dictionary<IntPtr, long> _nativeOrigExStyles = new Dictionary<IntPtr, long>();
        // Delay first-attach slightly (~150ms) so Chrome's GPU surface settles cleanly before SetParent
        private readonly Dictionary<IntPtr, DateTime> _firstSeenUtc = new Dictionary<IntPtr, DateTime>();
        // GPU DWM mirror overlays (keyed by display HWND — either MiniWindowHost.Handle or native PiP HWND)
        private readonly Dictionary<IntPtr, DwmMirrorOverlay> _dwmOverlays = new Dictionary<IntPtr, DwmMirrorOverlay>();
        // Exact viewport metrics reported by content.js per [MiniScreen #N] tag
        private readonly Dictionary<string, ViewportMetrics> _metricsByTag = new Dictionary<string, ViewportMetrics>(StringComparer.OrdinalIgnoreCase);

        // Zero-churn PID -> isBrowser cache + reusable Win32 buffers & watchdog collections (UI thread only)
        private readonly Dictionary<uint, bool> _pidIsBrowserCache = new Dictionary<uint, bool>();
        private DateTime _pidCacheResetUtc = DateTime.UtcNow;
        private readonly StringBuilder _clsBuf = new StringBuilder(128);
        private readonly StringBuilder _titleBuf = new StringBuilder(256);
        private readonly Native.EnumWindowsProc _enumWindowsProc;
        private readonly List<IntPtr> _bufNewPopups = new List<IntPtr>(8);
        private readonly List<IntPtr> _bufNativePips = new List<IntPtr>(4);
        private readonly List<IntPtr> _bufDeadHosts = new List<IntPtr>(8);
        private readonly List<IntPtr> _bufStaleFirstSeen = new List<IntPtr>(8);
        private readonly List<IntPtr> _bufRemovedNative = new List<IntPtr>(4);
        private readonly HashSet<IntPtr> _bufSeenPopups = new HashSet<IntPtr>();
        private readonly HashSet<IntPtr> _bufCurrentNative = new HashSet<IntPtr>();
        private readonly HashSet<IntPtr> _bufOwnHandles = new HashSet<IntPtr>();
        private DateTime _lastTrimUtc = DateTime.MinValue;
        private bool _hadActiveWindows = false;

        // VSync-locked DwmFlush() drag & resize worker state
        private volatile bool _isInteracting = false;
        private volatile IntPtr _interactHostHwnd = IntPtr.Zero;
        private Thread _interactThread = null;

        private DateTime _lastRaiseUtc = DateTime.MinValue;
        private DateTime _pauseUntilUtc = DateTime.MinValue;
        private int _raiseCount = 0;

        private ToolStripMenuItem _miStatus;
        private ToolStripMenuItem _miTopmost;
        private ToolStripMenuItem _miForceDwmLayer;
        private ToolStripMenuItem _miDwmOverlay;
        private ToolStripMenuItem _miClickThrough;
        private ToolStripMenuItem _miOpacity;
        private ToolStripMenuItem _miRaise;
        private ToolStripMenuItem _miDetachAll;
        private ToolStripMenuItem _miAutostart;
        private ToolStripMenuItem _miLang;
        private ToolStripMenuItem _miLangEn;
        private ToolStripMenuItem _miLangRu;
        private ToolStripMenuItem _miExit;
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
            _enumWindowsProc = OnEnumWindow;
            uint flags = Native.WINEVENT_OUTOFCONTEXT | Native.WINEVENT_SKIPOWNPROCESS;
            TryHook(Native.EVENT_SYSTEM_FOREGROUND, Native.EVENT_SYSTEM_FOREGROUND, flags);
            TryHook(Native.EVENT_SYSTEM_MINIMIZEEND, Native.EVENT_SYSTEM_MINIMIZEEND, flags);

            _watchdog = new System.Windows.Forms.Timer { Interval = 500 };
            _watchdog.Tick += (s, e) => TickWatchdog(false);
            _watchdog.Start();

            StartHttpServer();
            SyncMenuChecks();
            TickWatchdog(true);
            Application.ApplicationExit += (s, e) => RestoreAllWindows(true);

            // Release one-time startup/JIT pages from Working Set 2.5s after boot (~50 MB -> ~8-12 MB)
            System.Windows.Forms.Timer startupTrim = new System.Windows.Forms.Timer { Interval = 2500 };
            startupTrim.Tick += (s, e) =>
            {
                startupTrim.Stop();
                startupTrim.Dispose();
                TrimWorkingSet(true);
            };
            startupTrim.Start();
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

        private bool IsRu
        {
            get { return _language == "ru"; }
        }

        private NotifyIcon BuildTrayIcon()
        {
            ContextMenuStrip menu = new ContextMenuStrip();

            _miStatus = new ToolStripMenuItem("MiniScreen");
            _miStatus.Enabled = false;
            menu.Items.Add(_miStatus);
            menu.Items.Add(new ToolStripSeparator());

            _miTopmost = new ToolStripMenuItem("", null, (s, e) =>
            {
                SetConfig(topmostLock: !_topmostLock);
            });
            menu.Items.Add(_miTopmost);

            _miForceDwmLayer = new ToolStripMenuItem("", null, (s, e) =>
            {
                SetConfig(forceDwmLayer: !_forceDwmLayer);
            });
            menu.Items.Add(_miForceDwmLayer);

            _miDwmOverlay = new ToolStripMenuItem("", null, (s, e) =>
            {
                SetConfig(dwmOverlayMode: !_dwmOverlayMode);
            });
            menu.Items.Add(_miDwmOverlay);

            _miClickThrough = new ToolStripMenuItem("", null, (s, e) =>
            {
                SetConfig(clickThrough: !_clickThrough);
            });
            menu.Items.Add(_miClickThrough);

            _miOpacity = new ToolStripMenuItem("");
            foreach (int pct in new[] { 100, 85, 70, 50 })
            {
                int val = pct;
                ToolStripMenuItem item = new ToolStripMenuItem(val + "%", null, (s, e) =>
                {
                    SetConfig(opacityPercent: val);
                });
                _opacityItems[val] = item;
                _miOpacity.DropDownItems.Add(item);
            }
            menu.Items.Add(_miOpacity);

            menu.Items.Add(new ToolStripSeparator());
            _miRaise = new ToolStripMenuItem("", null, (s, e) =>
            {
                TickWatchdog(true);
            });
            menu.Items.Add(_miRaise);

            _miDetachAll = new ToolStripMenuItem("", null, (s, e) =>
            {
                RestoreAllWindows(true);
                SyncMenuChecks();
            });
            menu.Items.Add(_miDetachAll);

            _miAutostart = new ToolStripMenuItem("", null, (s, e) =>
            {
                ToggleAutostart();
            });
            menu.Items.Add(_miAutostart);

            _miLang = new ToolStripMenuItem("Language / Язык");
            _miLangEn = new ToolStripMenuItem("English", null, (s, e) => SetConfig(language: "en"));
            _miLangRu = new ToolStripMenuItem("Русский", null, (s, e) => SetConfig(language: "ru"));
            _miLang.DropDownItems.Add(_miLangEn);
            _miLang.DropDownItems.Add(_miLangRu);
            menu.Items.Add(_miLang);

            menu.Items.Add(new ToolStripSeparator());
            _miExit = new ToolStripMenuItem("", null, (s, e) => ExitCleanly());
            menu.Items.Add(_miExit);

            NotifyIcon tray = new NotifyIcon
            {
                Icon = LoadAppIcon(),
                Text = "MiniScreen v3.8",
                Visible = true,
                ContextMenuStrip = menu
            };
            tray.DoubleClick += (s, e) => TickWatchdog(true);
            return tray;
        }

        private int TotalActiveCount
        {
            get { return _hosts.Count + _nativePipWindows.Count; }
        }

        private void SyncMenuChecks()
        {
            if (_miTopmost == null) return;
            bool ru = IsRu;

            _miTopmost.Text = ru ? "Удерживать все мини-окна поверх" : "Keep all mini-windows on top";
            _miForceDwmLayer.Text = ru ? "Анти-MPO слой (фикс Windows 11 / DX12)" : "Anti-MPO layer (Windows 11 / DX12 fix)";
            _miDwmOverlay.Text = ru ? "Усиленный DWM-оверлей (Ctrl+Alt+O)" : "Enhanced DWM Overlay (Ctrl+Alt+O)";
            _miClickThrough.Text = ru ? "Сквозной клик в играх (Ctrl+Alt+L)" : "Click-through gaming mode (Ctrl+Alt+L)";
            _miOpacity.Text = ru ? "Прозрачность" : "Opacity";
            _miRaise.Text = ru ? "Поднять все мини-окна поверх (Ctrl+Alt+T)" : "Raise all mini-windows on top (Ctrl+Alt+T)";
            _miDetachAll.Text = ru ? "Отцепить все мини-окна обратно в Chrome" : "Detach all mini-windows back to Chrome";
            _miAutostart.Text = ru ? "Автозапуск с Windows" : "Start with Windows";
            _miLang.Text = ru ? "Язык / Language" : "Language / Язык";
            _miExit.Text = ru ? "Выход" : "Exit";

            _miTopmost.Checked = _topmostLock;
            _miForceDwmLayer.Checked = _forceDwmLayer;
            _miDwmOverlay.Checked = _dwmOverlayMode;
            _miClickThrough.Checked = _clickThrough;
            _miAutostart.Checked = IsAutostartEnabled();
            _miLangEn.Checked = !ru;
            _miLangRu.Checked = ru;

            foreach (var kv in _opacityItems)
            {
                kv.Value.Checked = (kv.Key == _opacityPercent);
            }

            int cnt = TotalActiveCount;
            if (cnt > 0)
            {
                string mode = _dwmOverlayMode
                    ? (ru ? "DWM-оверлей" : "DWM overlay")
                    : (ru ? "Безрамочные" : "Borderless");
                _miStatus.Text = ru
                    ? string.Format("Активно мини-окон: {0} ({1})", cnt, mode)
                    : string.Format("Active mini-windows: {0} ({1})", cnt, mode);
                _tray.Text = string.Format("MiniScreen: {0} ({1})", cnt, mode);
            }
            else
            {
                _miStatus.Text = ru ? "Ожидание мини-окон Chrome..." : "Waiting for Chrome mini-windows...";
                _tray.Text = ru ? "MiniScreen v3.8 — Поверх окон и игр" : "MiniScreen v3.8 — Always on top";
            }
        }

        private void OnHotkey(int id)
        {
            bool ru = IsRu;
            if (id == HOTKEY_RAISE)
            {
                TickWatchdog(true);
            }
            else if (id == HOTKEY_CLICKTHROUGH)
            {
                SetConfig(clickThrough: !_clickThrough);
                ShowBalloon(
                    ru ? "Игровой режим (сквозной клик)" : "Click-through gaming mode",
                    _clickThrough
                        ? (ru ? "ВКЛ — клики проходят сквозь все мини-окна в игру" : "ON — mouse clicks pass through all mini-windows into games")
                        : (ru ? "ВЫКЛ — мини-окна снова кликабельны" : "OFF — mini-windows are clickable again"));
            }
            else if (id == HOTKEY_DWM_OVERLAY)
            {
                SetConfig(dwmOverlayMode: !_dwmOverlayMode);
                ShowBalloon(
                    ru ? "Усиленный DWM-оверлей" : "Enhanced DWM Overlay",
                    _dwmOverlayMode
                        ? (ru ? "ВКЛ — безрамочные GPU-оверлеи поверх DX12 / игр без рамок" : "ON — borderless GPU mirrors over DX12 / borderless games")
                        : (ru ? "ВЫКЛ — прямые безрамочные мини-окна" : "OFF — direct borderless mini-windows"));
            }
        }

        private void ShowBalloon(string title, string text)
        {
            try { _tray.ShowBalloonTip(1800, title, text, ToolTipIcon.Info); } catch { }
        }

        private void OnWinEvent(IntPtr hHook, uint eventType, IntPtr hwnd, int idObject, int idChild, uint thread, uint time)
        {
            if (!_topmostLock || _isInteracting) return;
            if (idObject != 0) return;
            if (DateTime.UtcNow < _pauseUntilUtc) return;

            if (eventType == Native.EVENT_SYSTEM_FOREGROUND ||
                eventType == Native.EVENT_SYSTEM_MINIMIZEEND)
            {
                if (IsManagedWindow(hwnd)) return;
                if ((DateTime.UtcNow - _lastRaiseUtc).TotalMilliseconds < 60) return;
                TickWatchdog(true);
            }
        }

        // =====================================================================
        // Hardware VSync-Locked (DwmFlush) Smooth Drag & Resize Engine
        // =====================================================================

        private MiniWindowHost FindHostByTagOrCursor(string tag)
        {
            if (!string.IsNullOrEmpty(tag))
            {
                foreach (var host in _hosts.Values)
                {
                    if (host.MiniTag.Equals(tag, StringComparison.OrdinalIgnoreCase)) return host;
                    string t = GetWindowTitle(host.ChromeHwnd);
                    if (t.IndexOf(tag, StringComparison.OrdinalIgnoreCase) >= 0) return host;
                }
            }

            Native.POINT pt;
            if (Native.GetCursorPos(out pt))
            {
                foreach (var host in _hosts.Values)
                {
                    if (host.Visible && host.Bounds.Contains(pt.X, pt.Y))
                    {
                        return host;
                    }
                }
            }

            return null;
        }

        private void StopInteract()
        {
            _isInteracting = false;
            _interactHostHwnd = IntPtr.Zero;
            Thread t = _interactThread;
            _interactThread = null;
            if (t != null && t.IsAlive && t != Thread.CurrentThread)
            {
                try { t.Join(120); } catch { }
            }
        }

        private void StartInteract(string tag, string mode)
        {
            MiniWindowHost host = FindHostByTagOrCursor(tag);
            if (host == null || host.IsDisposed || !host.IsHandleCreated) return;

            Native.POINT startCur;
            Native.RECT startRect;
            if (!Native.GetCursorPos(out startCur) || !Native.GetWindowRect(host.Handle, out startRect)) return;

            StopInteract();

            // Raise ONCE before motion so per-frame SetWindowPos uses SWP_NOZORDER (zero Z-order churn!)
            IntPtr hostHwnd = host.Handle;
            if (_topmostLock)
            {
                Native.SetWindowPos(
                    hostHwnd,
                    Native.HWND_TOPMOST,
                    0, 0, 0, 0,
                    Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            }

            IntPtr chromeHwnd = host.ChromeHwnd;
            int cropL = host.CropL;
            int cropT = host.CropT;
            int cropR = host.CropR;
            int cropB = host.CropB;
            bool isResize = (mode == "resize");

            IntPtr overlayHwnd = IntPtr.Zero;
            DwmMirrorOverlay ov;
            if (_dwmOverlayMode && _dwmOverlays.TryGetValue(hostHwnd, out ov) && ov.IsHandleCreated && ov.Visible)
            {
                overlayHwnd = ov.Handle;
            }

            _interactHostHwnd = hostHwnd;
            _isInteracting = true;

            _interactThread = new Thread(() =>
            {
                Native.timeBeginPeriod(1);
                try
                {
                    int lastX = startRect.Left;
                    int lastY = startRect.Top;
                    int lastW = startRect.Width;
                    int lastH = startRect.Height;

                    while (_isInteracting && Native.IsWindow(hostHwnd))
                    {
                        if ((Native.GetAsyncKeyState(Native.VK_LBUTTON) & 0x8000) == 0)
                            break;

                        Native.POINT cur;
                        if (Native.GetCursorPos(out cur))
                        {
                            int dx = cur.X - startCur.X;
                            int dy = cur.Y - startCur.Y;

                            if (!isResize)
                            {
                                int nx = startRect.Left + dx;
                                int ny = startRect.Top + dy;
                                if (nx != lastX || ny != lastY)
                                {
                                    lastX = nx;
                                    lastY = ny;
                                    Native.SetWindowPos(
                                        hostHwnd,
                                        IntPtr.Zero,
                                        nx, ny, 0, 0,
                                        Native.SWP_NOSIZE | Native.SWP_NOZORDER | Native.SWP_NOACTIVATE);
                                    if (overlayHwnd != IntPtr.Zero && Native.IsWindow(overlayHwnd))
                                    {
                                        Native.SetWindowPos(
                                            overlayHwnd,
                                            IntPtr.Zero,
                                            nx, ny, 0, 0,
                                            Native.SWP_NOSIZE | Native.SWP_NOZORDER | Native.SWP_NOACTIVATE);
                                    }
                                }
                            }
                            else
                            {
                                int nw = Math.Max(240, startRect.Width + dx);
                                int nh = Math.Max(135, startRect.Height + dy);
                                if (nw != lastW || nh != lastH)
                                {
                                    lastW = nw;
                                    lastH = nh;
                                    Native.SetWindowPos(
                                        hostHwnd,
                                        IntPtr.Zero,
                                        0, 0, nw, nh,
                                        Native.SWP_NOMOVE | Native.SWP_NOZORDER | Native.SWP_NOACTIVATE);
                                    if (chromeHwnd != IntPtr.Zero && Native.IsWindow(chromeHwnd))
                                    {
                                        Native.MoveWindow(chromeHwnd, -cropL, -cropT, nw + cropL + cropR, nh + cropT + cropB, true);
                                    }
                                    if (overlayHwnd != IntPtr.Zero && Native.IsWindow(overlayHwnd))
                                    {
                                        Native.SetWindowPos(
                                            overlayHwnd,
                                            IntPtr.Zero,
                                            0, 0, nw, nh,
                                            Native.SWP_NOMOVE | Native.SWP_NOZORDER | Native.SWP_NOACTIVATE);
                                    }
                                }
                            }
                        }

                        // Sync 1:1 with exact monitor VSync (60/120/144/165/240 Hz, zero timer judder!)
                        if (Native.DwmFlush() != 0)
                        {
                            Thread.Sleep(4);
                        }
                    }
                }
                finally
                {
                    Native.timeEndPeriod(1);
                    _isInteracting = false;
                    _interactHostHwnd = IntPtr.Zero;
                    if (isResize && chromeHwnd != IntPtr.Zero && Native.IsWindow(chromeHwnd) && Native.IsWindow(hostHwnd))
                    {
                        Native.RECT finalR;
                        if (Native.GetWindowRect(hostHwnd, out finalR))
                        {
                            Native.MoveWindow(chromeHwnd, -cropL, -cropT, finalR.Width + cropL + cropR, finalR.Height + cropT + cropB, true);
                        }
                    }
                }
            })
            {
                IsBackground = true,
                Priority = ThreadPriority.AboveNormal
            };
            _interactThread.Start();
        }

        // =====================================================================
        // Window Discovery & MiniWindowHost Lifecycle
        // =====================================================================

        private bool IsManagedWindow(IntPtr h)
        {
            if (h == IntPtr.Zero) return false;
            if (_nativePipWindows.Contains(h)) return true;
            if (_hosts.ContainsKey(h)) return true;
            foreach (var host in _hosts.Values)
            {
                if (host.IsHandleCreated && host.Handle == h) return true;
            }
            foreach (var ov in _dwmOverlays.Values)
            {
                if (ov.IsHandleCreated && ov.Handle == h) return true;
            }
            return false;
        }

        private string GetWindowTitle(IntPtr hwnd)
        {
            _titleBuf.Clear();
            Native.GetWindowText(hwnd, _titleBuf, _titleBuf.Capacity);
            return _titleBuf.ToString();
        }

        private string GetWindowClass(IntPtr hwnd)
        {
            _clsBuf.Clear();
            Native.GetClassName(hwnd, _clsBuf, _clsBuf.Capacity);
            return _clsBuf.ToString();
        }

        private bool IsChromeWidgetWin1(IntPtr hwnd)
        {
            _clsBuf.Clear();
            int len = Native.GetClassName(hwnd, _clsBuf, _clsBuf.Capacity);
            const string target = "Chrome_WidgetWin_1";
            if (len != target.Length) return false;
            for (int i = 0; i < len; i++)
            {
                if (char.ToUpperInvariant(_clsBuf[i]) != char.ToUpperInvariant(target[i])) return false;
            }
            return true;
        }

        private void TrimWorkingSet(bool force)
        {
            if (!force && (DateTime.UtcNow - _lastTrimUtc).TotalSeconds < 15) return;
            _lastTrimUtc = DateTime.UtcNow;
            try
            {
                GC.Collect(2, GCCollectionMode.Optimized, false);
                Native.SetProcessWorkingSetSizeEx(
                    Native.GetCurrentProcess(),
                    new IntPtr(-1),
                    new IntPtr(-1),
                    0);
            }
            catch { }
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

        private static string ExtractMiniTag(string title)
        {
            if (string.IsNullOrEmpty(title)) return "";
            int start = title.IndexOf("[MiniScreen", StringComparison.OrdinalIgnoreCase);
            if (start < 0) return "";
            int end = title.IndexOf(']', start);
            if (end < 0) return "";
            return title.Substring(start, end - start + 1);
        }

        private bool IsBrowserPid(uint pid)
        {
            if (pid == 0) return false;
            if ((DateTime.UtcNow - _pidCacheResetUtc).TotalSeconds > 30)
            {
                _pidIsBrowserCache.Clear();
                _pidCacheResetUtc = DateTime.UtcNow;
            }
            bool cached;
            if (_pidIsBrowserCache.TryGetValue(pid, out cached)) return cached;

            bool isBrowser = false;
            try
            {
                using (Process proc = Process.GetProcessById((int)pid))
                {
                    isBrowser = BrowserProcs.Contains(proc.ProcessName);
                }
            }
            catch { }
            _pidIsBrowserCache[pid] = isBrowser;
            return isBrowser;
        }

        private bool IsBrowserWindow(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero) return false;
            uint pid;
            Native.GetWindowThreadProcessId(hwnd, out pid);
            return IsBrowserPid(pid);
        }

        private bool OnEnumWindow(IntPtr h, IntPtr lParam)
        {
            if (!Native.IsWindowVisible(h) || Native.IsIconic(h)) return true;
            if (IsManagedWindow(h) && !_nativePipWindows.Contains(h)) return true;

            // Zero-allocation class-name pre-filter (~1us) skips 95%+ of desktop windows before PID/DWM checks!
            if (!IsChromeWidgetWin1(h))
                return true;

            int cloaked = 0;
            if (Native.DwmGetWindowAttribute(h, Native.DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0)
                return true;

            uint pid;
            Native.GetWindowThreadProcessId(h, out pid);
            if (!IsBrowserPid(pid)) return true;

            string title = GetWindowTitle(h);
            if (IsMiniPopupTitle(title))
            {
                if (!_hosts.ContainsKey(h)) _bufNewPopups.Add(h);
            }
            else if (IsNativePipTitle(title))
            {
                _bufNativePips.Add(h);
            }

            return true;
        }

        private void ScanTopLevelWindows()
        {
            _bufNewPopups.Clear();
            _bufNativePips.Clear();
            Native.EnumWindows(_enumWindowsProc, IntPtr.Zero);
        }

        private MiniWindowHost WrapChromePopup(IntPtr chromeHwnd)
        {
            Native.RECT wr;
            if (!Native.GetWindowRect(chromeHwnd, out wr) || wr.Width < 180 || wr.Height < 120)
                return null;

            Native.RECT ext;
            bool hasExt = Native.DwmGetWindowRectAttribute(
                chromeHwnd,
                Native.DWMWA_EXTENDED_FRAME_BOUNDS,
                out ext,
                Marshal.SizeOf(typeof(Native.RECT))) == 0;

            int shadowL = hasExt ? Math.Max(0, ext.Left - wr.Left) : 7;
            int shadowR = hasExt ? Math.Max(0, wr.Right - ext.Right) : 7;
            int shadowB = hasExt ? Math.Max(0, wr.Bottom - ext.Bottom) : 7;

            double scale = 1.0;
            try
            {
                uint dpi = Native.GetDpiForWindow(chromeHwnd);
                if (dpi >= 96) scale = dpi / 96.0;
            }
            catch { }

            string title = GetWindowTitle(chromeHwnd);
            string tag = ExtractMiniTag(title);
            ViewportMetrics m = null;
            if (!string.IsNullOrEmpty(tag)) _metricsByTag.TryGetValue(tag, out m);

            int cropL, cropR, cropB, cropT;
            if (m != null && m.InnerW >= 120 && m.InnerH >= 80 && m.InnerW <= wr.Width && m.InnerH <= wr.Height)
            {
                int totalH = Math.Max(0, wr.Width - m.InnerW);
                cropL = totalH / 2;
                cropR = totalH - cropL;
                cropB = shadowB;
                cropT = Math.Max(24, wr.Height - cropB - m.InnerH);
            }
            else
            {
                // Exact Chrome 158 Win11 popup measurements: 7px shadow sides/bottom, 65px top chrome @ 100% DPI
                cropL = shadowL;
                cropR = shadowR;
                cropB = shadowB;
                cropT = (int)Math.Round(65.0 * scale);
            }

            // Always open at exact 16:9 (480x270) so there are ZERO top/bottom black bars right from open!
            int hostW = 480;
            int hostH = 270;
            Rectangle wa = Screen.FromPoint(new Point(wr.Left + wr.Width / 2, wr.Top + wr.Height / 2)).WorkingArea;
            int hostX = wr.Left + cropL;
            int hostY = wr.Top + cropT;
            if (hostX + hostW > wa.Right - 8) hostX = Math.Max(wa.Left + 8, wa.Right - hostW - 14);
            if (hostY + hostH > wa.Bottom - 8) hostY = Math.Max(wa.Top + 8, wa.Bottom - hostH - 14);
            if (hostX < wa.Left) hostX = wa.Left + 8;
            if (hostY < wa.Top) hostY = wa.Top + 8;

            Rectangle bounds = new Rectangle(hostX, hostY, hostW, hostH);

            MiniWindowHost host = new MiniWindowHost(chromeHwnd, tag, cropL, cropT, cropR, cropB, shadowB, bounds);
            if (!host.AttachChild())
            {
                host.Dispose();
                return null;
            }

            _hosts[chromeHwnd] = host;
            return host;
        }

        private void ReleaseHost(IntPtr chromeHwnd)
        {
            MiniWindowHost host;
            if (!_hosts.TryGetValue(chromeHwnd, out host)) return;
            _hosts.Remove(chromeHwnd);
            if (!string.IsNullOrEmpty(host.MiniTag))
            {
                _metricsByTag.Remove(host.MiniTag);
            }

            if (host.IsHandleCreated && _interactHostHwnd == host.Handle)
            {
                StopInteract();
            }

            if (host.IsHandleCreated)
            {
                DwmMirrorOverlay ov;
                if (_dwmOverlays.TryGetValue(host.Handle, out ov))
                {
                    _dwmOverlays.Remove(host.Handle);
                    try { ov.Detach(); ov.Dispose(); } catch { }
                }
            }

            host.DetachAndRestore();
        }

        private void RestoreNativePip(IntPtr hwnd, bool removeTopmost)
        {
            long origEx;
            if (_nativeOrigExStyles.TryGetValue(hwnd, out origEx))
            {
                _nativeOrigExStyles.Remove(hwnd);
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

        private void RestoreAllWindows(bool detachHosts)
        {
            if (detachHosts)
            {
                List<IntPtr> chromeKeys = new List<IntPtr>(_hosts.Keys);
                foreach (IntPtr ch in chromeKeys) ReleaseHost(ch);
            }

            List<IntPtr> nativeKeys = new List<IntPtr>(_nativeOrigExStyles.Keys);
            foreach (IntPtr nh in nativeKeys) RestoreNativePip(nh, true);
            _nativePipWindows.Clear();

            List<IntPtr> ovKeys = new List<IntPtr>(_dwmOverlays.Keys);
            foreach (IntPtr k in ovKeys)
            {
                DwmMirrorOverlay ov = _dwmOverlays[k];
                _dwmOverlays.Remove(k);
                try { ov.Detach(); ov.Dispose(); } catch { }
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
                        string c = GetWindowClass(cur);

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

        private void ApplyNativePipStyles(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || !Native.IsWindow(hwnd)) return;

            long origEx;
            if (!_nativeOrigExStyles.TryGetValue(hwnd, out origEx))
            {
                origEx = Native.GetExStyle(hwnd);
                _nativeOrigExStyles[hwnd] = origEx;
            }

            bool needLayered = !_dwmOverlayMode && (_forceDwmLayer || _clickThrough || _opacityPercent < 100);
            bool needClickThrough = !_dwmOverlayMode && _clickThrough;

            long cur = Native.GetExStyle(hwnd);
            long desired = cur;

            if (needLayered) desired |= Native.WS_EX_LAYERED;
            else if ((origEx & Native.WS_EX_LAYERED) == 0) desired &= ~Native.WS_EX_LAYERED;

            if (needClickThrough) desired |= (Native.WS_EX_TRANSPARENT | Native.WS_EX_NOACTIVATE);
            else
            {
                if ((origEx & Native.WS_EX_TRANSPARENT) == 0) desired &= ~Native.WS_EX_TRANSPARENT;
                if ((origEx & Native.WS_EX_NOACTIVATE) == 0) desired &= ~Native.WS_EX_NOACTIVATE;
            }

            if (desired != cur) Native.SetExStyle(hwnd, desired);

            if (needLayered)
            {
                int clamped = Math.Max(30, Math.Min(100, _opacityPercent));
                byte alpha = clamped >= 100 ? (byte)254 : (byte)Math.Round(clamped * 2.55);
                Native.SetLayeredWindowAttributes(hwnd, 0, alpha, Native.LWA_ALPHA);
            }
        }

        private void TickWatchdog(bool forceNow)
        {
            // Never interrupt the VSync-locked drag/resize engine!
            if (_isInteracting) return;
            if (DateTime.UtcNow < _pauseUntilUtc && !forceNow) return;

            bool changed = false;

            // 1) Prune dead or returned hosted [MiniScreen #N] windows (zero-alloc reusable buffer).
            // Allow a 2.5s title-loss grace period so clicking Reload (↻) or YouTube/Twitch SPA title
            // changes NEVER tear down & rebuild the DXGI swapchain (explicit /unclip & closed windows detach in 0ms!).
            _bufDeadHosts.Clear();
            DateTime nowUtc = DateTime.UtcNow;
            foreach (var kv in _hosts)
            {
                IntPtr ch = kv.Key;
                MiniWindowHost host = kv.Value;
                if (!Native.IsWindow(ch))
                {
                    _bufDeadHosts.Add(ch);
                    continue;
                }
                if (IsMiniPopupTitle(GetWindowTitle(ch)))
                {
                    host.MissingTitleSinceUtc = null;
                }
                else
                {
                    if (!host.MissingTitleSinceUtc.HasValue)
                    {
                        host.MissingTitleSinceUtc = nowUtc;
                    }
                    else if ((nowUtc - host.MissingTitleSinceUtc.Value).TotalMilliseconds >= 2500)
                    {
                        _bufDeadHosts.Add(ch);
                    }
                }
            }
            foreach (IntPtr ch in _bufDeadHosts)
            {
                ReleaseHost(ch);
                changed = true;
            }

            // 2) Discover new top-level [MiniScreen #N] popups & native Chrome PiP windows
            ScanTopLevelWindows();

            _bufSeenPopups.Clear();
            for (int i = 0; i < _bufNewPopups.Count; i++) _bufSeenPopups.Add(_bufNewPopups[i]);

            _bufStaleFirstSeen.Clear();
            foreach (IntPtr k in _firstSeenUtc.Keys)
            {
                if (!_bufSeenPopups.Contains(k)) _bufStaleFirstSeen.Add(k);
            }
            for (int i = 0; i < _bufStaleFirstSeen.Count; i++) _firstSeenUtc.Remove(_bufStaleFirstSeen[i]);

            for (int i = 0; i < _bufNewPopups.Count; i++)
            {
                IntPtr ch = _bufNewPopups[i];
                DateTime seenAt;
                if (!_firstSeenUtc.TryGetValue(ch, out seenAt))
                {
                    _firstSeenUtc[ch] = DateTime.UtcNow;
                    seenAt = DateTime.UtcNow;
                }
                string tag = ExtractMiniTag(GetWindowTitle(ch));
                bool hasMetrics = !string.IsNullOrEmpty(tag) && _metricsByTag.ContainsKey(tag);
                if (hasMetrics || (DateTime.UtcNow - seenAt).TotalMilliseconds >= 150)
                {
                    if (WrapChromePopup(ch) != null)
                    {
                        _firstSeenUtc.Remove(ch);
                        changed = true;
                    }
                }
            }

            // Reconcile native Chrome PiP windows
            _bufCurrentNative.Clear();
            for (int i = 0; i < _bufNativePips.Count; i++) _bufCurrentNative.Add(_bufNativePips[i]);

            _bufRemovedNative.Clear();
            foreach (IntPtr prev in _nativePipWindows)
            {
                if (!_bufCurrentNative.Contains(prev))
                {
                    _bufRemovedNative.Add(prev);
                    changed = true;
                }
            }
            for (int i = 0; i < _bufRemovedNative.Count; i++)
            {
                IntPtr prev = _bufRemovedNative[i];
                _nativePipWindows.Remove(prev);
                RestoreNativePip(prev, true);
            }
            for (int i = 0; i < _bufNativePips.Count; i++)
            {
                if (_nativePipWindows.Add(_bufNativePips[i])) changed = true;
            }

            if (changed) SyncMenuChecks();
            // Adaptive ultra-low-CPU polling: 1000ms idle (0 windows), 450ms when active.
            // New windows still attach instantly (<150ms) via HTTP /pip-state & /window-metrics,
            // and game clicks still raise instantly (0ms) via EVENT_SYSTEM_FOREGROUND WinEvent hook!
            int activeNow = TotalActiveCount;
            int desiredInterval = activeNow > 0 ? 450 : 1000;
            if (_watchdog.Interval != desiredInterval) _watchdog.Interval = desiredInterval;
            if (activeNow == 0)
            {
                if (_hadActiveWindows)
                {
                    _hadActiveWindows = false;
                    _metricsByTag.Clear();
                    TrimWorkingSet(false);
                }
                return;
            }
            _hadActiveWindows = true;

            // Build set of all our own handles so mini-windows never fight each other in Z-order
            _bufOwnHandles.Clear();
            foreach (IntPtr nh in _nativePipWindows) _bufOwnHandles.Add(nh);
            foreach (var host in _hosts.Values)
            {
                if (host.IsHandleCreated) _bufOwnHandles.Add(host.Handle);
                _bufOwnHandles.Add(host.ChromeHwnd);
            }
            foreach (var ov in _dwmOverlays.Values)
            {
                if (ov.IsHandleCreated) _bufOwnHandles.Add(ov.Handle);
            }
            HashSet<IntPtr> ownHandles = _bufOwnHandles;

            IntPtr fg = Native.GetForegroundWindow();
            bool browserActive = IsBrowserWindow(fg);

            // 3) Manage hosted borderless mini-windows (MiniWindowHost)
            foreach (var host in _hosts.Values)
            {
                if (host.IsDisposed || !host.IsHandleCreated) continue;
                int effectiveOpacity = host.CustomOpacityPercent.HasValue ? host.CustomOpacityPercent.Value : _opacityPercent;
                host.ConfigureAppearance(_forceDwmLayer, _clickThrough, effectiveOpacity, _dwmOverlayMode);

                if (!_topmostLock)
                {
                    DwmMirrorOverlay ovOff;
                    if (_dwmOverlays.TryGetValue(host.Handle, out ovOff))
                    {
                        _dwmOverlays.Remove(host.Handle);
                        try { ovOff.Detach(); ovOff.Dispose(); } catch { }
                    }
                    if ((Native.GetExStyle(host.Handle) & Native.WS_EX_TOPMOST) != 0)
                    {
                        Native.SetWindowPos(
                            host.Handle,
                            Native.HWND_NOTOPMOST,
                            0, 0, 0, 0,
                            Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
                    }
                    continue;
                }

                if (_dwmOverlayMode)
                {
                    DwmMirrorOverlay ov;
                    if (!_dwmOverlays.TryGetValue(host.Handle, out ov))
                    {
                        ov = new DwmMirrorOverlay();
                        _dwmOverlays[host.Handle] = ov;
                    }
                    ov.Configure(_clickThrough, effectiveOpacity);
                    ov.AttachTo(host.Handle);
                    if (ov.IsHandleCreated)
                    {
                        ownHandles.Add(ov.Handle);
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
                    if (_dwmOverlays.TryGetValue(host.Handle, out ov))
                    {
                        _dwmOverlays.Remove(host.Handle);
                        try { ov.Detach(); ov.Dispose(); } catch { }
                    }

                    bool notTopmostYet = (Native.GetExStyle(host.Handle) & Native.WS_EX_TOPMOST) == 0;
                    bool covered = (fg != host.Handle && fg != host.ChromeHwnd) && IsCoveredInZOrder(host.Handle, ownHandles);
                    if (notTopmostYet || forceNow || covered)
                    {
                        ForceRaiseWindow(host.Handle, ownHandles, forceNow && !notTopmostYet);
                    }
                }
            }

            // 4) Manage native Chrome PiP windows (when user chooses "1 окно (PiP)")
            foreach (IntPtr hwnd in _nativePipWindows)
            {
                if (!Native.IsWindow(hwnd) || !Native.IsWindowVisible(hwnd)) continue;

                if (!_topmostLock)
                {
                    RestoreNativePip(hwnd, true);
                    continue;
                }

                if (_dwmOverlayMode)
                {
                    DwmMirrorOverlay ov;
                    if (!_dwmOverlays.TryGetValue(hwnd, out ov))
                    {
                        ov = new DwmMirrorOverlay();
                        _dwmOverlays[hwnd] = ov;
                    }
                    ov.Configure(_clickThrough, _opacityPercent);
                    ov.AttachTo(hwnd);
                    if (ov.IsHandleCreated)
                    {
                        ownHandles.Add(ov.Handle);
                        if (browserActive && !forceNow) continue;
                        if (forceNow || IsCoveredInZOrder(ov.Handle, ownHandles))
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
                    ApplyNativePipStyles(hwnd);
                    if (browserActive && !forceNow) continue;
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
            int? opacityPercent = null,
            string language = null)
        {
            if (topmostLock.HasValue) _topmostLock = topmostLock.Value;
            if (dwmOverlayMode.HasValue) _dwmOverlayMode = dwmOverlayMode.Value;
            if (forceDwmLayer.HasValue) _forceDwmLayer = forceDwmLayer.Value;
            if (clickThrough.HasValue) _clickThrough = clickThrough.Value;
            if (opacityPercent.HasValue)
            {
                _opacityPercent = Math.Max(30, Math.Min(100, opacityPercent.Value));
                foreach (var host in _hosts.Values) host.CustomOpacityPercent = null;
            }
            if (!string.IsNullOrEmpty(language))
            {
                string l = language.Trim().ToLowerInvariant();
                if (l == "ru" || l == "en") _language = l;
            }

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
                    object langVal = key.GetValue("Language", null);
                    if (langVal != null)
                    {
                        string l = langVal.ToString().Trim().ToLowerInvariant();
                        if (l == "ru" || l == "en") _language = l;
                    }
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
                    key.SetValue("Language", _language, RegistryValueKind.String);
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

            string json = "{}";
            using (ManualResetEventSlim done = new ManualResetEventSlim(false))
            {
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
                                    UpdatedAt = DateTime.UtcNow
                                };
                                MiniWindowHost host = FindHostByTagOrCursor(tag);
                                if (host != null && (!host.IsHandleCreated || _interactHostHwnd != host.Handle))
                                {
                                    host.RefineCropFromMetrics(iw.Value, ih.Value);
                                }
                                else if (!_isInteracting)
                                {
                                    TickWatchdog(false);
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
                    else if (path == "/resize-preset" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        int? rw = ParseIntField(body, "width");
                        int? rh = ParseIntField(body, "height");
                        MiniWindowHost host = FindHostByTagOrCursor(tag);
                        if (host != null && rw.HasValue && rh.HasValue)
                        {
                            host.ResizeTo(rw.Value, rh.Value, _topmostLock);
                        }
                    }
                    else if (path == "/window-opacity" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        int? op = ParseIntField(body, "opacityPercent");
                        MiniWindowHost host = FindHostByTagOrCursor(tag);
                        if (host != null && op.HasValue)
                        {
                            int clamped = Math.Max(30, Math.Min(100, op.Value));
                            host.CustomOpacityPercent = clamped;
                            host.ConfigureAppearance(_forceDwmLayer, _clickThrough, clamped, _dwmOverlayMode);
                            DwmMirrorOverlay ov;
                            if (host.IsHandleCreated && _dwmOverlays.TryGetValue(host.Handle, out ov))
                            {
                                ov.Configure(_clickThrough, clamped);
                            }
                        }
                    }
                    else if (path == "/unclip" && req.HttpMethod == "POST")
                    {
                        string tag = ParseStringField(body, "tag");
                        MiniWindowHost host = FindHostByTagOrCursor(tag);
                        if (host != null)
                        {
                            ReleaseHost(host.ChromeHwnd);
                            SyncMenuChecks();
                        }
                    }
                    else if (path == "/pip-state" && req.HttpMethod == "POST")
                    {
                        bool? active = ParseBoolField(body, "active");
                        bool? switching = ParseBoolField(body, "switching");
                        if (switching.HasValue && switching.Value)
                        {
                            _pauseUntilUtc = DateTime.UtcNow.AddMilliseconds(350);
                        }
                        else if (active.HasValue && !active.Value)
                        {
                            _pauseUntilUtc = DateTime.UtcNow.AddMilliseconds(350);
                            RestoreAllWindows(true);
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
                        string lang = ParseStringField(body, "language");
                        SetConfig(tLock, dwmMode, dwmLayer, click, op, lang);
                    }
                    else if (path == "/trim-memory" && req.HttpMethod == "POST")
                    {
                        TrimWorkingSet(true);
                    }
                    else if (path == "/shutdown" && req.HttpMethod == "POST")
                    {
                        RestoreAllWindows(true);
                        System.Windows.Forms.Timer quitTimer = new System.Windows.Forms.Timer { Interval = 40 };
                        quitTimer.Tick += (qs, qe) => { quitTimer.Stop(); quitTimer.Dispose(); ExitCleanly(); };
                        quitTimer.Start();
                    }
                    else if (path == "/autostart" && req.HttpMethod == "POST")
                    {
                        bool? enable = ParseBoolField(body, "enabled");
                        if (enable.HasValue && enable.Value != IsAutostartEnabled())
                        {
                            ToggleAutostart();
                        }
                    }

                    int count = TotalActiveCount;
                    json = string.Format(
                        "{{\"ok\":true,\"version\":\"3.8.0\",\"language\":\"{10}\",\"windowCount\":{0},\"hostedCount\":{1},\"pipDetected\":{2},\"topmostLock\":{3},\"dwmOverlayMode\":{4},\"forceDwmLayer\":{5},\"clickThrough\":{6},\"opacityPercent\":{7},\"autostart\":{8},\"raiseCount\":{9}}}",
                        count,
                        _hosts.Count,
                        count > 0 ? "true" : "false",
                        _topmostLock ? "true" : "false",
                        _dwmOverlayMode ? "true" : "false",
                        _forceDwmLayer ? "true" : "false",
                        _clickThrough ? "true" : "false",
                        _opacityPercent,
                        IsAutostartEnabled() ? "true" : "false",
                        _raiseCount,
                        _language);
                }
                finally
                {
                    done.Set();
                }
            }));

                done.Wait(2000);
            }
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
            StopInteract();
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
