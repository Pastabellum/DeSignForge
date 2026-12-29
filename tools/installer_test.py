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
for file in ['Split.xaml','Library.xaml']:
    ET.parse(root/'Source'/file)
assert setup.VERSION in (root/'Source/Library.xaml').read_text()
assert setup.PROOF_VERSION in (root/'ProofPress/Illustrator/ProofPress.jsx').read_text()
for f in ['ProofPress.jsx','Wide-2027.png','Tall-2027.png','CreateBanner.jsx']:
    name='Create Banner.jsx' if f=='CreateBanner.jsx' else 'ProofPress/Illustrator/'+f
    assert manifest[name]==manifest['Source/Panel/'+f]==manifest['Manual Panel/'+setup.PANEL+'/'+f]
def compile_test(stage):
    def mock_compile(args,cwd,**kwargs):
        assert '/win32icon:DeSignForge.ico' in args
        assert all((cwd/k).is_file() for k in ['Library.cs','Banner.cs','Split.cs','Transfer.cs','DeSignForge.ico'])
        assert len([x for x in args if x.startswith('/resource:')])==4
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
    for old,oldpanel in [('1.0 RC2','0.9.9'),('1.0 RC3','0.9.10')]:
        fixture(old,oldpanel)
        for build,chrome in [(fail,skip),(compile_test,fail)]:
            try:setup.setup(roaming,local,'4',build,skip,chrome,skip)
            except RuntimeError as exc:assert 'simulated' in str(exc)
            else:raise AssertionError('did not abort')
            assert (studio/'.studio-install').read_text().endswith(old) and setup.panel_version(panel)==oldpanel
        setup.setup(roaming,local,'4',compile_test,skip,skip,skip)
        assert (studio/'.studio-install').read_text().endswith(setup.VERSION) and setup.panel_version(panel)==setup.PANEL_VERSION
        assert any(p.read_text().endswith(old) for p in (studio.parent/'Backups').glob('*/.studio-install'))
    (studio/'.studio-install').unlink()
    try:setup.setup(roaming,local,'1',compile_test,skip,skip,skip)
    except RuntimeError as e:assert 'Unrecognized' in str(e)
    else:raise AssertionError('unmanaged path replaced')
print('PASS: full payload, XAML, runtime parity, four install modes, version checks, RC2/RC3 upgrades, backups, rollback and unmanaged installs (simulated)')
