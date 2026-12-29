@echo off
setlocal EnableExtensions DisableDelayedExpansion
title DeSignForge Studio - Desktop setup
set "root=%~dp0"
pushd "%root%" || goto badpath
set "root=%CD%\"
echo Studio folder: "%root%"
if exist "%root%DeSignForge.exe" goto launch
if exist "%root%Source\Library.cs" goto normal
if exist "%root%Library.cs" goto flat
:normal
set "src=%root%Source\"
goto check
:flat
set "src=%root%"
echo Found source files next to the launcher.
:check
set "missing="
if not exist "%src%Library.cs" (
 echo Missing: "%src%Library.cs"
 set "missing=1"
)
if not exist "%src%Banner.cs" (
 echo Missing: "%src%Banner.cs"
 set "missing=1"
)
if not exist "%src%Transfer.cs" (
 echo Missing: "%src%Transfer.cs"
 set "missing=1"
)
if not exist "%src%Appearance.cs" (
 echo Missing: "%src%Appearance.cs"
 set "missing=1"
)
if not exist "%src%Themes.xaml" (
 echo Missing: "%src%Themes.xaml"
 set "missing=1"
)
if not exist "%src%Updates.cs" (
 echo Missing: "%src%Updates.cs"
 set "missing=1"
)
if not exist "%src%Split.cs" (
 echo Missing: "%src%Split.cs"
 set "missing=1"
)
if not exist "%src%Library.xaml" (
 echo Missing: "%src%Library.xaml"
 set "missing=1"
)
if not exist "%src%Split.xaml" (
 echo Missing: "%src%Split.xaml"
 set "missing=1"
)
if not exist "%root%Index Library.jsx" (
 echo Missing: "%root%Index Library.jsx"
 set "missing=1"
)
if not exist "%root%Apply Preset.jsx" (
 echo Missing: "%root%Apply Preset.jsx"
 set "missing=1"
)
if not exist "%root%PDF\python.exe" (
 echo Missing: "%root%PDF\python.exe"
 set "missing=1"
)
if not exist "%root%PDF\panels.py" (
 echo Missing: "%root%PDF\panels.py"
 set "missing=1"
)
if not exist "%root%ProofPress\Illustrator\ProofPress.jsx" (
 echo Missing: "%root%ProofPress\Illustrator\ProofPress.jsx"
 set "missing=1"
)
if not exist "%root%ProofPress\Illustrator\Tall-2027.png" (
 echo Missing: "%root%ProofPress\Illustrator\Tall-2027.png"
 set "missing=1"
)
if not exist "%root%ProofPress\Illustrator\Wide-2027.png" (
 echo Missing: "%root%ProofPress\Illustrator\Wide-2027.png"
 set "missing=1"
)
if defined missing goto incomplete
set "f=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319"
if not exist "%f%\csc.exe" goto framework
if not exist "%f%\WPF\PresentationFramework.dll" goto framework
set "log=%root%Studio-build.log"
>"%log%" echo Building DeSignForge from "%src%"
if errorlevel 1 goto permissions
echo Compiling the desktop app...
"%f%\csc.exe" /nologo /target:winexe /win32icon:"%root%DeSignForge.ico" /r:System.Drawing.dll /r:System.Windows.Forms.dll /codepage:65001 /out:"%root%Studio-build.exe" /resource:"%src%Split.xaml",Split.xaml /resource:"%src%Library.xaml",Library.xaml /resource:"%root%Index Library.jsx",Index.jsx /resource:"%root%Apply Preset.jsx",Transfer.jsx /r:System.Xaml.dll /r:"%f%\WPF\WindowsBase.dll" /r:"%f%\WPF\PresentationCore.dll" /r:"%f%\WPF\PresentationFramework.dll" "%src%Library.cs" "%src%Banner.cs" "%src%Transfer.cs" "%src%Split.cs" "%src%Updates.cs" "%src%Appearance.cs" /resource:"%src%Themes.xaml",Themes.xaml >>"%log%" 2>&1
if errorlevel 1 goto compiler
move /y "%root%Studio-build.exe" "%root%DeSignForge.exe" >nul || goto permissions
:launch
start "" "%root%DeSignForge.exe" || goto launcherror
popd
exit /b 0
:incomplete
echo The desktop package is incomplete. Use Extract All on the full pilot ZIP.
echo GitHub's green Code download and Source code ZIP omit the desktop runtime.
echo Keep all subfolders together. You do not need to reinstall the panel.
goto failed
:framework
echo Cannot find the Windows .NET Framework 4.x compiler or WPF in "%f%".
goto failed
:permissions
echo Could not write the build files. Extract to a new writable folder under Documents.
goto failed
:compiler
type "%log%"
echo Build failed. Details saved in "%log%".
goto failed
:launcherror
echo Windows could not start "%root%DeSignForge.exe".
:failed
popd
pause
exit /b 1
:badpath
echo Could not open "%root%". Extract the full ZIP to a local folder.
pause
exit /b 1
