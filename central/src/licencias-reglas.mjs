export const [CON,SIN,EXTRA]=['Licencia con goce de sueldo','Licencia sin goce contractual','Licencia sin goce extracontractual']
const familiar='Documento que acredite el parentesco y ',med=familiar+'nota médica',civil='acta de matrimonio civil'
export const motivos=[
 ['muerte','Fallecimiento de familiar directo',familiar+'acta de defunción'],
 ['grave','Accidente grave de familiar directo',med+' y valoración de gravedad del IMSS'],
 ['fuera','Accidente grave de familiar directo fuera de residencia',med+' con lugar del accidente y valoración del IMSS'],
 ['privacion','Privación de libertad de familiar directo',familiar+'constancia de autoridad competente'],
 ['boda','Matrimonio civil del trabajador',civil],
 ['siniestro','Siniestro en el hogar','Constancia oficial del siniestro y comprobante de domicilio'],
 ['traslado','Traslado médico foráneo autorizado','Autorización de Traslado de Enfermos Foráneos, constancia de atención y parentesco si aplica'],
 ['desaparicion','Desaparición de hijo, padre, madre o cónyuge conviviente',familiar+'denuncia o constancia de búsqueda y domicilio común'],
 ['hijo','Enfermedad grave de hijo',med+'. La nota debe ser expedida por una médica o un médico y contener información clínica suficiente para determinar si la enfermedad es grave. Una constancia expedida por personal administrativo no sustituye la nota médica. Se requiere opinión médica del IMSS que acredite la gravedad.'],
 ['hospital','Internamiento de familiar o urgencias por más de seis horas',med+' de internamiento o constancia de urgencias con horas de ingreso y salida'],
 ['cirugia','Intervención quirúrgica de familiar directo',med+' de intervención quirúrgica'],
 ['hc','Cirugía de hermano',med+' de intervención'],
 ['hm','Fallecimiento de hermano',familiar+'acta de defunción'],
 ['ha','Accidente grave de hermano',med+' y valoración de gravedad del IMSS'],
 ['hp','Privación de libertad de hermano',familiar+'constancia oficial'],
 ['cita','Diligencia judicial, ministerial o administrativa del art. 65','Citatorio o denuncia y constancia de comparecencia'],
 ['robo','Robo a casa o automóvil','Denuncia ante el Ministerio Público'],
 ['desastre','Desastre natural o suspensión de transporte','Constancia de autoridad o transportista que acredite el impedimento'],
 ['bh','Matrimonio civil de hijo',familiar+civil],
 ['dom','Cambio de domicilio','Contrato de arrendamiento o recibo de servicios que acredite el cambio'],
 ['hd','Desaparición de hermano',familiar+'denuncia o constancia oficial'],
 ['examen','Examen profesional','Constancia de examen de la institución educativa'],
 ['rechazo','Guardería del Instituto · hijo no recibido',familiar+'constancia de rechazo por enfermedad o causa atribuible al Instituto'],
 ['padre','Desaparición delictiva de padre o madre',familiar+'Declaración Especial de Ausencia'],
 ['adaptacion','Adaptación en guardería del Instituto',familiar+'requerimiento de la guardería y acta de nacimiento (45 días a 12 meses)'],
 ['nace','Paternidad por nacimiento','Acta de nacimiento o certificado con documento de filiación. Si nació durante la jornada, inicia ese día.'],
 ['adopta','Paternidad por adopción','Resolución y constancia de entrega del infante'],
 ['seis','Adopción por trabajadora · seis semanas','Resolución y constancia de entrega. Inicia después del día de recepción.'],
 ['cancer','Atención a hijo con cáncer',familiar+'licencia expedida por el médico tratante del Instituto. De 1 a 28 días, máximo 364 en tres años.'],
 ['violencia','Protección por violencia familiar o de género','Determinación de la autoridad competente con periodo autorizado. Entrega confidencial.'],
 ['fuerza','Caso fortuito o fuerza mayor','Comprobante oficial de la causa y del impedimento para laborar'],
 ['personal','Asuntos particulares','Solicitud firmada'],
 ['beca','Beca externa para estudios','Beca, validez oficial y relación con las funciones. Acreditar permanencia cada ciclo. Confirmar posgrado con Personal.'],
 ['cargo','Representación del Estado o elección popular','Nombramiento y periodo del cargo'],
 ['exceso','Agotamiento del periodo contractual','Licencias anteriores y opinión de la unidad'],
 ['ant','Antigüedad inferior a un año','Constancia de antigüedad y opinión de la unidad'],
 ['tarde','Solicitud extemporánea u otra excepción','Escrito de justificación y opinión de la unidad']
]
export const guarderias=['Ordinaria','El Osito Mandarin','La Casita de Colores','Estancia Infantil Antonio Unzón V.','Villa de Cortez','El Osito Mandarin II','Kuyima','Mi Pequeño Mundo','Estrellita de la Paz','Centro Infantil Cabo San Lucas','CII AFA']
export const esFecha=f=>typeof f==='string'&&/^20\d\d-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().startsWith(f)
const suma=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const largo=(a,b)=>1+(Date.parse(b)-Date.parse(a))/86400000
export function ciclo(fecha){
 const year=Number(fecha.slice(0,4))-(fecha.slice(5)<'10-16'?1:0)
 const n=2,y=2025+n*Math.floor((year-2025)/n)
 return {desde:y+'-10-16',hasta:(y+n)+'-10-15'}
}
export function opciones(tipo,stat){
 if(tipo===EXTRA)return stat?[]:motivos.slice(-3)
 if(tipo===SIN)return motivos.filter(([k])=>['personal','cargo',...(stat?['beca']:[])].includes(k)).map(x=>stat&&x[0]==='cargo'?['cargo','Cargo de elección popular',x[2]]:x)
 return motivos.slice(0,31).filter(([k])=>stat?!['seis','violencia'].includes(k):k!=='fuerza')
}
export function evaluar(p,d){
 const stat=p.regimen==='ESTATUTO',pago=d.tipo===CON,extra=d.tipo===EXTRA,k=d.codigo
 const r={errores:[],avisos:[],previas:[],dias:0,usados:0},error=x=>r.errores.push(x),aviso=x=>r.avisos.push(x)
 const {inicio,fin}=d,{desde,hasta}=ciclo(esFecha(inicio)?inicio:p.hoy)
 if(!pago){
  if(esFecha(inicio)&&esFecha(p.hoy)){
   let minimo=p.hoy
   if(extra)minimo=suma(p.hoy,20)
   else{
    let habiles=0
    while(habiles<5){
     if(![0,6].includes(new Date(minimo).getUTCDay())&&!p.festivos.includes(minimo))habiles++
     minimo=suma(minimo,1)
    }
   }
   if(inicio<minimo){
    r.errorInicio=(extra?'La CRL requiere 20 días de anticipación.':'Debes solicitar la licencia sin sueldo al menos cinco días hábiles antes del inicio.')+' Primera fecha permitida: '+minimo.split('-').reverse().join('/')+'.'
    error(r.errorInicio)
   }
  }
  if(d.tipo===SIN&&(!k||k==='personal')){
   const valor=p.sustituto?p.diasBolsa:(p.anios??(p.antiguedad==null?null:Math.floor(p.antiguedad/360)))
   if(valor==null)r.errorAntiguedad='No se pudo comprobar el año de antigüedad. Solicita a Personal que valide '+(p.sustituto?'tus días laborados en Bolsa.':'tu antigüedad en el padrón.')
   else if(p.sustituto?valor<365:valor<1)r.errorAntiguedad=p.sustituto?'Bolsa de Trabajo registra '+valor+' de 365 días laborados. Aún no cumples el año requerido.':'Aún no cumples el año de antigüedad requerido para asuntos particulares.'
   if(r.errorAntiguedad)error(r.errorAntiguedad)
  }
 }
 const manual=pago?[]:d.manual||[]
 if(!Array.isArray(manual)||manual.length>80||manual.some(x=>!x||!esFecha(x.inicio)||!esFecha(x.fin)||x.inicio>x.fin||![CON,SIN,EXTRA].includes(x.tipo))){error('Revisa las fechas de las licencias anteriores.');return r}
 const dias=new Set(),vistos=new Set()
 for(const x of [...p.historial,...manual]){
  if(!stat&&(x.fin<desde||x.inicio>hasta))continue
  const key=[x.inicio,x.fin,x.tipo].join('|')
  if(vistos.has(key))continue
  vistos.add(key)
  if(!pago&&esFecha(inicio)&&esFecha(fin)&&x.inicio<=fin&&x.fin>=inicio)error('El periodo coincide con una licencia anterior. Revisa las fechas.')
  if(pago)continue
  r.previas.push(x)
  if(!stat&&x.tipo===SIN)for(let f=x.inicio<desde?desde:x.inicio;f<=x.fin&&f<=hasta;f=suma(f,1))dias.add(f)
 }
 r.previas.sort((a,b)=>b.inicio.localeCompare(a.inicio));r.usados=dias.size
 if(pago&&d.prorroga!=null&&d.prorroga!=='No')error('Las licencias con sueldo no admiten prórroga.')
 const op=opciones(d.tipo,stat).find(o=>o[0]===k)
 if(!p.formato||![SIN,CON,EXTRA].includes(d.tipo)||!op){error('Selecciona una modalidad y un motivo compatibles con tu régimen.');return r}
 r.motivo=op[1];r.documentos=op[2]
 if(['muerte','grave','fuera','privacion','cirugia','hospital','traslado'].includes(k)){
  r.parentesco='Para este motivo, se considera familiar directo a tu madre, padre, hija, hijo, cónyuge, concubina o concubinario (artículo 65, fracción I del RIT).'
  if(k==='traslado')r.parentesco+=' También puedes solicitarlo para tu propia atención médica.'
  if(['muerte','grave','fuera','privacion','cirugia'].includes(k))r.parentesco+=' Si se trata de tu hermana o hermano, selecciona el motivo específico para hermanos.'
 }
 if(extra)r.documentos+='. Identificación con firma, licencias previas y opinión por separado. Firma únicamente la persona solicitante.'
 if(['rechazo','adaptacion'].includes(k)&&!guarderias.includes(d.guarderia))error('Selecciona la guardería.')
 if(['grave','fuera','hijo','hospital','cirugia','hc','ha'].includes(k)){
  aviso('Atención privada · Oficio 333/093. Entrega una copia de la nota médica y muestra el original solo para cotejo. En unidad médica, la dirección valida mediante Dirección o Subdirección Médica. En unidad no médica valida el jefe de dependencia. No se exige acudir a la UMF para reexpedir la nota.')
 }
 if(k==='hijo'&&/^\d{1,3}$/.test(String(d.edad))&&Number(d.edad)>=18&&Number(d.edad)<=110){
  r.requiereAcreditacion=true
  r.documentos+=' Anexa también copia del documento que acredita la incapacidad física o intelectual de tu hija o hijo.'
  if(d.acredita!=='on')error('Confirma que cuentas con la acreditación adicional para mayores de edad.')
 }
 if(k==='cancer')aviso(stat?'Estatuto, art. 28 · Padre o madre de hijo de hasta 16 años.':'Cláusula 39 · Padre, madre o tutor legal de menor de 18 años.')
 if(k==='cargo'&&stat)r.motivo='Cargo de elección popular'
 if(k==='cargo')aviso(stat?'Estatuto · Solo elección popular, sin generar antigüedad.':'Cláusula 41 I · Se conservan los derechos escalafonarios, de antigüedad y previsión social durante el cargo.')
 if(pago&&!stat&&['muerte','grave','fuera','hijo','nace','adopta','seis'].includes(k))aviso('Protege el estímulo de asistencia (032) si se acredita el supuesto del artículo 91 del RIT. La puntualidad se evalúa por separado.')
 if(!esFecha(d.inicio)||!esFecha(d.fin)||d.inicio>d.fin){error('Completa el periodo en orden cronológico.');return r}
 const n=largo(inicio,fin)
 if(n>3660){error('Revisa el periodo solicitado.');return r}
 r.desde=desde;r.hasta=hasta
 r.dias=n
 if(p.sustituto||p.contratos?.some(x=>x.inicio<=inicio&&x.fin>=inicio)){
  aviso('Personal sustituto · Confirma la vigencia con Dotación. Si necesitas más tiempo, consulta el trámite de permiso ante Bolsa de Trabajo.')
  const contrato=p.contratos.find(x=>x.inicio<=inicio&&x.fin>=fin)
  if(!contrato)error('No se encontró contrato vigente para todo el periodo. Consulta a Dotación.')
  else r.contrato=contrato
  if(!pago&&(inicio.slice(0,7)!==fin.slice(0,7)||(inicio.slice(8)<='15')!==(fin.slice(8)<='15')))error('La licencia de sustitución debe quedar dentro de la quincena y del contrato.')
 }
 const turno=r.contrato?.turno||p.turno,desc=r.contrato?r.contrato.descansos:p.descansos
 const noche=turno==='Nocturno',acum=turno==='Jornada acumulada',especial=noche||acum
 if(pago){
  if(['nace','adopta','seis'].includes(k)){
   if(!esFecha(d.evento)||inicio<d.evento)error('Confirma la fecha del suceso antes de iniciar el permiso.')
   else if(k==='seis'&&inicio!==suma(d.evento,1))error('Las seis semanas inician al día siguiente de recibir al infante.')
   else if(k!=='seis'&&stat&&inicio!==d.evento)error('El Estatuto indica iniciar el permiso desde la fecha del suceso.')
   else if(k!=='seis'&&especial&&largo(d.evento,fin)>7)error('La equivalencia no puede exceder siete días naturales desde el evento.')
  }
  if(['hijo','cancer'].includes(k)){
   if(!/^\d{1,3}$/.test(String(d.edad))||Number(d.edad)>110)error('Indica la edad del hijo en años cumplidos.')
   else if(k==='cancer'&&Number(d.edad)>(stat?16:17))error('La edad excede el límite del régimen. Solicita valoración de Personal.')
   if(k==='cancer'&&(!/^\d{1,3}$/.test(String(d.ejercidos))||Number(d.ejercidos)+n>364))error('Confirma los días ya ejercidos. No se permiten más de 364 en tres años.')
  }
  const padre=['nace','adopta'].includes(k),natural=['seis','cancer','violencia'].includes(k)
  const plan=r.contrato?.laborales
  const ciclo=!r.contrato&&esFecha(p.ancla)&&/^[01]{1,28}$/.test(p.ciclo)?p.ciclo:null
  const semanal=Array.isArray(desc)&&desc.length>0
  r.sinJornada=!plan&&!ciclo&&!semanal
  r.laborales=[];r.excluidos=[];r.veladas=noche
  const declarados=new Set(Array.isArray(d.fechasLaborales)?d.fechasLaborales:[])
  for(let f=inicio;f<=fin;f=suma(f,1)){
   const i=(new Date(f).getUTCDay()+6)%7
   let trabaja
   if(plan)trabaja=plan.includes(f)
   else if(ciclo){
    const pos=(Date.parse(f)-Date.parse(p.ancla))/86400000
    trabaja=ciclo[((pos%ciclo.length)+ciclo.length)%ciclo.length]==='1'
   }else if(semanal)trabaja=r.contrato?.especial?desc.includes(i):!desc.includes(i)
   else trabaja=declarados.has(f)
   const festivo=!especial&&!plan&&p.festivos.includes(f)
   if(trabaja&&!festivo)r.laborales.push(f)
   else r.excluidos.push(f)
  }
  if(r.laborales.some(f=>p.historial.some(x=>x.inicio<=f&&x.fin>=f)))error('El periodo coincide con una licencia anterior. Revisa las fechas.')
  r.dias=r.laborales.length
  if(!r.dias)error(r.sinJornada?'Confirma tus fechas laborables para continuar.':'El periodo solo incluye descansos o días inhábiles. Elige una fecha de trabajo.')
  if(!natural){
   const max=stat?(padre?5:3):padre?(noche?3:acum?2:5):especial&&motivos.indexOf(op)<11?2:3
   if(r.dias>max)error('Solicita entre 1 y '+max+(noche?' veladas':' días laborables')+' según tu jornada.')
   if(!stat&&especial&&(padre||motivos.indexOf(op)<11)&&n>(padre?7:5))error('El periodo supera la equivalencia en días naturales desde el evento.')
   if(stat||padre)aviso('Registra el periodo continuo a partir del suceso conforme a tu régimen.')
  }
  if(k==='seis'&&n!==42)error('La licencia por adopción de la trabajadora comprende 42 días naturales.')
  if(k==='cancer'&&n>28)error('La licencia médica no puede superar 28 días por solicitud.')
 }else{

  const faltas=[...new Set(p.faltas)].filter(f=>f>=suma(p.hoy,-29)&&f<=p.hoy)
  if(faltas.length>=4)error('Cuarta falta en 30 días. No procede licencia sin sueldo (APS 5.7.6.6).')
  if(extra){
   if(!p.base)error('Se requiere personal activo de base.')

  }else if(k==='personal'){
   if(!stat){
    if(fin>hasta)error('El periodo cruza el cierre del pacto. Separa las solicitudes el 15 de octubre.')
   }
   if(stat)aviso('Personal debe comprobar un año previo de trabajo continuo, conforme al artículo 29.')
   if(n>365||(!stat&&r.usados+n>365))error('Se supera el año permitido. Revisa los antecedentes con Personal.')
  }
  aviso('Si una incapacidad coincide con la licencia, informa a Personal. Si se expide durante la licencia sin sueldo, los días coincidentes no generan pago. Al terminar reincorpórate de inmediato para evitar el reporte por cuarta falta.')
  if(k==='beca'&&fin>=String(+inicio.slice(0,4)+3)+inicio.slice(4))error('La beca externa admite hasta tres años.')
  if(n>=15||inicio.endsWith('-16')&&suma(fin,1).endsWith('-01'))aviso('Quincena completa o periodo prolongado. Prestaciones al Personal debe revisar la recuperación de adeudos.')
  if(n>60){r.documentos+='. Sello de Caja de Ahorro, visto bueno de Prestaciones al Personal, hoja de datos y comprobante de domicilio vigente. Turnar original a Personal y avisar a Plazas.';aviso('Liquida o garantiza los créditos. Al regresar presenta reanudación a Plazas, actualiza tus datos y entrega la crítica del último mes laborado.')}
  if(d.adeudos==='Sí')aviso('Antes de la autorización, solicita a Prestaciones al Personal la validación de liquidez y la forma de recuperación de tus adeudos.')
 }
 return r
}

