"""Carga aditiva de listados completos de Bolsa BCS. Sin nombres ni cambios al padrón."""
import argparse
import collections
import datetime
import hashlib
import json
import re
import subprocess
from pathlib import Path
from cloud import query

row = re.compile(r'^(\d+)\s+.+?\s+(\d{5,10})\s+\d\d/\d\d/\d{4}\s+\S+\s+\S+\s+(\d+)\s+(\d{1,3}(?:,\d{3})+|\d+)\s+([A-Z])\b')


def parse(pdf):
    text = subprocess.check_output(['pdftotext', '-layout', str(pdf), '-']).decode()
    dates = set(re.findall(r'FECHA DE ACTUALIZACIÓN:.*?\sA\s+(\d\d/\d\d/\d{4})', text))
    if len(dates) != 1 or '03 - BAJA CALIFORNIA SUR' not in text:
        raise ValueError('Revisa la fecha y el OOAD.')
    date = datetime.datetime.strptime(dates.pop(), '%d/%m/%Y').date()
    groups, seen, days = {}, set(), {}
    zone = cat = specialty = ''
    for i, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if m := re.match(r'Zona ([1-4])-', line):
            zone, cat, specialty = m[1], '', ''
        elif m := re.match(r'(\d{6}) -', line):
            cat, specialty = m[1], ''
        elif m := row.match(line):
            pos, mat, tc, laborados, status = m.groups()
            group = groups.setdefault(':'.join(filter(None, (zone, cat, specialty))), [])
            if (not zone or not cat or (cat == '203601') != bool(specialty)
                    or int(pos) != len(group)+1 or mat in seen
                    or tc not in ('2', '8') or status != 'A'):
                raise ValueError(f'Revisa el grupo, la posición o el TC en línea {i}')
            seen.add(mat)
            days[mat] = int(laborados.replace(',', ''))
            group.append([mat, tc.zfill(2)])
        elif m := re.match(r'^(\d\d) [A-Z]', raw):
            specialty = m[1]
        elif re.search(r'\d{5,10}\s+\d\d/\d\d/\d{4}', line):
            raise ValueError(f'Fila sin reconocer en línea {i}')
    if {k[0] for k in groups} != set('1234'):
        raise ValueError('Faltan zonas.')
    q = date.month*2 - int(date.day <= 15)
    return f'bolsa08:{date.year}{q:03}', dict(fecha=date.isoformat(), grupos=groups, diasLaborados=days,
        sha256=hashlib.sha256(pdf.read_bytes()).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('pdf', type=Path)
    parser.add_argument('--database')
    parser.add_argument('--apply', type=int, help='Número esperado de matrículas para publicar')
    args = parser.parse_args()
    key, data = parse(args.pdf)
    counts = collections.Counter(tc for group in data['grupos'].values() for _, tc in group)
    print(key, len(data['grupos']), 'grupos', dict(counts))
    if args.apply is not None:
        if not args.database or args.apply != sum(counts.values()):
            parser.error('Verifica la base y el total.')
        value = json.dumps(data, separators=(',', ':'))
        query(args.database, 'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO NOTHING', [key, value])
        saved = query(args.database, 'SELECT value FROM settings WHERE key=?', [key])[0]['results']
        if len(saved) == 1 and json.loads(saved[0]['value']) == {k:v for k,v in data.items() if k != 'diasLaborados'}:
            # Solo completar el mismo PDF verificado, sin cambiar el orden ni las matrículas.
            query(args.database, "UPDATE settings SET value=? WHERE key=? AND value=?", [value, key, saved[0]['value']])
            saved = query(args.database, 'SELECT value FROM settings WHERE key=?', [key])[0]['results']
        if saved != [{'value': value}]:
            raise ValueError('El corte existente difiere. No se reemplazó.')
        print('Corte verificado')
