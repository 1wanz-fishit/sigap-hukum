@echo off
title Sigap Hukum - Server Backend & Cloudflare Tunnel
cd /d %~dp0
echo ======================================================================
echo   SIGAP HUKUM - SERVER BACKEND + CLOUDFLARE TUNNEL
echo ======================================================================
echo.
echo Menjalankan Laravel di port 8000...
start "Laravel Server (Port 8000)" cmd /k "cd backend && php artisan serve --host=0.0.0.0 --port=8000"

timeout /t 2 /nobreak >nul

echo.
echo Menjalankan Cloudflare Tunnel...
echo Buka tautan HTTPS yang muncul di bawah pada browser HP atau aplikasi Sigap Hukum.
echo Tautan ini dapat diakses dari JARINGAN MANAPUN (Wi-Fi Kampus, 4G, Kuota HP, Wi-Fi Rumah).
echo ======================================================================
echo.
C:\Users\ASUS\cloudflared.exe tunnel --url http://localhost:8000
pause

