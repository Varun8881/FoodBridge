@echo off
title FoodBridge Platform Stop
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-foodbridge.ps1"
pause
