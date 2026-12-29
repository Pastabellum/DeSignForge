"""Read public Studio releases and prepare a verified installer. Never launch it here."""
import hashlib
import http.client
import itertools
import json
import os
from pathlib import Path
import re
import shutil
import stat
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zipfile

CURRENT = 'v1.0.0-rc.6'
REPO = 'Pastabellum/DeSignForge'
API = 'https://api.github.com/repos/' + REPO + '/releases'
DOWNLOAD = 'https://github.com/' + REPO + '/releases/download/'
MIB = 1024 * 1024
MAX_ZIP = 128 * MIB
MARKER = '.designforge-staging'
DIGEST = re.compile(r'sha256:[a-f0-9]{64}')
NUMBER = r'(0|[1-9][0-9]{0,8})'
TAG = re.compile(r'v' + r'\.'.join([NUMBER]*3) + r'(?:-rc\.([1-9][0-9]{0,8}))?')
REQUIRED = {'Update.py', 'Setup.py', 'PDF/python.exe', 'Install or Update.cmd',
            'ProofPress/Install.cmd', 'ProofPress/Chrome/manifest.json', 'Source/Library.cs', 'Source/Updates.cs',
            'ProofPress/Illustrator/ProofPress.jsx', 'Manual Panel/com.designforge.proof/ProofPress.jsx'}


class UpdateError(Exception):
    """Only constant, user-facing messages go to the Studio status line."""


def version(tag):
    match = TAG.fullmatch(tag) if isinstance(tag, str) else None
    if not match:
        return None
    major, minor, patch, rc = match.groups()
    # A stable release follows all candidates of its own version.
    return int(major), int(minor), int(patch), rc is None, int(rc or 0)


def package_name(tag):
    major, minor, patch, stable, rc = version(tag)
    name = f'DeSignForge-{major}.{minor}' + (f'.{patch}' if patch else '')
    return name if stable else f'{name}-RC{rc}'


class ReleaseRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        dest = urllib.parse.urlsplit(newurl)
        if (not req.full_url.startswith(DOWNLOAD) or dest.scheme != 'https'
                or dest.netloc not in ('release-assets.githubusercontent.com','objects.githubusercontent.com')):
            raise UpdateError('Unexpected GitHub redirect. Try checking again.')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(url, limit, destination=None):
    # URLs are constructed here from fixed origins and validated version numbers.
    headers = {'User-Agent': 'DeSignForge-Studio/' + CURRENT, 'Cache-Control': 'no-cache'}
    req = urllib.request.Request(url, headers=headers)
    stop = time.monotonic() + (180 if destination else 10)
    with urllib.request.build_opener(ReleaseRedirect()).open(req, timeout=25 if destination else 8) as response:
        if response.status != 200:
            raise UpdateError('Unexpected GitHub response. Try checking again.')
        size, sha, data = 0, hashlib.sha256(), bytearray()
        while True:
            if time.monotonic() > stop:
                raise UpdateError('GitHub download timed out. Try again later.')
            chunk = response.read(128 * 1024)
            if not chunk:
                break
            size += len(chunk)
            if size > limit:
                raise UpdateError('GitHub response exceeds the expected size.')
            sha.update(chunk)
            if destination:
                destination.write(chunk)
            else:
                data.extend(chunk)
        return bytes(data), size, 'sha256:' + sha.hexdigest()


def release_assets(item):
    if not isinstance(item, dict) or item.get('draft') is not False or not item.get('published_at'):
        return None
    tag = item.get('tag_name')
    if not version(tag) or not isinstance(item.get('assets'), list):
        return None
    names = [package_name(tag)+'.zip', 'SHA256SUMS.txt']
    pair = []
    for name, limit in zip(names, (MAX_ZIP, 65536)):
        found = [a for a in item['assets'] if isinstance(a, dict) and a.get('name') == name]
        if len(found) != 1:
            return None
        a = found[0]
        url = DOWNLOAD + tag + '/' + name
        if (a.get('state') != 'uploaded' or a.get('browser_download_url') != url
                or type(a.get('size')) is not int or not 0 < a['size'] <= limit
                or not isinstance(a.get('digest'), str) or not DIGEST.fullmatch(a['digest'])):
            return None
        pair.append((url, a['size'], a['digest']))
    return pair


def check():
    # GitHub's /latest omits RCs. Order by the tag, never upload date.
    items = json.loads(download(API+'?per_page=30', 4*MIB)[0])
    if not isinstance(items, list):
        raise UpdateError('Unexpected GitHub release list.')
    tags = [item['tag_name'] for item in items if release_assets(item)
            and version(item['tag_name']) > version(CURRENT)]
    return max(tags, key=version, default=None)


