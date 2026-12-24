# Draws the lines for roads.html from the road data of the game: python3 linke-spur/roads.py   (needs numpy, shapely, pyproj)
# Run it after adding a road. Until then the page works the line of a new road out by itself, only slower.
# The background (borders, lakes) and the planned roads already in data/roads.json are kept.
import gzip, json, os, re, sys
import numpy as np
from pyproj import Transformer
from shapely import LineString, STRtree, unary_union
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
HOME = '+proj=tmerc +lat_0=47.95 +lon_0=12.3 +ellps=GRS80'
PLACE = {'ee': '+proj=tmerc +lat_0=51.18 +lon_0=3.65 +ellps=GRS80'}


def load(path):
    r = gzip.decompress(open(path, 'rb').read()); n = int.from_bytes(r[:4], 'little'); h = json.loads(r[4:4 + n]); o = 4 + n; out = []
    for k, (ty, c) in h['arrays'].items():
        w = int(ty[1]); a = np.frombuffer(np.frombuffer(r[o:o + c * w], 'u1').reshape(w, -1).T.tobytes(), '<' + ty).astype('i8'); o += c * w
        if k in ('px', 'py'): out.append(np.r_[a[0], a[0] + np.cumsum(np.cumsum(a[1:]))] / 100)
    return np.c_[out[0], out[1]], h


def pack(lonlat): # whole numbers of 0.00001 degrees, each as the step from the one before
    q = np.round(np.asarray(lonlat) * 1e5).astype(int); return np.diff(q, axis=0, prepend=np.zeros((1, 2), int)).ravel().tolist()


if __name__ == '__main__':
    out = os.path.join(D, 'roads.json'); J = json.load(open(out)) if os.path.exists(out) else {}
    src = open(os.path.join(D, '..', 'roads.js')).read() + open(os.path.join(D, '..', 'traunstein.js')).read(); back = {a: b for m in re.findall(r'OTHER = \{(.*?)\}', src) for a, b in re.findall(r"'?([\w/]+)'?: '([\w/]+)'", m)}
    todo = [('a8', 'route.bin')]; seen = {'a8', 'ae'}
    for i in re.findall(r"^  ([\w]+|'[\w/]+'): \{ (?!link)", src, re.M):
        i = i.strip("'")
        if i in seen: continue
        seen |= {i, back.get(i)}; todo.append((i, i + '/route.bin'))
    todo += [('ab/' + i, 'ab/' + i + '/route.bin') for i in sorted(os.listdir(D + '/ab')) if not i.endswith('r')]
    J['lines'] = {}; J['km'] = {}; own = []
    for i, f in todo:
        if not os.path.exists(os.path.join(D, f)): print('no data for', i); continue
        P, h = load(os.path.join(D, f)); ab = i.startswith('ab/') or i == 'a8'; q = h.get('pj'); pj = f'+proj=tmerc +lat_0={q[0]} +lon_0={q[1]} +ellps=GRS80' if q else PLACE.get(i) or HOME; T = Transformer.from_crs(pj, 4326, always_xy=True)
        x, y = T.transform(*P[0]); a, b = h['ll'][0]; assert abs(x - b) + abs(y - a) < .002, (i, 'wrong place', x, y, h['ll'][0])
        l = LineString(P).simplify(40 if ab else 5); c = np.array(l.coords); J['lines'][i.replace('ab/', '')] = pack(np.c_[T.transform(c[:, 0], c[:, 1])]); J['km'][i.replace('ab/', '')] = round(h['L'] / 1000, 1)
        if not ab: own.append(LineString(P))
    J['len'] = {}; J['exits'] = {} # for ride.html: the length and the exits of every autobahn, both directions
    for i, f in [('a8', ''), ('ae', 'ae/')] + [(i, 'ab/' + i + '/') for i in sorted(os.listdir(D + '/ab'))]:
        h = load(os.path.join(D, f + 'route.bin'))[1]; J['len'][i] = h['L']; J['exits'][i] = [[e[0], e[2].split('/')[0].strip()] for e in h['exits'] if e[1] and 3000 < e[0] < h['L'] - 3000]
    for i in re.findall(r"^  '?([\w/]+)'?: \{ (?:name|area|link|from|land|austria|places)", src, re.M): # nav.js needs the length of every country road, the links and the way back too
        f = os.path.join(D, i, 'route.bin')
        if i not in J['len'] and os.path.exists(f): J['len'][i] = load(f)[1]['L']
    # country roads share stretches: count every metre once
    done = None; m = 0
    for l in own:
        m += l.length if done is None else l.difference(done).length; b = l.buffer(8); done = b if done is None else unary_union([done, b])
    J['country'] = round(m / 1000, 1); json.dump(J, open(out, 'w'), separators=(',', ':'), ensure_ascii=False); print(len(J['lines']), 'roads', J['country'], 'km of country roads', os.path.getsize(out), 'bytes')
