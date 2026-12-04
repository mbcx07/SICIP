import Localities from './Localities';
import React, { useState } from 'react';
import { Plus, UserPlus, Trash2, CheckCircle2, Search, Edit3, Building2, Save, X, Briefcase, HeartPulse, Youtube, Settings, UserCheck, FileText, Camera, Loader2, Mail, Phone, MapPin, DollarSign, Tags, Download, Users, Stethoscope, Contact, ExternalLink, ClipboardCheck } from 'lucide-react';
import { Position, Substitute, MedicalUnit, JubilableRecord, DoctorAssignment, ZoneSubstituteCount, ProcessStatus, SalaryConfig, AppSettings, RecruitmentContact, Prospect } from '../types';
import {uploadDraftFile} from './files';

import { exportPositionsToCSV, exportSubstitutesToCSV } from './utils/csvExport';

interface AdminProps {
  locations: import('../types').LocationInfo[];
  setLocations:(rows:import('../types').LocationInfo[])=>void;
  positions: Position[];
  setPositions: (v: Position[]) => void;
  substitutes: Substitute[];
  setSubstitutes: (v: Substitute[]) => void;
  prospects: Prospect[];
  setProspects: (v: Prospect[]) => void;
  units: MedicalUnit[];
  setUnits: (v: MedicalUnit[]) => void;
  specialties: string[];
  setSpecialties: (v: string[]) => void;
  jubilables: JubilableRecord[];
  setJubilables: (v: JubilableRecord[]) => void;
  videoUrls: string[];
  setVideoUrls: (v: string[]) => void;
  zoneSubstitutes: ZoneSubstituteCount[];
  setZoneSubstitutes: (v: ZoneSubstituteCount[]) => void;
  salaryConfig: SalaryConfig;
  setSalaryConfig: (v: SalaryConfig) => void;
  appSettings: AppSettings;
  setAppSettings: (v: AppSettings) => void;
  contacts: RecruitmentContact[];
  setContacts: (v: RecruitmentContact[]) => void;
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

const AdminMode: React.FC<AdminProps> = (props) => {
  const {
    locations, setLocations, positions, setPositions, substitutes, setSubstitutes, units, setUnits, specialties, setSpecialties,
    jubilables, setJubilables, videoUrls, setVideoUrls, zoneSubstitutes, setZoneSubstitutes,
    salaryConfig, setSalaryConfig, appSettings, setAppSettings, contacts, setContacts, prospects, setProspects
  } = props;

  const [activeTab, setActiveTab] = useState<'LOCATIONS' | 'POSITIONS' | 'SUBSTITUTES' | 'PROSPECTS' | 'UNITS' | 'JUBILABLES' | 'SPECIALTIES' | 'ZONES' | 'TABULATOR' | 'MULTIMEDIA' | 'CONTACTS' | 'SETTINGS'>('POSITIONS');
  const [searchTerm, setSearchTerm] = useState('');

  const [posForm, setPosForm] = useState<Partial<Position>>({ id: '', specialty: specialties[0], medicalUnit: units[0]?.name, location: units[0]?.location, shift: 'Matutino', contractType: 'Definitiva', contractReason: '' });
  const [subForm, setSubForm] = useState<Partial<Substitute>>({ name: '', matricula: '', specialty: specialties[0], zone: 'Zona La Paz', source: 'Externo', email: '', phone: '', processStatus: { docsReceived: false, requiresCompatibility: 'NO', compatibilityDone: false, requiresAgeDispensation: 'NO', ageDispensationDone: false, requiresReentry: 'NO', reentryDone: false, commitmentLetter: false, medicalExam: false, technicalOpinion: false } });
  const [unitForm, setUnitForm] = useState<Partial<MedicalUnit>>({ name: '', location: 'La Paz', zone: 'Zona La Paz', beds: 0, services: [], technology: [] });
  const [prospectForm, setProspectForm] = useState<Partial<Prospect>>({ name: '', specialty: specialties[0], phone: '', email: '', observations: '' });
  const [jubiForm, setJubiForm] = useState<Partial<JubilableRecord>>({ fullName: '', matricula: '', hospital: units[0]?.name, specialty: specialties[0], antiquity: 20 });
  const [zoneForm, setZoneForm] = useState<Partial<ZoneSubstituteCount>>({ specialty: specialties[0], zone: 'Zona La Paz', count: 0 });

  const [modalType, setModalType] = useState<'NONE' | 'POS' | 'SUB' | 'PROSPECT' | 'UNIT' | 'JUBI'>('NONE');
  const [assigningPos, setAssigningPos] = useState<Position | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<Position | null>(null);
  const [editingItem, setEditingItem] = useState<any | null>(null);

  const [showStatusMenu, setShowStatusMenu] = useState<string | null>(null);
  const [menuType, setMenuType] = useState<'POS' | 'SUB'>('POS');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  const [selectedFiles, setSelectedFiles] = useState<{ [key: string]: File | null }>({});

  const closeAllModals = () => {
    setModalType('NONE');
    setAssigningPos(null);
    setEditingAssignment(null);
    setShowStatusMenu(null);
    setEditingItem(null);
  };

  const handleFileUpload = async (file: File, folder: string, name: string, field: string): Promise<string> => {
    setUploadProgress(p=>({...p,[field]:0}));
    const url=await uploadDraftFile(file);
    setUploadProgress(p=>({...p,[field]:100}));return url;
  };

  const savePosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem) setPositions(positions.map(p => p.id === editingItem.id ? { ...p, ...posForm } : p));
    else setPositions([...positions, { ...posForm, status: 'AVAILABLE' } as Position]);
    closeAllModals();
  };

  const saveUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem) setUnits(units.map(u => u.id === editingItem.id ? { ...u, ...unitForm } : u));
    else setUnits([...units, { ...unitForm, id: Date.now().toString() } as MedicalUnit]);
    closeAllModals();
  };

  const saveProspect = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem) setProspects(prospects.map(p => p.id === editingItem.id ? { ...p, ...prospectForm } : p));
    else setProspects([...prospects, { ...prospectForm, id: Date.now().toString(), createdAt: new Date().toISOString() } as Prospect]);
    closeAllModals();
  };

  const saveJubilable = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem) setJubilables(jubilables.map(j => j.id === editingItem.id ? { ...j, ...jubiForm } : j));
    else setJubilables([...jubilables, { ...jubiForm, id: Date.now().toString() } as JubilableRecord]);
    closeAllModals();
  };

  const saveSubstitute = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      const formData = new FormData(e.currentTarget as HTMLFormElement);
      let pUrl = editingItem?.photoUrl;
      let dUrl = editingItem?.assignmentDocUrl;

      if (selectedFiles.sub_photo) pUrl = await handleFileUpload(selectedFiles.sub_photo, 'subs', subForm.matricula || 'new', 'foto');
      if (selectedFiles.sub_doc) dUrl = await handleFileUpload(selectedFiles.sub_doc, 'subs_docs', subForm.matricula || 'new', 'doc');

      const finalSub: Substitute = {
        ...editingItem,
        ...subForm,
        name: formData.get('name') as string,
        matricula: formData.get('matricula') as string,
        phone: formData.get('phone') as string,
        email: formData.get('email') as string,
        zone: formData.get('zone') as string,
        source: formData.get('source') as any,
        photoUrl: pUrl,
        assignmentDocUrl: dUrl,
        processStatus: subForm.processStatus || { docsReceived: false, requiresCompatibility: 'NO', compatibilityDone: false, requiresAgeDispensation: 'NO', ageDispensationDone: false, requiresReentry: 'NO', reentryDone: false, commitmentLetter: false, medicalExam: false, technicalOpinion: false }
      } as Substitute;

      if (editingItem) setSubstitutes(substitutes.map(s => s.id === editingItem.id ? finalSub : s));
      else setSubstitutes([...substitutes, { ...finalSub, id: Date.now().toString() }]);

      closeAllModals();
      setSelectedFiles({});
      alert("Suplente preparado. Guarda los cambios en la nube.");
    } catch (err: any) { alert("Error al guardar suplente: " + err.message); }
    setUploading(false);
  };

  const handleDeassign = (id: string) => {
    if (confirm('¿Reiniciar esta plaza? Se eliminará al médico asignado pero se conservará la vacante.')) {
      setPositions(positions.map(p => p.id === id ? { ...p, status: 'AVAILABLE', assignment: undefined } : p));
    }
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = assigningPos || editingAssignment;
    if (!target) return;
    setUploading(true);
    try {
      const formData = new FormData(e.currentTarget as HTMLFormElement);
      let pUrl = target.assignment?.photoUrl;
      let prUrl = target.assignment?.proposalDocUrl;
      let aUrl = target.assignment?.assignmentDocUrl;

      if (selectedFiles.photo) pUrl = await handleFileUpload(selectedFiles.photo, 'photos', target.id, 'foto');
      if (selectedFiles.proposal) prUrl = await handleFileUpload(selectedFiles.proposal, 'proposals', target.id, 'propuesta');
      if (selectedFiles.assignment) aUrl = await handleFileUpload(selectedFiles.assignment, 'assignments', target.id, 'nombramiento');

      const newAssignment: DoctorAssignment = {
        fullName: formData.get('fullName') as string,
        matricula: formData.get('matricula') as string,
        phone: formData.get('phone') as string,
        email: formData.get('email') as string,
        source: formData.get('source') as any,
        assignmentDate: new Date().toISOString(),
        photoUrl: pUrl,
        proposalDocUrl: prUrl,
        assignmentDocUrl: aUrl,
        processStatus: target.assignment?.processStatus || { docsReceived: false, requiresCompatibility: 'NO', compatibilityDone: false, requiresAgeDispensation: 'NO', ageDispensationDone: false, requiresReentry: 'NO', reentryDone: false, commitmentLetter: false, medicalExam: false, technicalOpinion: false }
      };

      setPositions(positions.map(p => p.id === target.id ? { ...p, status: 'ASSIGNED', assignment: newAssignment } : p));
      closeAllModals();
      setSelectedFiles({});
      alert("Asignación preparada. Guarda los cambios en la nube para confirmarla y retirar la plaza de la publicidad.");
    } catch (err: any) { alert("Error al guardar registro: " + err.message); }
    setUploading(false);
  };

  const handleToggleStatus = (id: string, field: keyof ProcessStatus, value: any, type: 'POS' | 'SUB') => {
    if (type === 'POS') {
      setPositions(positions.map(p => (p.id === id && p.assignment) ? { ...p, assignment: { ...p.assignment, processStatus: { ...p.assignment.processStatus, [field]: value } } } : p));
    } else {
      setSubstitutes(substitutes.map(s => s.id === id ? { ...s, processStatus: { ...s.processStatus, [field]: value } } : s));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-10 gap-6">
        <div><h1 className="text-2xl md:text-3xl font-black text-slate-900 uppercase">Panel <span className="text-imss-green">Gestión</span></h1></div>
        <div className="w-full xl:w-auto overflow-x-auto no-scrollbar bg-slate-200 p-1.5 rounded-2xl flex gap-1 flex-nowrap">
          {[
            { id: 'POSITIONS', label: 'Plazas', icon: Briefcase },
            { id: 'SUBSTITUTES', label: 'Suplentes', icon: UserPlus },
            { id: 'PROSPECTS', label: 'Prospectos', icon: Users },
            { id: 'LOCATIONS', label: 'Localidades', icon: MapPin },
            { id: 'UNITS', label: 'Hospitales', icon: Building2 },
            { id: 'JUBILABLES', label: 'Jubilables', icon: HeartPulse },
            { id: 'SPECIALTIES', label: 'Especialidades', icon: Tags },
            { id: 'ZONES', label: 'Suplentes por zona', icon: MapPin },
            { id: 'TABULATOR', label: 'Tabulador', icon: DollarSign },
            { id: 'MULTIMEDIA', label: 'Multimedia', icon: Youtube },
            { id: 'CONTACTS', label: 'Contactos', icon: Contact },
            { id: 'SETTINGS', label: 'Ajustes', icon: Settings },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === tab.id ? 'bg-white shadow-md text-imss-green' : 'text-slate-500 hover:text-slate-700'}`}>
              <tab.icon size={14} /> {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] shadow-xl border border-slate-100 min-h-[600px] overflow-visible pb-20">
        {activeTab === 'POSITIONS' && (
          <>
            <div className="p-6 md:p-8 bg-slate-50 border-b flex flex-wrap justify-between items-center gap-4">
              <div className="relative flex-1 min-w-[200px] md:max-w-md">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" placeholder="Especialidad..." className="w-full bg-white border rounded-2xl pl-12 pr-4 py-4 text-xs font-bold uppercase outline-none focus:ring-2 focus:ring-imss-green" onChange={(e) => setSearchTerm(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => exportPositionsToCSV(positions, appSettings.draftYear)} className="bg-white border border-slate-200 text-slate-600 px-4 py-3 md:px-6 md:py-4 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm"><Download size={16}/> CSV</button>
                <button onClick={() => { closeAllModals(); setPosForm({ id: '', specialty: specialties[0], medicalUnit: units[0]?.name, location: units[0]?.location, shift: 'Matutino', contractType: 'Definitiva', contractReason: '' }); setModalType('POS'); }} className="bg-imss-green text-white px-4 py-3 md:px-8 md:py-4 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"><Plus size={18}/> Nueva</button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b">
                  <tr><th className="px-6 md:px-8 py-5">No. Plaza</th><th className="px-6 md:px-8 py-5">Especialidad</th><th className="px-6 md:px-8 py-5">Asignación</th><th className="px-6 md:px-8 py-5 w-48">Avance</th><th className="px-6 md:px-8 py-5 text-right">Acciones</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {positions.filter(p => p.specialty.toLowerCase().includes(searchTerm.toLowerCase())).sort((a,b)=>a.id.localeCompare(b.id,'es',{numeric:true})).map(p => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-6 md:px-8 py-5 font-mono font-bold text-slate-400 text-sm">#{p.id}</td>
                      <td className="px-6 md:px-8 py-5 font-black text-slate-800 uppercase text-xs">{p.specialty}<br/><span className="text-[10px] font-bold text-slate-400">{p.medicalUnit}</span></td>
                      <td className="px-6 md:px-8 py-5">
                        {p.status === 'ASSIGNED' ? (
                          <div className="flex flex-col gap-1">
                             <div className="flex items-center gap-1">
                               <span className="bg-green-50 text-imss-green px-3 py-1 rounded-full text-[9px] font-black uppercase flex items-center gap-1 w-fit"><CheckCircle2 size={10}/> {p.assignment?.fullName}</span>
                             </div>
                             <div className="flex gap-2">
                                <button onClick={() => { closeAllModals(); setEditingAssignment(p); }} className="text-[9px] font-black text-imss-gold uppercase hover:underline flex items-center gap-1"><Edit3 size={10}/> Editar Médico</button>
                                <button onClick={() => { closeAllModals(); setShowStatusMenu(p.id); setMenuType('POS'); }} className="text-[9px] font-black text-blue-600 uppercase hover:underline flex items-center gap-1"><ClipboardCheck size={10}/> Checklist</button>
                                <button onClick={() => handleDeassign(p.id)} className="text-[9px] font-black text-red-500 uppercase hover:underline">Reiniciar</button>
                             </div>
                          </div>
                        ) : <button onClick={() => { closeAllModals(); setAssigningPos(p); }} className="bg-orange-50 text-orange-600 px-4 py-1.5 rounded-full text-[9px] font-black uppercase">Asignar Médico</button>}
                      </td>
                      <td className="px-6 md:px-8 py-5">
                        {p.status === 'ASSIGNED' && (
                          <div className="flex flex-col gap-1 cursor-pointer hover:opacity-75 transition-opacity" onClick={() => { closeAllModals(); setShowStatusMenu(p.id); setMenuType('POS'); }} title="Ver Proceso Selectivo">
                            <ProgressBar percentage={getStatusPercentage(p.assignment?.processStatus)} />
                          </div>
                        )}
                      </td>
                      <td className="px-6 md:px-8 py-5 text-right">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => { closeAllModals(); setEditingItem(p); setPosForm(p); setModalType('POS'); }} className="p-2 text-slate-300 hover:text-imss-green transition-colors"><Edit3 size={16}/></button>
                          <button onClick={() => { if(confirm('¿Eliminar plaza?')) setPositions(positions.filter(x => x.id !== p.id)); }} className="p-2 text-red-100 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeTab === 'SUBSTITUTES' && (
          <>
            <div className="p-6 md:p-8 bg-slate-50 border-b flex justify-between items-center gap-4">
               <h2 className="text-xl font-black uppercase text-slate-800 tracking-tight">Cartera Suplencia</h2>
               <div className="flex gap-3">
                 <button onClick={() => exportSubstitutesToCSV(substitutes, appSettings.draftYear)} className="bg-white border border-slate-200 text-slate-600 px-4 py-3 md:px-6 md:py-4 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 hover:bg-slate-50 transition-all shadow-sm"><Download size={16}/> Reporte CSV</button>
                 <button onClick={() => { closeAllModals(); setEditingItem(null); setSubForm({ name: '', matricula: '', specialty: specialties[0], zone: 'Zona La Paz', source: 'Externo', email: '', phone: '', processStatus: { docsReceived: false, requiresCompatibility: 'NO', compatibilityDone: false, requiresAgeDispensation: 'NO', ageDispensationDone: false, requiresReentry: 'NO', reentryDone: false, commitmentLetter: false, medicalExam: false, technicalOpinion: false } }); setModalType('SUB'); }} className="bg-blue-600 text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"><Plus size={18}/> Nuevo Suplente</button>
               </div>
            </div>
            <div className="overflow-x-auto">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b">
                    <tr><th className="px-6 md:px-8 py-5">Suplente</th><th className="px-6 md:px-8 py-5">Especialidad / Zona</th><th className="px-6 md:px-8 py-5 w-48">Avance</th><th className="px-6 md:px-8 py-5 text-right">Acciones</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {substitutes.length > 0 ? substitutes.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-6 md:px-8 py-5 font-black text-slate-800 uppercase text-xs">{s.name}<br/><span className="text-slate-400 font-mono">#{s.matricula} • {s.source}</span></td>
                        <td className="px-6 md:px-8 py-5 text-[10px] font-bold text-slate-500 uppercase">{s.specialty}<br/><span className="text-imss-green font-black">{s.zone}</span></td>
                        <td className="px-6 md:px-8 py-5 cursor-pointer hover:opacity-75 transition-opacity" onClick={() => { closeAllModals(); setShowStatusMenu(s.id); setMenuType('SUB'); }} title="Ver Proceso Selectivo">
                          <ProgressBar percentage={getStatusPercentage(s.processStatus)} color="bg-blue-600" />
                        </td>
                        <td className="px-6 md:px-8 py-5 text-right flex justify-end gap-1">
                           <button onClick={() => { closeAllModals(); setShowStatusMenu(s.id); setMenuType('SUB'); }} className="p-2 text-slate-300 hover:text-blue-600 transition-colors" title="Checklist"><ClipboardCheck size={16}/></button>
                           <button onClick={() => { closeAllModals(); setEditingItem(s); setSubForm(s); setModalType('SUB'); }} className="p-2 text-slate-300 hover:text-blue-600 transition-colors"><Edit3 size={16}/></button>
                           <button onClick={() => { if(confirm('¿Eliminar suplente?')) setSubstitutes(substitutes.filter(x => x.id !== s.id)); }} className="p-2 text-red-100 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={4} className="p-10 text-center text-slate-400 font-black uppercase text-[10px]">Sin registros</td></tr>
                    )}
                  </tbody>
               </table>
            </div>
          </>
        )}

        {activeTab === 'PROSPECTS' && (
          <>
            <div className="p-6 md:p-8 bg-slate-50 border-b flex justify-between items-center gap-4">
               <h2 className="text-xl font-black uppercase text-slate-800">Prospectos</h2>
               <button onClick={() => { closeAllModals(); setEditingItem(null); setProspectForm({ name: '', specialty: specialties[0], phone: '', email: '', observations: '' }); setModalType('PROSPECT'); }} className="bg-orange-600 text-white px-6 py-3 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"><Plus size={18}/> Nuevo Prospecto</button>
            </div>
            <div className="overflow-x-auto">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b">
                    <tr><th className="px-6 md:px-8 py-5">Candidato</th><th className="px-6 md:px-8 py-5">Especialidad</th><th className="px-6 md:px-8 py-5">Obs</th><th className="px-6 md:px-8 py-5 text-right">Acciones</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {prospects.length > 0 ? prospects.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 md:px-8 py-5 font-black text-slate-800 uppercase text-xs">{p.name}<br/><span className="text-[9px] text-slate-400">{p.phone} • {p.email}</span></td>
                        <td className="px-6 md:px-8 py-5 text-[10px] font-bold text-slate-600 uppercase">{p.specialty}</td>
                        <td className="px-6 md:px-8 py-5 text-[10px] text-slate-500 italic max-w-xs truncate">{p.observations}</td>
                        <td className="px-6 md:px-8 py-5 text-right flex justify-end gap-1">
                             <button onClick={() => { closeAllModals(); setEditingItem(p); setProspectForm(p); setModalType('PROSPECT'); }} className="p-2 text-slate-300 hover:text-orange-600 transition-colors"><Edit3 size={16}/></button>
                             <button onClick={() => { if(confirm('¿Eliminar prospecto?')) setProspects(prospects.filter(x => x.id !== p.id)); }} className="p-2 text-red-100 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={4} className="p-10 text-center text-slate-400 font-black uppercase text-[10px]">Sin registros</td></tr>
                    )}
                  </tbody>
               </table>
            </div>
          </>
        )}

        {activeTab === 'LOCATIONS' && <Localities locations={locations} onChange={setLocations}/>}

        {activeTab === 'UNITS' && (
          <div className="p-6 md:p-10 space-y-8">
            <div className="flex justify-between items-center border-b pb-6">
              <h3 className="text-2xl font-black text-slate-900 uppercase">Hospitales y Unidades</h3>
              <button onClick={() => { closeAllModals(); setEditingItem(null); setUnitForm({ name: '', location: 'La Paz', zone: 'Zona La Paz', beds: 0, services: [], technology: [] }); setModalType('UNIT'); }} className="bg-slate-900 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"><Plus size={18}/> Registrar Unidad</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {units.map(u => (
                <div key={u.id} className="bg-slate-50 p-8 rounded-[2rem] border border-slate-100 group relative shadow-sm hover:shadow-md transition-all flex flex-col">
                   <h3 className="text-lg font-black text-slate-900 uppercase mb-2">{u.name}</h3>
                   <div className="space-y-2 mb-4">
                     <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1"><MapPin size={10}/> {u.location} • {u.zone}</p>
                     <p className="text-[10px] font-black uppercase tracking-widest"><span className="text-slate-400">Capacidad:</span> {u.beds} Camas</p>
                   </div>
                   <div className="flex-1 space-y-4">
                      <div>
                        <p className="text-[9px] font-black text-imss-green uppercase mb-2">Servicios Cargados ({u.services?.length || 0}):</p>
                        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto no-scrollbar">
                           {u.services?.slice(0, 5).map((s, idx) => (
                             <span key={idx} className="bg-white px-2 py-0.5 rounded border border-slate-100 text-[8px] font-bold text-slate-500 uppercase truncate max-w-[120px]">{s}</span>
                           ))}
                           {(u.services?.length || 0) > 5 && <span className="text-[8px] font-black text-slate-300">+{u.services.length - 5} MÁS</span>}
                        </div>
                      </div>
                      <div>
                        <p className="text-[9px] font-black text-bcs-ocean uppercase mb-2">Equipamiento Cargado ({u.technology?.length || 0}):</p>
                        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto no-scrollbar">
                           {u.technology?.slice(0, 5).map((t, idx) => (
                             <span key={idx} className="bg-white px-2 py-0.5 rounded border border-slate-100 text-[8px] font-bold text-slate-500 uppercase truncate max-w-[120px]">{t}</span>
                           ))}
                           {(u.technology?.length || 0) > 5 && <span className="text-[8px] font-black text-slate-300">+{u.technology.length - 5} MÁS</span>}
                        </div>
                      </div>
                   </div>
                   <div className="flex justify-end gap-2 pt-4 border-t mt-4">
                     <button onClick={() => { closeAllModals(); setEditingItem(u); setUnitForm(u); setModalType('UNIT'); }} className="p-2 text-slate-400 hover:text-slate-900 transition-colors"><Edit3 size={16}/></button>
                     <button onClick={() => { if(confirm('¿Eliminar unidad?')) setUnits(units.filter(x => x.id !== u.id)); }} className="p-2 text-red-200 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
                   </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'JUBILABLES' && (
          <div className="p-6 md:p-10 space-y-8">
            <div className="flex justify-between items-center border-b pb-6">
              <h3 className="text-2xl font-black text-slate-900 uppercase">Personal Jubilable</h3>
              <button onClick={() => { closeAllModals(); setEditingItem(null); setJubiForm({ fullName: '', matricula: '', hospital: units[0]?.name, specialty: specialties[0], antiquity: 20 }); setModalType('JUBI'); }} className="bg-amber-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg"><Plus size={18}/> Nuevo Registro</button>
            </div>
            <div className="overflow-x-auto bg-white border rounded-[2rem]">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b"><tr><th className="px-8 py-5">Médico</th><th className="px-8 py-5">Unidad / Especialidad</th><th className="px-8 py-5 text-center">Años</th><th className="px-8 py-5 text-right">Acciones</th></tr></thead>
                  <tbody className="divide-y divide-slate-50">
                    {jubilables.length > 0 ? jubilables.map(j => (
                      <tr key={j.id} className="hover:bg-slate-50 transition-colors"><td className="px-8 py-5 font-black text-slate-800 uppercase text-xs">{j.fullName}<br/><span className="text-[9px] font-mono text-slate-400 tracking-widest">MAT. {j.matricula}</span></td><td className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase">{j.hospital}<br/>{j.specialty}</td><td className="px-8 py-5 text-center font-black text-amber-600 text-lg">{j.antiquity}</td><td className="px-8 py-5 text-right flex justify-end gap-1"><button onClick={() => { closeAllModals(); setEditingItem(j); setJubiForm(j); setModalType('JUBI'); }} className="p-2 text-slate-300 hover:text-amber-600 transition-colors"><Edit3 size={16}/></button><button onClick={() => { if(confirm('¿Eliminar registro?')) setJubilables(jubilables.filter(x => x.id !== j.id)); }} className="p-2 text-red-100 hover:text-red-500 transition-colors"><Trash2 size={16}/></button></td></tr>
                    )) : (
                      <tr><td colSpan={4} className="p-10 text-center text-slate-400 font-black uppercase text-[10px]">No hay registros</td></tr>
                    )}
                  </tbody>
               </table>
            </div>
          </div>
        )}

        {activeTab === 'SPECIALTIES' && (
          <div className="p-6 md:p-10 space-y-10">
            <div className="flex justify-between items-center border-b pb-6">
              <h3 className="text-2xl font-black text-slate-900 uppercase">Especialidades</h3>
              <div className="flex gap-2">
                <input id="newSpec" type="text" placeholder="Nueva..." className="bg-slate-50 border rounded-xl px-4 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-imss-green" />
                <button onClick={() => { const v = (document.getElementById('newSpec') as HTMLInputElement).value; if(v) setSpecialties([...specialties, v]); (document.getElementById('newSpec') as HTMLInputElement).value = ''; }} className="bg-imss-green text-white p-3 rounded-xl shadow-lg transition-transform hover:scale-110"><Plus size={20}/></button>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {specialties.length > 0 ? specialties.map((s, idx) => (
                <div key={idx} className="bg-slate-50 p-4 rounded-2xl flex justify-between items-center border group shadow-sm hover:border-imss-green transition-all">
                  <span className="text-[10px] font-black uppercase text-slate-700">{s}</span>
                  <button onClick={() => setSpecialties(specialties.filter((_, i) => i !== idx))} className="text-red-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={14}/></button>
                </div>
              )) : (
                <div className="col-span-full py-10 text-center text-slate-400 font-black uppercase text-[10px]">Catálogo vacío</div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'ZONES' && (
          <div className="p-6 md:p-10 space-y-10">
            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Suplentes por zona</h3>
            <div className="bg-slate-50 p-8 rounded-[2rem] grid grid-cols-1 md:grid-cols-4 gap-6 items-end border border-slate-200 shadow-sm">
               <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Especialidad</label><select value={zoneForm.specialty} onChange={(e) => setZoneForm({...zoneForm, specialty: e.target.value})} className="w-full bg-white border rounded-xl px-4 py-3 font-bold text-xs">{specialties.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
               <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Zona</label><select value={zoneForm.zone} onChange={(e) => setZoneForm({...zoneForm, zone: e.target.value})} className="w-full bg-white border rounded-xl px-4 py-3 font-bold text-xs"><option>Zona La Paz</option><option>Zona Los Cabos</option><option>Zona Cd. Constitución</option><option>Zona Guerrero Negro</option></select></div>
               <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Cantidad</label><input type="number" value={zoneForm.count} onChange={(e) => setZoneForm({...zoneForm, count: parseInt(e.target.value)})} className="w-full bg-white border rounded-xl px-4 py-3 font-black text-xs" /></div>
               <button onClick={() => setZoneSubstitutes([...zoneSubstitutes, { ...zoneForm, id: Date.now().toString() } as ZoneSubstituteCount])} className="bg-slate-900 text-white py-4 rounded-xl text-[10px] font-black uppercase shadow-lg flex items-center justify-center gap-2 hover:bg-slate-800 transition-all"><Plus size={16}/> Registrar</button>
            </div>
            <div className="overflow-x-auto bg-white border rounded-[2rem]">
               <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase border-b"><tr><th className="px-8 py-5">Especialidad</th><th className="px-8 py-5">Zona</th><th className="px-8 py-5 text-center">Cantidad</th><th className="px-8 py-5 text-right">Acciones</th></tr></thead>
                  <tbody className="divide-y divide-slate-50">
                    {zoneSubstitutes.length > 0 ? zoneSubstitutes.map(z => (<tr key={z.id} className="hover:bg-slate-50 transition-colors"><td className="px-8 py-5 font-black uppercase text-xs">{z.specialty}</td><td className="px-8 py-5 text-[10px] font-bold text-slate-500 uppercase">{z.zone}</td><td className="px-8 py-5 text-center font-black text-blue-600 text-lg">{z.count}</td><td className="px-8 py-5 text-right"><button onClick={() => setZoneSubstitutes(zoneSubstitutes.filter(x => x.id !== z.id))} className="p-2 text-red-200 hover:text-red-500 transition-colors"><Trash2 size={16}/></button></td></tr>)) : (
                       <tr><td colSpan={4} className="p-10 text-center text-slate-400 font-black uppercase text-[10px]">No hay registros</td></tr>
                    )}
                  </tbody>
               </table>
            </div>
          </div>
        )}

        {activeTab === 'TABULATOR' && (
          <div className="p-6 md:p-10 space-y-10">
            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Parametrización del Tabulador</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.entries(salaryConfig).filter(([key])=>salaryConfig.otherHelp==null||!['rentHelpA','groceryHelp','medicalBooks'].includes(key)).map(([key, value]) => (
                <div key={key} className="bg-slate-50 p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <label className="text-[10px] font-black text-slate-400 uppercase mb-2 block">{({baseSalary:'Sueldo tabular',rentHelpB:'Ayuda de renta',concept15:'Concepto 15',isolatedZone:'Sobre sueldo',stimuli:'Estímulos',integralAttention:'Atención integral',otherHelp:'Otras ayudas · total',deductions:'Deducciones aproximadas',annualChristmasBonus:'Aguinaldo anual',annualSavingsFund:'Fondo de ahorro anual',annualCultureHelp:'Ayuda cultural anual',annualVacationPremium:'Prima vacacional anual'} as Record<string,string>)[key]||key.replace(/([A-Z])/g, ' $1')}</label>
                  <input type="number" value={value} onChange={(e) => setSalaryConfig({...salaryConfig, [key]: parseFloat(e.target.value)})} className="w-full bg-white border rounded-xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-imss-green transition-all" />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'CONTACTS' && (
          <div className="p-6 md:p-10 space-y-10">
            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Contactos de Reclutamiento</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
               {contacts.map((c, idx) => (
                 <div key={c.id} className="bg-slate-50 p-8 rounded-[2rem] border border-slate-100 space-y-6 shadow-sm group relative">
                    <div className="flex items-center gap-3 mb-2">
                       <div className="w-10 h-10 bg-imss-green text-white rounded-xl flex items-center justify-center font-black">#{idx + 1}</div>
                       <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest">Editor de Contacto</h4>
                    </div>
                    <div className="space-y-4">
                       <div><label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Nombre Completo</label><input type="text" value={c.name} onChange={(e) => setContacts(contacts.map(x => x.id === c.id ? {...x, name: e.target.value} : x))} className="w-full bg-white border border-slate-100 rounded-xl px-4 py-3 font-black text-sm uppercase outline-none focus:ring-2 focus:ring-imss-green" /></div>
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div><label className="text-[9px] font-black text-slate-400 uppercase block mb-1">WhatsApp</label><input type="tel" value={c.phone} onChange={(e) => setContacts(contacts.map(x => x.id === c.id ? {...x, phone: e.target.value} : x))} className="w-full bg-white border border-slate-100 rounded-xl px-4 py-3 font-bold text-sm outline-none focus:ring-2 focus:ring-imss-green" /></div>
                          <div><label className="text-[9px] font-black text-slate-400 uppercase block mb-1">Email</label><input type="email" value={c.email} onChange={(e) => setContacts(contacts.map(x => x.id === c.id ? {...x, email: e.target.value} : x))} className="w-full bg-white border border-slate-100 rounded-xl px-4 py-3 font-bold text-sm outline-none focus:ring-2 focus:ring-imss-green" /></div>
                       </div>
                    </div>
                 </div>
               ))}
            </div>
          </div>
        )}

        {activeTab === 'MULTIMEDIA' && (
          <div className="p-6 md:p-10 space-y-10">
            <h3 className="text-2xl font-black text-slate-900 uppercase">Contenido Multimedia (Videos)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {videoUrls.map((url, i) => (
                <div key={i} className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-3 shadow-sm">
                   <div className="flex justify-between items-center"><label className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">Video Institucional #{i+1}</label><Youtube size={14} className="text-red-600"/></div>
                   <input type="text" value={url} onChange={(e) => { const newUrls = [...videoUrls]; newUrls[i] = e.target.value; setVideoUrls(newUrls); }} placeholder="https://drive.google.com/... o https://youtube.com/..." className="w-full bg-white border rounded-xl px-4 py-3 text-[10px] font-bold outline-none focus:ring-2 focus:ring-imss-green" />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'SETTINGS' && (
          <div className="p-6 md:p-10 space-y-10">
            <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Ajustes Generales</h3>
            <div className="max-w-xs space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase block tracking-widest opacity-60">Año del Draft Actual</label>
              <input type="text" value={appSettings.draftYear} onChange={(e) => setAppSettings({...appSettings, draftYear: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 font-black text-2xl text-imss-green outline-none focus:ring-2 focus:ring-imss-green shadow-inner" />
            </div>
          </div>
        )}
      </div>

      {/* --- MODALES CON POLÍTICA DE MODAL ÚNICO --- */}
      {modalType !== 'NONE' && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-md overflow-y-auto" onClick={(e) => e.target === e.currentTarget && closeAllModals()}>
          {modalType === 'POS' && (
            <form onSubmit={savePosition} className="bg-white w-full max-w-lg rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 relative">
                <button type="button" onClick={closeAllModals} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 transition-colors"><X size={24}/></button>
                <h2 className="text-xl font-black mb-8 uppercase text-imss-green flex items-center gap-2"><Briefcase size={24}/> {editingItem ? 'Editar' : 'Nueva'} Plaza</h2>
                <div className="space-y-6">
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">No. Plaza</label><input required type="text" value={posForm.id} onChange={(e) => setPosForm({...posForm, id: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-mono font-bold" /></div>
                      <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Especialidad</label><select value={posForm.specialty} onChange={(e) => setPosForm({...posForm, specialty: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold">{specialties.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                   </div>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Unidad Médica</label><select value={posForm.medicalUnit} onChange={(e) => { const u = units.find(x => x.name === e.target.value); setPosForm({...posForm, medicalUnit: e.target.value, location: u?.location || units[0].location }); }} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold">{units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}</select></div>
                      <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Turno</label><select value={posForm.shift} onChange={(e) => setPosForm({...posForm, shift: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold"><option>Matutino</option><option>Vespertino</option><option>Nocturno</option><option>Jornada Acumulada</option></select></div>
                   </div>
                   <div className="border-t pt-6 space-y-4">
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setPosForm({...posForm, contractType: 'Definitiva'})} className={`py-3 rounded-xl text-[10px] font-black uppercase border transition-all ${posForm.contractType === 'Definitiva' ? 'bg-imss-green text-white border-imss-green' : 'bg-slate-50 text-slate-400'}`}>Definitiva</button>
                        <button type="button" onClick={() => setPosForm({...posForm, contractType: 'No Definitiva'})} className={`py-3 rounded-xl text-[10px] font-black uppercase border transition-all ${posForm.contractType === 'No Definitiva' ? 'bg-imss-green text-white border-imss-green' : 'bg-slate-50 text-slate-400'}`}>No Definitiva</button>
                      </div>
                      {posForm.contractType === 'No Definitiva' && (
                        <div className="bg-slate-50 p-4 rounded-2xl space-y-4 border">
                          <div className="flex items-center gap-3"><input type="checkbox" id="isIndefinite" checked={posForm.isIndefinite} onChange={(e) => setPosForm({...posForm, isIndefinite: e.target.checked})} className="w-4 h-4 rounded text-imss-green" /><label htmlFor="isIndefinite" className="text-xs font-black text-slate-600 uppercase">Indefinido</label></div>
                          {!posForm.isIndefinite && (<div><label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Término</label><input type="date" value={posForm.endDate} onChange={(e) => setPosForm({...posForm, endDate: e.target.value})} className="w-full bg-white border rounded-xl px-4 py-3 text-xs font-bold" /></div>)}
                          <div><label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">Motivo</label><textarea required={posForm.contractType === 'No Definitiva'} value={posForm.contractReason} onChange={(e) => setPosForm({...posForm, contractReason: e.target.value})} className="w-full bg-white border rounded-xl px-4 py-3 text-xs font-bold outline-none" rows={3}/></div>
                        </div>
                      )}
                   </div>
                </div>
                <div className="flex gap-4 pt-10 mt-8 border-t">
                  <button type="button" onClick={closeAllModals} className="flex-1 font-black text-slate-400 uppercase py-4">Cancelar</button>
                  <button type="submit" className="flex-1 bg-imss-green text-white py-4 rounded-3xl font-black uppercase shadow-xl">Guardar</button>
                </div>
            </form>
          )}

          {modalType === 'SUB' && (
            <form onSubmit={saveSubstitute} className="bg-white w-full max-w-2xl rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 relative">
               <button type="button" onClick={closeAllModals} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 transition-colors"><X size={24}/></button>
               <h2 className="text-xl font-black mb-8 uppercase text-blue-600 flex items-center gap-2"><UserPlus size={24}/> {editingItem ? 'Editar' : 'Nuevo'} Suplente</h2>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-1">
                    <label className="w-full aspect-square bg-slate-50 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:bg-slate-100 transition-colors border-slate-200 shadow-inner">
                       {selectedFiles.sub_photo ? (<div className="text-center"><CheckCircle2 className="text-blue-600 mx-auto mb-2" size={32}/><span className="text-[9px] font-black text-blue-600 uppercase">Listo</span></div>) : editingItem?.photoUrl ? (<img src={editingItem.photoUrl} className="w-full h-full object-cover rounded-3xl" />) : (<div className="text-center"><Camera size={32} className="text-slate-300 mx-auto mb-2"/><span className="text-[9px] font-black uppercase text-slate-400">Foto</span></div>)}
                       <input type="file" className="hidden" accept="image/*" onChange={(e) => setSelectedFiles({...selectedFiles, sub_photo: e.target.files?.[0] || null})} />
                    </label>
                  </div>
                  <div className="md:col-span-2 space-y-4">
                     <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Nombre</label><input name="name" required type="text" defaultValue={editingItem?.name} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-black uppercase" /></div>
                     <div className="grid grid-cols-2 gap-4">
                        <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Matrícula</label><input name="matricula" required type="text" defaultValue={editingItem?.matricula} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-mono font-bold" /></div>
                        <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Especialidad</label><select value={subForm.specialty} onChange={(e) => setSubForm({...subForm, specialty: e.target.value})} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold text-xs">{specialties.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Tipo de Suplente</label><select name="source" defaultValue={editingItem?.source || 'Externo'} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold text-xs shadow-inner"><option>Interno</option><option>Externo</option></select></div>
                        <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Zona Pertenencia</label><select name="zone" defaultValue={editingItem?.zone || 'Zona La Paz'} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold text-xs shadow-inner"><option>Zona La Paz</option><option>Zona Los Cabos</option><option>Zona Cd. Constitución</option><option>Zona Guerrero Negro</option></select></div>
                     </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Teléfono</label><input name="phone" required type="tel" defaultValue={editingItem?.phone} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold" /></div>
                        <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Correo</label><input name="email" required type="email" defaultValue={editingItem?.email} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold" /></div>
                     </div>
                  </div>
               </div>
               <div className="mt-8 space-y-6">
                 {editingItem?.assignmentDocUrl && (
                   <div className="bg-blue-50 border border-blue-200 p-4 rounded-2xl flex justify-between items-center"><div className="flex items-center gap-3"><FileText className="text-blue-600" size={20}/><span className="text-[10px] font-black text-blue-900 uppercase">Doc Actual</span></div><a href={editingItem.assignmentDocUrl} target="_blank" rel="noreferrer" className="bg-blue-600 text-white px-4 py-2 rounded-lg text-[9px] font-black uppercase flex items-center gap-2 hover:bg-blue-700"><ExternalLink size={12}/> Ver</a></div>
                 )}
                 <div className="space-y-2"><label className="text-[10px] font-black text-slate-500 uppercase">Nombramiento (PDF/JPG)</label><label className={`w-full p-6 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-colors ${selectedFiles.sub_doc ? 'bg-blue-50 border-blue-600 text-blue-600' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`}><FileText size={24} className="mb-1"/><span className="text-[9px] font-black uppercase">{selectedFiles.sub_doc ? `Archivo: ${selectedFiles.sub_doc.name}` : 'Subir Documento'}</span><input type="file" className="hidden" accept=".pdf,image/*" onChange={(e) => setSelectedFiles({...selectedFiles, sub_doc: e.target.files?.[0] || null})} /></label></div>
               </div>
               <div className="flex gap-4 pt-10 mt-8 border-t">
                 <button type="button" onClick={closeAllModals} className="flex-1 font-black text-slate-400 uppercase py-4">Cancelar</button>
                 <button type="submit" className="flex-1 bg-blue-600 text-white py-4 rounded-3xl font-black uppercase shadow-xl">Guardar</button>
               </div>
            </form>
          )}

          {modalType === 'PROSPECT' && (
            <form onSubmit={saveProspect} className="bg-white w-full max-w-lg rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 relative">
                <button type="button" onClick={closeAllModals} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 transition-colors"><X size={24}/></button>
                <h2 className="text-xl font-black mb-8 uppercase text-orange-600 flex items-center gap-2"><UserPlus size={24}/> {editingItem ? 'Editar' : 'Nuevo'} Prospecto</h2>
                <div className="space-y-6">
                   <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Nombre Completo</label><input required type="text" value={prospectForm.name} onChange={(e) => setProspectForm({...prospectForm, name: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-black uppercase shadow-inner" /></div>
                   <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Especialidad Interesada</label><select value={prospectForm.specialty} onChange={(e) => setProspectForm({...prospectForm, specialty: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold">{specialties.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div><label className="text-[10px] font-black text-imss-green uppercase mb-1 block">Teléfono (WhatsApp)</label><input required type="tel" value={prospectForm.phone} onChange={(e) => setProspectForm({...prospectForm, phone: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold" /></div>
                      <div><label className="text-[10px] font-black text-imss-green uppercase mb-1 block">Correo Electrónico</label><input required type="email" value={prospectForm.email} onChange={(e) => setProspectForm({...prospectForm, email: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold" /></div>
                   </div>
                   <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Observaciones</label><textarea value={prospectForm.observations} onChange={(e) => setProspectForm({...prospectForm, observations: e.target.value})} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 font-bold text-xs" rows={3} placeholder="Notas sobre el perfil..."></textarea></div>
                </div>
                <div className="flex gap-4 pt-10 mt-8 border-t">
                  <button type="button" onClick={closeAllModals} className="flex-1 font-black text-slate-400 uppercase py-4">Cancelar</button>
                  <button type="submit" className="flex-1 bg-orange-600 text-white py-4 rounded-3xl font-black uppercase shadow-xl">Guardar</button>
                </div>
            </form>
          )}

          {modalType === 'UNIT' && (
            <form onSubmit={saveUnit} className="bg-white w-full max-w-xl rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 relative">
               <button type="button" onClick={closeAllModals} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 transition-colors"><X size={24}/></button>
               <h2 className="text-xl font-black mb-8 uppercase text-slate-800 flex items-center gap-2"><Building2 size={24}/> Registrar Unidad</h2>
               <div className="space-y-6">
                 <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Hospital</label><input required type="text" value={unitForm.name} onChange={(e) => setUnitForm({...unitForm, name: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-black uppercase" /></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Camas</label><input required type="number" value={unitForm.beds} onChange={(e) => setUnitForm({...unitForm, beds: parseInt(e.target.value)})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-black" /></div>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Localidad</label><select value={unitForm.location} onChange={(e) => setUnitForm({...unitForm, location: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-bold"><option>La Paz</option><option>Cabo San Lucas</option><option>San José del Cabo</option><option>Cd. Constitución</option><option>Guerrero Negro</option></select></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Zona</label><select value={unitForm.zone} onChange={(e) => setUnitForm({...unitForm, zone: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-bold"><option>Zona La Paz</option><option>Zona Los Cabos</option><option>Zona Cd. Constitución</option><option>Zona Guerrero Negro</option></select></div>
                 </div>
                 <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Servicios (CSV)</label><textarea value={unitForm.services?.join(',')} onChange={(e) => setUnitForm({...unitForm, services: e.target.value.split(',').map(s => s.trim()).filter(s => s !== '')})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-bold text-xs" rows={2} placeholder="Servicio 1, Servicio 2..."></textarea></div>
                 <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Tecnología (CSV)</label><textarea value={unitForm.technology?.join(',')} onChange={(e) => setUnitForm({...unitForm, technology: e.target.value.split(',').map(t => t.trim()).filter(t => t !== '')})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-bold text-xs" rows={2} placeholder="Equipo 1, Equipo 2..."></textarea></div>
               </div>
               <div className="flex gap-4 pt-10 mt-8 border-t">
                 <button type="button" onClick={closeAllModals} className="flex-1 font-black text-slate-400 uppercase py-4">Cancelar</button>
                 <button type="submit" className="flex-1 bg-slate-900 text-white py-4 rounded-3xl font-black uppercase shadow-xl">Guardar</button>
               </div>
            </form>
          )}

          {modalType === 'JUBI' && (
            <form onSubmit={saveJubilable} className="bg-white w-full max-w-lg rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 relative">
               <button type="button" onClick={closeAllModals} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 transition-colors"><X size={24}/></button>
               <h2 className="text-xl font-black mb-8 uppercase text-amber-600 flex items-center gap-2"><HeartPulse size={24}/> Jubilables</h2>
               <div className="space-y-6">
                 <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Nombre Completo</label><input required type="text" value={jubiForm.fullName} onChange={(e) => setJubiForm({...jubiForm, fullName: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-black uppercase" /></div>
                 <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Matrícula</label><input required type="text" value={jubiForm.matricula} onChange={(e) => setJubiForm({...jubiForm, matricula: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-mono font-bold" /></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Antigüedad</label><input required type="number" value={jubiForm.antiquity} onChange={(e) => setJubiForm({...jubiForm, antiquity: parseInt(e.target.value)})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-black" /></div>
                 </div>
                 <div className="grid grid-cols-2 gap-4">
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Especialidad</label><select value={jubiForm.specialty} onChange={(e) => setJubiForm({...jubiForm, specialty: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-bold">{specialties.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase mb-1 block">Hospital</label><select value={jubiForm.hospital} onChange={(e) => setJubiForm({...jubiForm, hospital: e.target.value})} className="w-full bg-slate-50 border rounded-2xl px-6 py-4 font-bold">{units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}</select></div>
                 </div>
               </div>
               <div className="flex gap-4 pt-10 mt-8 border-t">
                 <button type="button" onClick={closeAllModals} className="flex-1 font-black text-slate-400 uppercase py-4">Cancelar</button>
                 <button type="submit" className="flex-1 bg-amber-600 text-white py-4 rounded-3xl font-black uppercase shadow-xl">Guardar</button>
               </div>
            </form>
          )}
        </div>
      )}

      {/* --- MODAL ESPECÍFICO PARA ASIGNACIÓN / EDICIÓN DE MÉDICO --- */}
      {(assigningPos || editingAssignment) && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 sm:p-6 bg-slate-900/80 backdrop-blur-md overflow-y-auto" onClick={(e) => e.target === e.currentTarget && closeAllModals()}>
           <form onSubmit={handleSaveDoctor} className="bg-white w-full max-w-2xl rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 relative">
              <button type="button" onClick={closeAllModals} className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 transition-colors"><X size={24}/></button>
              <h2 className="text-2xl font-black mb-8 uppercase text-imss-green flex items-center gap-3"><UserCheck size={28}/> {editingAssignment ? 'Actualizar' : 'Asignar'} Médico</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8 pb-8 border-b">
                  <div className="md:col-span-1">
                    <label className="w-full aspect-square bg-slate-50 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer hover:bg-slate-100 transition-colors border-slate-200 shadow-inner">
                      {selectedFiles.photo ? (<div className="text-center"><CheckCircle2 className="text-imss-green mx-auto mb-2" size={32}/><span className="text-[9px] font-black text-imss-green uppercase">Listo</span></div>) : (editingAssignment?.assignment?.photoUrl || assigningPos?.assignment?.photoUrl) ? (<img src={editingAssignment?.assignment?.photoUrl || assigningPos?.assignment?.photoUrl} className="w-full h-full object-cover rounded-3xl" />) : (<div className="text-center"><Camera size={32} className="text-slate-300 mx-auto mb-2 group-hover:text-imss-green"/><span className="text-[9px] font-black uppercase text-slate-400">Foto</span></div>)}
                      <input type="file" className="hidden" accept="image/*" onChange={(e) => setSelectedFiles({...selectedFiles, photo: e.target.files?.[0] || null})} />
                    </label>
                  </div>
                  <div className="md:col-span-2 space-y-4">
                    <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Nombre Completo</label><input name="fullName" required type="text" defaultValue={editingAssignment?.assignment?.fullName || assigningPos?.assignment?.fullName} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-black uppercase shadow-inner" /></div>
                    <div className="grid grid-cols-2 gap-4">
                       <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Matrícula</label><input name="matricula" required type="text" defaultValue={editingAssignment?.assignment?.matricula || assigningPos?.assignment?.matricula} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-mono font-bold" /></div>
                       <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Teléfono</label><input name="phone" required type="tel" defaultValue={editingAssignment?.assignment?.phone || assigningPos?.assignment?.phone} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold" /></div>
                    </div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Email Institucional</label><input name="email" required type="email" defaultValue={editingAssignment?.assignment?.email || assigningPos?.assignment?.email} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold" /></div>
                    <div><label className="text-[10px] font-black text-slate-400 uppercase block mb-1">Tipo Médico</label><select name="source" defaultValue={(editingAssignment?.assignment?.source || assigningPos?.assignment?.source) || 'Externo'} className="w-full bg-slate-50 border rounded-xl px-4 py-3 font-bold text-xs shadow-inner"><option>Interno</option><option>Externo</option></select></div>
                  </div>
               </div>
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                 <div className="space-y-3"><label className="text-[10px] font-black text-slate-500 uppercase block">1. Propuesta Digital</label>{(editingAssignment?.assignment?.proposalDocUrl || assigningPos?.assignment?.proposalDocUrl) && (<a href={editingAssignment?.assignment?.proposalDocUrl || assigningPos?.assignment?.proposalDocUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 p-3 bg-green-50 text-imss-green rounded-xl border border-green-200 text-[9px] font-black uppercase hover:bg-green-100"><ExternalLink size={14}/> Ver Actual</a>)}<label className={`w-full p-5 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-colors ${selectedFiles.proposal ? 'bg-green-50 border-imss-green text-imss-green' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`}><FileText size={20}/><span className="text-[8px] font-black uppercase">{selectedFiles.proposal ? `Nuevo: ${selectedFiles.proposal.name}` : 'Subir Propuesta'}</span><input type="file" className="hidden" accept=".pdf,image/*" onChange={(e) => setSelectedFiles({...selectedFiles, proposal: e.target.files?.[0] || null})} /></label></div>
                 <div className="space-y-3"><label className="text-[10px] font-black text-slate-500 uppercase block">2. Nombramiento</label>{(editingAssignment?.assignment?.assignmentDocUrl || assigningPos?.assignment?.assignmentDocUrl) && (<a href={editingAssignment?.assignment?.assignmentDocUrl || assigningPos?.assignment?.assignmentDocUrl} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 p-3 bg-green-50 text-imss-green rounded-xl border border-green-200 text-[9px] font-black uppercase hover:bg-green-100"><ExternalLink size={14}/> Ver Actual</a>)}<label className={`w-full p-5 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-colors ${selectedFiles.assignment ? 'bg-green-50 border-imss-green text-imss-green' : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'}`}><FileText size={20}/><span className="text-[8px] font-black uppercase">{selectedFiles.assignment ? `Nuevo: ${selectedFiles.assignment.name}` : 'Subir Nombramiento'}</span><input type="file" className="hidden" accept=".pdf,image/*" onChange={(e) => setSelectedFiles({...selectedFiles, assignment: e.target.files?.[0] || null})} /></label></div>
               </div>
               <div className="flex gap-4 pt-10 mt-8 border-t">
                 <button type="button" onClick={closeAllModals} className="flex-1 font-black text-slate-400 uppercase py-4">Cancelar</button>
                 <button type="submit" className="flex-1 bg-imss-green text-white py-4 rounded-3xl font-black uppercase shadow-2xl">Guardar</button>
               </div>
            </form>
        </div>
      )}

      {/* --- MODAL ESPECÍFICO PARA CHECKLIST / ESTATUS ADMINISTRATIVO --- */}
      {showStatusMenu && (
        <div className="fixed inset-0 z-[170] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={(e) => e.target === e.currentTarget && closeAllModals()}>
           <div className="bg-white w-full max-w-sm rounded-[2rem] sm:rounded-[3rem] shadow-2xl p-6 sm:p-10 my-auto animate-in zoom-in duration-200 max-h-[85vh] overflow-y-auto relative">
              <button onClick={closeAllModals} className="absolute top-6 right-6 p-1 hover:bg-slate-100 rounded-full transition-colors"><X size={20} /></button>
              <div className="mb-6 border-b pb-4"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Estatus Administrativo</p></div>
              {(() => {
                  let status: ProcessStatus | undefined;
                  const itemID = showStatusMenu;
                  if (menuType === 'POS') status = positions.find(x => x.id === itemID)?.assignment?.processStatus;
                  else status = substitutes.find(x => x.id === itemID)?.processStatus;
                  if (!status) return <p className="text-xs text-slate-400 italic py-4">No hay estatus registrado para este médico.</p>;
                  return (
                     <div className="space-y-2">
                        <StatusItem label="Expediente Recibido" active={status.docsReceived} onClick={() => handleToggleStatus(itemID!, 'docsReceived', !status!.docsReceived, menuType)} />
                        <StatusItem label="Carta Compromiso" active={status.commitmentLetter} onClick={() => handleToggleStatus(itemID!, 'commitmentLetter', !status!.commitmentLetter, menuType)} />
                        <StatusItem label="Examen Médico" active={status.medicalExam} onClick={() => handleToggleStatus(itemID!, 'medicalExam', !status!.medicalExam, menuType)} />
                        <StatusItem label="Opinión Técnica" active={status.technicalOpinion} onClick={() => handleToggleStatus(itemID!, 'technicalOpinion', !status!.technicalOpinion, menuType)} />

                        <div className="bg-slate-50 p-5 rounded-3xl space-y-4 border border-slate-100 mt-4">
                           <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-500 tracking-tighter"><span>Requiere Compatibilidad</span><select value={status.requiresCompatibility} onChange={(e) => handleToggleStatus(itemID!, 'requiresCompatibility', e.target.value as any, menuType)} className="bg-white border rounded px-2 py-0.5"><option>NO</option><option>SI</option></select></div>
                           {status.requiresCompatibility === 'SI' && <StatusItem label="Compatibilidad OK" active={status.compatibilityDone} onClick={() => handleToggleStatus(itemID!, 'compatibilityDone', !status!.compatibilityDone, menuType)} />}
                        </div>

                        <div className="bg-slate-50 p-5 rounded-3xl space-y-4 border border-slate-100">
                           <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-500 tracking-tighter"><span>Requiere Dispensa Edad</span><select value={status.requiresAgeDispensation} onChange={(e) => handleToggleStatus(itemID!, 'requiresAgeDispensation', e.target.value as any, menuType)} className="bg-white border rounded px-2 py-0.5"><option>NO</option><option>SI</option></select></div>
                           {status.requiresAgeDispensation === 'SI' && <StatusItem label="Dispensa OK" active={status.ageDispensationDone} onClick={() => handleToggleStatus(itemID!, 'ageDispensationDone', !status!.ageDispensationDone, menuType)} />}
                        </div>

                        <div className="bg-slate-50 p-5 rounded-3xl space-y-4 border border-slate-100">
                           <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-500 tracking-tighter"><span>Requiere Reingreso</span><select value={status.requiresReentry} onChange={(e) => handleToggleStatus(itemID!, 'requiresReentry', e.target.value as any, menuType)} className="bg-white border rounded px-2 py-0.5"><option>NO</option><option>SI</option></select></div>
                           {status.requiresReentry === 'SI' && <StatusItem label="Reingreso OK" active={status.reentryDone} onClick={() => handleToggleStatus(itemID!, 'reentryDone', !status!.reentryDone, menuType)} />}
                        </div>
                        <div className="pt-6 border-t">
                           <button onClick={closeAllModals} className="w-full bg-imss-green text-white py-4 rounded-2xl font-black uppercase text-[10px] shadow-lg">Finalizar Revisión</button>
                        </div>
                     </div>
                  );
              })()}
           </div>
        </div>
      )}

      {uploading && (
        <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-xl p-6">
           <div className="w-full max-w-md bg-white rounded-[2rem] md:rounded-[3rem] p-8 md:p-12 text-center shadow-2xl space-y-8 animate-in fade-in duration-300">
              <Loader2 className="animate-spin text-imss-green mx-auto" size={48} />
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Procesando Archivos...</h3>
              <div className="space-y-2">
                 {Object.entries(uploadProgress).map(([f, p]) => (
                    <div key={f} className="flex justify-between text-[10px] font-black uppercase text-slate-400"><span>Cargando {f}</span><span>{p}%</span></div>
                 ))}
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const StatusItem = ({ active, label, onClick }: { active: boolean, label: string, onClick: () => void }) => (
  <button onClick={onClick} className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all duration-300 ${active ? 'bg-green-50 border-imss-green text-imss-green shadow-sm' : 'bg-white border-slate-100 text-slate-400 hover:border-slate-200'}`}>
    <span className="text-[10px] font-black uppercase tracking-tighter text-left leading-tight pr-4">{label}</span>
    {active ? <div className="p-0.5 bg-imss-green rounded-full shadow-lg shadow-green-200"><CheckCircle2 size={16} className="text-white" /></div> : <div className="w-5 h-5 rounded-full border-2 border-slate-200" />}
  </button>
);

export default AdminMode;
