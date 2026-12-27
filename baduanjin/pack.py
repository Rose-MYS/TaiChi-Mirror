"""Build just the reusable animation tracks and Mandarin voice for Baduanjin."""
import gzip
import hashlib
import json
from pathlib import Path
import sys
import zipfile

import numpy as np
from rig import animate


def encode(tracks):
    """Player v4 accepts planar second differences on evenly spaced tracks."""
    data = bytearray()
    meta = []
    for joint, channels in tracks.items():
        for prop, values in channels.items():
            assert np.isfinite(values).all()
            if prop == 'rotation' and np.max(np.abs(values - [0, 0, 0, 1])) < 1e-6:
                continue
            if joint.startswith('D'):
                values = values[::3]
            factor = 65536 if prop == 'rotation' else 1000000
            q = np.rint(values * factor).astype('<i4')
            delta = np.diff(q, n=2, axis=0, prepend=np.zeros((2, q.shape[1]), dtype='<i4'))
            assert np.array_equal(np.cumsum(np.cumsum(delta, axis=0), axis=0), q)
            data.extend(delta.T.copy().view('u1').reshape(-1, 4).T.tobytes())
            meta.append([joint, prop, len(q)])
    return meta, gzip.compress(data, compresslevel=6, mtime=0)


def build(directory, dest):
    lesson = json.loads((directory / 'course.json').read_bytes())
    assert lesson['duration'] == 638 and len(lesson['cues']) == 200
    out = {'motion': {}, 'sound': {'continuous': True}}
    with zipfile.ZipFile(dest, 'w') as archive:
        def store(name, data, ext='bin'):
            checksum = hashlib.sha256(data).hexdigest()[:12]
            url = 'silk/' + name + '-' + checksum + '.' + ext
            archive.writestr(zipfile.ZipInfo(url), data)
            return {'url': url}

        out['sound']['guide'] = store('guide', (directory / 'guide.mp3').read_bytes(), 'mp3')
        for role in ('frog', 'jade', 'man'):
            body, t, result, pos, c = animate(lesson, role)
            assert t[-1] == lesson['duration'] and len(t) == 15313
            meta, packed = encode(result)
            record = dict(tracks=meta, duration=int(t[-1]), body=store(role, packed))
            out['motion'][role] = {'class': record}
            if role == 'jade':
                # One camera and footprint timeline for all body shapes.
                steps = []
                for side in ['l', 'r']:
                    raised = c[side+'l'] > .0005
                    landings = np.where(raised[:-1] & ~raised[1:])[0] + 1
                    steps.append([0] + np.round(t[landings], 4).tolist())
                out['prints'] = {'class': steps}
                out['heading'] = {'class': np.round(np.interp(np.arange(6381)/10, t, c['turn']), 3).tolist()}
            for side in 'LR':
                # Planted feet pivot on the toes. Check both foot positions at every sample.
                planted = c[side.lower()+'l'] == 0
                toe = pos['Toe'+side]
                assert np.abs(toe[planted,1]).max() < 1e-5
                assert toe[:,1].min() > -1e-5
                assert np.max(np.linalg.norm(np.diff(pos['Hand'+side],axis=0),axis=1)) < .11
            print(role, len(meta), 'channels,', len(packed), 'bytes', flush=True)
        out['score'] = hashlib.sha256((directory / 'course.json').read_bytes().replace(b'\r\n',b'\n')).hexdigest()
        archive.writestr(zipfile.ZipInfo('silk/manifest.json'),
                         json.dumps(out, separators=(',', ':')).encode(),
                         compress_type=zipfile.ZIP_DEFLATED)
    print(dest.name, dest.stat().st_size, hashlib.sha256(dest.read_bytes()).hexdigest())


if __name__ == '__main__':
    build(*map(Path, sys.argv[1:3]))
