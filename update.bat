@echo off
setlocal

pushd "%~dp0"
if errorlevel 1 (
    echo Could not open the Settings Shuffle folder.
    pause
    exit /b 1
)

git pull --ff-only
set "pull_status=%errorlevel%"

popd
pause
exit /b %pull_status%
