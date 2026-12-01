import {StaffOutlook,VacancyOutlook} from './StaffOutlook';

import React, { useState } from 'react';
import { Search, MapPin, Building2, ExternalLink, X, ArrowRight, Play, ChevronRight, ChevronLeft, Activity, Mail, Phone, HeartPulse, Stethoscope, LayoutGrid, Home } from 'lucide-react';
import { TitleSlide, SalarySlide, BenefitsSlide, LocationsSlide, ContactSlide } from './Slides';
import { Position, LocationInfo, MedicalUnit, JubilableRecord, ZoneSubstituteCount, SalaryConfig, AppSettings, RecruitmentContact } from '../types';

const getEmbedUrl = (url: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com')) {
    let fileId = '';
    const match = url.match(/\/d\/(.+?)\//) || url.match(/id=(.+?)(&|$)/);
    if (match && match[1]) {
      fileId = match[1];
      return `https://drive.google.com/file/d/${fileId}/preview`;
    }
  }
  if (url.includes('youtube.com/watch') || url.includes('youtu.be')) {
    let videoId = '';
    if (url.includes('watch?v=')) {
      videoId = url.split('v=')[1]?.split('&')[0];
    } else if (url.includes('youtu.be/')) {
      videoId = url.split('youtu.be/')[1]?.split('?')[0];
    }
    if (videoId) return `https://www.youtube.com/embed/${videoId}`;
  }
  return url;
};

