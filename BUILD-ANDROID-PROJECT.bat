@echo off
title TombFinder Mobile - Prepare Android APK Build
cd /d "%~dp0"

echo ============================================================
echo   TombFinder Mobile: Preparing Android Native Project
echo ============================================================
echo.

:: Clean any previous failed/partial attempts
if exist "android" (
    echo Cleaning previous partial android folder...
    rmdir /s /q "android"
)

echo [1/4] Installing matching @capacitor/android (v6.2.0)...
if exist "node_modules\@capacitor\android" (
    rmdir /s /q "node_modules\@capacitor\android"
)
call npm install @capacitor/android@6.2.0 --save
if %ERRORLEVEL% neq 0 (
    echo Retrying with --legacy-peer-deps...
    call npm install @capacitor/android@6.2.0 --legacy-peer-deps --save
)

if not exist "node_modules\@capacitor\android\android-template.tar.gz" (
    echo.
    echo Template missing or corrupted, refreshing package...
    call npm cache clean --force
    call npm install @capacitor/android@6.2.0 --force --save
)

echo.
echo [2/4] Building web production assets (Vite)...
call npx vite build
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Vite build failed.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [3/4] Adding Android platform...
call npx cap add android
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to add Android platform.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [4/4] Syncing web assets and Capacitor plugins to Android...
call npx cap sync
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Capacitor sync failed.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo ============================================================
echo   SUCCESS! Android project is ready.
echo.
echo   To generate the .apk file:
echo     1. Open Android Studio and open the folder:
echo        "%~dp0android"
echo     2. In Android Studio menu: 
echo        Build -> Build Bundle(s) / APK(s) -> Build APK(s)
echo     3. Click "locate" to get your APK:
echo        android\app\build\outputs\apk\debug\app-debug.apk
echo ============================================================
echo.
set /p OPEN_STUDIO="Would you like to open Android Studio now? (Y/N): "
if /i "%OPEN_STUDIO%"=="Y" (
    call npx cap open android
)

pause
