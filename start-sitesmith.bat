@echo off
title Sitesmith
cd /d "%~dp0"
echo.
echo  ===== Sitesmith setup =====
echo.

rem ---- 1. Node.js -------------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo [1/4] Node.js not found. Installing Node.js LTS with winget...
  echo       Click YES if Windows asks for permission.
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
)
set "PATH=%ProgramFiles%\nodejs;%APPDATA%\npm;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js still isn't available. Install it from https://nodejs.org ^(LTS^), then run this file again.
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -v') do echo [1/4] Node.js %%v ready

rem ---- 2. pnpm ----------------------------------------------------------
where pnpm >nul 2>nul
if errorlevel 1 (
  echo [2/4] Installing pnpm...
  call npm install -g pnpm@12.21.0
)
echo [2/4] pnpm ready

rem ---- 3. dependencies + env -------------------------------------------
if not exist ".env.local" copy ".env.example" ".env.local" >nul
set HUSKY=0
if not exist "node_modules\.modules.yaml" (
  echo [3/4] Installing dependencies. First time takes a few minutes...
  call pnpm install
  if errorlevel 1 (
    echo  pnpm install failed. Scroll up for the error.
    pause
    exit /b 1
  )
)
echo [3/4] Dependencies ready

rem ---- 4. open VS Code + run --------------------------------------------
where code >nul 2>nul
if not errorlevel 1 (
  start "" code "%~dp0"
) else if exist "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" (
  start "" "%LOCALAPPDATA%\Programs\Microsoft VS Code\Code.exe" "%~dp0"
) else (
  echo  VS Code not found, skipping. Get it at https://code.visualstudio.com
)

echo [4/4] Starting Sitesmith. Your browser opens at http://localhost:5173 in ~30s.
echo       Keep this window open while you use it. Close it to stop the app.
start "" cmd /c "timeout /t 30 >nul & start http://localhost:5173"
call pnpm run dev
pause
