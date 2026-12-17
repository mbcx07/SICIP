"""Carga aditiva de los importes mensuales conciliados con Calendarización anual."""
from pathlib import Path
import json,sys
from cloud import query
root=Path(__file__).resolve().parents[1]/'data'
filas=json.loads((root/'calendario-especiales-2027.json').read_text())
categorias=json.loads((root/'categorias-especiales-2027.json').read_text())
assert len(filas)==len({(r['adscripcion'],r['id']) for r in filas})==77
assert all(len(r['meses'])==12 and min(r['meses'])>=0 for r in filas)
assert [sum(r['meses'][i] for r in filas) for i in range(12)]==[100*x for x in [561550,499397,498122,516147,523920,512492,492769,462929,475014,679209,561634,962650]]
assert {r['id'] for r in filas}-categorias.keys()=={'37B','37C','37D','37F','37PMejorar'}
raw=json.dumps(dict(filas=filas,categorias=categorias),ensure_ascii=False,separators=(',',':'))
key='especiales:calendario:2027'
if len(sys.argv)>1:
 db=sys.argv[1]
 query(db,'INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)',[key,raw])
 assert query(db,'SELECT value FROM settings WHERE key=?',[key])[0]['results']==[dict(value=raw)]
print('Verificado',len(filas),sum(sum(r['meses']) for r in filas)/100)
