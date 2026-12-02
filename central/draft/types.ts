
export type PositionStatus = 'AVAILABLE' | 'ASSIGNED';
export type DoctorSource = 'Interno' | 'Externo';

export interface ProcessStatus {
  docsReceived: boolean;
  requiresCompatibility: 'SI' | 'NO';
  compatibilityDone: boolean;
  requiresAgeDispensation: 'SI' | 'NO';
  ageDispensationDone: boolean;
  requiresReentry: 'SI' | 'NO';
  reentryDone: boolean;
  commitmentLetter: boolean;
  medicalExam: boolean;
  technicalOpinion: boolean;
}

export interface RecruitmentContact {
  id: string;
  name: string;
  phone: string;
  email: string;
}

export interface AppSettings {
  draftYear: string;
}

export interface DoctorAssignment {
  fullName: string;
  matricula: string;
  email: string;
  phone: string;
  assignmentDate: string;
  source: DoctorSource;
  photoUrl?: string;
  proposalDocUrl?: string;
  assignmentDocUrl?: string;
  processStatus: ProcessStatus;
}

export interface MedicalUnit {
  id: string;
  name: string;
  location: string;
  zone: string;
  beds: number;
  level: string;
  services: string[];
  technology: string[];
}

export interface JubilableRecord {
  id: string;
  hospital: string;
  specialty: string;
  matricula: string;
  fullName: string;
  antiquity: number;
}

export interface ZoneSubstituteCount {
  id: string;
  specialty: string;
  zone: string;
  count: number;
}

export interface Position {
  id: string;
  specialty: string;
  location: string;
  medicalUnit: string;
  shift: string;
  contractType: "Definitiva" | "No Definitiva" | "Por validar";
  category?: string;
  service?: string;
  departmentCode?: string;
  department?: string;
  adscription?: string;
  promotionUnit?: string;
  contractReason?: string;
  endDate?: string;
  isIndefinite?: boolean;
  status: PositionStatus;
  assignment?: DoctorAssignment;
}

export interface Substitute {
  id: string;
  name: string;
  matricula: string;
  specialty: string;
  medicalUnit: string;
  zone: string;
  email: string;
  phone: string;
  source: DoctorSource;
  photoUrl?: string;
  assignmentDocUrl?: string;
  processStatus: ProcessStatus;
}

export interface Prospect {
  id: string;
  name: string;
  specialty: string;
  phone: string;
  email: string;
  observations: string;
  createdAt: string;
}

export interface LocationInfo {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  tourismUrl: string;
}

export interface SalaryConfig {
  otherHelp?: number;
  baseSalary: number;
  rentHelpB: number;
  concept15: number;
  isolatedZone: number;
  rentHelpA: number;
  stimuli: number;
  groceryHelp: number;
  integralAttention: number;
  medicalBooks: number;
  deductions: number;
  annualChristmasBonus: number;
  annualSavingsFund: number;
  annualCultureHelp: number;
  annualVacationPremium: number;
}

export type UserMode = 'PUBLIC' | 'ADMIN' | 'REPORTS';
