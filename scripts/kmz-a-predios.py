# Convierte el KMZ de inmuebles del proyecto en assets/data/predios-proyecto.json.
# Uso: unzip "INMUEBLES ACTAS.kmz" -d /tmp/kmz && python3 scripts/kmz-a-predios.py /tmp/kmz/doc.kml assets/data/predios-proyecto.json
import re, json, sys, collections
src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
pms = re.findall(r'<Placemark.*?</Placemark>', s, re.S)
def get(p, k):
    m = re.search(r'<SimpleData name="%s">(.*?)</SimpleData>' % k, p)
    return m.group(1).strip() if m else ""
UNIDAD = re.compile(r'\s+(AP|GJ|LC|OF|DP|CS|BG|PQ|ED|IN|TO|CON|UN|ET|MZ|PE|SO|CA|CO|LT|PA|BL|DS|TR|PI|SS|SH)\s*\S*.*$')
grupos = collections.OrderedDict()
for p in pms:
    coords = re.findall(r'<coordinates>(.*?)</coordinates>', p, re.S)
    if not coords: continue
    key = ' '.join(c.strip() for c in coords)
    grupos.setdefault(key, []).append(p)
out = []
inconsist = 0
for n, (key, ps) in enumerate(grupos.items(), 1):
    # anillo exterior = primer <coordinates> del polígono
    ring = []
    for t in re.findall(r'<coordinates>(.*?)</coordinates>', ps[0], re.S)[0].split():
        a = t.split(',')
        pt = [round(float(a[0]), 6), round(float(a[1]), 6)]
        if not ring or ring[-1] != pt: ring.append(pt)
    def comun(k):
        c = collections.Counter(get(p, k) for p in ps); return c.most_common(1)[0][0]
    zmi = {(get(p,'ZONA'), get(p,'MANZANA'), get(p,'INMUEBLE')) for p in ps}
    if len(zmi) > 1: inconsist += 1
    dirs = collections.Counter(re.sub(r'\s+', ' ', UNIDAD.sub('', get(p, 'PreDirecc'))).strip() for p in ps)
    out.append({
        "id": n,
        "z": comun('ZONA'), "m": comun('MANZANA'), "i": comun('INMUEBLE'),
        "dir": dirs.most_common(1)[0][0],
        "cuadrilla": comun('proy_cuadrilla'),
        "barrio": comun('proy_barrio'),
        "edificio": comun('ph_NomEdif'),
        "unidades": len(ps),
        "anillo": ring,
    })
json.dump({"fuente": "INMUEBLES ACTAS.kmz", "predios": out}, open(dst, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'predios;', sum(len(o['anillo']) for o in out), 'puntos; zmi inconsistentes:', inconsist)
