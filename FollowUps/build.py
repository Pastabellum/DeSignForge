"""Apply to an extracted 1.2.1 Start Job preview. Keep the RC3 baseline intact."""
from pathlib import Path
import sys, json, shutil
base = Path(sys.argv[1]) / 'Chrome'
path = base / 'manifest.json'
manifest = json.loads(path.read_text(encoding='utf-8'))
if manifest['version'] not in ('1.2.1','1.3.0') or not (base/'job.js').is_file():
    sys.exit('Expected DeSignForge Start Job 1.2.1')
manifest.update(version='1.3.0',name='DeSignForge | Start Job, ProofPress & Follow-Ups',
                description='Design queue reminders, Gmail compose links, job setup and proof data.')
if 'storage' not in manifest['permissions']:
    manifest['permissions'].append('storage')
scripts = manifest['content_scripts'][0]['js']
if 'followups.js' not in scripts:
    scripts.append('followups.js')
shutil.copyfile(Path(__file__).with_name('followups.js'),base/'followups.js')
path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
