"""Importa exclusivamente las tarifas de nivelación; conserva claves y otras herramientas."""
import argparse,hashlib,json,math
from pathlib import Path
import openpyxl
p=argparse.ArgumentParser();p.add_argument('archivo',type=Path);p.add_argument('destino',type=Path);a=p.parse_args()
w=openpyxl.load_workbook(a.archivo,data_only=True);s=w.active;formulas=openpyxl.load_workbook(a.archivo,data_only=False).active
assert s.cell(2,3).value=='Puesto' and s.cell(2,7).value=='SUELDO NUEVO' and s.cell(2,30).value=='SMI','Encabezados inesperados'
d=json.loads(a.destino.read_text());old=d['nivelacion'];ids={r['puesto']:r['fila'] for r in old['filas']};nextid=max(ids.values())+1;rows=[]
for r in range(3,s.max_row+1):
 cat=s.cell(r,4).value
 if not isinstance(cat,str):continue
 puesto=str(s.cell(r,3).value);vals={}
 for k,c in {'sueldo':7,'011':8,'013':9,'014':10,'015':11,'054':16,'057':17,'058':18,'smi':30}.items():
  v=s.cell(r,c).value
  if v is None:
   formula=formulas.cell(r,c).value
   assert formula is None,f'Fórmula sin valor calculado: {r}/{c}'
   v=0
  assert isinstance(v,(int,float)) and math.isfinite(v) and v>=0,(r,k)
  vals[k]=float(v)
 if puesto not in ids:ids[puesto]=nextid;nextid+=1
 rows.append({'categoria':cat.strip(),'puesto':puesto,'fila':ids[puesto],'fila_origen':r,'valores':vals})
assert rows and len(set(r['puesto'] for r in rows))==len(rows)
d['nivelacion']={**old,'archivo':a.archivo.name,'sha256':hashlib.sha256(a.archivo.read_bytes()).hexdigest(),'hoja':s.title,'version':'2026-2027-confirmado-20261202','filas':rows};d['version']='2026-2027-v2';a.destino.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n');print('Tabulador verificado:',len(rows),'categorías. Otras herramientas e identidades conservadas.')
