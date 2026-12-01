import React from 'react';
import {
  MapPin, ShieldCheck, Sun, TrendingUp, Users,
  Target, Image, Phone, Mail, Building2, Clock, DollarSign,
  ExternalLink, MessageCircle
} from 'lucide-react';

import { Position, SalaryConfig, RecruitmentContact, LocationInfo } from '../types';

interface SlideProps {
  active: boolean;
  year?: string;
}

// --- 1. TITLE SLIDE ---
export const TitleSlide: React.FC<SlideProps> = ({ active, year = '2026' }) => (
  <div className={`w-full min-h-[calc(100dvh-64px)] relative overflow-hidden transition-opacity duration-700 ${active ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}>
    <div className="absolute inset-0">
      <img
        src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=2000&auto=format&fit=crop"
        alt="Medical Background"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-imss-green via-imss-green/90 to-transparent"></div>
    </div>
    <div className="relative z-10 w-full min-h-[calc(100dvh-64px)] flex flex-col justify-center px-6 md:px-24 text-white">
      <div className="max-w-4xl space-y-6">
        <div className="inline-block border-l-4 border-imss-gold pl-4 animate-[fadeInRight_1s_ease-out]">
          <h2 className="draft-wordmark text-imss-gold font-bold tracking-[0.2em] uppercase text-sm md:text-base">DRAFT {year}</h2>
        </div>
        <h1 className="text-5xl md:text-7xl font-extrabold leading-tight tracking-tight animate-[fadeInUp_1s_ease-out_0.2s_both]">
          IMSS <br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-300">Baja California Sur</span>
        </h1>
        <p className="text-xl md:text-2xl text-gray-200 font-light max-w-2xl animate-[fadeInUp_1s_ease-out_0.4s_both]">
          Construye aquí tu mejor vida profesional. <br/><span className="font-semibold text-white">Plazas para Médicos Especialistas.</span>
        </p>
      </div>
    </div>
  </div>
);

// --- 2. SALARY SLIDE ---
export const SalarySlide: React.FC<SlideProps & { salaryConfig?: SalaryConfig }> = ({ active, salaryConfig }) => {
  const cfg = salaryConfig || { baseSalary: 12844.20, rentHelpB: 10551.52, concept15: 11697.86, isolatedZone: 4679.14, rentHelpA: 500.00, stimuli: 14544.30, groceryHelp: 400.00, integralAttention: 3860.30, medicalBooks: 4679.14, deductions: 16389.50, annualChristmasBonus: 125313.42, annualSavingsFund: 33840.25, annualCultureHelp: 37695.65, annualVacationPremium: 6031.30 };

  const formatter = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
  const totalPerceptions = cfg.baseSalary + cfg.rentHelpB + cfg.concept15 + cfg.isolatedZone + cfg.rentHelpA + cfg.stimuli + cfg.groceryHelp + cfg.integralAttention + cfg.medicalBooks;
  const netMonthly = totalPerceptions - cfg.deductions;
  const totalAnnual = cfg.annualChristmasBonus + cfg.annualSavingsFund + cfg.annualCultureHelp + cfg.annualVacationPremium;

  return (
    <div className={`w-full h-full flex flex-col items-center bg-gray-50 transition-opacity duration-500 overflow-y-auto ${active ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}>
      <div className="w-full max-w-7xl px-4 py-8 md:py-12 mx-auto flex flex-col h-full">
        <h2 className="text-3xl md:text-4xl font-bold text-imss-green mb-8 text-center uppercase tracking-tight">Propuesta Económica Mensual</h2>
        <div className="grid lg:grid-cols-12 gap-6 flex-1">
          <div className="lg:col-span-7 bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100 flex flex-col">
            <div className="bg-imss-green p-6 text-white flex justify-between items-center">
               <h3 className="text-xl font-bold">Percepciones Mensuales</h3>
               <span className="text-xs bg-white/20 px-2 py-1 rounded">Neto Estimado</span>
            </div>
            <div className="p-6 flex-1 overflow-auto">
               <table className="w-full text-sm md:text-base">
                 <tbody>
                    {[
                      ["Sueldo Tabular", cfg.baseSalary],
                      ["Ayuda de Renta (B)", cfg.rentHelpB],
                      ["Concepto 15", cfg.concept15],
                      ["Zona Aislada (50%)", cfg.isolatedZone],
                      ["Estímulos (Asist/Punt)", cfg.stimuli],
                      ["Atención Integral", cfg.integralAttention],
                      ["Otras Ayudas", cfg.rentHelpA + cfg.groceryHelp + cfg.medicalBooks],
                    ].map(([label, val], i) => (
                      <tr key={i} className="border-b border-gray-100 last:border-0">
                        <td className="py-3 text-gray-600 font-medium">{label}</td>
                        <td className="py-3 text-right font-bold text-gray-800">{formatter.format(val as number)}</td>
                      </tr>
                    ))}
                 </tbody>
               </table>
               <div className="mt-4 pt-4 border-t border-red-100 flex justify-between text-red-500 font-bold text-sm">
                  <span>(-) Deducciones Aprox.</span>
                  <span>{formatter.format(cfg.deductions)}</span>
               </div>
            </div>
            <div className="bg-slate-900 p-8 border-t flex justify-between items-center text-white">
               <span className="font-medium opacity-70">Sueldo Neto Mensual</span>
               <span className="text-4xl font-black text-imss-gold">{formatter.format(netMonthly)}</span>
            </div>
          </div>
          <div className="lg:col-span-5 flex flex-col gap-6">
             <div className="bg-white rounded-2xl shadow-lg p-8 border border-gray-100 flex-1">
                <h3 className="text-lg font-black text-bcs-ocean mb-6 flex items-center gap-2 uppercase tracking-widest"><DollarSign className="w-5 h-5" /> Beneficios Anuales</h3>
                <div className="space-y-4">
                   <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl">
                      <span className="text-gray-500 text-xs font-black uppercase tracking-tighter">Aguinaldo</span>
                      <span className="font-bold text-slate-800">{formatter.format(cfg.annualChristmasBonus)}</span>
                   </div>
                   <div className="flex justify-between items-center bg-slate-50 p-4 rounded-2xl">
                      <span className="text-gray-500 text-xs font-black uppercase tracking-tighter">Fondo de Ahorro</span>
                      <span className="font-bold text-slate-800">{formatter.format(cfg.annualSavingsFund)}</span>
                   </div>
                   <div className="mt-6 pt-6 border-t flex justify-between text-bcs-ocean font-black text-2xl uppercase">
                      <span>Total Anual</span>
                      <span>{formatter.format(totalAnnual)}</span>
                   </div>
                </div>
             </div>
             <div className="bg-gradient-to-r from-imss-gold to-yellow-600 rounded-2xl shadow-lg p-8 text-white">
                <h3 className="text-xl font-black uppercase mb-4 tracking-tighter">Sobresueldo BCS</h3>
                <p className="opacity-90 leading-relaxed text-sm font-medium">
                   Baja California Sur es de las <span className="underline decoration-white/30">pocas delegaciones</span> que otorga el <span className="font-black">50% adicional</span> por Zona Aislada, incrementando significativamente la percepción neta del especialista.
                </p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- 3. BENEFITS SLIDE ---
export const BenefitsSlide: React.FC<SlideProps> = ({ active }) => (
    <div className={`w-full h-full flex flex-col items-center justify-center p-6 bg-white transition-opacity duration-500 overflow-y-auto ${active ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}>
        <div className="max-w-6xl w-full my-auto">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">Más que un trabajo</h2>
            <p className="text-gray-500 text-lg">Descubre por qué Baja California Sur es el lugar ideal para ti.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { icon: ShieldCheck, title: "Seguridad Total", text: "Uno de los estados más seguros de México.", color: "text-blue-600" },
                { icon: Sun, title: "Calidad de Vida", text: "Aire puro, playas y contacto con la naturaleza.", color: "text-orange-600" },
                { icon: TrendingUp, title: "Desarrollo", text: "Crecimiento continuo en tu carrera médica.", color: "text-green-600" },
                { icon: Target, title: "Desafío Profesional", text: "Casos clínicos diversos y enriquecedores.", color: "text-purple-600" },
                { icon: Users, title: "Ambiente Familiar", text: "Comunidades acogedoras e ideales para familias.", color: "text-pink-600" },
                { icon: MapPin, title: "Destino Turístico", text: "Vive donde otros solo vienen de vacaciones.", color: "text-teal-600" },
              ].map((item, idx) => (
                 <div key={idx} className="bg-white border-l-4 border-gray-200 hover:border-imss-green rounded-r-xl p-6 shadow-md transition-all duration-300">
                    <div className={`mb-4 ${item.color}`}><item.icon size={32} /></div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">{item.title}</h3>
                    <p className="text-gray-600">{item.text}</p>
                 </div>
              ))}
          </div>
        </div>
    </div>
);

// --- 4. LOCATIONS SLIDE ---
export const LocationsSlide: React.FC<SlideProps & { locations: LocationInfo[] }> = ({ active, locations }) => (
    <div className={`w-full h-full flex flex-col bg-gray-50 transition-opacity duration-500 ${active ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}>
        <div className="py-8 text-center flex-none bg-white shadow-sm z-10">
           <h2 className="text-2xl md:text-3xl font-bold text-imss-green uppercase tracking-widest">Nuestras Sedes</h2>
           <p className="text-gray-500 mt-2">Hospitales y Unidades en ubicaciones privilegiadas</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 md:p-12 pb-32">
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
              {locations.map((loc, idx) => (
                 <div key={idx} className="bg-white rounded-xl p-8 shadow-md border border-gray-100 flex flex-col hover:shadow-lg transition-shadow">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-imss-light rounded-full text-imss-green"><MapPin size={24} /></div>
                        <h3 className="text-2xl font-bold text-gray-800">{loc.name}</h3>
                    </div>
                    <p className="text-gray-600 leading-relaxed mb-8 flex-1">{loc.description}</p>
                    <a href={loc.tourismUrl} target="_blank" rel="noopener noreferrer" className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gray-900 text-white rounded-lg hover:bg-imss-gold transition-colors font-medium text-sm">
                        <ExternalLink size={16} /> Ver Galería de Fotos
                    </a>
                 </div>
              ))}
           </div>
        </div>
    </div>
);

// --- 5. CONTACT SLIDE ---
export const ContactSlide: React.FC<SlideProps & { contacts: RecruitmentContact[] }> = ({ active, contacts }) => (
  <div className={`w-full h-full flex flex-col items-center justify-center bg-slate-900 transition-opacity duration-500 p-6 ${active ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}>
    <div className="max-w-4xl w-full">
      <div className="text-center mb-16">
        <h2 className="text-imss-gold text-sm font-black uppercase tracking-[0.3em] mb-4">Reclutamiento BCS</h2>
        <h3 className="text-white text-4xl md:text-5xl font-black uppercase tracking-tight">Información de Contacto</h3>
        <p className="text-slate-400 mt-4 text-lg">Estamos listos para atenderte y resolver tus dudas sobre el proceso.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {contacts.map((c) => (
          <div key={c.id} className="bg-slate-800/50 backdrop-blur-xl border border-white/5 p-10 rounded-[3rem] shadow-2xl hover:border-imss-green/30 transition-all group">
            <h4 className="text-2xl font-black text-white uppercase mb-8 leading-tight group-hover:text-imss-gold transition-colors">{c.name}</h4>

            <div className="space-y-4">
              <a
                href={`https://wa.me/52${c.phone.replace(/\s/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 bg-green-600/10 hover:bg-green-600 text-green-500 hover:text-white p-5 rounded-3xl transition-all border border-green-600/20"
              >
                <div className="p-3 bg-green-600/20 rounded-2xl"><MessageCircle size={24} /></div>
                <div>
                  <p className="text-[10px] font-black uppercase opacity-60">WhatsApp Directo</p>
                  <p className="text-lg font-bold tracking-widest">{c.phone}</p>
                </div>
              </a>

              <a
                href={`mailto:${c.email}`}
                className="flex items-center gap-4 bg-blue-600/10 hover:bg-blue-600 text-blue-400 hover:text-white p-5 rounded-3xl transition-all border border-blue-600/20"
              >
                <div className="p-3 bg-blue-600/20 rounded-2xl"><Mail size={24} /></div>
                <div>
                  <p className="text-[10px] font-black uppercase opacity-60">Correo Institucional</p>
                  <p className="text-sm font-bold truncate max-w-[200px]">{c.email}</p>
                </div>
              </a>
            </div>
          </div>
        ))}
      </div>

      <p className="text-center text-slate-500 text-[10px] font-black uppercase tracking-[0.4em] mt-16 animate-pulse">
        Draft Médico Baja California Sur
      </p>
    </div>
  </div>
);
