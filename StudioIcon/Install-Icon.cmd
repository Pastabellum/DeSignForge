@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "studio=%LOCALAPPDATA%\DeSignForge\Studio"
if not "%~1"=="" set "studio=%~f1"
if /i "%~nx1"=="DeSignForge.exe" set "studio=%~dp1."
if not exist "%studio%\PDF\python.exe" goto missing
"%studio%\PDF\python.exe" -B "%~dp0UpdateIcon.py" "%studio%"
if errorlevel 1 goto fail
pause
exit /b 0
:missing
echo Studio was not found at "%studio%".
echo Drag the full DeSignForge Studio folder onto Install-Icon.cmd.
:fail
pause
exit /b 1
