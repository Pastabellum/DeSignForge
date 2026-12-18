@echo off
setlocal
echo Installing the DeSignForge Illustrator panel...
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -File "%~dp0Install Panel.ps1"
if errorlevel 1 (
 echo Panel installation failed. See the message above.
 pause
 exit /b 1
)
echo Panel installation completed.
pause
