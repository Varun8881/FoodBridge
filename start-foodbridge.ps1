<#
.SYNOPSIS
    FoodBridge Single-Command Startup Script for Antigravity & Windows
.DESCRIPTION
    Launches the Flask backend and React/Vite frontend concurrently in the background
    without opening external console windows. Verifies service health, outputs the
    single application URL (http://localhost:3000), and monitors both processes.
    Pressing Ctrl+C or running stop-foodbridge.ps1 safely stops both services.
#>

[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

# 1. Determine Project Root Directory
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
if (-not $ProjectRoot) { $ProjectRoot = $PSScriptRoot }
if (-not $ProjectRoot) { $ProjectRoot = (Get-Location).Path }
$ProjectRoot = (Resolve-Path $ProjectRoot).Path

$BackendDir   = Join-Path $ProjectRoot "backend"
$FrontendDir  = Join-Path $ProjectRoot "frontend"
$PythonExe    = Join-Path $BackendDir "venv\Scripts\python.exe"
$RunPy        = Join-Path $BackendDir "run.py"
$PidFile      = Join-Path $ProjectRoot ".foodbridge.pids.json"
$BackendLog   = Join-Path $BackendDir "backend.log"
$BackendErr   = Join-Path $BackendDir "backend.err.log"
$FrontendLog  = Join-Path $FrontendDir "frontend.log"
$FrontendErr  = Join-Path $FrontendDir "frontend.err.log"

# Helper to read recent log snippet for error reporting
function Get-LogSnippet([string]$errFile, [string]$outFile) {
    $lines = @()
    if (Test-Path $errFile) {
        $c = Get-Content $errFile -ErrorAction SilentlyContinue
        if ($c) { $lines += $c }
    }
    if ($lines.Count -eq 0 -and (Test-Path $outFile)) {
        $c = Get-Content $outFile -ErrorAction SilentlyContinue
        if ($c) { $lines += $c }
    }
    return ($lines | Select-Object -Last 15)
}

# 2. Pre-Flight Verification
if (-not (Test-Path $PythonExe)) {
    Write-Host "[ERROR] Python virtual environment interpreter not found at:" -ForegroundColor Red
    Write-Host "        $PythonExe" -ForegroundColor Yellow
    Write-Host "Please ensure backend\venv exists." -ForegroundColor Yellow
    exit 1
}

if (-not (Test-Path $RunPy)) {
    Write-Host "[ERROR] Backend entry point not found at $RunPy" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path (Join-Path $FrontendDir "package.json"))) {
    Write-Host "[ERROR] Frontend package.json not found in $FrontendDir" -ForegroundColor Red
    exit 1
}

# 3. Check for Existing Running Instance (Avoid duplicate processes)
if (Test-Path $PidFile) {
    try {
        $ExistingPids = Get-Content -Path $PidFile -Raw | ConvertFrom-Json
        $BackendAlive = $false
        $FrontendAlive = $false

        if ($ExistingPids.BackendPid) {
            $bp = Get-Process -Id $ExistingPids.BackendPid -ErrorAction SilentlyContinue
            if ($bp -and ($bp.ProcessName -match '^(python|pythonw|py)$')) { $BackendAlive = $true }
        }
        if ($ExistingPids.FrontendPid) {
            $fp = Get-Process -Id $ExistingPids.FrontendPid -ErrorAction SilentlyContinue
            if ($fp -and ($fp.ProcessName -match '^(cmd|node|npm)$')) { $FrontendAlive = $true }
        }

        if ($BackendAlive -or $FrontendAlive) {
            Write-Host "========================================" -ForegroundColor Yellow
            Write-Host "       FOODBRIDGE IS READY              " -ForegroundColor Yellow
            Write-Host "========================================" -ForegroundColor Yellow
            Write-Host ""
            Write-Host "OPEN YOUR APPLICATION:" -ForegroundColor White
            Write-Host ""
            Write-Host "http://localhost:3000" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "Status: Backend RUNNING" -ForegroundColor Green
            Write-Host "Status: Frontend RUNNING" -ForegroundColor Green
            Write-Host ""
            Write-Host "========================================" -ForegroundColor Yellow
            exit 0
        } else {
            # Stale PID file; clean it up
            Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
        }
    } catch {
        Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
    }
}

# Clean old error logs
Remove-Item -Path $BackendErr, $FrontendErr -Force -ErrorAction SilentlyContinue

# Helper function to stop both processes cleanly
function Stop-FoodBridgeInternal {
    Write-Host "`n[STOP] Shutting down FoodBridge services..." -ForegroundColor Yellow
    if ($script:BackendProc -and (-not $script:BackendProc.HasExited)) {
        & taskkill.exe /PID $script:BackendProc.Id /T /F 2>$null | Out-Null
        Write-Host "       Backend process (PID $($script:BackendProc.Id)) terminated." -ForegroundColor Gray
    }
    if ($script:FrontendProc -and (-not $script:FrontendProc.HasExited)) {
        & taskkill.exe /PID $script:FrontendProc.Id /T /F 2>$null | Out-Null
        Write-Host "       Frontend process (PID $($script:FrontendProc.Id)) terminated." -ForegroundColor Gray
    }
    if (Test-Path $PidFile) {
        Remove-Item -Path $PidFile -Force -ErrorAction SilentlyContinue
    }
    Write-Host "[DONE] FoodBridge shutdown complete." -ForegroundColor Green
}

# 4. Launch Backend (Flask via virtualenv python.exe in background with unbuffered I/O)
Write-Host "[1/3] Starting Flask Backend in background..." -ForegroundColor Cyan
$script:BackendProc = Start-Process -FilePath $PythonExe `
                                    -ArgumentList @("-u", "run.py") `
                                    -WorkingDirectory $BackendDir `
                                    -RedirectStandardOutput $BackendLog `
                                    -RedirectStandardError $BackendErr `
                                    -WindowStyle Hidden `
                                    -PassThru

if (-not $script:BackendProc -or $script:BackendProc.HasExited) {
    Write-Host "[ERROR] Failed to start backend process." -ForegroundColor Red
    $snip = Get-LogSnippet -errFile $BackendErr -outFile $BackendLog
    if ($snip) {
        $snip | ForEach-Object { Write-Host "   $_" -ForegroundColor Red }
    }
    exit 1
}

# 5. Launch Frontend (Vite dev server in background on port 3000)
Write-Host "[2/3] Starting Vite Frontend on port 3000 in background..." -ForegroundColor Cyan
$script:FrontendProc = Start-Process -FilePath "cmd.exe" `
                                     -ArgumentList @("/c", "npm run dev") `
                                     -WorkingDirectory $FrontendDir `
                                     -RedirectStandardOutput $FrontendLog `
                                     -RedirectStandardError $FrontendErr `
                                     -WindowStyle Hidden `
                                     -PassThru

if (-not $script:FrontendProc -or $script:FrontendProc.HasExited) {
    Write-Host "[ERROR] Failed to start frontend process." -ForegroundColor Red
    $snip = Get-LogSnippet -errFile $FrontendErr -outFile $FrontendLog
    if ($snip) {
        $snip | ForEach-Object { Write-Host "   $_" -ForegroundColor Red }
    }
    & taskkill.exe /PID $script:BackendProc.Id /T /F 2>$null | Out-Null
    exit 1
}

# 6. Record PIDs and Process Names for Targeted Cleanup
$PidRecord = [PSCustomObject]@{
    BackendPid   = $script:BackendProc.Id
    BackendName  = $script:BackendProc.ProcessName
    FrontendPid  = $script:FrontendProc.Id
    FrontendName = $script:FrontendProc.ProcessName
    StartedAt    = (Get-Date).ToString("o")
}
$PidRecord | ConvertTo-Json | Set-Content -Path $PidFile -Encoding utf8

# 7. Health Verification Check (Poll up to 25 seconds)
Write-Host "[3/3] Verifying services are healthy..." -ForegroundColor Cyan

$BackendHealthy = $false
$FrontendHealthy = $false
$TimeoutSeconds = 25
$StartTime = Get-Date

while (((Get-Date) - $StartTime).TotalSeconds -lt $TimeoutSeconds) {
    if ($script:BackendProc.HasExited) { break }
    if ($script:FrontendProc.HasExited) { break }

    if (-not $BackendHealthy) {
        try {
            $healthRes = Invoke-RestMethod -Uri "http://127.0.0.1:5000/api/health" -Method Get -TimeoutSec 2 -ErrorAction Stop
            if ($healthRes.status -eq "success") {
                $BackendHealthy = $true
            }
        } catch {}
    }

    if (-not $FrontendHealthy) {
        try {
            $frontendRes = Invoke-WebRequest -Uri "http://localhost:3000" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($frontendRes.StatusCode -eq 200) {
                $FrontendHealthy = $true
            }
        } catch {}
    }

    if ($BackendHealthy -and $FrontendHealthy) {
        break
    }
    Start-Sleep -Milliseconds 800
}

# If either service failed to start
if (-not $BackendHealthy -or -not $FrontendHealthy) {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "         STARTUP FAILED                 " -ForegroundColor Red
    Write-Host "========================================" -ForegroundColor Red
    if (-not $BackendHealthy) {
        Write-Host "[ERROR] Backend service on port 5000 failed to respond." -ForegroundColor Red
        $snip = Get-LogSnippet -errFile $BackendErr -outFile $BackendLog
        if ($snip) {
            Write-Host "--- Backend Log Snippet ---" -ForegroundColor Yellow
            $snip | ForEach-Object { Write-Host "   $_" -ForegroundColor Yellow }
        }
    }
    if (-not $FrontendHealthy) {
        Write-Host "[ERROR] Frontend service on port 3000 failed to respond." -ForegroundColor Red
        $snip = Get-LogSnippet -errFile $FrontendErr -outFile $FrontendLog
        if ($snip) {
            Write-Host "--- Frontend Log Snippet ---" -ForegroundColor Yellow
            $snip | ForEach-Object { Write-Host "   $_" -ForegroundColor Yellow }
        }
    }
    Stop-FoodBridgeInternal
    exit 1
}

# 8. Single Application URL Output
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "       FOODBRIDGE IS READY              " -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "OPEN YOUR APPLICATION:"
Write-Host ""
Write-Host "http://localhost:3000"
Write-Host ""
Write-Host "Status: Backend RUNNING" -ForegroundColor Green
Write-Host "Status: Frontend RUNNING" -ForegroundColor Green
Write-Host ""
Write-Host "========================================" -ForegroundColor Green

# 9. Monitoring Loop & Graceful Exit
try {
    while ($true) {
        if ($script:BackendProc.HasExited) {
            Write-Host "`n[ALERT] Backend process exited unexpectedly (ExitCode: $($script:BackendProc.ExitCode))." -ForegroundColor Red
            $snip = Get-LogSnippet -errFile $BackendErr -outFile $BackendLog
            if ($snip) {
                $snip | ForEach-Object { Write-Host "   $_" -ForegroundColor Yellow }
            }
            break
        }
        if ($script:FrontendProc.HasExited) {
            Write-Host "`n[ALERT] Frontend process exited unexpectedly (ExitCode: $($script:FrontendProc.ExitCode))." -ForegroundColor Red
            $snip = Get-LogSnippet -errFile $FrontendErr -outFile $FrontendLog
            if ($snip) {
                $snip | ForEach-Object { Write-Host "   $_" -ForegroundColor Yellow }
            }
            break
        }
        Start-Sleep -Seconds 1
    }
} finally {
    Stop-FoodBridgeInternal
}
