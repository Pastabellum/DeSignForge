$ErrorActionPreference='Stop'
if(Get-Process Illustrator -ErrorAction SilentlyContinue){throw 'Save your artwork and close Illustrator before installing.'}
$destination=Join-Path $env:APPDATA 'Adobe\CEP\extensions\com.designforge.proof'
$package=Join-Path $PSScriptRoot 'DeSignForge.zxp'
if((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne 'FB59352AEA682733509EDC4618F567A33214C01A191A149DE46738DB7F45196B'){throw 'Unexpected panel package. Re-extract the original ZIP.'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$stage=Join-Path $env:TEMP ('DeSignForge-'+[Guid]::NewGuid().ToString('N'))
[IO.Compression.ZipFile]::ExtractToDirectory($package,$stage)
if(Test-Path -LiteralPath $destination){
 $manifest=Join-Path $destination 'CSXS\manifest.xml'
 if(!(Test-Path $manifest) -or ([xml](Get-Content -LiteralPath $manifest -Raw)).ExtensionManifest.ExtensionBundleId -ne 'com.designforge.proof'){throw 'Unrecognized existing folder. No files changed.'}
 $backup=Join-Path ([Environment]::GetFolderPath('MyDocuments')) ('SignForge\Panel backups\'+[Guid]::NewGuid().ToString('N'))
 New-Item -Type Directory -Path $backup -Force|Out-Null
 Copy-Item -LiteralPath $destination -Destination $backup -Recurse
 Write-Host "Previous panel backed up in $backup"
}
[void][IO.Directory]::CreateDirectory($destination)
Get-ChildItem -LiteralPath $stage -Force | ForEach-Object {Copy-Item -LiteralPath $_.FullName -Destination $destination -Recurse -Force}
Write-Host 'Open Illustrator 2026 and choose Window > Extensions > DeSignForge. See Start here.txt for docking.'

