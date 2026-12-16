@echo off
powershell.exe -NoProfile -Command "Unregister-ScheduledTask -TaskName 'VolatileShop-AutoSync' -TaskPath '\' -Confirm"
pause