def fetch_asset(asset, destination=None):
    url, expected, digest = asset
    data, size, actual = download(url, expected, destination)
    if size != expected or actual != digest:
        raise UpdateError('Release size or SHA-256 mismatch. Update cancelled.')
    return data


def safe_path(name):
    # Restrict the release builder's paths before creating any file on Windows.
    for part in name.split('/'):
        if (not re.fullmatch(r'[A-Za-z0-9_.+ -]{1,120}', part) or part.endswith((' ', '.'))
                or re.fullmatch(r'CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9]', part.split('.')[0].strip(), re.I)):
            return False
    return True


def unique_object(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise UpdateError('Duplicate file in package manifest.')
    return obj


def check_windows_path(path):
    # The bundled installer also calls legacy Windows tools. Allow room for
    # the terminator and the directory creation limit, even on long-path PCs.
    if len(str(path).encode('utf-16-le')) > 259*2 or len(str(path.parent).encode('utf-16-le')) > 247*2:
        raise UpdateError('Update path too long. Extract the installer to a shorter folder.')


def package_fingerprint(files):
    return hashlib.sha256(json.dumps(files,sort_keys=True).encode('ascii')).hexdigest()


def unpack(archive, root, tag):
    with zipfile.ZipFile(archive) as z:
        prefix = root.name + '/'
        entries = {}
        members = z.infolist()
        if len(members)>5000 or sum(i.file_size for i in members)>512*MIB:
            raise UpdateError('Release exceeds extraction limits.')
        seen = set()
        for i in members:
            name = i.orig_filename.removeprefix(prefix)
            if (not i.orig_filename.startswith(prefix) or i.filename != i.orig_filename
                    or not safe_path(name) or name.lower() in seen or i.file_size>MAX_ZIP
                    or stat.S_IFMT(i.external_attr >> 16) not in (0,stat.S_IFREG)
                    or i.compress_type not in (zipfile.ZIP_DEFLATED, zipfile.ZIP_STORED) or i.flag_bits & 1):
                raise UpdateError('Unexpected file or path in release.')
            if os.name == 'nt':
                check_windows_path(root/name)
            seen.add(name.lower())
            entries[name] = i
        info = entries.pop('Package.json',None)
        if not info or info.file_size>2*MIB or not REQUIRED.issubset(entries):
            raise UpdateError('The release is missing required installer files.')
        raw = z.read(info)
        manifest = json.loads(raw, object_pairs_hook=unique_object)
        if not isinstance(manifest,dict) or entries.keys() != manifest.keys():
            raise UpdateError('Package file list does not match its manifest.')
        root.mkdir()
        (root/'Package.json').write_bytes(raw)
        for rel, item in entries.items():
            dest = root/rel
            dest.parent.mkdir(parents=True,exist_ok=True)
            sha = hashlib.sha256()
            with z.open(item) as source, dest.open('xb') as file:
                while chunk := source.read(128*1024):
                    sha.update(chunk)
                    file.write(chunk)
            if sha.hexdigest() != manifest[rel]:
                raise UpdateError('An installer file failed verification.')
        # Check metadata without importing or executing any code from the new ZIP.
        match = re.search(r"""^CURRENT\s*=\s*['"]([^'"]+)['"]\s*$""", (root/'Update.py').read_text('utf-8'), re.M)
        if not match or match[1] != tag:
            raise UpdateError('Updater version differs from the release tag.')
        manifest['Package.json'] = hashlib.sha256(raw).hexdigest()
        return package_fingerprint(manifest)


def plain(path, kind):
    info = path.lstat()
    if not kind(info.st_mode) or getattr(info,'st_file_attributes',0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise UpdateError('Unexpected link or file in the updates folder.')
    return info


def updates_dir(create=False):
    local = Path(os.environ['LOCALAPPDATA'])
    if not local.is_absolute():
        raise UpdateError('Cannot find the local app data folder.')
    base = local/'DeSignForge'/'Updates'
    plain(local,stat.S_ISDIR)
    for directory in (base.parent,base):
        if create:
            directory.mkdir(exist_ok=True)
        plain(directory,stat.S_ISDIR)
    return base


def download_id(info):
    return f'download:{info.st_dev}:{info.st_ino}'


def remove_package(target, fingerprint, cutoff, deadline):
    plain(target,stat.S_ISDIR)
    folders, files, size = [target], {}, 0
    for folder in folders:
        contents = list(folder.iterdir())
        if not contents or len(folders)+len(files)+len(contents) > 10000:
            return False
        for path in contents:
            if time.monotonic() > deadline:
                return False
            if stat.S_ISDIR(path.lstat().st_mode):
                plain(path,stat.S_ISDIR)
                folders.append(path)
                continue
            info = plain(path,stat.S_ISREG)
            size += info.st_size
            if size > 512*MIB or info.st_mtime > cutoff:
                return False
            with path.open('rb') as stream:
                files[path.relative_to(target).as_posix()] = hashlib.file_digest(stream,'sha256').hexdigest()
    if fingerprint != package_fingerprint(files):
        return False
    for rel in files:
        (target/rel).unlink()
    for folder in reversed(folders):
        folder.rmdir()
    return True


def clean_job(work, cutoff, deadline):
    if not re.fullmatch(r'dsf-[0-9a-f]{32}',work.name) or plain(work,stat.S_ISDIR).st_mtime > cutoff:
        return False
    marker = work/MARKER
    info = plain(marker,stat.S_ISREG)
    if info.st_size > 256 or info.st_mtime > cutoff:
        return False
    label, name, tag, identity = marker.read_text('ascii').split()
    if label != 'DeSignForge' or name != work.name or not version(tag):
        return False
    # Only remove the original partial download, or an unchanged, complete
    # installer. Preserve unknown files, extra directories and edited copies.
    target = work/('download.zip' if identity.startswith('download:') else package_name(tag))
    if set(work.iterdir()) != {target,marker}:
        return False
    if target.name == 'download.zip':
        info = plain(target,stat.S_ISREG)
        if not info.st_ino or info.st_mtime > cutoff or info.st_size > MAX_ZIP or identity != download_id(info):
            return False
        with target.open('rb') as stream:
            if info.st_size and stream.read(4) != b'PK\x03\x04':
                return False
        target.unlink()
    elif not re.fullmatch('[0-9a-f]{64}',identity) or not remove_package(target,identity,cutoff,deadline):
        return False
    marker.unlink()
    work.rmdir()
    return True


def clean_old_jobs():
    # One job per check. Cleanup is optional, including on a locked or
    # read-only PC, and must never change the outcome of a GitHub check.
    cutoff = time.time()-48*3600
    deadline = time.monotonic()+3
    try:
        for work in itertools.islice(updates_dir().iterdir(),64):
            if time.monotonic() > deadline:
                break
            try:
                if clean_job(work,cutoff,deadline):
                    break
            except (OSError, ValueError, UpdateError):
                continue
    except Exception:
        pass


def prepare(tag):
    if not version(tag) or version(tag)<=version(CURRENT):
        raise UpdateError('Only a newer Studio release can be installed.')
    item = json.loads(download(API+'/tags/'+tag, 2*MIB)[0])
    assets = release_assets(item)
    if not assets or item['tag_name'] != tag:
        raise UpdateError('Release is no longer available. Check again.')
    installer, checksums = assets
    name = package_name(tag)
    lines = fetch_asset(checksums).decode('ascii').splitlines()
    sums = [x.split() for x in lines if x.split() and x.split()[-1] == name+'.zip']
    if sums != [[installer[2].removeprefix('sha256:'),name+'.zip']]:
        raise UpdateError('Release checksums do not agree. Update cancelled.')
    base = updates_dir(create=True)
    work = base/('dsf-'+uuid.uuid4().hex)
    work.mkdir()
    try:
        archive = work/'download.zip'
        marker = work/MARKER
        label = f'DeSignForge {work.name} {tag} '
        with archive.open('xb') as file:
            marker.write_text(label+download_id(plain(archive,stat.S_ISREG)),'ascii')
            fetch_asset(installer, file)
        fingerprint = unpack(archive, work/name, tag)
        archive.unlink()
        marker.write_text(label+fingerprint,'ascii')
        return work.name, name
    except Exception:
        shutil.rmtree(work,ignore_errors=True)
        raise


def main(args):
    try:
        if args == ['--check']:
            tag = check()
            clean_old_jobs()
            print('AVAILABLE '+tag if tag else 'CURRENT')
        elif len(args)==2 and args[0]=='--prepare':
            print('READY',*prepare(args[1]))
        else:
            raise UpdateError('Unknown update request.')
        return 0
    except UpdateError as exc:
        print('ERROR',str(exc))
    except urllib.error.HTTPError as exc:
        print('ERROR GitHub limit reached. Try later.' if exc.code in (403,429) else 'ERROR Release unavailable. Check again later.')
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ConnectionError):
        print('ERROR Cannot reach GitHub. Check your connection and retry.')
    except OSError:
        print('ERROR Cannot stage the update. Check disk space and permissions.')
    except Exception:
        print('ERROR Invalid release data. Update cancelled.')
    return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
