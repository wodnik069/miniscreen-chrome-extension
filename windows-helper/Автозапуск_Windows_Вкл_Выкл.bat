@echo off
chcp 65001 >nul
set "EXE=%~dp0MiniScreenHelper.exe"
reg query "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "MiniScreenHelper" >nul 2>&1
if %errorlevel%==0 (
  reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "MiniScreenHelper" /f >nul
  echo Автозапуск MiniScreenHelper ВЫКЛЮЧЕН.
) else (
  reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "MiniScreenHelper" /t REG_SZ /d "\"%EXE%\"" /f >nul
  echo Автозапуск MiniScreenHelper ВКЛЮЧЁН!
  start "" "%EXE%"
)
pause
