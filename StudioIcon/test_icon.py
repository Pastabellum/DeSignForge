import hashlib, struct, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import UpdateIcon as u

class Test(unittest.TestCase):
    def test_sizes(self):
        raw=(u.HERE/u.ICO).read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(),u.DIGEST)
        self.assertEqual(struct.unpack_from('<HHH',raw),(0,1,10))
        sizes=[]
        for i in range(10):
            w,h,_,_,planes,bits,size,offset=struct.unpack_from('<BBBBHHII',raw,6+16*i)
            self.assertEqual(w,h)
            self.assertEqual(bits,32)
            self.assertLessEqual(size+offset,len(raw))
            sizes.append(w or 256)
        self.assertEqual(sorted(sizes),[16,20,24,32,40,48,64,96,128,256])
    def test_install(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/'Studio'
            source=root/'Source'
            source.mkdir(parents=True)
            for n in ['Library.cs','Transfer.cs','Banner.cs','Split.cs','Updates.cs','Appearance.cs','Themes.xaml','Split.xaml','Library.xaml']:(source/n).write_text('test')
            for n in [u.EXE,'Index Library.jsx','Apply Preset.jsx']:(root/n).write_text('original')
            programs=Path(tmp)/'Start'
            programs.mkdir()
            old=programs/(u.TITLE+'.cmd')
            old.write_text(u.LEGACY)
            desktop=Path(tmp)/'Desktop'
            def compile(args,**opts):
                self.assertIn('/win32icon:'+u.ICO,args)
                self.assertIn('Updates.cs',args)
                self.assertIn('Appearance.cs',args)
                self.assertIn('/resource:Themes.xaml,Themes.xaml',args)
                self.assertTrue((opts['cwd']/u.ICO).exists())
                (opts['cwd']/u.EXE).write_text('new')
            with patch.dict(u.os.environ,{'SystemRoot':tmp}),patch.object(u.subprocess,'run',compile),patch.object(u,'powershell'):
                with patch.object(u,'shortcut',side_effect=RuntimeError('test')):
                    self.assertRaises(RuntimeError,u.update,root,programs,desktop)
                self.assertEqual((root/u.EXE).read_text(),'original')
                self.assertFalse((root/u.ICO).exists())
                with patch.object(u,'shortcut',lambda p,e,i:p.write_text(str(i))):
                    u.update(root,programs,desktop)
                self.assertFalse(old.exists())
                self.assertEqual((root/u.EXE).read_text(),'new')
                for folder in [programs,desktop]:
                    self.assertEqual((folder/(u.TITLE+'.lnk')).read_text(),str(root/u.ICO))
if __name__=='__main__': unittest.main()
