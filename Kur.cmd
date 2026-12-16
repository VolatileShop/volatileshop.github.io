@echo off
setlocal
echo VolatileShop - GitHub guncellemeleri her dakika kontrol edilecek.
echo Antigravity icindeki calismalarinizi kaydedip uygulamayi kapatin.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Kur.ps1"
if errorlevel 1 echo Kurulum dogrulanamadi. Yukaridaki mesaji kontrol edin.
pause
