"""Per-user offline Studio installer. Launched by the included Windows runtime."""
from pathlib import Path
import os, shutil, hashlib, json, sys, subprocess, tempfile, datetime
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent
PANEL='com.designforge.proof'
VERSION='1.0 RC3'
MARK='DeSignForge Studio managed installation'
def hashfile(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def ensure_closed():
    for name in ['Illustrator.exe','DeSignForge.exe']:
        check=subprocess.run([str(Path(os.environ['SystemRoot'])/'System32/tasklist.exe'),'/NH','/FO','CSV','/FI','IMAGENAME eq '+name],capture_output=True,check=True)
        if name.lower().encode() in check.stdout.lower():
            raise RuntimeError('Save changes and close '+name+' before setup.')
def compile_app(stage):
    net=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319'
    compiler=net/'csc.exe'
    if not compiler.is_file():raise RuntimeError('Windows .NET Framework 4.8 compiler unavailable. Install only the panel or ask IT.')
    sources=['Library.cs','Transfer.cs','Banner.cs','Split.cs']
    inputs={name:stage/'Source'/name for name in sources+['Library.xaml','Split.xaml']}
    inputs.update({'Index.jsx':stage/'Index Library.jsx','Transfer.jsx':stage/'Apply Preset.jsx'})
    missing=[str(p) for p in inputs.values() if not p.is_file() or not p.stat().st_size]
    if missing:raise RuntimeError('Missing build inputs. Extract the complete release.\n'+'\n'.join(missing))
    logdir=Path(os.environ['LOCALAPPDATA'])/'DeSignForge/Logs'
    logdir.mkdir(parents=True,exist_ok=True)
    log=logdir/'Studio-build.log'
    # The Framework compiler can parse forward slashes as option prefixes.
    # Give it plain names only, using the temporary directory as its working directory.
    with tempfile.TemporaryDirectory(prefix='compile-',dir=stage) as tmp:
        work=Path(tmp)
        for name,src in inputs.items():
            shutil.copyfile(src,work/name)
            if hashfile(src)!=hashfile(work/name):raise RuntimeError('Build input copy failed: '+name)
        args=[str(compiler),'/nologo','/target:winexe','/codepage:65001','/out:DeSignForge.exe','/r:System.Xaml.dll','/r:System.Windows.Forms.dll','/r:System.Drawing.dll']
        args+=['/r:'+str(net/'WPF'/(n+'.dll')) for n in ['WindowsBase','PresentationCore','PresentationFramework']]
        args+=['/resource:'+name+','+name for name in inputs if name not in sources]
        args+=sources
        print('Verified all 8 build inputs. Compiling in',work,flush=True)
        result=subprocess.run(args,cwd=work,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        output=result.stdout.decode('utf-8',errors='replace')
        log.write_text('Studio '+VERSION+'\n'+subprocess.list2cmdline(args)+'\n'+output+'\nExit code '+str(result.returncode),encoding='utf-8')
        if output:print(output)
        exe=work/'DeSignForge.exe'
        if result.returncode or not exe.is_file() or not exe.stat().st_size:
            raise RuntimeError('Desktop compilation failed. See '+str(log)+'\nFor the Illustrator panel alone, run setup again and choose 2.')
        exe.replace(stage/'DeSignForge.exe')
def check_target(dest,kind):
    if dest.is_symlink() or getattr(dest,'is_junction',lambda:False)():raise RuntimeError('Unexpected link at '+str(dest))
    if not dest.exists():return
    if kind=='panel':
        if ET.parse(dest/'CSXS/manifest.xml').getroot().get('ExtensionBundleId')==PANEL:return
    elif (dest/'.studio-install').is_file() and (dest/'.studio-install').read_text().startswith(MARK):return
    raise RuntimeError('Unrecognized installation. No replacement at '+str(dest))
def setup(appdata,local,mode,build=compile_app,check=ensure_closed):
    check()
    manifest=json.loads((ROOT/'Package.json').read_text(encoding='utf-8'))
    jobs=[]
    if mode in ('1','3'):jobs.append(('app',local/'DeSignForge/Studio',local/'DeSignForge/Backups'))
    if mode in ('1','2'):jobs.append(('panel',appdata/'Adobe/CEP/extensions'/PANEL,appdata/'DeSignForge/Panel backups'))
    if not jobs:raise ValueError('Choose 1, 2 or 3.')
    stages=[];applied=[]
    stamp=datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    try:
        for kind,dest,back in jobs:
            check_target(dest,kind)
            if dest.resolve()==ROOT:raise RuntimeError('Run setup from a newly extracted ZIP.')
            dest.parent.mkdir(exist_ok=True,parents=True)
            stage=Path(tempfile.mkdtemp(prefix='studio-stage-',dir=back.parent if back.parent.exists() else dest.parent))
            stages.append((stage,dest,back/stamp))
            print('Checking and preparing',kind,flush=True)
            for rel,digest in manifest.items():
                sub=Path(rel)
                if sub.anchor or '..' in sub.parts:raise ValueError('Invalid package path')
                if kind=='panel':
                    if not rel.startswith('Manual Panel/'+PANEL+'/'):continue
                    sub=Path(*sub.parts[2:])
                out=stage/sub
                out.parent.mkdir(exist_ok=True,parents=True)
                shutil.copyfile(ROOT/rel,out)
                if hashfile(out)!=digest:raise RuntimeError('Damaged package. Extract a fresh ZIP. File '+rel)
            if kind=='app':
                print('Building Studio...',flush=True)
                build(stage)
                (stage/'.studio-install').write_text(MARK+' '+VERSION)
            else:
                if not (stage/'ProofPress.jsx').exists():raise ValueError('Incomplete panel')
                check_target(stage,'panel')
        check()
        for stage,dest,backup in stages:
            previous=dest.exists()
            if previous:
                backup.parent.mkdir(exist_ok=True,parents=True)
                dest.rename(backup)
                print('Backup saved in',backup)
            applied.append((dest,backup if previous else None,stage))
            stage.rename(dest)
            print('Installed',dest)
    except Exception:
        for dest,backup,stage in reversed(applied):
            try:
                if dest.exists() and not stage.exists():dest.rename(stage)
                if backup is not None:backup.rename(dest)
            except Exception as e:print('Restore manually from',backup,'because',e)
        raise
    finally:
        for stage,_,_ in stages:
            if stage.exists():shutil.rmtree(stage,ignore_errors=True)
    if mode in ('1','3'):
        folder=appdata/'Microsoft/Windows/Start Menu/Programs'
        try:
            folder.mkdir(parents=True,exist_ok=True)
            shortcut=folder/'DeSignForge Studio.cmd'
            body='@echo off\nstart "" "%LOCALAPPDATA%\\DeSignForge\\Studio\\DeSignForge.exe"\n'
            if not shortcut.exists():shortcut.write_text(body,encoding='ascii')
            if shortcut.read_text(encoding='ascii')==body:print('Launch DeSignForge Studio from Start.')
        except OSError as e:print('Could not add Start menu entry:',e)
        print('Desktop app:',local/'DeSignForge/Studio/DeSignForge.exe')
    if mode in ('1','2'):print('In Illustrator choose Window > Extensions > DeSignForge.')
if __name__=='__main__':
    try:
        print('DeSignForge Studio '+VERSION+' | created by Allen Dannhaeuser\nClose Illustrator and Studio. Existing managed installations will be backed up.\n1  Studio + Illustrator panel\n2  Illustrator panel only\n3  Studio desktop only\nEnter  Q  to cancel.')
        choice=input('Install or update [1/2/3/Q]  ').strip()
        if choice.upper()=='Q':sys.exit(0)
        setup(Path(os.environ['APPDATA']),Path(os.environ['LOCALAPPDATA']),choice)
        print('Setup complete. Chrome and personal libraries were left alone.')
    except Exception as e:
        print('Setup stopped:',e)
        sys.exit(1)
