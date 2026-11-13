@echo off
title TombFinder Mobile App (Secure HTTPS for Mobile GPS)
color 0b
cd /d "C:\Users\Haradions\Desktop\TombFinder-Mobile-App"

echo ==========================================================
echo   TOMBFINDER MOBILE APP - HTTPS MODE FOR LIVE PHONE GPS
echo ==========================================================
echo.
echo Modern phone browsers (Chrome, Safari) require HTTPS to allow
echo live GPS location and Camera access over Wi-Fi.
echo.
echo Starting secure Vite server on port 5173...
echo.
echo Once running, on your phone open:
echo   https://192.168.1.13:5173
echo.
echo (If your browser shows 'Your connection is not private',
echo  tap Advanced -> Proceed to 192.168.1.13 to allow the SSL certificate).
echo ==========================================================
echo.

npm run dev:https
pause

