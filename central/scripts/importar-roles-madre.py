"""RELVACAREA 2027 por quincena. Carga aditiva, revisión de contenido y activación explícita."""
import argparse,datetime,hashlib,json,re,subprocess
from pathlib import Path
from cloud import query
root=Path(__file__).resolve().parents[1]
def extraer(pdf,corte):
 roles={r['inicio']:r['numero'] for r in json.loads((root/'src/vacaciones-roles-2027.json').read_text())['roles']}
 text=subprocess.check_output(['pdftotext','-layout',str(pdf),'-']).decode()
 rows=[]
 for page,content in enumerate(text.split('\f'),1):
  if not content.strip():continue
  if 'AÑO 2027' not in content:raise ValueError(f'Calendario inesperado en página {page}')
  for line in content.splitlines():
   if not re.match(r'^\s*\d',line) or re.fullmatch(r'\s*\d+\s+de\s+\d+\s*',line):continue
   m=re.match(r'^\s*(\d+)\s+.*?(\d\d/\d\d/\d{4})\s+(\d\d/\d\d/\d{4})\s+(\d{5}(?:\d{2})?)\s+(\d{7})\b',line)
   if not m:raise ValueError(f'Revisar página {page}')
   mat,a,b,k,q=m.groups()
   a,b=[datetime.datetime.strptime(x,'%d/%m/%Y').date().isoformat() for x in (a,b)]
   if a>b or (a==b)!=(k[3:5]=='07'):raise ValueError(f'Fechas en página {page}')
   rows.append([mat,a,b,k,q,roles[a],page])
 keys={(r[0],r[1],r[2]) for r in rows}
 if len(keys)!=len(rows):raise ValueError('Fechas duplicadas')
 periods=sorted(r for r in rows if r[3][3:5]!='07')
 if any(a[0]==b[0] and a[2]>=b[1] for a,b in zip(periods,periods[1:])):raise ValueError('Periodos superpuestos')
 starts={(r[0],r[1]) for r in periods}
 if any((r[0],r[1]) not in starts for r in rows):raise ValueError('Pago sin periodo')
 if not periods:raise ValueError("Corte sin vacaciones")
 if corte=="2026024" and (len(rows),len(periods),len(set(r[0] for r in rows)))!=(8702,8299,4059):raise ValueError('Conteo distinto del corte 2026024')
 return sorted(rows)
def main():
 p=argparse.ArgumentParser()
 p.add_argument('pdf',type=Path);p.add_argument('--database',required=True)
 p.add_argument('--accion',choices=['revisar','cargar','activar','verificar'],default='revisar')
 p.add_argument('--corte',help='Quincena AAAA0QQ del archivo completo')
 p.add_argument('--anterior',help='Huella del corte vigente que sustituye este archivo')
 p.add_argument('--registros',type=int,help='Total verificado del archivo completo')
 a=p.parse_args()
 nombre=re.search(r'RELVACAREA(20[0-9]{2}0[0-9]{2})',a.pdf.stem,re.I)
 corte=a.corte or (nombre and nombre[1])
 if not corte or not re.fullmatch('20[0-9]{2}0(0[1-9]|1[0-9]|2[0-4])',corte) or (nombre and nombre[1]!=corte):p.error('Verifica la quincena del reporte')
 rows=extraer(a.pdf,corte)
 def db(sql,*params):return query(a.database,sql,params)[0]['results']
 carga=hashlib.sha256(a.pdf.read_bytes()).hexdigest()
 key='roles_madre_2027'
 actual=db('SELECT value FROM settings WHERE key=?',key)
 previo=actual[0]['value'] if actual else None
 if previo and previo!=carga:
  vigente=db('SELECT value FROM settings WHERE key=?','roles_madre_corte_'+previo)
  if corte<(vigente[0]['value'] if vigente else '2026024'):raise ValueError('Corte anterior al vigente')
  print('Huella vigente:',previo)
  if a.accion=='activar' and (a.anterior!=previo or a.registros!=len(rows)):raise ValueError('Confirma la huella vigente y el total del nuevo reporte completo')
 padron={r['matricula'] for r in db("SELECT matricula FROM personas WHERE corte=(SELECT value FROM settings WHERE key='active')")}
 if any(r[0] not in padron for r in rows):raise ValueError('Hay matrículas sin correspondencia')
 print('Padrón verificado',len(rows),flush=True)
 if a.accion=='revisar':return
 if a.accion=='cargar':
  db((root/'migrations/20261217_roles_madre.sql').read_text())
  fields=','.join("json_extract(value,'$["+str(n)+"]')" for n in range(7))
  for i in range(0,len(rows),500):
   db('INSERT OR IGNORE INTO vacaciones_roles_madre SELECT ?,'+fields+' FROM json_each(?)',carga,json.dumps(rows[i:i+500]))
 saved=[]
 for i in range(0,len(rows)+1,1000):
  saved.extend([list(r.values()) for r in db('SELECT matricula,inicio,fin,periodo,pago,rol,pagina FROM vacaciones_roles_madre WHERE carga=? ORDER BY matricula,inicio,fin LIMIT 1000 OFFSET ?',carga,i)])
 if sorted(saved)!=rows:raise ValueError('Diferencias frente al PDF, no activar')
 if previo and previo!=carga:
  print('Periodos retirados del corte vigente:',db('''SELECT count(*) n FROM vacaciones_roles_madre a WHERE carga=? AND NOT EXISTS
    (SELECT 1 FROM vacaciones_roles_madre b WHERE b.carga=? AND b.matricula=a.matricula AND b.inicio=a.inicio AND b.fin=a.fin AND b.periodo=a.periodo)''',previo,carga)[0]['n'])
 if a.accion=='activar':
  db('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)','roles_madre_corte_'+carga,corte)
  if db('SELECT value FROM settings WHERE key=?','roles_madre_corte_'+carga)!=[{'value':corte}]:raise ValueError('Archivo registrado para otra quincena')
  if previo:db('UPDATE settings SET value=? WHERE key=? AND value=?',carga,key,previo)
  else:db('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)',key,carga)
 if a.accion in ('activar','verificar') and db('SELECT value FROM settings WHERE key=?',key)!=[{'value':carga}]:raise ValueError('Existe otra versión o falta activación')
 print('Validación completa:',a.accion)
if __name__=='__main__':main()
