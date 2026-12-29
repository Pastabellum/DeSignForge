"""Assemble an offline release using only verified RC3 runtime and library files."""
import argparse
from hashlib import sha256
from pathlib import Path
import json
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
BASE = 'DeSignForge-1.0-RC3'
NAME = 'DeSignForge-1.0-RC4'
DONOR = 'e1247dc244ffcdae5807584a67b7bb2890171eaa4f9803c2a3e859efa8cf681e'

def digest(data):
    return sha256(data).hexdigest()

def assemble(base, output, refresh=False):
    if digest(base.read_bytes()) != DONOR:
        raise ValueError('Expected the original DeSignForge-1.0-RC3.zip')
    files = {}
    with ZipFile(base) as src:
        for member in src.namelist():
            name = member.removeprefix(BASE + '/')
            if name.startswith(('Catalog/', 'Starter/', 'PDF/')) and not member.endswith('/'):
                files[name] = src.read(member)
    layout = json.loads((ROOT / 'layout.json').read_text())
    for name, source in layout.items():
        if name != 'Package.json':
            files[name] = (ROOT / source).read_bytes()
    with ZipFile(ROOT / 'DeSignForge.zxp') as panel:
        for name in panel.namelist():
            blob = panel.read(name)
            if name not in ('mimetype','META-INF/signatures.xml') and files['Source/Panel/'+name] != blob:
                raise ValueError('Rebuild the panel first: '+name)
            files['Manual Panel/com.designforge.proof/'+name] = blob
    if digest(files['DeSignForge.zxp']).upper() not in files['Install Panel.ps1'].decode():
        raise ValueError('Panel installer checksum is stale')
    manifest = {name:digest(files[name]) for name in sorted(files)}
    path = ROOT / 'Package.json'
    if refresh:
        path.write_bytes((json.dumps(manifest,indent=1)+'\n').encode())
    if manifest != json.loads(path.read_text(encoding='utf8')):
        raise ValueError('Package.json does not match this release')
    files[path.name] = path.read_bytes()
    output.mkdir(exist_ok=True,parents=True)
    archive = output / (NAME+'.zip')
    with ZipFile(archive,'w') as out:
        for name in sorted(files):
            entry = ZipInfo(NAME+'/'+name,(2026,12,29,0,0,0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            out.writestr(entry,files[name],compress_type=ZIP_DEFLATED,compresslevel=6)
    with ZipFile(archive) as out:
        if out.testzip() or len(out.namelist()) != len(files):
            raise ValueError('ZIP integrity check failed')
    hashes = ROOT/'SHA256SUMS.txt'
    line = digest(archive.read_bytes())+'  '+archive.name
    if refresh:
        prior = [s for s in hashes.read_text().splitlines() if not s.endswith('  '+archive.name)]
        hashes.write_bytes(('\n'.join([line]+prior)+'\n').encode())
    print('Verified',len(manifest),'payload files and Package.json')
    print(line)
    if line not in hashes.read_text().splitlines():
        raise ValueError('Archive differs from published checksum. Check Python and zlib versions.')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--refresh',action='store_true',help='Update tracked release hashes after intentional edits')
    args=p.parse_args()
    assemble(args.base,args.output,args.refresh)
