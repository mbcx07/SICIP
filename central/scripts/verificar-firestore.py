"""Google Cloud Shell. Solo lectura. No imprime datos personales ni credenciales."""
import json, re, subprocess, urllib.request, urllib.error
from collections import Counter

PROJECT = 'sicip-bcs'
ROOT = 'projects/' + PROJECT
RULES = 'https://firebaserules.googleapis.com/v1/'
FIRE = 'https://firestore.googleapis.com/v1/' + ROOT
def normalize(text):
    return re.sub(r'\s+', '', re.sub(r'/\*.*?\*/|//[^\n]*', '', text, flags=re.S))
def closed(files):
    expected = """rules_version = '2';
    service cloud.firestore {
      match /databases/{database}/documents {
        match /{document=**} { allow read, write: if false; }
      }
    }"""
    return len(files)==1 and normalize(files[0]['content'])==normalize(expected)

def check(get):
    release = get(RULES+ROOT+'/releases/cloud.firestore')
    name = release['rulesetName']
    if not re.fullmatch(ROOT+r'/rulesets/[\w-]+', name):
        raise ValueError()
    files = get(RULES+name)['source']['files']
    if not closed(files):
        print('CIERRE SIN CONFIRMAR. Revisar la versión publicada en Firestore.')
        return False
    print('Regla de cierre confirmada en Firestore (default).', release.get('updateTime',''))
    return True

def backups(get):
    db = get(FIRE+'/databases/(default)')
    print('Recuperación puntual:', db.get('pointInTimeRecoveryEnablement','sin confirmar'))
    print('Fecha recuperable más antigua:', db.get('earliestVersionTime','sin confirmar'))
    result = get(FIRE+'/locations/'+db['locationId']+'/backups')
    dates = [b['snapshotTime'] for b in result.get('backups',[])
             if b['database']==ROOT+'/databases/(default)' and b.get('state')=='READY']
    print('Respaldo disponible más reciente entre los consultados:', max(dates, default='ninguno confirmado'))
    return True

def audit(get):
    import datetime as dt
    since = (dt.datetime.now(dt.timezone.utc)-dt.timedelta(days=30)).isoformat()
    query = {'resourceNames':[ROOT], 'orderBy':'timestamp desc','pageSize':1000,
             'filter':f'timestamp >= "{since}" AND (protoPayload.serviceName="firestore.googleapis.com" OR protoPayload.serviceName="firebaserules.googleapis.com")'}
    counts = Counter()
    for _ in range(10):
        page = get('https://logging.googleapis.com/v2/entries:list',query)
        for entry in page.get('entries',[]):
            p = entry.get('protoPayload',{})
            counts[(entry.get('logName','').split('/')[-1],p.get('methodName','sin método'))]+=1
        if not page.get('nextPageToken'):
            break
        query['pageToken']=page['nextPageToken']
    else:
        print('Muestra parcial. Quedan páginas pendientes.')
    print('Eventos visibles de los últimos 30 días agrupados por registro y operación:',sum(counts.values()))
    for key,n in counts.most_common():
        print(*key,n)
    print('La ausencia de eventos no descarta accesos. Comprueba la cobertura de Data Access.')
    return True

def main():
    token=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
    def get(url,body=None):
        req=urllib.request.Request(url,json.dumps(body).encode() if body else None,
            headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
        with urllib.request.urlopen(req,timeout=45) as r:
            return json.load(r)
    ok=True
    for title,func in [('Reglas',check),('Respaldos',backups),('Auditoría',audit)]:
        try:
            ok=func(get) and ok
        except urllib.error.HTTPError as exc:
            print(title,'sin verificar. HTTP',exc.code)
            ok=False
        except (OSError,ValueError,KeyError,TypeError):
            print(title,'sin verificar. Revisar la conexión y la configuración de Google Cloud.')
            ok=False
    return 0 if ok else 1

if __name__=='__main__':
    raise SystemExit(main())
