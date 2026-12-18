@echo off
setlocal
title DeSignForge Studio Setup
if not exist "%~dp0PDF\python.exe" (
 echo Use Extract All on the complete release ZIP before installing.
 pause
 exit /b 1
)
"%~dp0PDF\python.exe" -B "%~dp0Setup.py"
if errorlevel 1 (
 echo Setup did not complete. Check the message above.
 pause
 exit /b 1
)
pause
