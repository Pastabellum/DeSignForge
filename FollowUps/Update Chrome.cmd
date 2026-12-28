@echo off
setlocal
cd /d "%~dp0"
set "target=%LOCALAPPDATA%\DeSignForge\StartJob12\Chrome"
if not exist "%target%\job.js" goto missing
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $p=Join-Path $env:target 'manifest.json'; $m=Get-Content -Raw -LiteralPath $p | ConvertFrom-Json; if (@('1.2.1','1.3.0') -notcontains $m.version) { throw 'Expected Start Job 1.2.1 or 1.3.0.' }; $m.version='1.3.0'; $m.name='DeSignForge | Start Job, ProofPress & Follow-Ups'; $m.description='Design queue reminders, Gmail compose links, job setup and proof data.'; if ($m.permissions -notcontains 'storage') {$m.permissions+=@('storage')}; if ($m.content_scripts[0].js -notcontains 'followups.js') {$m.content_scripts[0].js+=@('followups.js')}; $bak=Join-Path (Split-Path $env:target) ('Backup-'+[guid]::NewGuid()); Copy-Item -LiteralPath $env:target -Destination $bak -Recurse; Copy-Item -LiteralPath '.\followups.js' -Destination $env:target -Force; [IO.File]::WriteAllText($p,($m | ConvertTo-Json -Depth 15),[Text.UTF8Encoding]::new($false)); Write-Host 'Backup:' $bak"
if errorlevel 1 goto failed
echo Reload DeSignForge at chrome://extensions and refresh CoreBridge.
pause
exit /b 0
:missing
echo Start Job not found. Use Install.cmd in the complete plugin package.
:failed
echo Update incomplete.
pause
exit /b 1
