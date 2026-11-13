@echo off
title TombFinder 4G/5G Mobile Remote Link
cd /d "%~dp0"

echo ============================================================
echo   TombFinder 4G/5G Remote Mobile Access (localtunnel)
echo ============================================================
echo.
echo Creating a secure public HTTPS link for your phone...
echo (Make sure START-MOBILE-APP.bat and START-TOMBFINDER.bat are running!)
echo.
call npx localtunnel --port 5173
pause
