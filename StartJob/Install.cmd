@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "bundled="
if /i "%~1"=="--bundled" set "bundled=1"
pushd "%~dp0" || exit /b 1
if not defined LOCALAPPDATA goto failed
set "base=%LOCALAPPDATA%\DeSignForge"
set "dest=%base%\StartJob12"
set "stamp=%RANDOM%-%RANDOM%-%RANDOM%"
set "stage=%base%\StartJob12-stage-%stamp%"
set "backup=StartJob12-backup-%stamp%"
set "previous="
if exist "%stage%" goto failed
if exist "%base%\%backup%" goto failed
if exist "%dest%" if not exist "%dest%\Chrome\job.js" if not exist "%dest%\Job.exe" goto unknown
mkdir "%stage%\Chrome" || goto failed

rem Compile and exercise the helper before moving a working installation.
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /r:System.Web.Extensions.dll /out:"%stage%\Job.exe" Job.cs || goto clean
"%stage%\Job.exe" --test || goto clean
for %%F in (host.json setup.jsx) do (
 copy /y "%%F" "%stage%\%%F" >nul || goto clean
)
rem Release ZIPs and source checkouts contain the same eight Chrome files.
if exist "Chrome\" (
 for %%F in (manifest.json read.js Offline.html offline.js button.js followups.js job.js worker.js) do (
  copy /y "Chrome\%%F" "%stage%\Chrome\%%F" >nul || goto clean
 )
) else (
 for %%F in (manifest.json read.js Offline.html offline.js) do (
  copy /y "..\%%F" "%stage%\Chrome\%%F" >nul || goto clean
 )
 for %%F in (button.js followups.js job.js) do (
  copy /y "..\FollowUps\%%F" "%stage%\Chrome\%%F" >nul || goto clean
 )
 copy /y worker.js "%stage%\Chrome\worker.js" >nul || goto clean
)
if exist "%dest%" (
 ren "%dest%" "%backup%" || goto clean
 set "previous=1"
 echo Previous version saved in "%base%\%backup%"
)
ren "%stage%" "StartJob12" || goto restore
"%SystemRoot%\System32\reg.exe" add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.designforge.startjob" /ve /t REG_SZ /d "%dest%\host.json" /f || goto undo
echo DeSignForge Chrome installed at "%dest%\Chrome"
echo Open chrome://extensions and reload DeSignForge, then refresh your CoreBridge tabs.
echo On a new PC, disable the old ProofPress extension, enable Developer mode and choose Load unpacked.
if defined bundled goto done
<nul set /p "=%dest%\Chrome"|clip
echo The folder path has been copied to the clipboard.
start "" chrome.exe chrome://extensions
pause
:done
popd
exit /b 0

:unknown
echo Unrecognized folder at "%dest%". No files changed.
goto failed
:undo
ren "%dest%" "StartJob12-stage-%stamp%" || goto manual
:restore
if defined previous (
 ren "%base%\%backup%" "StartJob12" || goto manual
 echo Previous files restored.
)
:clean
if exist "%stage%" rmdir /s /q "%stage%"
goto failed
:manual
echo Automatic restore failed. Close Chrome and check "%dest%".
if defined previous echo Previous files are in "%base%\%backup%".
:failed
echo Chrome installation failed. Check the error above.
if not defined bundled pause
popd
exit /b 1
