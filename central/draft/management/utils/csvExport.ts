
import { Position, Substitute, ProcessStatus } from "../../types";

const mapBool = (val: boolean | string) => {
  if (typeof val === 'string') return val === 'SI' ? 'Sí' : 'No';
  return val ? 'Sí' : 'No';
};

const getChecklistColumns = (status?: ProcessStatus|null) => {
  status=status||{} as ProcessStatus;
  return [
    mapBool(status.docsReceived),
    mapBool(status.commitmentLetter),
    mapBool(status.medicalExam),
    mapBool(status.technicalOpinion),
    status.requiresCompatibility === 'SI' ? mapBool(status.compatibilityDone) : 'No',
    status.requiresAgeDispensation === 'SI' ? mapBool(status.ageDispensationDone) : 'No',
    status.requiresReentry === 'SI' ? mapBool(status.reentryDone) : 'No'
  ];
};

const CHECKLIST_HEADERS = [
  "Proceso selectivo - Expediente",
  "Proceso selectivo - Carta Compromiso",
  "Proceso selectivo - Examen Médico",
  "Proceso selectivo - Opinión Técnica",
  "Proceso selectivo - Compatibilidad",
  "Proceso selectivo - Dispensa Edad",
  "Proceso selectivo - Reingreso"
];

const csvCell=(value:any)=>{let s=String(value??'');if(typeof value==='string'&&/^[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
const triggerDownload = (csvContent: string, fileName: string) => {
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute("download", fileName);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};

export const exportPositionsToCSV = (positions: Position[], year: string) => {
  const headers = [
    "ID Plaza", "Especialidad", "Hospital", "Localidad", "Turno", "Contrato", "Motivo No Definitiva", "Estatus",
    "Médico", "Matrícula", "Tipo", "Teléfono", "Email",
    ...CHECKLIST_HEADERS
  ];

  const rows = positions.map(p => {
    const checklist = p.assignment
      ? getChecklistColumns(p.assignment.processStatus)
      : Array(CHECKLIST_HEADERS.length).fill("No");

    return [
      p.id,
      p.specialty,
      p.medicalUnit,
      p.location,
      p.shift,
      p.contractType,
      p.contractReason || "",
      p.status,
      p.assignment?.fullName || "",
      p.assignment?.matricula || "",
      p.assignment?.source || "",
      p.assignment?.phone || "",
      p.assignment?.email || "",
      ...checklist
    ];
  });

  const csvContent = [headers.join(","), ...rows.map(row => row.map(csvCell).join(","))].join("\n");
  triggerDownload(csvContent, `Plazas_Draft_BCS_${year}.csv`);
};

export const exportSubstitutesToCSV = (substitutes: Substitute[], year: string) => {
  const headers = [
    "Nombre", "Matrícula", "Tipo", "Especialidad", "Zona", "Hospital", "Email", "Teléfono",
    ...CHECKLIST_HEADERS
  ];

  const rows = substitutes.map(s => {
    const checklist = getChecklistColumns(s.processStatus);
    return [
      s.name,
      s.matricula,
      s.source || "Externo",
      s.specialty,
      s.zone,
      s.medicalUnit || "NA",
      s.email,
      s.phone,
      ...checklist
    ];
  });

  const csvContent = [headers.join(","), ...rows.map(row => row.map(csvCell).join(","))].join("\n");
  triggerDownload(csvContent, `Cartera_Suplentes_${year}.csv`);
};

export const exportAssignedToCSV = (positions: Position[], year: string) => {
  const assigned = positions.filter(p => p.status === 'ASSIGNED');
  const headers = [
    "Médico", "Matrícula", "Tipo", "Especialidad", "Hospital", "Turno",
    ...CHECKLIST_HEADERS
  ];

  const rows = assigned.map(p => [
    p.assignment?.fullName,
    p.assignment?.matricula,
    p.assignment?.source || "",
    p.specialty,
    p.medicalUnit,
    p.shift,
    ...getChecklistColumns(p.assignment!.processStatus)
  ]);

  const csvContent = [headers.join(","), ...rows.map(row => row.map(csvCell).join(","))].join("\n");
  triggerDownload(csvContent, `Medicos_Captados_${year}.csv`);
};

export const exportSummaryToCSV = (data: any[], year: string) => {
  const headers = ["Especialidad", "Total Plazas", "Cubiertas", "Vacantes", "Suplentes"];
  const csvContent = [headers.join(","), ...data.map(d => [d.specialty,d.total,d.covered,d.vacant,d.subs].map(csvCell).join(","))].join("\n");
  triggerDownload(csvContent, `Resumen_Especialidades_${year}.csv`);
};
