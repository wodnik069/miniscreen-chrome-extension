@echo off
if not exist "%~dp0MiniScreenHelper.exe" (
  call "%~dp0build_helper.bat"
  if errorlevel 1 pause & exit /b 1
)
start "" "%~dp0MiniScreenHelper.exe"
