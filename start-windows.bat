@echo off
title Campus Portal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed yet. Opening https://nodejs.org ...
  echo Install the LTS version, then double-click this file again.
  echo.
  start "" https://nodejs.org/en/download
  pause
  exit /b 1
)
node scripts\launch.mjs
pause
