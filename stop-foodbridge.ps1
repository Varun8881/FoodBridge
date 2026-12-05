<#
.SYNOPSIS
    FoodBridge Safe Platform Shutdown Script for Antigravity & Windows
.DESCRIPTION
    Safely terminates ONLY the backend and frontend processes initiated by
    start-foodbridge.ps1 using recorded process IDs. Unrelated Python and
    Node processes are strictly left untouched.
#>

[CmdletBinding()]
param()

$ErrorActionPreference = "Continue"

# 1. Determine Project Root Directory
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
if (-not $ProjectRoot) { $ProjectRoot = $PSScriptRoot }
if (-not $ProjectRoot) { $ProjectRoot = (Get-Location).Path }
$ProjectRoot = (Resolve-Path $ProjectRoot).Path

$PidFile = Join-Path $ProjectRoot ".foodbridge.pids.json"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "     FOODBRIDGE SHUTDOWN                " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

if (-not (Test-Path $PidFile)) {
    Write-Host "[INFO] No active FoodBridge process file found (.foodbridge.pids.json)." -ForegroundColor Yellow
    Write-Host "       FoodBridge is not currently running or was already stopped." -ForegroundColor Gray
    exit 0
}

try {
    $PidRecord = Get-Content -Path $PidFile -Raw | ConvertFrom-Json
} catch {
    Write-Host "[ERROR] Could not parse PID file. Removing corrupted record..." -ForegroundColor Red
    Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
    exit 1
}

$StoppedAny = $false

# 2. Terminate Backend Process Tree Safely
if ($PidRecord.BackendPid) {
    $bPid = [int]$PidRecord.BackendPid
    $bProc = Get-Process -Id $bPid -ErrorAction SilentlyContinue
    if ($bProc) {
        if ($bProc.ProcessName -match '^(python|pythonw|py)$') {
            Write-Host "[STOP] Terminating Backend process (PID: $bPid, Name: $($bProc.ProcessName))..." -ForegroundColor Yellow
            & taskkill.exe /PID $bPid /T /F 2>$null | Out-Null
            Write-Host "       Backend process tree terminated successfully." -ForegroundColor Green
            $StoppedAny = $true
        } else {
            Write-Host "[WARN] Process PID $bPid is now $($bProc.ProcessName), not Python. Skipping to avoid terminating unrelated process." -ForegroundColor Yellow
        }
    } else {
        Write-Host "[INFO] Backend process (PID $bPid) was not running." -ForegroundColor Gray
    }
}

# 3. Terminate Frontend Process Tree Safely
if ($PidRecord.FrontendPid) {
    $fPid = [int]$PidRecord.FrontendPid
    $fProc = Get-Process -Id $fPid -ErrorAction SilentlyContinue
    if ($fProc) {
        if ($fProc.ProcessName -match '^(cmd|node|npm)$') {
            Write-Host "[STOP] Terminating Frontend process (PID: $fPid, Name: $($fProc.ProcessName))..." -ForegroundColor Yellow
            & taskkill.exe /PID $fPid /T /F 2>$null | Out-Null
            Write-Host "       Frontend process tree terminated successfully." -ForegroundColor Green
            $StoppedAny = $true
        } else {
            Write-Host "[WARN] Process PID $fPid is now $($fProc.ProcessName), not cmd/node. Skipping to avoid terminating unrelated process." -ForegroundColor Yellow
        }
    } else {
        Write-Host "[INFO] Frontend process (PID $fPid) was not running." -ForegroundColor Gray
    }
}

# 4. Clean Up PID File
Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
Write-Host "========================================" -ForegroundColor Cyan
if ($StoppedAny) {
    Write-Host "   FoodBridge services have been cleanly stopped.  " -ForegroundColor Green
} else {
    Write-Host "   No active FoodBridge processes required termination." -ForegroundColor Gray
}
Write-Host "========================================" -ForegroundColor Cyan
