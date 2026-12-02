@echo off
setlocal

pushd "%~dp0"
if errorlevel 1 (
    echo Could not open the Settings Shuffle folder.
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo Install Node.js 22.12 or later, then try again.
    goto failed
)

call npm.cmd ci --include=dev --engine-strict
if errorlevel 1 (
    echo Could not install dependencies.
    goto failed
)

call npm.cmd run setup
if errorlevel 1 (
    echo Could not set up Settings Shuffle.
    goto failed
)

call npm.cmd run build
if errorlevel 1 (
    echo Could not build Settings Shuffle.
    goto failed
)

call npm.cmd start
if errorlevel 1 (
    echo Settings Shuffle could not start or exited with an error.
    goto failed
)

popd
exit /b 0

:failed
popd
pause
exit /b 1
