"""Apply to an extracted 1.2.1 Start Job preview. Keep the RC3 baseline intact."""
from pathlib import Path
import sys, json, shutil
base = Path(sys.argv[1]) / 'Chrome'
path = base / 'manifest.json'
manifest = json.loads(path.read_text(encoding='utf-8'))
if manifest['version'] not in ('1.2.1','1.3.0','1.3.1','1.3.2','1.4.0','1.4.1','1.4.2','1.4.3') or not (base/'job.js').is_file():
    sys.exit('Expected DeSignForge Start Job 1.2.1')
manifest.update(version='1.4.3',name='DeSignForge | Start Job, ProofPress & Follow-Ups',
                description='Draft order emails in Gmail, start jobs and copy proof data.')
if 'storage' not in manifest['permissions']:
    manifest['permissions'].append('storage')
scripts = manifest['content_scripts'][0]['js']
if 'followups.js' not in scripts:
    scripts.append('followups.js')
manifest['content_scripts']=[e for e in manifest['content_scripts'] if 'queue-reader.js' not in e['js']]
for name in ['button.js','followups.js','job.js']:
    shutil.copyfile(Path(__file__).with_name(name),base/name)
(base/'queue-reader.js').unlink(missing_ok=True)
path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
