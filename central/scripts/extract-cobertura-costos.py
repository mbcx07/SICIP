"""Extract only payroll rates from the approved Tabulador 26-27 workbook."""
import hashlib,json,sys
from pathlib import Path
import openpyxl

src=Path(__file__).resolve().parents[1]/'src'
book=Path(sys.argv[1])
reference=json.loads((src/'herramientas-tabuladores.json').read_text())['nivelacion']
if hashlib.sha256(book.read_bytes()).hexdigest()!=reference['sha256']:
    raise ValueError('El archivo no corresponde al tabulador vigente de Nivelación')
sheet=openpyxl.load_workbook(book,read_only=True,data_only=True)['Hoja1']
rates={}
for r in sheet.iter_rows(min_row=3,values_only=True):
    key=str(r[2])
    if key in rates or not key.isdigit() or not (r[32]>0 and r[34]>=0):
        raise ValueError(f'Revisar puesto {key}')
    rates[key]=dict(categoria=' '.join(r[3].split()),hora=r[32],quincenal=r[34])
if set(rates)!={str(row['puesto']) for row in reference['filas']}:
    raise ValueError('No coinciden las claves de puesto')
(src/'cobertura-costos.json').write_text(json.dumps(rates,ensure_ascii=False,indent=1)+'\n')
