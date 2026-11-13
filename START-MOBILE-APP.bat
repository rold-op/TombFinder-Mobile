@echo off
REM ============================================================
REM  TombFinder - MOBILE APP (Field Staff & Public Access)
REM ============================================================
cd /d "%~dp0"
title TombFinder Mobile App

if not exist "node_modules" (
  echo [1/2] Installing Mobile App packages...
  call npm install || (pause & exit /b 1)
)

echo.
echo ============================================================
echo  Starting TombFinder Mobile App...
echo ============================================================
echo.
echo  Connect your phone to the same Wi-Fi, then open the URL 
echo  shown below (Network IP) in your mobile browser.
echo.
echo  For 4G/5G remote access, tap Settings in the app and 
echo  paste your Cloudflare Tunnel URL.
echo.
echo ============================================================
call npm run dev
pause
