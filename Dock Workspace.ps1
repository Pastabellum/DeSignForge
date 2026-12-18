$ErrorActionPreference="Stop"
$settings=Join-Path $env:APPDATA 'Adobe\Adobe Illustrator 30 Settings'
$backup=Join-Path ([Environment]::GetFolderPath('MyDocuments')) ('SignForge\Layout backups\'+[Guid]::NewGuid().ToString('N'))
$changed=0
foreach($locale in Get-ChildItem -LiteralPath $settings -Directory){
 foreach($kind in 'Workspaces','Modified Workspaces'){
 $file=Join-Path $locale.FullName "x64\$kind\DeSignForge"
 if(!(Test-Path -LiteralPath $file)){continue}
 $s=[IO.File]::ReadAllText($file)
 $match=[regex]::Match($s,'/OWLBookMark \[ \d+\s+([a-fA-F0-9\s]+)\]')
 if(!$match.Success){continue}
 $hex=$match.Groups[1].Value -replace '\s',''
 $bytes=New-Object byte[] ($hex.Length/2)
 for($i=0;$i -lt $bytes.Length;$i++){$bytes[$i]=[Convert]::ToByte($hex.Substring($i*2,2),16)}
 $xml=New-Object xml
 $xml.PreserveWhitespace=$true
 $xml.LoadXml([Text.Encoding]::UTF8.GetString($bytes))
 $panel=$xml.SelectSingleNode('//palette[@app-data="CSXSExtension_com.designforge.proof.panel_0"]')
 $hostPanel=$xml.SelectSingleNode('//dock[@anchor="right"]//palette[@app-data="AdobePropertiesPanel"]')
 if(!$hostPanel){$hostPanel=$xml.SelectSingleNode('//dock[@anchor="right"]//palette[@is-closed="false"]')}
 if(!$panel -or !$hostPanel){continue}
 $old=$panel.ParentNode
 $group=$hostPanel.ParentNode
 if($old -ne $group){
 $dock=$old.ParentNode.ParentNode
 if($dock.anchor -ne 'none' -or $dock.SelectNodes('.//palette').Count -ne 1){continue}
 [void]$group.AppendChild($panel)
 [void]$dock.ParentNode.RemoveChild($dock)
 }
 $group.SetAttribute('active-palette',$panel.id)
 $group.SetAttribute('is-closed','false')
 $panel.SetAttribute('is-closed','false')
 $group.ParentNode.SetAttribute('mode','expanded')
 $bytes=[Text.Encoding]::UTF8.GetBytes($xml.OuterXml)
 $chunks=([BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant() -split '(.{64})')|Where-Object {$_}
 $new="/OWLBookMark [ "+$bytes.Length+"\r\n\t\t\t"+($chunks -join "\r\n\t\t\t")+"\r\n\t\t]"
 $new=$new.Replace('\r',[string][char]13).Replace('\n',[string][char]10).Replace('\t',[string][char]9)
 $result=$s.Replace($match.Value,$new)
 [void][IO.Directory]::CreateDirectory($backup)
 [IO.File]::Copy($file,(Join-Path $backup ($locale.Name+' '+$kind+'.bak')))
 [IO.File]::WriteAllText($file,$result,(New-Object Text.UTF8Encoding($false)))
 $changed++
 }}
if(!$changed){throw 'Open Window > Extensions > DeSignForge as a separate floating panel. Save a NEW workspace named DeSignForge with Properties on the right. Quit Illustrator and run this script again.'}
Write-Host "Updated $changed DeSignForge layouts. Choose Window > Workspace > DeSignForge. Backup in $backup"
