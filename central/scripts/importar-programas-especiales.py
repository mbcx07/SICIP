"""Publica el catálogo 2027 de programas especiales como configuración versionada."""
import argparse, json, hashlib
from pathlib import Path
from cloud import query

def main():
    p=argparse.ArgumentParser();p.add_argument('catalogo',type=Path);p.add_argument('--database',required=True);a=p.parse_args()
    raw=a.catalogo.read_text(encoding='utf-8'); data=json.loads(raw)
    assert data.get('anio')==2027 and data.get('programas'), 'Catálogo vacío'
    assert data.get('asignaciones'), 'Faltan asignaciones por unidad'
    for x in data['programas']:
        assert x.get('clave') and isinstance(x.get('categorias_autorizadas'),list)
        assert len(x['mensual_centavos'])==12 and sum(x['mensual_centavos'])==x['presupuesto_centavos']
    data['sha256']=hashlib.sha256(raw.encode()).hexdigest()
    value=json.dumps(data,ensure_ascii=False,separators=(',',':'))
    query(a.database,"INSERT INTO settings(key,value) VALUES('programas_especiales_2027',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",[value])
    print('Catálogo 2027 guardado',len(data['programas']),'programas',data['sha256'])
if __name__=='__main__': main()
