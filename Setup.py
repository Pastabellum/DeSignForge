"""Per-user offline Studio installer. Launched by the included Windows runtime."""
from pathlib import Path
import os, shutil, hashlib, json, sys, subprocess, tempfile, datetime
import re
from contextlib import contextmanager,redirect_stdout,redirect_stderr
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parent
PANEL='com.designforge.proof'
VERSION='1.0 RC6'
PANEL_VERSION='0.9.13'
PROOF_VERSION='0.3.2'
CHROME_VERSION='1.4.6'
MARK='DeSignForge Studio managed installation'
def hashfile(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def ensure_closed(names=('Illustrator.exe','DeSignForge.exe','Job.exe')):
    for name in names:
        check=subprocess.run([str(Path(os.environ['SystemRoot'])/'System32/tasklist.exe'),'/NH','/FO','CSV','/FI','IMAGENAME eq '+name],capture_output=True,check=True)
        if name.lower().encode() in check.stdout.lower():
            raise RuntimeError('Save changes and close '+name+' before setup.')
def compile_app(stage):
    net=Path(os.environ['SystemRoot'])/'Microsoft.NET/Framework64/v4.0.30319'
    compiler=net/'csc.exe'
    if not compiler.is_file():raise RuntimeError('Windows .NET Framework 4.8 compiler unavailable. Install only the panel or ask IT.')
    sources=['Library.cs','Transfer.cs','Banner.cs','Split.cs','Updates.cs','Appearance.cs']
    inputs={name:stage/'Source'/name for name in sources+['Library.xaml','Split.xaml','Themes.xaml']}
    inputs.update({'DeSignForge.ico':stage/'DeSignForge.ico','Index.jsx':stage/'Index Library.jsx','Transfer.jsx':stage/'Apply Preset.jsx'})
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
        args=[str(compiler),'/nologo','/target:winexe','/codepage:65001','/out:DeSignForge.exe','/win32icon:DeSignForge.ico','/r:System.Xaml.dll','/r:System.Windows.Forms.dll','/r:System.Drawing.dll']
        args+=['/r:'+str(net/'WPF'/(n+'.dll')) for n in ['WindowsBase','PresentationCore','PresentationFramework']]
        args+=['/resource:'+name+','+name for name in inputs if name not in sources and not name.endswith('.ico')]
        args+=sources
        print('Verified Studio sources, resources and icon. Compiling in',work,flush=True)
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
def add_shortcuts(root,programs):
    # Use the installed icon helper even with the embedded Python's isolated path.
    import importlib.util
    spec=importlib.util.spec_from_file_location('StudioIcon',root/'StudioIcon/UpdateIcon.py')
    helper=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    desktop=Path(helper.powershell("""[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
        [Environment]::GetFolderPath('DesktopDirectory')""").decode('utf-8-sig').strip())
    if not desktop.is_absolute():raise RuntimeError('Cannot locate the desktop.')
    for folder in [programs,desktop]:
        folder.mkdir(parents=True,exist_ok=True)
        link=folder/(helper.TITLE+'.lnk')
        if link.is_file():
            backup=root.parent/'Backups'/('Shortcut-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
            backup.mkdir(parents=True)
            shutil.copy2(link,backup/link.name)
        helper.shortcut(link,root/helper.EXE,root/helper.ICO)
    old=programs/(helper.TITLE+'.cmd')
    if old.is_file() and old.read_bytes().replace(b'\r\n',b'\n').strip()==helper.LEGACY.encode():
        old.unlink()

def install_chrome(root):
    system=Path(os.environ['SystemRoot'])/'System32/cmd.exe'
    subprocess.run([str(system),'/d','/c','Install.cmd','--bundled'],cwd=root/'ProofPress',stdout=sys.stdout,stderr=subprocess.STDOUT,check=True)

def panel_version(folder):
    xml=ET.parse(folder/'CSXS/manifest.xml').getroot()
    return xml.get('ExtensionBundleVersion') if xml.get('ExtensionBundleId')==PANEL else None

def report_versions(appdata,local):
    studio=local/'DeSignForge/Studio'
    panel=appdata/'Adobe/CEP/extensions'/PANEL
    chrome=local/'DeSignForge/StartJob12/Chrome'
    versions=[('Studio',studio,lambda:(studio/'.studio-install').read_text().replace(MARK,'').strip(),VERSION),
              ('Illustrator panel',panel,lambda:panel_version(panel),PANEL_VERSION),
              ('Chrome files',chrome,lambda:json.loads((chrome/'manifest.json').read_text(encoding='utf-8-sig'))['version'],CHROME_VERSION)]
    for name,path,read,expected in versions:
        try:actual=read()
        except (OSError,ValueError,KeyError,ET.ParseError):actual='missing or unmanaged'
        print(name,actual,'at',path,'[current]' if actual==expected else '[expected '+expected+']')
    # A manual script replacement can leave the installer marker looking current.
    manifest=json.loads((ROOT/'Package.json').read_text(encoding='utf-8'))
    for label,folder in [('Studio',studio/'ProofPress/Illustrator'),('Panel',panel)]:
        for file in ['ProofPress.jsx','Wide-2027.png','Tall-2027.png']:
            target=folder/file
            expected=manifest['ProofPress/Illustrator/'+file]
            if not target.is_file() or hashfile(target)!=expected:
                print(label+' proof script or templates differ from ProofPress '+PROOF_VERSION+':',target)
                break
        else:print(label+' proof files match ProofPress '+PROOF_VERSION)
    reader=chrome/'read.js'
    if reader.is_file() and hashfile(reader)!=manifest['ProofPress/Chrome/read.js']:
        print('Chrome proof reader differs from '+CHROME_VERSION+'. Update the extension files.')
    for parent in [panel.parent]+[Path(os.environ[k])/'Common Files/Adobe/CEP/extensions' for k in ['ProgramFiles','ProgramFiles(x86)'] if os.environ.get(k)]:
        for file in parent.glob('*/CSXS/manifest.xml'):
            other=file.parents[1]
            if other==panel:continue
            try:
                if panel_version(other):print('Check for a duplicate Illustrator panel at',other)
            except (OSError,ET.ParseError):pass

def setup(appdata,local,mode,build=compile_app,check=ensure_closed,chrome=install_chrome,shortcuts=add_shortcuts):
    check()
    manifest=json.loads((ROOT/'Package.json').read_text(encoding='utf-8'))
    jobs=[]
    if mode in ('1','3','4'):jobs.append(('app',local/'DeSignForge/Studio',local/'DeSignForge/Backups'))
    if mode in ('1','2','4'):jobs.append(('panel',appdata/'Adobe/CEP/extensions'/PANEL,appdata/'DeSignForge/Panel backups'))
    if not jobs:raise ValueError('Choose 1, 2, 3 or 4.')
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
                shutil.copyfile(ROOT/'Package.json',stage/'Package.json')
                print('Building Studio...',flush=True)
                if json.loads((stage/'ProofPress/Chrome/manifest.json').read_text())['version']!=CHROME_VERSION:
                    raise ValueError('Mixed Chrome package')
                build(stage)
                (stage/'.studio-install').write_text(MARK+' '+VERSION)
            else:
                if panel_version(stage)!=PANEL_VERSION:raise ValueError('Mixed panel package')
                for script in ['ProofPress.jsx','CreateBanner.jsx','Wide-2027.png','Tall-2027.png','index.html','panel.js','host.jsx','META-INF/signatures.xml']:
                    if not (stage/script).is_file():raise ValueError('Incomplete panel: '+script)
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
        if mode=='4':
            chrome(local/'DeSignForge/Studio')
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
    if mode in ('1','3','4'):
        folder=appdata/'Microsoft/Windows/Start Menu/Programs'
        try:
            shortcuts(local/'DeSignForge/Studio',folder)
            print('Launch DeSignForge Studio from Start or the desktop.')
        except Exception as e:
            print('Could not update shortcuts. Launch the installed EXE directly.',e)
        print('Desktop app:',local/'DeSignForge/Studio/DeSignForge.exe')
    if mode in ('1','2','4'):print('In Illustrator choose Window > Extensions > DeSignForge. Look for panel '+PANEL_VERSION+' and ProofPress '+PROOF_VERSION+'.')
    if mode=='4':print('Load or reload Chrome '+CHROME_VERSION+' at chrome://extensions and refresh CoreBridge tabs.')
@contextmanager
def setup_lock(local):
    # The OS releases this one-byte lock even if setup crashes.
    import msvcrt
    folder=local/'DeSignForge'
    folder.mkdir(parents=True,exist_ok=True)
    with (folder/'setup.lock').open('a+b') as handle:
        handle.seek(0)
        try:msvcrt.locking(handle.fileno(),msvcrt.LK_NBLCK,1)
        except OSError:raise RuntimeError('Another setup is already running. Wait for it to finish.')
        try:yield
        finally:
            handle.seek(0)
            msvcrt.locking(handle.fileno(),msvcrt.LK_UNLCK,1)

def wait_for_studio(pid):
    import ctypes
    from ctypes import wintypes
    if not 0 < pid < 2**32:raise ValueError('Invalid Studio process.')
    kernel=ctypes.WinDLL('kernel32',use_last_error=True)
    kernel.OpenProcess.argtypes=[wintypes.DWORD,wintypes.BOOL,wintypes.DWORD]
    kernel.OpenProcess.restype=wintypes.HANDLE
    kernel.WaitForSingleObject.argtypes=[wintypes.HANDLE,wintypes.DWORD]
    kernel.WaitForSingleObject.restype=wintypes.DWORD
    kernel.CloseHandle.argtypes=[wintypes.HANDLE]
    process=kernel.OpenProcess(0x00100000,False,pid) # SYNCHRONIZE only
    if not process:
        if ctypes.get_last_error()==87:return # Already exited
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        if kernel.WaitForSingleObject(process,30000)!=0:
            raise RuntimeError('Studio did not close in time. No files were replaced.')
    finally:kernel.CloseHandle(process)

def studio_version(label):
    match=re.fullmatch(r'(\d+)\.(\d+)(?:\.(\d+))?(?: RC(\d+))?',label)
    if not match:raise ValueError('Cannot identify the installed Studio version.')
    major,minor,patch,rc=match.groups()
    return int(major),int(minor),int(patch or 0),rc is None,int(rc or 0)

def restart_studio(studio,updated):
    args=[str(studio/'DeSignForge.exe')]
    if updated:args.append('--updated')
    subprocess.Popen(args,cwd=studio)

def update_all(appdata,local,pid):
    studio=local/'DeSignForge/Studio'
    marker=studio/'.studio-install'
    with setup_lock(local):
        wait_for_studio(pid)
        check_target(studio,'app')
        previous=marker.read_text()
        if not previous.startswith(MARK+' ') or not (studio/'DeSignForge.exe').is_file():
            raise RuntimeError('The installed Studio copy is missing or unmanaged.')
        if studio_version(previous[len(MARK)+1:].strip())>=studio_version(VERSION):
            raise RuntimeError('A matching or newer version of Studio is already installed.')
        try:
            setup(appdata,local,'4')
        except Exception:
            # Reopen only the original managed app, and only after restoration.
            try:
                if marker.read_text()==previous and (studio/'DeSignForge.exe').is_file():
                    ensure_closed(['DeSignForge.exe'])
                    restart_studio(studio,False)
            except Exception as err:print('Could not reopen Studio:',err)
            raise
        try:restart_studio(studio,True)
        except OSError as err:
            raise RuntimeError('The update installed. Reopen DeSignForge Studio from Start.') from err

def update_entry(appdata,local,pid):
    import ctypes, traceback
    log=local/'DeSignForge/Logs'/('Update-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S-%f')+'.log')
    try:
        log.parent.mkdir(exist_ok=True,parents=True)
        with log.open('x',encoding='utf-8',buffering=1) as output,redirect_stdout(output),redirect_stderr(output):
            print('Updating to Studio',VERSION)
            try:update_all(appdata,local,int(pid))
            except Exception:
                traceback.print_exc()
                raise
            print('Studio restarted.')
        return 0
    except Exception as err:
        ctypes.windll.user32.MessageBoxW(None,str(err)+'\n\nSee '+str(log),'DeSignForge update',0x10010)
        return 1

if __name__=='__main__':
    try:
        appdata,local=Path(os.environ['APPDATA']),Path(os.environ['LOCALAPPDATA'])
        if len(sys.argv)==3 and sys.argv[1]=='--update-all':sys.exit(update_entry(appdata,local,sys.argv[2]))
        print('DeSignForge Studio '+VERSION+' | created by Allen Dannhaeuser\n')
        report_versions(appdata,local)
        if sys.argv[1:]==['--versions']:sys.exit(0)
        print('\nClose Illustrator and Studio. Existing managed installations will be backed up.\n'
              '4  Complete workstation (Studio + Illustrator panel + Chrome and local Start Job helper)\n'
              '1  Studio + Illustrator panel only\n2  Illustrator panel only\n3  Studio desktop only\nQ  Cancel')
        choice=input('Install or update [4/1/2/3/Q]  ').strip()
        if choice.upper()=='Q':sys.exit(0)
        with setup_lock(local):setup(appdata,local,choice)
        print('\nSetup complete. Personal libraries were left alone.')
        report_versions(appdata,local)
    except Exception as e:
        print('Setup stopped:',e)
        sys.exit(1)
