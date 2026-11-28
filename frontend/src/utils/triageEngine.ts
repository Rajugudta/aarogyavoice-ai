import {
  ExtractedSymptom,
  DoctorSummary,
  PatientRegistrationData,
  QueueStatus,
  TriageAssessment,
  TriageCase,
  UrgencyLevel,
} from '../types/triage';

export interface RegistrationErrors {
  fullName?: string;
  age?: string;
  phone?: string;
  consentAccepted?: string;
}

export function validatePatientRegistration(data: PatientRegistrationData): {
  valid: boolean;
  errors: RegistrationErrors;
} {
  const errors: RegistrationErrors = {};

  if (!data.fullName.trim() || data.fullName.trim().length < 2) {
    errors.fullName = 'Please enter the patient full name (at least 2 characters).';
  }

  const parsedAge = Number(data.age);
  if (!data.age.trim() || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
    errors.age = 'Enter a valid age between 0 and 120.';
  }

  const digits = data.phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    errors.phone = 'Enter a valid mobile number (7 to 15 digits).';
  }

  if (!data.consentAccepted) {
    errors.consentAccepted = 'Please confirm patient consent for voice triage screening.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const EMERGENCY_PATTERNS = [
  { regex: /\b(?:heart attack|myocardial infarction|cardiac arrest)\b/i, flag: 'Possible acute cardiac emergency', symptom: 'Possible Cardiac Emergency' },
  { regex: /chest\s*(pain|tightness|pressure|heaviness)/i, flag: 'Acute chest pain or pressure', symptom: 'Chest Pain' },
  { regex: /(shortness of breath|can'?t breathe|difficulty breathing|gasping)/i, flag: 'Acute respiratory distress', symptom: 'Dyspnea' },
  { regex: /(left arm|jaw|radiating|sweating|diaphoresis)/i, flag: 'Cardiac radiation / diaphoresis', symptom: 'Radiating Pain' },
  { regex: /(unconscious|fainted|passed out|seizure|convulsion)/i, flag: 'Altered consciousness or seizure', symptom: 'Syncope / Seizure' },
  { regex: /(slurred speech|face droop|arm weakness|stroke|paralysis)/i, flag: 'Focal neurological deficit (FAST)', symptom: 'Neurological Deficit' },
  { regex: /(severe bleeding|hemorrhage|vomiting blood|coughing blood)/i, flag: 'Active severe hemorrhage', symptom: 'Hemorrhage' },
  { regex: /(anaphylaxis|throat swelling|tongue swelling|severe allergic)/i, flag: 'Airway compromise / anaphylaxis risk', symptom: 'Airway Swelling' },
];

const URGENT_PATTERNS = [
  { regex: /(high fever|fever\s*(of|above)?\s*10[2-9]|rigors|chills)/i, symptom: 'High Fever' },
  { regex: /(persistent vomiting|dehydration|unable to keep fluids)/i, symptom: 'Persistent Emesis' },
  { regex: /(fracture|broken bone|dislocated|deep cut|laceration)/i, symptom: 'Acute Trauma / Laceration' },
  { regex: /(abdominal pain|stomach pain|appendicitis|flank pain)/i, symptom: 'Acute Abdominal Pain' },
  { regex: /(wheezing|asthma flare|productive cough)/i, symptom: 'Bronchospasm / Cough' },
  { regex: /(dizziness|vertigo|blurred vision)/i, symptom: 'Vertigo / Visual Change' },
];

const STANDARD_PATTERNS = [
  { regex: /\bfever\b/i, symptom: 'Fever' },
  { regex: /\b(?:cancer|tumou?r|oncology|chemotherapy|radiotherapy)\b/i, symptom: 'Cancer-related concern' },
  { regex: /(migraine|headache|throbbing head)/i, symptom: 'Headache / Migraine' },
  { regex: /(earache|ear pain|sore throat|tonsillitis)/i, symptom: 'ENT Inflammation' },
  { regex: /(rash|hives|itching|skin irritation)/i, symptom: 'Dermatitis / Rash' },
  { regex: /(back pain|sprain|joint pain|muscle ache)/i, symptom: 'Musculoskeletal Pain' },
  { regex: /(urinary|burning urination|uti)/i, symptom: 'Urinary Discomfort' },
];

const SELFCARE_PATTERNS = [
  { regex: /(mild cold|runny nose|sneezing|stuffy nose)/i, symptom: 'Mild Upper Respiratory Symptoms' },
  { regex: /(mild fatigue|tired|dry skin|minor scrape)/i, symptom: 'Minor Self-Limiting Complaint' },
  { regex: /(prescription refill|routine check|follow[- ]?up)/i, symptom: 'Routine Consultation' },
];

function extractDuration(text: string): string {
  const match = text.match(/(\d+\s*(?:minutes?|mins?|hours?|hrs?|days?|weeks?))/i);
  return match ? match[1] : 'Recent onset';
}

export function createDoctorSummary(
  patient: TriageCase['patient'],
  transcript: string,
  assessment: TriageAssessment,
  queueToken: string
): DoctorSummary {
  const providedDurations = assessment.extractedSymptoms
    .map((symptom) => symptom.duration)
    .filter((duration) => duration && duration !== 'Not provided');
  const transcriptDuration = transcript.match(/\b(?:for|since)\s+([^,.]+)/i)?.[1];
  const severity = (['High', 'Moderate', 'Mild'] as const).find((level) =>
    assessment.extractedSymptoms.some((symptom) => symptom.severity === level)
  );

  return {
    patientName: patient.fullName,
    age: patient.age,
    symptoms: transcript.trim() || 'Not recorded',
    duration: [...new Set(providedDurations)].join(', ') || transcriptDuration || 'Not specified',
    severity: severity ?? 'Not specified',
    extractedSymptoms: assessment.extractedSymptoms,
    triageLevel: assessment.urgency,
    recommendedDepartment: assessment.recommendedDepartment,
    queueToken,
  };
}

export function evaluateClinicalRules(
  transcript: string,
  patientAge?: number
): TriageAssessment {
  const cleanText = transcript.trim();
  const duration = extractDuration(cleanText);

  const redFlags: string[] = [];
  const extractedSymptoms: ExtractedSymptom[] = [];

  for (const item of EMERGENCY_PATTERNS) {
    if (item.regex.test(cleanText)) {
      redFlags.push(item.flag);
      if (!extractedSymptoms.some((s) => s.name === item.symptom)) {
        extractedSymptoms.push({ name: item.symptom, severity: 'High', duration });
      }
    }
  }

  for (const item of URGENT_PATTERNS) {
    if (item.regex.test(cleanText) && !extractedSymptoms.some((s) => s.name === item.symptom)) {
      extractedSymptoms.push({ name: item.symptom, severity: 'Moderate', duration });
    }
  }

  for (const item of STANDARD_PATTERNS) {
    if (
      item.symptom === 'Fever' &&
      (extractedSymptoms.some((s) => s.name === 'High Fever') ||
        /\b(?:no|without)\s+(?:a\s+)?fever\b/i.test(cleanText))
    ) {
      continue;
    }
    if (item.regex.test(cleanText) && !extractedSymptoms.some((s) => s.name === item.symptom)) {
      extractedSymptoms.push({ name: item.symptom, severity: 'Moderate', duration });
    }
  }

  for (const item of SELFCARE_PATTERNS) {
    if (item.regex.test(cleanText) && !extractedSymptoms.some((s) => s.name === item.symptom)) {
      extractedSymptoms.push({ name: item.symptom, severity: 'Mild', duration });
    }
  }

  if (extractedSymptoms.length === 0) {
    extractedSymptoms.push({
      name: cleanText.length > 40 ? 'General Systemic Symptoms' : cleanText || 'Unspecified Symptoms',
      severity: 'Moderate',
      duration,
    });
  }

  let urgency: UrgencyLevel = 'Standard';
  let acuityScore = 3;
  let recommendedDepartment = 'General Medicine · Outpatient Suite B';
  let assignedDoctor = 'Dr. Vikram Mehta';
  let roomNumber = 'Suite B-04';
  let estimatedWaitMinutes = 22;

  const isPediatricOrSenior = patientAge !== undefined && (patientAge < 5 || patientAge >= 70);

  if (redFlags.length > 0) {
    urgency = 'Emergency';
    acuityScore = redFlags.length >= 2 ? 1 : 2;
    recommendedDepartment =
      /chest|cardiac|heart attack|infarction|arm/i.test(cleanText)
        ? 'Cardiology · Emergency Bay 1'
        : 'Emergency Medicine · Resuscitation Bay 2';
    assignedDoctor = 'Dr. Priya Sharma';
    roomNumber = 'ER Bay 01';
    estimatedWaitMinutes = 0;
  } else if (extractedSymptoms.some((s) => s.severity === 'Moderate') && URGENT_PATTERNS.some((p) => p.regex.test(cleanText))) {
    urgency = 'Urgent';
    acuityScore = isPediatricOrSenior ? 2 : 3;
    recommendedDepartment = /fever|cough|wheezing/i.test(cleanText)
      ? 'Pulmonology & Acute Care · Rapid Unit'
      : 'Acute Care · Fast-Track Clinic';
    assignedDoctor = 'Dr. Vikram Mehta';
    roomNumber = 'Fast-Track 03';
    estimatedWaitMinutes = isPediatricOrSenior ? 8 : 12;
  } else if (
    SELFCARE_PATTERNS.some((p) => p.regex.test(cleanText)) &&
    !extractedSymptoms.some((symptom) => symptom.severity === 'Moderate')
  ) {
    urgency = 'Self-Care';
    acuityScore = 5;
    recommendedDepartment = 'Tele-Nurse & Pharmacy Desk';
    assignedDoctor = 'Nurse Kavita Rao';
    roomNumber = 'Wellness Desk 02';
    estimatedWaitMinutes = 15;
  } else if (/\b(?:cancer|tumou?r|oncology|chemotherapy|radiotherapy)\b/i.test(cleanText)) {
    urgency = 'Standard';
    acuityScore = 3;
    recommendedDepartment = 'Oncology · Specialty Clinic';
    assignedDoctor = 'Oncology Intake';
    roomNumber = 'Oncology Clinic';
    estimatedWaitMinutes = 22;
  }

  const chiefComplaint =
    extractedSymptoms
      .slice(0, 2)
      .map((s) => s.name)
      .join(' & ') || 'Symptom Assessment';

  const clinicalSummary =
    urgency === 'Emergency'
      ? `Immediate high-acuity escalation triggered for ${chiefComplaint.toLowerCase()} (${duration}). Red flags identified: ${redFlags.join('; ')}. Bypass standard queue for immediate clinician stabilization.`
      : urgency === 'Urgent'
        ? `Patient reports ${chiefComplaint.toLowerCase()} persisting for ${duration}. Prioritized for rapid acute evaluation and targeted diagnostic screening.`
        : urgency === 'Self-Care'
          ? `Low-acuity presentation consistent with ${chiefComplaint.toLowerCase()} (${duration}). No acute red flags observed during voice screening.`
          : `Moderate outpatient presentation for ${chiefComplaint.toLowerCase()} (${duration}). Scheduled in standard clinical queue with vital sign verification at intake.`;

  const patientGuidance =
    urgency === 'Emergency'
      ? 'Please remain seated or accept immediate wheelchair assistance. An emergency clinician is alerted and meeting you at ER Bay 01 immediately.'
      : urgency === 'Urgent'
        ? 'Please proceed to the Fast-Track reception zone. Inform staff immediately if dizziness, pain, or breathing difficulty worsens.'
        : urgency === 'Self-Care'
          ? 'Hydrate well and rest while waiting for brief nurse verification and symptom-relief guidance.'
          : 'Check in at Outpatient Suite B with your digital queue pass. Standard vitals will be recorded prior to consultation.';

  const followUpQuestions =
    urgency === 'Emergency'
      ? [
          'Are you currently experiencing lightheadedness or cold sweats?',
          'Have you taken any aspirin, nitroglycerin, or emergency medication today?',
        ]
      : [
          'Have your symptoms worsened in intensity over the last 6 hours?',
          'Are you currently taking any prescription medications or fever reducers?',
        ];

  return {
    urgency,
    acuityScore,
    confidence: redFlags.length > 0 ? 96 : 91,
    chiefComplaint,
    extractedSymptoms,
    redFlags,
    recommendedDepartment,
    assignedDoctor,
    roomNumber,
    estimatedWaitMinutes,
    clinicalSummary,
    patientGuidance,
    followUpQuestions,
    analysisSource: 'clinical-protocol',
  };
}

export function selectSafeTriageAssessment(
  fastApiAssessment: TriageAssessment,
  localAssessment: TriageAssessment
): TriageAssessment {
  const urgencyRank: Record<UrgencyLevel, number> = {
    Emergency: 0,
    Urgent: 1,
    Standard: 2,
    'Self-Care': 3,
  };
  const localHasHigherPriority =
    urgencyRank[localAssessment.urgency] < urgencyRank[fastApiAssessment.urgency];
  const localHasSpecificDepartment =
    localAssessment.recommendedDepartment !== 'General Medicine · Outpatient Suite B' &&
    urgencyRank[localAssessment.urgency] <= urgencyRank[fastApiAssessment.urgency];

  return localHasHigherPriority || localHasSpecificDepartment
    ? { ...localAssessment, analysisSource: 'clinical-protocol' }
    : fastApiAssessment;
}

export function generateQueueToken(existingCases: TriageCase[], urgency: UrgencyLevel): string {
  const maxNum = existingCases.reduce((max, item) => {
    const match = item.token.match(/(\d+)$/);
    const num = match ? Number(match[1]) : 100;
    return Math.max(max, num);
  }, 100);
  const nextNum = maxNum + 1;
  const prefix = urgency === 'Emergency' ? 'ER' : 'AV';
  return `#${prefix}-${nextNum}`;
}

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Emergency: 0,
  Urgent: 1,
  Standard: 2,
  'Self-Care': 3,
};

const STATUS_RANK: Record<QueueStatus, number> = {
  'In Consultation': 0,
  Waiting: 1,
  Discharged: 2,
};

export function filterAndSortQueue(
  cases: TriageCase[],
  urgencyFilter: UrgencyLevel | 'All',
  statusFilter: QueueStatus | 'All',
  searchQuery: string
): TriageCase[] {
  const q = searchQuery.trim().toLowerCase();

  return cases
    .filter((item) => {
      if (urgencyFilter !== 'All' && item.assessment.urgency !== urgencyFilter) {
        return false;
      }
      if (statusFilter !== 'All' && item.status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          item.token,
          item.patient.fullName,
          item.assessment.chiefComplaint,
          item.assessment.recommendedDepartment,
          item.assessment.assignedDoctor,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    })
    .sort((a, b) => {
      const statusDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (statusDiff !== 0) return statusDiff;
      const urgencyDiff = URGENCY_RANK[a.assessment.urgency] - URGENCY_RANK[b.assessment.urgency];
      if (urgencyDiff !== 0) return urgencyDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
}

export interface QueueMetrics {
  totalCases: number;
  activeWaiting: number;
  inConsultation: number;
  dischargedCount: number;
  emergencyCount: number;
  urgentCount: number;
  standardCount: number;
  selfCareCount: number;
  avgQueuePosition: number;
  avgAcuityScore: number;
}

export function calculateQueueMetrics(cases: TriageCase[]): QueueMetrics {
  const active = cases.filter((c) => c.status !== 'Discharged');
  const inConsultation = cases.filter((c) => c.status === 'In Consultation').length;
  const dischargedCount = cases.filter((c) => c.status === 'Discharged').length;

  const emergencyCount = cases.filter((c) => c.assessment.urgency === 'Emergency').length;
  const urgentCount = cases.filter((c) => c.assessment.urgency === 'Urgent').length;
  const standardCount = cases.filter((c) => c.assessment.urgency === 'Standard').length;
  const selfCareCount = cases.filter((c) => c.assessment.urgency === 'Self-Care').length;

  const queuedCases = cases.filter((c) => c.queuePosition !== undefined);
  const avgQueuePosition =
    queuedCases.length > 0
      ? Math.round(
          queuedCases.reduce((sum, c) => sum + (c.queuePosition ?? 0), 0) / queuedCases.length
        )
      : 0;

  const avgAcuityScore =
    cases.length > 0
      ? Number(
          (
            cases.reduce((sum, c) => sum + c.assessment.acuityScore, 0) / cases.length
          ).toFixed(1)
        )
      : 0;

  return {
    totalCases: cases.length,
    activeWaiting: active.length,
    inConsultation,
    dischargedCount,
    emergencyCount,
    urgentCount,
    standardCount,
    selfCareCount,
    avgQueuePosition,
    avgAcuityScore,
  };
}

function escapeCsvField(value: string | number | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCasesToCsv(cases: TriageCase[]): string {
  const headers = [
    'Token',
    'Patient Name',
    'Age',
    'Gender',
    'Language',
    'Urgency',
    'Acuity ESI',
    'Chief Complaint',
    'Department',
    'Assigned Physician',
    'Wait Minutes',
    'Status',
    'Created At',
  ];

  const rows = cases.map((c) =>
    [
      c.token,
      c.patient.fullName,
      c.patient.age,
      c.patient.gender,
      c.patient.language,
      c.assessment.urgency,
      c.assessment.acuityScore,
      c.assessment.chiefComplaint,
      c.assessment.recommendedDepartment,
      c.assessment.assignedDoctor,
      c.assessment.estimatedWaitMinutes,
      c.status,
      c.createdAt,
    ]
      .map(escapeCsvField)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
