"""Smoke-test the extracted installer in disposable user profiles. No Windows changes."""
from pathlib import Path
from tempfile import TemporaryDirectory
from contextlib import redirect_stdout
from io import StringIO
from unittest.mock import patch
import importlib.util
import json, shutil, sys
import xml.etree.ElementTree as ET

root = Path(sys.argv[1]).resolve()
spec = importlib.util.spec_from_file_location('setup',root/'Setup.py')
setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup)
manifest = json.loads((root/'Package.json').read_text())
assert set(manifest)=={p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p!=root/'Package.json'}
for name,h in manifest.items():
    assert setup.hashfile(root/name)==h,name
for file in ['Split.xaml','Library.xaml','Themes.xaml']:
    ET.parse(root/'Source'/file)
assert setup.VERSION in (root/'Source/Library.xaml').read_text()
assert setup.PROOF_VERSION in (root/'ProofPress/Illustrator/ProofPress.jsx').read_text()
for f in ['ProofPress.jsx','Wide-2027.png','Tall-2027.png','CreateBanner.jsx']:
    name='Create Banner.jsx' if f=='CreateBanner.jsx' else 'ProofPress/Illustrator/'+f
    assert manifest[name]==manifest['Source/Panel/'+f]==manifest['Manual Panel/'+setup.PANEL+'/'+f]
def compile_test(stage):
    def mock_compile(args,cwd,**kwargs):
        assert '/win32icon:DeSignForge.ico' in args and 'Updates.cs' in args
        assert all((cwd/k).is_file() for k in ['Library.cs','Banner.cs','Split.cs','Transfer.cs','Updates.cs','Appearance.cs','Themes.xaml','DeSignForge.ico'])
        assert len([x for x in args if x.startswith('/resource:')])==5
        assert '/resource:Themes.xaml,Themes.xaml' in args and 'Appearance.cs' in args
        (cwd/'DeSignForge.exe').write_bytes(b'test')
        return setup.subprocess.CompletedProcess(args,0,b'OK')
    with patch.object(setup.subprocess,'run',mock_compile),patch.object(Path,'is_file',lambda p:p.name=='csc.exe' or p.exists()):
        setup.compile_app(stage)
def fake_chrome(folder):
    assert (folder/'ProofPress/Install.cmd').is_file()
    shutil.copytree(folder/'ProofPress/Chrome',folder.parent/'StartJob12/Chrome')
def fail(*_):
    raise RuntimeError('simulated failure')
