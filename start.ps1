param(
    [string]$Python = 'D:/Python/Python313/python.exe',
    [switch]$Mock,
    [switch]$Install
)
$ErrorActionPreference = 'Stop'
$previousMode = $env:CLASSROOM_MODE
Push-Location $PSScriptRoot
try {
    $venvPython = Join-Path $PSScriptRoot '.venv/Scripts/python.exe'
    if (-not (Test-Path $venvPython)) {
        & $Python -m venv .venv
        if ($LASTEXITCODE -ne 0) { throw 'Virtual environment creation failed.' }
        $Install = $true
    }
    if ($Install) {
        & $venvPython -m pip install -r requirements.txt
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
    }
    if ($Mock) { $env:CLASSROOM_MODE = 'mock' }
    & $venvPython backend/main.py
    if ($LASTEXITCODE -ne 0) { throw 'Server exited with an error.' }
} finally {
    $env:CLASSROOM_MODE = $previousMode
    Pop-Location
}
