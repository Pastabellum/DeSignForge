"""Offline GitHub checks and staged-installer tests. Never start the installer."""
import contextlib
from hashlib import sha256
import io
import json
from pathlib import Path, PureWindowsPath
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import urllib.error
from zipfile import ZipFile, ZipInfo

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import Update as u

NEXT = 'v1.0.0-rc.6'


def archive(tag=NEXT, extra=None, tamper=False, missing=False, wrong_version=False, link=False):
    data = io.BytesIO()
    files = {k:b'test' for k in u.REQUIRED}
    files['Update.py'] = ("CURRENT = '"+(u.CURRENT if wrong_version else tag)+"'\n").encode()
    if missing:
        del files['PDF/python.exe']
    if extra:
        files[extra]=b'extra'
    manifest={k:sha256(v).hexdigest() for k,v in files.items()}
    files['Package.json']=json.dumps(manifest).encode()
    if tamper:
        files['Setup.py'] = b'changed'
    with ZipFile(data,'w') as z:
        for name,blob in files.items():
            entry = ZipInfo(u.package_name(tag)+'/'+name)
            if link and name=='Setup.py':
                entry.external_attr = 0o120777 << 16
            z.writestr(entry,blob)
    return data.getvalue()


def release(tag=NEXT, blob=b'zip', sums=None):
    name=u.package_name(tag)+'.zip'
    if sums is None:
        sums=(sha256(blob).hexdigest()+'  '+name+'\n').encode()
    assets=[dict(name=n, state='uploaded',size=len(b),digest='sha256:'+sha256(b).hexdigest(),
                 browser_download_url=u.DOWNLOAD+tag+'/'+n) for n,b in [(name,blob),('SHA256SUMS.txt',sums)]]
    return dict(tag_name=tag,draft=False,published_at='2026-01-01',assets=assets),sums


