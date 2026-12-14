"""Importa CTROL ASIST por corte, sin modificar las jornadas confirmadas."""
import argparse,json
import openpyxl
from cloud import query
def leer(hoja):
    filas=iter(hoja.values)
    cols=[str(x).strip().lower() for x in next(filas)]
    idx=[cols.index(x) for x in 'matricula plaza lunes martes miercoles jueves viernes sabado domingo'.split()]
    rows={}
    for fila in filas:
        m,p,*dias=[str(fila[i] if fila[i] is not None else '').strip() for i in idx]
        if not m and not p:continue
        ciclo=''.join('1' if x else '0' for x in dias)
        if not m.isdigit() or not p.isdigit() or '1' not in ciclo:raise ValueError('Fila incompleta en '+hoja.title)
        if rows.setdefault((m,p),ciclo)!=ciclo:raise ValueError('Horarios incompatibles en '+hoja.title)
    return rows

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('archivo')
    ap.add_argument('quincena')
    ap.add_argument('--preferir',choices=['asist','web'],default='asist')
    ap.add_argument('--aplicar',action='store_true')
    args=ap.parse_args()
    libro=openpyxl.load_workbook(args.archivo,read_only=True,data_only=True)
    a,b=[leer(libro[n]) for n in ['Consulta CTROL ASIST','Consulta CTROL ASIT WEB']]
    conflictos={k for k in a.keys()&b.keys() if a[k]!=b[k]}
    datos=a|b if args.preferir=='web' else b|a
    print('Pares únicos',len(datos),'Diferencias',len(conflictos))
    def q(s,*params):return query('f357c36f-3a7e-4e53-b575-0dd5ccb76796',s,list(params))[0]['results']
    c=q("SELECT id,quincena FROM cortes WHERE id=(SELECT value FROM settings WHERE key='active')")[0]
    if c['quincena']!=args.quincena:raise ValueError('Corte activo distinto')
    plazas=q('SELECT ocupante,plaza FROM plazas WHERE corte=? AND ocupante IS NOT NULL',c['id'])
    matched={(x['ocupante'],x['plaza']) for x in plazas}&datos.keys()
    print('Coincidencias',len(matched),'Sin coincidencia en plazas',len(datos)-len(matched),'Ocupadas sin horario',len(plazas)-len(matched))
    if args.aplicar and matched:
        sql='SELECT matricula,plaza,ciclo FROM descansos_corte WHERE corte=?'
        def actuales():return {(r['matricula'],r['plaza']):r['ciclo'] for r in q(sql,c['id'])}
        prev=actuales()
        if any(datos.get(k)!=v for k,v in prev.items()):raise ValueError('Corte con diferencias previas, revisar antes de sustituir')
        values=[[m,p,datos[m,p]] for m,p in sorted(matched)]
        for i in range(0,len(values),500):
            q("""INSERT OR IGNORE INTO descansos_corte SELECT ?,value->>0,value->>1,value->>2 FROM json_each(?)""",c['id'],json.dumps(values[i:i+500]))
        if actuales()!={k:datos[k] for k in matched}:raise ValueError('Carga incompleta')
        print('Verificado',len(matched))