const PublicMode: React.FC<{
  positions: Position[], locations: LocationInfo[], units: MedicalUnit[], videoUrls: string[],
  jubilables: JubilableRecord[], zoneSubstitutes: ZoneSubstituteCount[], salaryConfig: SalaryConfig,
  appSettings: AppSettings, contacts: RecruitmentContact[], roster?: {quincena:string}, retirement?: any, substituteSummary?: any
}> = ({ positions, locations, units, videoUrls, jubilables, zoneSubstitutes, salaryConfig, appSettings, contacts, roster, retirement, substituteSummary }) => {
  const [view, setView] = useState<'LANDING' | 'CATALOG'>('LANDING');
  const [selectedPos, setSelectedPos] = useState<Position | null>(null);
  const [filter, setFilter] = useState('');
  const [category,setCategory]=useState(''),[kind,setKind]=useState(''),[unit,setUnit]=useState('');
  const [currentVideoIdx, setCurrentVideoIdx] = useState(0);

  const activeVideos = videoUrls.filter(url => url && url.trim() !== '');
  const nextVideo = () => setCurrentVideoIdx(prev => (prev + 1) % activeVideos.length);
  const prevVideo = () => setCurrentVideoIdx(prev => (prev - 1 + activeVideos.length) % activeVideos.length);

  const selectedUnit = selectedPos ? units.find(u => u.name === selectedPos.medicalUnit || u.name === selectedPos.promotionUnit) : null;

  if (view === 'LANDING') {
    return (
      <div className="h-[calc(100dvh-64px)] overflow-y-auto snap-y snap-proximity bg-black relative no-scrollbar">
        <section className="min-h-[calc(100dvh-64px)] snap-start overflow-y-auto"><TitleSlide active={true} year={appSettings.draftYear} /></section>

        <section className="min-h-[calc(100dvh-64px)] snap-start bg-slate-900 flex flex-col items-center justify-center p-4 md:p-8 overflow-y-auto">
           <div className="max-w-6xl w-full flex flex-col items-center gap-10 py-10">
              <div className="text-center animate-in fade-in slide-in-from-top-4 duration-1000">
                <h2 className="text-3xl md:text-5xl font-black text-white mb-2 uppercase tracking-tight">Experiencia <span className="text-imss-gold">BCS {appSettings.draftYear}</span></h2>
                <p className="text-slate-400 text-sm md:text-lg">Excelencia profesional y calidad de vida incomparable.</p>
              </div>

              <div className="w-full space-y-12">
                <div className="relative w-full aspect-video rounded-[2rem] md:rounded-[3.5rem] overflow-hidden shadow-2xl border-4 md:border-8 border-slate-800 bg-black group transition-transform duration-500 hover:scale-[1.01]">
                   {activeVideos.length > 0 ? (
                      <div className="w-full h-full relative">
                        <iframe
                          key={activeVideos[currentVideoIdx]}
                          width="100%"
                          height="100%"
                          src={`${getEmbedUrl(activeVideos[currentVideoIdx])}`}
                          frameBorder="0"
                          allowFullScreen
                        ></iframe>
                        {activeVideos.length > 1 && (
                          <>
                            <button onClick={prevVideo} className="absolute left-4 top-1/2 -translate-y-1/2 p-2 md:p-4 bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-imss-gold"><ChevronLeft size={24} /></button>
                            <button onClick={nextVideo} className="absolute right-4 top-1/2 -translate-y-1/2 p-2 md:p-4 bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 transition-all hover:bg-imss-gold"><ChevronRight size={24} /></button>
                          </>
                        )}
                      </div>
                   ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-700">
                        <Play size={64} className="mb-4 opacity-20" />
                        <p className="text-[10px] font-black uppercase tracking-widest text-center">Multimedia Institucional Próximamente</p>
                      </div>
                   )}
                </div>
              </div>
           </div>
        </section>

        <section className="min-h-[calc(100dvh-64px)] snap-start overflow-y-auto"><SalarySlide active={true} salaryConfig={salaryConfig} /></section>
        <section className="min-h-[calc(100dvh-64px)] snap-start overflow-y-auto"><BenefitsSlide active={true} /></section>
        <section className="min-h-[calc(100dvh-64px)] snap-start overflow-y-auto"><LocationsSlide active={true} locations={locations} /></section>
        <section className="snap-start bg-slate-50"><StaffOutlook retirement={retirement} substitutes={substituteSummary}/></section>
        <section className="min-h-[calc(100dvh-64px)] snap-start overflow-y-auto"><ContactSlide active={true} contacts={contacts} /></section>

        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-xs px-4">
          <button onClick={() => setView('CATALOG')} className="w-full bg-slate-900/80 backdrop-blur-xl border border-white/10 text-white py-4 md:py-5 rounded-3xl flex items-center justify-center gap-3 shadow-2xl hover:bg-imss-green transition-all group overflow-hidden relative">
            <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            <LayoutGrid size={20} className="text-imss-gold group-hover:text-white relative z-10" />
            <span className="font-black uppercase tracking-widest text-[11px] relative z-10">Explorar Plazas y Sedes</span>
            <ArrowRight size={14} className="opacity-0 group-hover:opacity-100 transition-all translate-x-[-10px] group-hover:translate-x-0 relative z-10" />
          </button>
        </div>
      </div>
    );
  }

  const filtered = positions.filter(p => p.status === 'AVAILABLE' && (!category||p.category===category)&&(!kind||p.contractType===kind)&&(!unit||p.medicalUnit===unit)).filter(p=>[p.id,p.specialty,p.category,p.location,p.medicalUnit,p.service].join(' ').toLocaleLowerCase().includes(filter.toLocaleLowerCase()));

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
        <div>
          <button onClick={() => setView('LANDING')} className="text-imss-green font-black text-xs mb-2 hover:underline uppercase tracking-widest flex items-center gap-2">← Volver al inicio</button>
          <h1 className="text-3xl md:text-4xl font-black text-slate-900 uppercase tracking-tight">Plazas Disponibles</h1><p className="text-sm text-slate-500 mt-3">Todas las plazas · Quincena {roster?.quincena||"vigente"} · {filtered.length} resultados</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
            <input aria-label="Buscar especialidad o localidad" type="text" placeholder="Plaza, especialidad, unidad…" className="w-full bg-white border border-slate-200 rounded-2xl pl-12 pr-4 py-4 font-bold uppercase text-xs focus:ring-2 focus:ring-imss-green outline-none shadow-sm transition-all" onChange={(e) => setFilter(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <label className="text-sm font-semibold">Categoría<select aria-label="Categoría" className="block w-full mt-2 p-3 rounded-xl border bg-white" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas las categorías</option>{[...new Set(positions.map(p=>p.category).filter(Boolean))].map(c=><option key={c}>{c}</option>)}</select></label>
        <label className="text-sm font-semibold">Tipo de vacante<select aria-label="Tipo de vacante" className="block w-full mt-2 p-3 rounded-xl border bg-white" value={kind} onChange={e=>setKind(e.target.value)}><option value="">Todos los tipos</option>{[...new Set(positions.map(p=>p.contractType))].map(c=><option key={c}>{c}</option>)}</select></label>
        <label className="text-sm font-semibold">Adscripción<select aria-label="Adscripción" className="block w-full mt-2 p-3 rounded-xl border bg-white" value={unit} onChange={e=>setUnit(e.target.value)}><option value="">Todas las unidades</option>{[...new Set(positions.map(p=>p.medicalUnit))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
      </div>
      <StaffOutlook retirement={retirement} substitutes={substituteSummary}/>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
        {filtered.length===0 && <p role="status" className="text-center p-8 col-span-full">No se encontraron plazas disponibles con esta búsqueda.</p>}
        {filtered.map(p => (
            <div key={p.id} onClick={() => setSelectedPos(p)} className={`group bg-white rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-8 border border-slate-100 transition-all cursor-pointer shadow-sm hover:shadow-2xl hover:-translate-y-1 ${p.status === 'ASSIGNED' ? 'opacity-50 grayscale' : ''}`}>
              <div className="flex justify-between items-start mb-6">
                <div className="p-4 rounded-2xl bg-imss-light text-imss-green shadow-inner group-hover:bg-imss-green group-hover:text-white transition-colors duration-500"><Building2 size={24} /></div>
                <span className={`text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest ${p.status === 'ASSIGNED' ? 'bg-slate-100 text-slate-400' : p.contractType==='Por validar'?'bg-amber-50 text-amber-800':'bg-green-50 text-green-700'}`}>{p.status === 'ASSIGNED' ? 'Ocupada' : p.contractType}</span>
              </div>
              <p className="text-xs text-imss-green font-bold mb-2">Plaza {p.id} · {p.category}</p><h3 className="text-lg md:text-xl font-black text-slate-900 mb-2 uppercase group-hover:text-imss-green transition-colors leading-tight min-h-[3rem]">{p.specialty}</h3>
              <p className="text-slate-400 font-bold mb-6 flex items-center gap-2 text-xs uppercase text-wrap break-words"><MapPin size={14} className="text-imss-gold shrink-0" /> {p.location} • {p.medicalUnit}</p><p className="text-xs text-slate-500">{p.service}</p>

              <div className="flex justify-between items-center mt-6 pt-4 border-t border-slate-50">
                <span className="text-[10px] font-black bg-slate-100 px-4 py-1.5 rounded-full text-slate-500 uppercase tracking-tighter">{p.shift}</span>
                <button className="text-imss-gold font-black text-[10px] flex items-center gap-2 uppercase tracking-widest">Detalles <ArrowRight size={14} /></button>
              </div>
            </div>
          )
        )}
      </div>

      {selectedPos && (
        <div role="dialog" aria-modal="true" aria-label="Detalles de plaza" className="fixed inset-0 z-[60] flex items-center justify-center p-0 sm:p-4 md:p-8 backdrop-blur-xl bg-slate-900/60 overflow-y-auto">
          <div className="bg-white w-full max-w-5xl my-auto sm:max-h-[90vh] overflow-y-auto rounded-none sm:rounded-[3rem] shadow-2xl relative animate-in slide-in-from-bottom duration-500">
            <button aria-label="Cerrar detalles de plaza" onClick={() => setSelectedPos(null)} className="fixed sm:absolute top-4 right-4 p-4 bg-white/90 rounded-full shadow-xl z-[100] hover:scale-110 transition-all border border-slate-100"><X size={24} className="text-slate-900"/></button>
            <div className="p-6 md:p-16 pt-20 sm:pt-16">
              <div className="space-y-10">
                 <div className="border-b pb-8"><p className="text-sm font-semibold mb-3">Plaza {selectedPos.id} · {selectedPos.category}</p>
                    <span className={`inline-block px-5 py-1.5 rounded-full text-[10px] font-black uppercase mb-4 ${selectedPos.status === 'ASSIGNED' ? 'bg-slate-100 text-slate-500' : 'bg-green-100 text-green-700'}`}>{selectedPos.status === 'ASSIGNED' ? 'PLAZA OCUPADA' : 'PLAZA DISPONIBLE'}</span>
                    <h2 className="text-3xl md:text-5xl font-black text-slate-900 uppercase leading-tight tracking-tight">{selectedPos.specialty}</h2>
                    <p className="mt-4 text-slate-400 font-black uppercase text-xs tracking-[0.2em] flex items-center gap-2 text-wrap break-words"><Building2 size={16} className="text-imss-green shrink-0"/> {selectedPos.medicalUnit} • {selectedPos.location}</p>
                 </div>

                 <div className="grid lg:grid-cols-3 gap-8 md:gap-12">
                    <div className="lg:col-span-2 space-y-10">
                       <section className="bg-slate-50 p-6 md:p-8 rounded-[2rem] border border-slate-100">
                          <p className="text-sm text-slate-600 mb-6"><strong>Adscripción:</strong> {selectedPos.adscription} · {selectedPos.departmentCode}<br/><strong>Servicio:</strong> {selectedPos.service}<br/>{selectedPos.contractType==='Por validar'?'Tipo de vacante pendiente de confirmar con el área de reclutamiento.':''}</p><h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-imss-green mb-8 flex items-center gap-3"><Activity size={18} /> Equipamiento e Instalaciones</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 mb-8">
                             <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-[9px] text-slate-400 uppercase font-black mb-1">Camas Censables</p><p className="text-2xl font-black text-slate-900">{selectedUnit?.beds || '--'}</p></div>
                             <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-[9px] text-slate-400 uppercase font-black">Turno</p><p className="text-sm font-black text-slate-900 uppercase leading-none mt-1">{selectedPos.shift}</p></div>
                             <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm"><p className="text-[9px] text-slate-400 uppercase font-black">Contrato</p><p className="text-sm font-black text-slate-900 uppercase leading-none mt-1">{selectedPos.contractType}</p></div>
                          </div>

                          {selectedPos.contractType === 'No Definitiva' && selectedPos.contractReason && (
                            <div className="bg-white p-6 rounded-3xl border border-orange-100 shadow-sm mb-8">
                               <p className="text-[9px] text-orange-400 uppercase font-black mb-2">Motivo de Contratación Temporal</p>
                               <p className="text-sm text-slate-700 italic leading-relaxed">{selectedPos.contractReason}</p>
                            </div>
                          )}

                          <VacancyOutlook key={selectedPos.id} position={selectedPos} units={units} retirement={retirement} substitutes={substituteSummary}/>

                          <div className="space-y-6">
                             <div><p className="text-[10px] text-slate-400 uppercase font-black mb-3 tracking-widest">Servicios Principales:</p><div className="flex flex-wrap gap-2">{selectedUnit?.services?.map((s, i) => (<span key={i} className="px-4 py-2 bg-white text-slate-700 rounded-xl text-[10px] font-black uppercase shadow-sm border border-slate-100">{s}</span>)) || <span className="text-slate-300 italic">No especificados</span>}</div></div>
                             <div><p className="text-[10px] text-slate-400 uppercase font-black mb-3 tracking-widest">Tecnología Especializada:</p><div className="flex flex-wrap gap-2">{selectedUnit?.technology?.map((t, i) => (<span key={i} className="px-4 py-2 bg-imss-light text-imss-green rounded-xl text-[10px] font-black uppercase shadow-sm">{t}</span>)) || <span className="text-slate-300 italic">No especificada</span>}</div></div>
                          </div>
                       </section>
                    </div>

                    <div className="space-y-8">
                       <div className="bg-imss-green p-8 md:p-10 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
                          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-700" />
                          <p className="text-[10px] font-black uppercase tracking-widest mb-4 opacity-70 flex items-center gap-2"><MapPin size={16}/> Destino Seleccionado</p>
                          <p className="text-2xl md:text-3xl font-black mb-8 uppercase leading-tight text-wrap">{selectedPos.location}</p>
                          <div className="space-y-3 relative z-10">
                             <a href={`https://www.google.com/search?q=turismo+en+${selectedPos.location}+BCS`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-4 bg-white/10 rounded-2xl text-[9px] font-black uppercase hover:bg-white/20 transition-all border border-white/5">Atractivos BCS <ExternalLink size={16}/></a>
                             <a href={`https://www.google.com/search?q=renta+casas+${selectedPos.location}+BCS`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between p-4 bg-white text-imss-green rounded-2xl text-[9px] font-black uppercase hover:bg-slate-50 transition-all shadow-xl">Información Vivienda <Home size={16}/></a>
                          </div>
                       </div>
                       <div className="bg-white p-6 md:p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
                          <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-6 border-b pb-3">Contacto Reclutamiento</h4>
                          <div className="space-y-8">
                             {contacts.map(c => (
                                <div key={c.id} className="space-y-3">
                                  <p className="text-[10px] font-black text-slate-900 uppercase leading-tight tracking-tight">{c.name}</p>
                                  <div className="flex gap-2">
                                     <a href={`https://wa.me/52${c.phone.replace(/\s/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-2 py-3 bg-green-50 text-green-700 rounded-xl text-[9px] font-black uppercase hover:bg-green-100 transition-colors border border-green-100"><Phone size={14}/> WhatsApp</a>
                                     <a href={`mailto:${c.email}`} className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-50 text-blue-700 rounded-xl text-[9px] font-black uppercase hover:bg-blue-100 transition-colors border border-blue-100"><Mail size={14}/> Email</a>
                                  </div>
                                </div>
                             ))}
                          </div>
                       </div>
                    </div>
                 </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PublicMode;