class Tests(unittest.TestCase):
    def setUp(self):
        self.local = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.dict(u.os.environ, LOCALAPPDATA=str(self.local)))
        self.enterContext(patch.object(u,'CURRENT','v1.0.0-rc.5'))
        self.base = self.local/'DeSignForge'/'Updates'
        self.data = {}
        def fetch(url,limit,destination=None):
            payload=self.data[url]
            self.assertLessEqual(len(payload),limit)
            if destination:
                destination.write(payload)
            return payload,len(payload),'sha256:'+sha256(payload).hexdigest()
        self.fetch=self.enterContext(patch.object(u,'download',side_effect=fetch))

    def stage(self, blob, sums=None, replace=None):
        item, sums=release(blob=blob,sums=sums)
        self.data={u.API+'/tags/'+NEXT:json.dumps(item).encode(),
                   item['assets'][0]['browser_download_url']:replace or blob,
                   item['assets'][1]['browser_download_url']:sums}
        return self.invoke('--prepare',NEXT)

    def invoke(self,*args):
        out=io.StringIO()
        with contextlib.redirect_stdout(out):
            code=u.main(list(args))
        result=out.getvalue().strip()
        self.assertEqual(code,int(result.startswith('ERROR ')))
        self.assertTrue(result.isascii())
        self.assertNotIn('\n',result)
        return result

    def test_version_order_and_eligibility(self):
        tags=['v1.0.0-rc.9','v1.0.0-rc.10','v1.0.0','v1.0.1-rc.1','v1.0.1','v1.10.0','v2.0.0']
        self.assertEqual(sorted(reversed(tags),key=u.version),tags)
        rows=[release(t)[0] for t in ['v1.0.0-rc.10','v1.0.0-rc.9','v0.8.1',u.CURRENT]]
        bad=release('v3.0.0')[0]
        rows.extend([dict(bad,draft=True),dict(bad,assets=bad['assets'][:1]),dict(bad,published_at=None),
                     dict(bad,tag_name='v4.0.0-beta.1'),dict(bad,tag_name='v1.0.1-rc.6/../test')])
        odd=release('v2.0.0')[0]
        odd['assets'][0]['browser_download_url']='https://example.test/archive'
        rows.append(odd)
        big=release('v4.0.0')[0]
        big['assets'][0]['size']=u.MAX_ZIP+1
        rows.append(big)
        unsigned=release('v5.0.0')[0]
        unsigned['assets'][1].pop('digest')
        rows.append(unsigned)
        url=u.API+'?per_page=30'
        self.data[url]=json.dumps(rows).encode()
        self.assertEqual(self.invoke('--check'),'AVAILABLE v1.0.0-rc.10')
        self.data[url]=json.dumps(rows[2:]).encode()
        self.assertEqual(self.invoke('--check'),'CURRENT')
        self.assertFalse(self.base.exists())

    def test_prepare(self):
        result=self.stage(archive())
        self.assertRegex(result,r'^READY dsf-[0-9a-f]{32} DeSignForge-1\.0-RC6$')
        _,job,folder=result.split()
        self.assertEqual((self.base/job/folder/'Setup.py').read_bytes(),b'test')
        self.assertFalse((self.base/job/'download.zip').exists())
        self.assertNotEqual(self.stage(archive()),result)

    def job(self):
        _,name,folder = self.stage(archive()).split()
        return self.base/name, self.base/name/folder

    def later(self):
        self.data[u.API+'?per_page=30']=json.dumps([release()[0]]).encode()
        with patch.object(u.time,'time',return_value=u.time.time()+3*86400):
            self.assertEqual(self.invoke('--check'),'AVAILABLE '+NEXT)

    def test_cleanup_age_limit_and_errors(self):
        jobs=[self.job()[0] for _ in range(2)]
        self.data[u.API+'?per_page=30']=b'[]'
        self.assertEqual(self.invoke('--check'),'CURRENT')
        self.assertTrue(all(p.exists() for p in jobs))
        with patch.object(u,'updates_dir',side_effect=PermissionError):
            self.later()
        self.assertTrue(all(p.exists() for p in jobs))
        self.later()
        self.assertEqual(sum(p.exists() for p in jobs),1)
        self.later()
        self.assertFalse(any(p.exists() for p in jobs))

    def test_cleanup_preserves_unowned_or_modified_files(self):
        work,root=self.job()
        (work/u.MARKER).unlink()
        other,_=self.job()
        (other/u.MARKER).write_text('Not a marker')
        changed,tree=self.job()
        (tree/'Setup.py').write_bytes(b'user')
        extra,tree=self.job()
        (tree/'my-order.ai').write_bytes(b'user')
        renamed,_=self.job()
        renamed=renamed.rename(self.base/'dsf-my-files')
        backup,_=self.job()
        (self.base.parent/'Backups').mkdir()
        backup=backup.rename(self.base.parent/'Backups'/backup.name)
        self.later()
        for p in [work,other,changed,extra,renamed,backup]:
            self.assertTrue((p/root.name/'Setup.py').exists())
        self.assertEqual((tree/'my-order.ai').read_bytes(),b'user')

    def test_cleanup_skips_links(self):
        job,tree=self.job()
        outside=(tree/'PDF').rename(self.local/'outside')
        try:
            (tree/'PDF').symlink_to(outside,target_is_directory=True)
        except OSError as exc:
            self.skipTest('Cannot create a symlink: '+str(exc))
        self.later()
        self.assertTrue((job/u.MARKER).exists())
        self.assertEqual((outside/'python.exe').read_bytes(),b'test')
        (tree/'PDF').unlink()
        outside.rename(tree/'PDF')
        elsewhere=job.rename(self.local/job.name)
        job.symlink_to(elsewhere,target_is_directory=True)
        self.later()
        self.assertTrue((elsewhere/u.MARKER).exists())

    def test_cleanup_skips_windows_reparse_points(self):
        job,tree=self.job()
        lstat=Path.lstat
        for junction in (self.base,job,tree/'PDF'):
            def reparse(path):
                info=lstat(path)
                if path==junction:
                    return SimpleNamespace(st_mode=info.st_mode,st_file_attributes=u.stat.FILE_ATTRIBUTE_REPARSE_POINT)
                return info
            with self.subTest(junction=junction), patch.object(Path,'lstat',reparse):
                self.later()
                self.assertTrue((tree/'PDF/python.exe').exists())

    def test_cleanup_cancelled_download(self):
        class Cancelled(BaseException):
            pass
        original=self.fetch.side_effect
        def interrupt(url,limit,destination=None):
            if destination:
                destination.write(b'PK\x03\x04')
                raise Cancelled()
            return original(url,limit)
        self.fetch.side_effect=interrupt
        with self.assertRaises(Cancelled):
            self.stage(archive())
        work,=self.base.iterdir()
        self.assertTrue((work/'download.zip').exists())
        original_download=(work/'download.zip').rename(self.local/'old-download')
        (work/'download.zip').write_bytes(b'PK\x03\x04customer')
        self.later()
        self.assertTrue(work.exists())
        original_download.replace(work/'download.zip')
        self.later()
        self.assertFalse(work.exists())

    def test_windows_lengths(self):
        job='dsf-'+'0'*32
        longest='PDF/pypdfium2-5.15.2.dist-info/licenses/BUILD_LICENSES/cibw_musl/libgcc_and_libstdc++.txt'
        suffix=PureWindowsPath('DeSignForge/Updates')/job/u.package_name(NEXT)/longest
        u.check_windows_path(PureWindowsPath('C:/'+89*'a')/suffix)
        with self.assertRaisesRegex(u.UpdateError,'too long'):
            u.check_windows_path(PureWindowsPath('C:/'+88*'a'+'\U0001f600')/suffix)
        with self.assertRaisesRegex(u.UpdateError,'too long'):
            u.check_windows_path(PureWindowsPath('C:/'+245*'a')/'file')

    def test_unsafe_and_corrupt(self):
        for key in ['../escape','nested/../../escape','C:/test','nul.txt','foo:bar','x\\x','trail.','SETUP.PY']:
            with self.subTest(key=key):
                self.assertTrue(self.stage(archive(extra=key)).startswith('ERROR '))
        for flag in ['link','tamper','missing','wrong_version']:
            with self.subTest(flag=flag):
                self.assertTrue(self.stage(archive(**{flag:True})).startswith('ERROR '))
        with patch.object(u,'MIB',0):
            with self.assertRaisesRegex(u.UpdateError,'limits'):
                u.unpack(io.BytesIO(archive()),self.base/u.package_name(NEXT),NEXT)
        self.assertTrue(self.stage(b'bad zip').startswith('ERROR '))
        self.assertTrue(self.stage(archive(),sums=b'bad digest').startswith('ERROR '))
        blob=archive()
        self.assertTrue(self.stage(blob,replace=b'0'+blob[1:]).startswith('ERROR '))
        self.assertEqual(list(self.base.iterdir()),[])

    def test_downgrade_and_network(self):
        for tag in ['v0.8.1',u.CURRENT,'v3.0.0-beta.2','latest','../foreign']:
            self.assertTrue(self.invoke('--prepare',tag).startswith('ERROR '))
        self.fetch.assert_not_called()
        self.fetch.side_effect=urllib.error.HTTPError('url',429,'limit',{},None)
        self.assertIn('limit',self.invoke('--check'))
        self.fetch.side_effect=urllib.error.URLError('offline private details')
        self.assertNotIn('private',self.invoke('--check'))
        req = u.urllib.request.Request(u.DOWNLOAD+'v1.0.0/foo.zip')
        for dest in ['http://objects.githubusercontent.com/foo','https://github.com.invalid/file']:
            with self.assertRaises(u.UpdateError):
                u.ReleaseRedirect().redirect_request(req,None,302,'Moved',{},dest)


if __name__=='__main__':
    unittest.main()
