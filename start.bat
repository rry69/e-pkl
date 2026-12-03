@echo off
rem start.bat         : build aset lalu jalankan server
rem start.bat serve   : lewati build, langsung jalankan server
setlocal
set "PATH=C:\laragon\bin\php\php-8.4.28-Win32-vs17-x64;C:\laragon\bin\composer;%PATH%"
cd /d "%~dp0"

if /i "%~1"=="serve" goto serve

echo [build] npm run build
call npm run build
if errorlevel 1 (
    echo.
    echo Build gagal, server tidak dijalankan.
    pause
    exit /b 1
)

:serve
echo [serve] http://127.0.0.1:8000  (Ctrl+C untuk berhenti)
php artisan serve
