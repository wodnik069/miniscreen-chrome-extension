@echo off
chcp 65001 >nul
set "CSC=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" (
  echo [MiniScreen] Не найден системный компилятор .NET Framework 4 (csc.exe).
  exit /b 1
)
echo [MiniScreen] Сборка MiniScreenHelper.exe (x64)...
powershell -NoProfile -Command "try { Invoke-RestMethod -Uri 'http://127.0.0.1:47891/shutdown' -Method Post -TimeoutSec 1 | Out-Null; Start-Sleep -Milliseconds 300 } catch {}" >nul 2>&1
"%CSC%" /nologo /target:winexe /optimize+ /platform:x64 /win32icon:"%~dp0MiniScreenHelper.ico" /out:"%~dp0MiniScreenHelper.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "%~dp0MiniScreenHelper.cs"
if %errorlevel% neq 0 (
  echo [MiniScreen] Ошибка сборки!
  exit /b %errorlevel%
)
echo [MiniScreen] Готово: %~dp0MiniScreenHelper.exe
