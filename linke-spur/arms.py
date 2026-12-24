# Writes data/ways.json, the lines of all country roads for arms.js: python3 linke-spur/arms.py   (needs numpy, shapely, pyproj)
# Run it after adding or changing a country road.
import json, os, re
import numpy as np
from roads import D, load
import gzip


def cols(path, names):
    r = gzip.decompress(open(path, 'rb').read()); n = int.from_bytes(r[:4], 'little'); h = json.loads(r[4:4 + n]); o = 4 + n; out = {}
    for k, (ty, c) in h['arrays'].items():
        w = int(ty[1]); a = r[o:o + c * w]; o += c * w
        if k in names: out[k] = np.frombuffer(np.frombuffer(a, 'u1').reshape(w, -1).T.tobytes(), '<' + ty).astype('i8')
    return out, h


if __name__ == '__main__':
    src = open(os.path.join(D, '..', 'roads.js')).read() + open(os.path.join(D, '..', 'traunstein.js')).read(); back = {a: b for m in re.findall(r'OTHER = \{(.*?)\}', src) for a, b in re.findall(r"'?([\w/]+)'?: '([\w/]+)'", m)}
    out = {}; seen = {'a8', 'ae', 'ee', 'er'} # the roads in Belgium lie in their own map
    for i in re.findall(r"^  '?([\w/]+)'?: \{ (?:name|area|link|from|land|austria|places)", src, re.M):
        f = os.path.join(D, i, 'route.bin')
        if i in seen or not os.path.exists(f): continue
        c, h = cols(f, ('px', 'py', 'pz', 'wR', 'wL'))
        if not h.get('rural'): continue
        seen |= {i, back.get(i)}; n = len(c['px']); k = np.arange(0, n, 2); e = {}
        for a in ('px', 'py', 'pz'):
            v = np.r_[c[a][0], c[a][0] + np.cumsum(np.cumsum(c[a][1:]))][k]; e[a[1]] = np.r_[v[0], v[1] - v[0], np.diff(v, 2)].tolist()
        w = (np.cumsum(c['wR']) + np.cumsum(c['wL'])) / 200; r = np.round(np.interp(k * 5, np.arange(len(w)) * 20, w), 1); j = np.r_[0, np.flatnonzero(np.diff(r)) + 1]; e['w'] = [[int(a), float(r[a])] for a in j]
        e['bridges'] = [[round(b[0]), round(b[1])] for b in h['bridges']]; e['tunnels'] = [[round(b[0]), round(b[1])] for b in h['tunnels']]; out[i] = e
    p = os.path.join(D, 'ways.json'); json.dump(out, open(p, 'w'), separators=(',', ':')); print(len(out), 'roads', sum(len(e['x']) for e in out.values()), 'points', os.path.getsize(p), 'bytes', len(gzip.compress(open(p, 'rb').read())), 'packed')
