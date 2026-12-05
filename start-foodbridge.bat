@echo off
title FoodBridge Platform Launcher
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-foodbridge.ps1"
pause
