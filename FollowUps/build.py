"""Apply to an extracted 1.2.1 Start Job preview. Keep the RC3 baseline intact."""
from pathlib import Path
import sys, json, shutil
base = Path(sys.argv[1]) / 'Chrome'
path = base / 'manifest.json'
manifest = json.loads(path.read_text(encoding='utf-8'))
if manifest['version'] not in ('1.2.1','1.3.0','1.3.1','1.3.2') or not (base/'job.js').is_file():
    sys.exit('Expected DeSignForge Start Job 1.2.1')
manifest.update(version='1.3.2',name='DeSignForge | Start Job, ProofPress & Follow-Ups',
                description='Design queue reminders, Gmail compose links, job setup and proof data.')
if 'storage' not in manifest['permissions']:
    manifest['permissions'].append('storage')
scripts = manifest['content_scripts'][0]['js']
if 'followups.js' not in scripts:
    scripts.append('followups.js')
if not any('queue-reader.js' in entry['js'] for entry in manifest['content_scripts']):
    manifest['content_scripts'].append(dict(matches=manifest['content_scripts'][0]['matches'],
                                             js=['queue-reader.js'],world='MAIN',run_at='document_idle'))
for name in ['followups.js','queue-reader.js']:
    shutil.copyfile(Path(__file__).with_name(name),base/name)
path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
