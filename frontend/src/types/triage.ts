export type UrgencyLevel = 'Emergency' | 'Urgent' | 'Standard' | 'Self-Care';

export type QueueStatus = 'Waiting' | 'In Consultation' | 'Discharged';

export type AppView =
  | 'landing'
  | 'register'
  | 'voice'
  | 'result'
  | 'ticket'
  | 'doctor'
  | 'reports'
  | 'settings';

export type PreferredLanguage =
  | 'English'
  | 'Kannada';

export interface PatientRegistrationData {
  fullName: string;
  age: string;
  gender: 'Female' | 'Male' | 'Non-Binary' | 'Prefer not to say';
  phone: string;
  language: PreferredLanguage;
  knownConditions: string;
  consentAccepted: boolean;
}

export interface ExtractedSymptom {
  name: string;
  severity: 'High' | 'Moderate' | 'Mild';
  duration: string;
}

export interface TranscriptEntry {
  id: string;
  speaker: 'Patient' | 'AarogyaVoice';
  text: string;
  timestamp: string;
}

export interface TriageAssessment {
  urgency: UrgencyLevel;
  acuityScore: number; // 1 (Critical) to 5 (Non-urgent)
  confidence?: number; // 0-100 when supplied by the analysis service
  chiefComplaint: string;
  extractedSymptoms: ExtractedSymptom[];
  redFlags: string[];
  recommendedDepartment: string;
  assignedDoctor: string;
  roomNumber: string;
  estimatedWaitMinutes?: number;
  clinicalSummary: string;
  patientGuidance: string;
  followUpQuestions: string[];
  analysisSource: 'fastapi' | 'clinical-protocol';
}

export interface DoctorSummary {
  patientName: string;
  age: number;
  symptoms: string;
  duration: string;
  severity: string;
  extractedSymptoms: ExtractedSymptom[];
  triageLevel: UrgencyLevel;
  recommendedDepartment: string;
  queueToken: string;
}

export interface TriageCase {
  id: string;
  token: string;
  queuePosition?: number;
  patient: {
    fullName: string;
    age: number;
    gender: PatientRegistrationData['gender'];
    phone: string;
    language: string;
    knownConditions: string;
  };
  transcript: TranscriptEntry[];
  rawTranscriptText: string;
  assessment: TriageAssessment;
  status: QueueStatus;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  doctorSummary?: DoctorSummary;
}

export interface TriageSettings {
  defaultLanguage: PreferredLanguage;
  voiceSensitivity: 'Standard' | 'High' | 'Clinical Quiet';
  autoEscalateEmergency: boolean;
  ttsVoiceEnabled: boolean;
  reducedMotion: boolean;
  darkMode: boolean;
  clinicName: string;
}