// Art. 65 II b) está derogado. El inciso f) contempla dos motivos distintos.
const fraccionI={muerte:'a',grave:'b',fuera:'c',privacion:'d',boda:'e',siniestro:'f',traslado:'g',desaparicion:'h',hijo:'i',hospital:'j',cirugia:'k'}
const fraccionII={hc:'a',hm:'c',ha:'d',hp:'e',cita:'f',robo:'f',desastre:'g',bh:'h',dom:'i',hd:'j',examen:'k',rechazo:'l',padre:'m',adaptacion:'n'}
export function fundamento(k,stat){
 const inciso=fraccionI[k]||fraccionII[k]
 if(inciso){
  const rit='RIT art. 65, fracc. '+(fraccionI[k]?'I':'II')+', inc. '+inciso+')'
  return stat?'Estatuto art. 28 · Motivo homologado con '+rit:rit+' · CCT cláusula 39'
 }
 if(stat)return ['personal','beca','cargo'].includes(k)?'Estatuto art. 29, inc. '+({personal:'a',beca:'b',cargo:'c'})[k]+')':'Estatuto art. 28'
 if(['exceso','ant','tarde'].includes(k))return 'Procedimiento 1A31-003-003, numeral 4.5'
 return {personal:'CCT cláusula 44',cargo:'CCT cláusula 41, fracc. I',nace:'RIT art. 63, fracc. XVI',adopta:'RIT art. 63, fracc. XVI',seis:'RIT art. 63, fracc. XXIX',cancer:'CCT cláusula 39 · RIT art. 63, fracc. XVI',violencia:'RIT art. 63, fraccs. XVI y XLVI'}[k]
}
