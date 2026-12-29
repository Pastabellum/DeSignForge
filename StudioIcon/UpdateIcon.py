"""Studio icon update. Run with the offline Python already shipped with Studio."""
from pathlib import Path
import hashlib, os, shutil, subprocess, sys, tempfile, datetime

HERE = Path(__file__).resolve().parent
DIGEST = 'a7cd235961e37947a0f26a3571d026343371c272609ed6c9ea78fc91a529b4c1'
EXE = 'DeSignForge.exe'
ICO = 'DeSignForge.ico'
TITLE = 'DeSignForge Studio'
LEGACY = '@echo off\nstart "" "%LOCALAPPDATA%\\DeSignForge\\Studio\\DeSignForge.exe"'

def powershell(script, **env):
    path = Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
    result = subprocess.run([str(path),'-NoProfile','-NonInteractive','-Command',
        "$ErrorActionPreference='Stop';"+script],env=dict(os.environ, **env),
        check=True,stdout=subprocess.PIPE)
    return result.stdout

def compile_studio(root, work):
    net = Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319'
    src = root/'Source' if (root/'Source/Library.cs').is_file() else root
    names = ['Library.cs','Transfer.cs','Banner.cs','Split.cs']
    if (src/'Updates.cs').is_file():names.append('Updates.cs')
    resources = {'Split.xaml':src/'Split.xaml','Library.xaml':src/'Library.xaml',
                 'Index.jsx':root/'Index Library.jsx','Transfer.jsx':root/'Apply Preset.jsx'}
    if (src/'Appearance.cs').is_file():
        names.append('Appearance.cs')
        resources['Themes.xaml']=src/'Themes.xaml'
    for name, original in [(x,src/x) for x in names]+list(resources.items()):
        shutil.copyfile(original,work/name)
    args = [str(net/'csc.exe'),'/nologo','/target:winexe','/codepage:65001',
            '/win32icon:'+ICO,'/out:'+EXE,'/r:System.Xaml.dll',
            '/r:System.Windows.Forms.dll','/r:System.Drawing.dll']
    args += ['/r:'+str(net/'WPF'/(n+'.dll')) for n in ['WindowsBase','PresentationCore','PresentationFramework']]
    args += ['/resource:'+n+','+n for n in resources]
    subprocess.run(args+names,cwd=work,check=True)
    powershell("""Add-Type -AssemblyName System.Drawing
    $icon=[System.Drawing.Icon]::ExtractAssociatedIcon($env:DSF_EXE)
    if(!$icon){throw 'No application icon found'}
    $icon.Dispose()
    """,DSF_EXE=str(work/EXE))

def shortcut(path, exe, ico):
    powershell("""$shell=New-Object -ComObject WScript.Shell
    $link=$shell.CreateShortcut($env:DSF_LINK)
    $link.TargetPath=$env:DSF_EXE
    $link.Arguments=''
    $link.WorkingDirectory=Split-Path -Parent $env:DSF_EXE
    $link.IconLocation=$env:DSF_ICON+',0'
    $link.Description='DeSignForge Studio'
    $link.Save()
    if($shell.CreateShortcut($env:DSF_LINK).TargetPath -ne $env:DSF_EXE){throw 'Shortcut verification failed'}
    """,DSF_LINK=str(path),DSF_EXE=str(exe),DSF_ICON=str(ico))

def update(root, programs, desktop):
    if not (root/EXE).is_file():raise RuntimeError('Select an installed Studio folder containing '+EXE)
    if hashlib.sha256((HERE/ICO).read_bytes()).hexdigest()!=DIGEST:raise RuntimeError('Extract the complete icon ZIP again.')
    backup = root.parent/'Backups'/('Icon-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
    with tempfile.TemporaryDirectory(dir=root,prefix='icon-build-') as tmp:
        work=Path(tmp)
        shutil.copyfile(HERE/ICO,work/ICO)
        compile_studio(root,work)
        if not (work/EXE).stat().st_size:raise RuntimeError('Empty build')
        backup.mkdir(parents=True)
        print('Backup:',backup)
        changed=[]
        def remember(path,tag):
            old=None
            if path.exists():
                old=backup/(tag+path.name)
                shutil.copy2(path,old)
            changed.append((path,old))
        try:
            for name in [EXE,ICO]:
                target=root/name
                remember(target,'')
                (work/name).replace(target)
            for tag,folder in [('Start-',programs),('Desktop-',desktop)]:
                folder.mkdir(parents=True,exist_ok=True)
                link=folder/(TITLE+'.lnk')
                remember(link,tag)
                shortcut(link,root/EXE,root/ICO)
            old=programs/(TITLE+'.cmd')
            if old.is_file() and old.read_bytes().replace(b'\r\n',b'\n').strip()==LEGACY.encode():
                remember(old,'Start-')
                old.unlink()
        except Exception:
            for path,old in reversed(changed):
                try:
                    if old:shutil.copy2(old,path)
                    elif path.exists():path.unlink()
                except OSError:print('Check manually:',path)
            raise
    print('Updated Studio, Start menu and desktop icons. Re-pin Studio if Windows kept the old icon.')

if __name__=='__main__':
    try:
        root=Path(sys.argv[1]).resolve()
        folders=powershell("""if(Get-Process -Name DeSignForge -ErrorAction SilentlyContinue){throw 'Close Studio first.'}
        [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
        [Environment]::GetFolderPath('Programs')
        [Environment]::GetFolderPath('DesktopDirectory')
        """).decode('utf-8-sig').splitlines()
        if len(folders)!=2 or not all(Path(p).is_absolute() for p in folders):raise RuntimeError('Could not locate Windows shortcuts.')
        update(root,*map(Path,folders))
    except Exception as error:
        print('Update stopped:',str(error)[:450])
        sys.exit(1)