def skip(*_):pass
with TemporaryDirectory() as tmp,patch.dict(setup.os.environ,SystemRoot=tmp,LOCALAPPDATA=tmp),redirect_stdout(StringIO()):
    for mode in ['1','2','3','4']:
        local=Path(tmp)/mode/'Local'
        roaming=local.parent/'Roaming'
        studio=local/'DeSignForge/Studio'
        panel=roaming/'Adobe/CEP/extensions'/setup.PANEL
        setup.setup(roaming,local,mode,compile_test,skip,fake_chrome,skip)
        assert (studio/'DeSignForge.exe').exists()==(mode!='2')
        assert (panel/'ProofPress.jsx').exists()==(mode!='3')
        assert (studio.parent/'StartJob12/Chrome/read.js').exists()==(mode=='4')
    with redirect_stdout(StringIO()) as out:setup.report_versions(roaming,local)
    assert out.getvalue().count('[current]')==3
    assert out.getvalue().count('proof files match ProofPress')==2
    (panel/'ProofPress.jsx').write_bytes(b'old script')
    with redirect_stdout(StringIO()) as mixed:setup.report_versions(roaming,local)
    assert 'Panel proof script or templates differ' in mixed.getvalue()
    def fixture(version,panelver):
        (studio/'.studio-install').write_text(setup.MARK+' '+version)
        (panel/'CSXS/manifest.xml').write_text('<ExtensionManifest ExtensionBundleId="'+setup.PANEL+'" ExtensionBundleVersion="'+panelver+'"/>')
    for old,oldpanel in [('1.0 RC2','0.9.9'),('1.0 RC3','0.9.10'),('1.0 RC4','0.9.11'),('1.0 RC5','0.9.12')]:
        fixture(old,oldpanel)
        for build,chrome in [(fail,skip),(compile_test,fail)]:
            try:setup.setup(roaming,local,'4',build,skip,chrome,skip)
            except RuntimeError as exc:assert 'simulated' in str(exc)
            else:raise AssertionError('did not abort')
            assert (studio/'.studio-install').read_text().endswith(old) and setup.panel_version(panel)==oldpanel
        setup.setup(roaming,local,'4',compile_test,skip,skip,skip)
        assert (studio/'.studio-install').read_text().endswith(setup.VERSION) and setup.panel_version(panel)==setup.PANEL_VERSION
        assert any(p.read_text().endswith(old) for p in (studio.parent/'Backups').glob('*/.studio-install'))
    # Exercise a staged handoff. Mock Windows-specific process and registry operations.
    from contextlib import nullcontext
    from unittest.mock import Mock
    installed_manifest=studio/'Package.json'
    assert installed_manifest.read_bytes()==(root/'Package.json').read_bytes()
    assert (studio/'Update.py').is_file()
    with patch.object(setup,'ROOT',studio),redirect_stdout(StringIO()) as installed_report:
        setup.report_versions(roaming,local)
    assert installed_report.getvalue().count('[current]')==3
    real_setup=setup.setup
    calls=[]
    def simulated_install(appdata,localdir,mode):
        assert mode=='4' and appdata==roaming and localdir==local
        calls.append('install')
        real_setup(appdata,localdir,mode,compile_test,skip,simulation,skip)
    def fake_restart(args,cwd):
        assert cwd==studio and args[0]==str(studio/'DeSignForge.exe')
        calls.append('new' if args[1:]==['--updated'] else 'old')
    variant=studio.parent/'StartJob12/Chrome/manifest.json'
    prefs=local/'Documents/SignForge/settings.txt'
    prefs.parent.mkdir(parents=True)
    prefs.write_text('unchanged')
    with patch.object(setup,'setup_lock',lambda _:nullcontext()),patch.object(setup,'wait_for_studio',lambda pid:calls.append(pid)),\
         patch.object(setup,'setup',simulated_install),patch.object(setup,'ensure_closed',skip),patch.object(setup.subprocess,'Popen',fake_restart):
        fixture('1.0 RC4','0.9.11')
        simulation=fail
        try:setup.update_all(roaming,local,123)
        except RuntimeError as e:assert 'simulated' in str(e)
        else:raise AssertionError('failed installation reopened as current')
        assert calls==[123,'install','old']
        assert (studio/'.studio-install').read_text().endswith('1.0 RC4') and setup.panel_version(panel)=='0.9.11'
        calls.clear()
        simulation=lambda folder:shutil.copytree(folder/'ProofPress/Chrome',variant.parent,dirs_exist_ok=True)
        variant.write_text('{"version":"1.4.4"}')
        setup.update_all(roaming,local,321)
        assert calls==[321,'install','new'] and json.loads(variant.read_text())['version']==setup.CHROME_VERSION
        assert (studio/'.studio-install').read_text().endswith(setup.VERSION) and setup.panel_version(panel)==setup.PANEL_VERSION
        assert prefs.read_text()=='unchanged'
        calls.clear()
        for newer in [setup.VERSION,'1.0 RC99','1.0','1.0.1','2.0 RC1']:
            fixture(newer,setup.PANEL_VERSION)
            try:setup.update_all(roaming,local,555)
            except RuntimeError as e:assert 'newer' in str(e)
            else:raise AssertionError('allowed a downgrade')
            assert calls==[555]
            calls.clear()
        fixture('1.0 RC4','0.9.11')
        with patch.object(setup,'wait_for_studio',fail):
            try:setup.update_all(roaming,local,123)
            except RuntimeError as e:assert 'simulated' in str(e)
            else:raise AssertionError('continued while Studio was open')
            assert not calls
    for active in ['Illustrator.exe','Job.exe','DeSignForge.exe']:
        with patch.object(setup.subprocess,'run',return_value=Mock(stdout=active.encode())):
            try:setup.ensure_closed()
            except RuntimeError as e:assert active in str(e)
            else:raise AssertionError(active+' should block installation')
    checks=[]
    def busy_before_swap():
        if checks:raise RuntimeError('busy')
        checks.append(1)
    try:setup.setup(roaming,local,'4',compile_test,busy_before_swap,skip,skip)
    except RuntimeError as e:assert str(e)=='busy'
    else:raise AssertionError('missed a transfer started during setup')
    assert (studio/'.studio-install').read_text().endswith('1.0 RC4') and setup.panel_version(panel)=='0.9.11'
    (studio/'.studio-install').unlink()
    try:setup.setup(roaming,local,'1',compile_test,skip,skip,skip)
    except RuntimeError as e:assert 'Unrecognized' in str(e)
    else:raise AssertionError('unmanaged path replaced')
print('PASS: full payload, XAML, runtime parity, four install modes, version checks, RC2 through RC5 upgrades, handoff, restart, busy apps, downgrade guard, backups, rollback and unmanaged installs (simulated)')
