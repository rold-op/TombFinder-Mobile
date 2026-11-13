@echo off
title TombFinder Mobile - Build APK
cd /d "%~dp0"

echo ============================================================
echo   TombFinder Mobile: Building Android APK
echo ============================================================
echo.

echo [1/3] Building Web Production Assets (Vite)...
call npx vite build
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Web build failed.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/3] Syncing Web Assets to Android...
call npx cap sync android
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Sync failed.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [3/3] Compiling Native Android APK with Gradle...
cd android
call .\gradlew.bat assembleDebug
cd ..
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Gradle build failed.
    pause
    exit /b %ERRORLEVEL%
)

copy /y "android\app\build\outputs\apk\debug\app-debug.apk" "TombFinder-Mobile.apk" >nul

echo.
echo ============================================================
echo   SUCCESS! Your APK is ready:
echo   %~dp0TombFinder-Mobile.apk
echo ============================================================
echo.
pause

