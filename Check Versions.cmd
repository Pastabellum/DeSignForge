@echo off
setlocal
if not exist "%~dp0PDF\python.exe" (
 echo Extract the full Studio installer before checking versions.
 pause
 exit /b 1
)
"%~dp0PDF\python.exe" -B "%~dp0Setup.py" --versions
pause
