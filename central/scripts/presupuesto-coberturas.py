"""Importa sólo agregados mensuales. No publica la plantilla de personal."""
import argparse
import hashlib
import json
from decimal import Decimal as D, ROUND_FLOOR, ROUND_HALF_UP
from pathlib import Path
import openpyxl
from cloud import query

def distribuir(celdas, objetivo):
    # Redondeo por restos mayores, también para meses con recuperaciones.
    suma=sum(celdas.values())
    exactos={k:v*objetivo/suma for k,v in celdas.items()}
    importes={k:int(x.to_integral_value(rounding=ROUND_FLOOR)) for k,x in exactos.items()}
    resto=objetivo-sum(importes.values())
    for k in sorted(importes,key=lambda k:exactos[k]-importes[k],reverse=True)[:resto]:
        importes[k]+=1
    if sum(importes.values())!=objetivo:
        raise ValueError('Error de conciliación')
    return importes

def preparar(path):
    w=openpyxl.load_workbook(path,read_only=True,data_only=True)
    tot=list(w['2027 TOT'].values)
    conceptos=['CONTRATO','NIVELACION','GUARDIA_FESTIVA','TIEMPO_EXTRA']
    autorizado=dict(zip(conceptos,[int(x*100) for x in (tot[1][2],tot[2][2],tot[3][3],tot[7][2])]))
    if list(autorizado.values())!=[5190184800,793428400,5362886700,3498176600]:
        raise ValueError('Revisa los importes autorizados')
    series={}
    for anio,hoja,col in [(2026,'concentrado Ejercido 2026',1),(2027,'Proyeccion 2027',2)]:
        valores=list(w[hoja].values)
        for tipo,(inicio,fin) in zip(conceptos,[(3,43),(48,70),(75,108),(112,150)]):
            celdas={}
            for fila in valores[inicio-1:fin]:
                unidad=fila[0]
                if not unidad.startswith('03') or len(unidad)!=6 or (unidad,0) in celdas:
                    raise ValueError('Unidad inválida o repetida')
                for mes,x in enumerate(fila[col:col+12]):
                    celdas[unidad,mes]=D(str(x or 0))
                if abs(sum(celdas[unidad,m] for m in range(12))-D(str(fila[-1] or 0)))>D('.01'):
                    raise ValueError('Revisa el total anual de '+unidad)
            bruto=int((sum(celdas.values())*100).to_integral_value(rounding=ROUND_HALF_UP))
            objetivo=autorizado[tipo] if anio==2027 else bruto
            if anio==2027 and tipo!='NIVELACION' and objetivo!=bruto:
                raise ValueError('Diferencia en '+tipo)
            for (unidad,mes),valor in distribuir(celdas,objetivo).items():
                series.setdefault(unidad,{}).setdefault(anio,{}).setdefault(tipo,[0]*12)[mes]=valor
            print(anio,tipo,objetivo/100)
    if len(series)!=41:
        raise ValueError('Revisa el número de unidades')
    return dict(series=series,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),autorizado=autorizado)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('archivo',type=Path)
    parser.add_argument('--database')
    args=parser.parse_args()
    raw=json.dumps(preparar(args.archivo),separators=(',',':'))
    if args.database:
        key='cobertura:presupuesto:2027'
        query(args.database,'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING',[key,raw])
        if query(args.database,'SELECT value FROM settings WHERE key=?',[key])[0]['results']!=[{'value':raw}]:
            raise ValueError('Existe otra versión. Se conservó sin cambios.')
        print('Datos verificados')
