import React, { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import { TrendingUp, UserCheck, Briefcase, Search, BarChart3, Building2, AlertCircle, MonitorPlay, Download, Stethoscope, Table, Users, MapPin, FileText, Loader2 } from 'lucide-react';
import { Position, Substitute, ProcessStatus, AppSettings } from '../types';
import { generatePresentation } from './utils/pptGenerator';
import { exportSummaryToCSV, exportSubstitutesToCSV, exportAssignedToCSV } from './utils/csvExport';

interface ReportsProps {
  positions: Position[];
  substitutes: Substitute[];
  appSettings: AppSettings;
  zoneSubstitutes: any[];
  jubilables: any[];
}

const getStatusPercentage = (status?: ProcessStatus) => {
  if (!status) return 0;
  const core = ['docsReceived', 'commitmentLetter', 'medicalExam', 'technicalOpinion'];
  let score = core.filter(f => status[f as keyof ProcessStatus] === true).length;
  let total = core.length;
  if (status.requiresCompatibility === 'SI') { total++; if (status.compatibilityDone) score++; }
  if (status.requiresAgeDispensation === 'SI') { total++; if (status.ageDispensationDone) score++; }
  if (status.requiresReentry === 'SI') { total++; if (status.reentryDone) score++; }
  return Math.round((score / total) * 100);
};

const ProgressBar: React.FC<{ percentage: number; color?: string }> = ({ percentage, color = 'bg-imss-green' }) => (
  <div className="flex items-center gap-3 w-full">
    <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden shadow-inner border border-slate-200">
      <div
        className={`h-full transition-all duration-500 ease-out ${color}`}
        style={{ width: `${percentage}%` }}
      />
    </div>
    <span className="text-[10px] font-black text-slate-500 w-8">{percentage}%</span>
  </div>
);

const ReportsMode: React.FC<ReportsProps> = ({ positions, substitutes, appSettings, zoneSubstitutes, jubilables }) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'COVERAGE' | 'SUBSTITUTES' | 'DOCTORS' | 'UNITS'>('OVERVIEW');
  const [filterSpec, setFilterSpec] = useState('');
  const [filterSub, setFilterSub] = useState('');
  const [filterDoc, setFilterDoc] = useState('');
  const [isGeneratingPPT, setIsGeneratingPPT] = useState(false);

  const stats = useMemo(() => ({
    total: positions.length,
    assigned: positions.filter(p => p.status === 'ASSIGNED').length,
    vacant: positions.filter(p => p.status === 'AVAILABLE').length,
    subs: substitutes.length,
    coverage: Math.round((positions.filter(p => p.status === 'ASSIGNED').length / (positions.length || 1)) * 100)
  }), [positions, substitutes]);

  const summaryData = useMemo(() => {
    const specialties = Array.from(new Set(positions.map(p => p.specialty)));
    return specialties.map(spec => {
      const specPos = positions.filter(p => p.specialty === spec);
      const specSubs = substitutes.filter(s => s.specialty === spec);
      return {
        specialty: spec as string,
        total: specPos.length,
        covered: specPos.filter(p => p.status === 'ASSIGNED').length,
        vacant: specPos.filter(p => p.status === 'AVAILABLE').length,
        subs: specSubs.length
      };
    }).filter(d => (d.specialty as string).toLowerCase().includes(filterSpec.toLowerCase()))
    .sort((a, b) => b.total - a.total);
  }, [positions, substitutes, filterSpec]);

  const unitsData = useMemo(() => {
    const unitsList = Array.from(new Set(positions.map(p => p.medicalUnit)));
    return unitsList.map(unit => {
      const unitPos = positions.filter(p => p.medicalUnit === unit);
      return {
        unit: unit as string,
        total: unitPos.length,
        covered: unitPos.filter(p => p.status === 'ASSIGNED').length,
        vacant: unitPos.filter(p => p.status === 'AVAILABLE').length,
        percentage: Math.round((unitPos.filter(p => p.status === 'ASSIGNED').length / (unitPos.length || 1)) * 100)
      };
    }).sort((a, b) => b.total - a.total);
  }, [positions]);

  const filteredSubstitutes = useMemo(() => {
    return substitutes.filter(s =>
      s.name.toLowerCase().includes(filterSub.toLowerCase()) ||
      s.matricula.toLowerCase().includes(filterSub.toLowerCase()) ||
      s.specialty.toLowerCase().includes(filterSub.toLowerCase()) ||
      s.zone.toLowerCase().includes(filterSub.toLowerCase())
    );
  }, [substitutes, filterSub]);

  const filteredAssigned = useMemo(() => {
    return positions.filter(p => p.status === 'ASSIGNED' && (
      p.assignment?.fullName.toLowerCase().includes(filterDoc.toLowerCase()) ||
      p.assignment?.matricula.toLowerCase().includes(filterDoc.toLowerCase()) ||
      p.specialty.toLowerCase().includes(filterDoc.toLowerCase()) ||
      p.medicalUnit.toLowerCase().includes(filterDoc.toLowerCase())
    ));
  }, [positions, filterDoc]);

  const handlePPTDownload = async () => {
    if (isGeneratingPPT) return;
    setIsGeneratingPPT(true);
    try {
      await generatePresentation(positions, substitutes, appSettings.draftYear);
    } finally {
      setIsGeneratingPPT(false);
    }
  };

  return (
    <div className="draft-reports max-w-7xl mx-auto px-4 md:px-6 py-12">
      <header className="draft-report-heading"><p>Instituto Mexicano del Seguro Social</p><p>OOAD Baja California Sur · Departamento de Personal</p><h1>Informe de captación médica · DRAFT BCS</h1><p>Corte: {new Intl.DateTimeFormat('es-MX',{dateStyle:'long',timeZone:'Etc/GMT+7'}).format(new Date())}</p></header><div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
        <div>
           <h1 className="text-3xl font-black text-slate-900 uppercase">Tablero <span className="text-imss-green">Ejecutivo</span></h1>
           <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest mt-1">Draft BCS {appSettings.draftYear}</p>
        </div>
        <div className="w-full md:w-auto overflow-x-auto no-scrollbar bg-slate-200 p-1.5 rounded-2xl flex gap-1 flex-nowrap shadow-inner">
           {[
             { id: 'OVERVIEW', label: 'Resumen', icon: BarChart3 },
             { id: 'COVERAGE', label: 'Especialidades', icon: Table },
             { id: 'UNITS', label: 'Por Unidad', icon: Building2 },
             { id: 'SUBSTITUTES', label: 'Cartera', icon: Briefcase },
             { id: 'DOCTORS', label: 'Captados', icon: UserCheck },
           ].map(t => (
             <button key={t.id} onClick={() => setActiveTab(t.id as any)} className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === t.id ? 'bg-white shadow-md text-imss-green' : 'text-slate-500 hover:text-slate-700'}`}>
               <t.icon size={14}/> {t.label}
             </button>
           ))}
        </div>
      </div>

      {activeTab === 'OVERVIEW' && (
        <div className="space-y-10">
          <div className="flex flex-wrap justify-end gap-3">
             <button
                onClick={handlePPTDownload}
                disabled={isGeneratingPPT}
                className={`w-full sm:w-auto bg-slate-900 text-white px-6 md:px-8 py-4 rounded-2xl text-[10px] font-black uppercase flex items-center justify-center gap-3 shadow-xl hover:bg-imss-green transition-all ${isGeneratingPPT ? 'opacity-70 cursor-not-allowed' : ''}`}
             >
                {isGeneratingPPT ? <Loader2 className="animate-spin" size={18}/> : <MonitorPlay size={18}/>}
                {isGeneratingPPT ? 'Generando...' : 'Descargar PowerPoint (.pptx)'}
             </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {[
              { label: 'Plazas disponibles', val: stats.vacant, icon: AlertCircle, color: 'text-orange-600', bg: 'bg-orange-50' },
              { label: 'Médicos asignados', val: stats.assigned, icon: UserCheck, color: 'text-imss-green', bg: 'bg-green-50' },
              { label: 'Suplentes', val: stats.subs, icon: Briefcase, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: '% Cobertura', val: `${stats.coverage}%`, icon: TrendingUp, color: 'text-imss-gold', bg: 'bg-amber-50' },
            ].map((kpi, i) => (<div key={i} className="bg-white p-6 md:p-8 rounded-[2rem] border border-slate-100 hover:shadow-xl transition-all"><div className={`w-12 md:w-14 h-12 md:h-14 ${kpi.bg} ${kpi.color} rounded-2xl flex items-center justify-center mb-6 shadow-inner`}><kpi.icon size={24} /></div><p className="text-[10px] font-black text-slate-400 uppercase mb-1">{kpi.label}</p><p className="text-3xl md:text-4xl font-black text-slate-900">{kpi.val}</p></div>))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white p-6 md:p-10 rounded-[2rem] shadow-xl border border-slate-100">
               <h3 className="text-lg md:text-xl font-black text-slate-900 uppercase mb-8 flex items-center gap-2"><BarChart3 className="text-imss-green"/> Cobertura Especialidades (Top 10)</h3>
               <div className="h-[350px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                     <BarChart data={summaryData.slice(0, 10)} margin={{ top: 20, right: 10, left: 0, bottom: 60 }}>
                       <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                       <XAxis dataKey="specialty" angle={-45} textAnchor="end" interval={0} fontSize={8} fontWeight="black" height={100} />
                       <YAxis fontSize={10} fontWeight="bold" />
                       <Tooltip cursor={{fill: '#f8fafc'}} />
                       <Bar dataKey="covered" name="Asignadas" fill="#135338" radius={[4, 4, 0, 0]} barSize={20} />
                       <Bar dataKey="vacant" name="Vacantes" fill="#B69255" radius={[4, 4, 0, 0]} barSize={20} />
                     </BarChart>
                  </ResponsiveContainer>
               </div>
            </div>

            <div className="bg-white p-6 md:p-10 rounded-[2rem] shadow-xl border border-slate-100">
               <h3 className="text-lg md:text-xl font-black text-slate-900 uppercase mb-8 flex items-center gap-2"><Building2 className="text-imss-green"/> % Cobertura por Unidad</h3>
               <div className="h-[350px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                     <BarChart data={unitsData.slice(0, 10)} layout="vertical" margin={{ top: 20, right: 30, left: 100, bottom: 20 }}>
                       <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                       <XAxis type="number" domain={[0, 100]} fontSize={10} fontWeight="bold" />
                       <YAxis dataKey="unit" type="category" fontSize={8} fontWeight="black" width={100} />
                       <Tooltip formatter={(value) => `${value}%`} />
                       <Bar dataKey="percentage" name="Cobertura %" radius={[0, 4, 4, 0]} barSize={15}>
                         {unitsData.map((entry, index) => (
                           <Cell key={`cell-${index}`} fill={entry.percentage > 70 ? '#135338' : entry.percentage > 40 ? '#B69255' : '#ef4444'} />
                         ))}
                       </Bar>
                     </BarChart>
                  </ResponsiveContainer>
               </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'COVERAGE' && (
        <div className="bg-white rounded-[2rem] md:rounded-[3rem] shadow-xl border border-slate-100 overflow-visible">
           <div className="p-6 md:p-10 bg-slate-50 border-b flex flex-col sm:flex-row justify-between items-center gap-4">
              <h3 className="text-xl font-black text-slate-900 uppercase">Especialidades</h3>
              <div className="flex gap-4 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input type="text" placeholder="Filtrar especialidad..." className="w-full bg-white border rounded-xl pl-12 pr-4 py-3 text-xs font-bold" onChange={(e) => setFilterSpec(e.target.value)} /></div>
                <button onClick={() => exportSummaryToCSV(summaryData, appSettings.draftYear)} className="bg-slate-900 text-white px-6 py-3 rounded-xl text-[10px] font-black uppercase flex items-center gap-2 hover:bg-imss-green transition-all shadow-md"><Download size={16}/> Exportar CSV</button>
              </div>
           </div>
           <div className="overflow-x-auto">
              <table className="w-full text-left">
                 <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b"><tr><th className="px-6 md:px-10 py-5">Especialidad</th><th className="px-4 py-5 text-center">Total</th><th className="px-4 py-5 text-center text-imss-green">Asignadas</th><th className="px-4 py-5 text-center text-orange-600">Vacantes</th><th className="px-4 py-5 text-center text-blue-600">Suplentes</th></tr></thead>
                 <tbody className="divide-y divide-slate-50">
                    {summaryData.map(d => (<tr key={d.specialty} className="hover:bg-slate-50 transition-colors"><td className="px-6 md:px-10 py-5 font-black text-slate-800 uppercase text-xs">{d.specialty}</td><td className="px-4 py-5 text-center font-bold text-slate-600">{d.total}</td><td className="px-4 py-5 text-center font-black text-imss-green">{d.covered}</td><td className="px-4 py-5 text-center font-black text-orange-600">{d.vacant}</td><td className="px-4 py-5 text-center font-black text-blue-600">{d.subs}</td></tr>))}
                 </tbody>
              </table>
           </div>
        </div>
      )}

      {activeTab === 'UNITS' && (
        <div className="bg-white rounded-[2rem] md:rounded-[3rem] shadow-xl border border-slate-100 overflow-visible">
           <div className="p-6 md:p-10 bg-slate-50 border-b flex flex-col sm:flex-row justify-between items-center gap-4">
              <h3 className="text-xl font-black text-slate-900 uppercase">Resumen por Unidad Médica</h3>
              <div className="flex gap-4 w-full sm:w-auto">
                <button onClick={() => exportSummaryToCSV(unitsData.map(u => ({ specialty: u.unit, total: u.total, covered: u.covered, vacant: u.vacant, subs: 0 })), appSettings.draftYear)} className="bg-slate-900 text-white px-6 py-3 rounded-xl text-[10px] font-black uppercase flex items-center gap-2 hover:bg-imss-green transition-all shadow-md"><Download size={16}/> Exportar CSV</button>
              </div>
           </div>
           <div className="overflow-x-auto">
              <table className="w-full text-left">
                 <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b">
                   <tr>
                     <th className="px-6 md:px-10 py-5">Unidad Médica</th>
                     <th className="px-4 py-5 text-center">Total Plazas</th>
                     <th className="px-4 py-5 text-center text-imss-green">Asignadas</th>
                     <th className="px-4 py-5 text-center text-orange-600">Vacantes</th>
                     <th className="px-6 py-5 text-center">% Cobertura</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {unitsData.map(d => (
                      <tr key={d.unit} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 md:px-10 py-5 font-black text-slate-800 uppercase text-xs">{d.unit}</td>
                        <td className="px-4 py-5 text-center font-bold text-slate-600">{d.total}</td>
                        <td className="px-4 py-5 text-center font-black text-imss-green">{d.covered}</td>
                        <td className="px-4 py-5 text-center font-black text-orange-600">{d.vacant}</td>
                        <td className="px-6 py-5 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full ${d.percentage > 70 ? 'bg-imss-green' : 'bg-imss-gold'}`} style={{ width: `${d.percentage}%` }} />
                            </div>
                            <span className="text-[10px] font-black text-slate-500">{d.percentage}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </div>
      )}

      {activeTab === 'SUBSTITUTES' && (
        <div className="space-y-8">
           <div className="bg-white p-6 md:p-10 rounded-[2.5rem] shadow-xl border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="relative w-full md:w-96">
                <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar suplente por nombre, especialidad o zona..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-12 pr-4 py-4 text-xs font-bold uppercase outline-none focus:ring-2 focus:ring-blue-600 transition-all shadow-inner"
                  value={filterSub}
                  onChange={(e) => setFilterSub(e.target.value)}
                />
              </div>
              <button
                onClick={() => exportSubstitutesToCSV(filteredSubstitutes, appSettings.draftYear)}
                className="w-full md:w-auto bg-blue-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase flex items-center justify-center gap-3 shadow-lg hover:bg-blue-700 transition-all"
              >
                <Download size={18}/> Exportar Cartera (CSV)
              </button>
           </div>

           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {filteredSubstitutes.length > 0 ? filteredSubstitutes.map(s => (
                <div key={s.id} className="bg-white rounded-[2rem] shadow-xl border border-slate-100 overflow-hidden group hover:-translate-y-1 transition-all">
                  <div className="h-40 md:h-48 bg-slate-100 relative overflow-hidden">
                    {s.photoUrl ? <img src={s.photoUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-slate-300"><Users size={60}/></div>}
                    <div className="absolute top-4 right-4"><span className="bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-[9px] font-black uppercase text-blue-600 shadow-sm">{s.source}</span></div>
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-black text-slate-900 uppercase mb-1">{s.name}</h3>
                    <div className="flex items-center gap-2 mb-4">
                      <p className="text-[10px] font-black text-blue-600 uppercase">{s.specialty}</p>
                      <span className="text-[10px] text-slate-300">•</span>
                      <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><MapPin size={10}/> {s.zone}</p>
                    </div>
                    <div className="pt-4 border-t border-slate-50">
                      <p className="text-[9px] font-black text-slate-400 uppercase mb-2">Avance Proceso:</p>
                      <ProgressBar percentage={getStatusPercentage(s.processStatus)} color="bg-blue-600" />
                    </div>
                  </div>
                </div>
              )) : (
                <div className="col-span-full py-20 text-center bg-slate-50 rounded-[3rem] border border-dashed border-slate-200">
                   <Search size={48} className="mx-auto text-slate-200 mb-4" />
                   <p className="text-slate-400 font-black uppercase text-[10px] tracking-widest">No se encontraron resultados</p>
                </div>
              )}
           </div>
        </div>
      )}

      {activeTab === 'DOCTORS' && (
        <div className="space-y-8">
           <div className="bg-white p-6 md:p-10 rounded-[2.5rem] shadow-xl border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
              <div className="relative w-full md:w-96">
                <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar médico por nombre, especialidad o unidad..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-12 pr-4 py-4 text-xs font-bold uppercase outline-none focus:ring-2 focus:ring-imss-green transition-all shadow-inner"
                  value={filterDoc}
                  onChange={(e) => setFilterDoc(e.target.value)}
                />
              </div>
              <button
                onClick={() => exportAssignedToCSV(positions, appSettings.draftYear)}
                className="w-full md:w-auto bg-imss-green text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase flex items-center justify-center gap-3 shadow-lg hover:bg-imss-green/90 transition-all"
              >
                <Download size={18}/> Exportar Médicos Captados (CSV)
              </button>
           </div>

           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
              {filteredAssigned.length > 0 ? filteredAssigned.map(p => (
                <div key={p.id} className="bg-white rounded-[2rem] shadow-xl border border-slate-100 overflow-hidden group hover:-translate-y-1 transition-all">
                  <div className="h-40 md:h-48 bg-slate-100 relative overflow-hidden">
                    {p.assignment?.photoUrl ? <img src={p.assignment.photoUrl} className="w-full h-full object-cover"/> : <div className="w-full h-full flex items-center justify-center text-slate-300"><UserCheck size={60}/></div>}
                    <div className="absolute top-4 left-4"><span className="bg-imss-green text-white px-3 py-1 rounded-full text-[9px] font-black uppercase shadow-md flex items-center gap-1"><FileText size={10}/> Base #{p.id}</span></div>
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-black text-slate-900 uppercase mb-1">{p.assignment?.fullName}</h3>
                    <p className="text-[10px] font-black text-imss-green uppercase mb-2">{p.specialty}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1 mb-4"><Building2 size={10}/> {p.medicalUnit}</p>
                    <div className="pt-4 border-t border-slate-50">
                      <p className="text-[9px] font-black text-slate-400 uppercase mb-2">Integración de Expediente:</p>
                      <ProgressBar percentage={getStatusPercentage(p.assignment?.processStatus)} />
                    </div>
                  </div>
                </div>
              )) : (
                <div className="col-span-full py-20 text-center bg-slate-50 rounded-[3rem] border border-dashed border-slate-200">
                   <Search size={48} className="mx-auto text-slate-200 mb-4" />
                   <p className="text-slate-400 font-black uppercase text-[10px] tracking-widest">No se encontraron resultados</p>
                </div>
              )}
           </div>
        </div>
      )}
    </div>
  );
};

export default ReportsMode;
