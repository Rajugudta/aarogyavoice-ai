import { TriageCase, TriageSettings } from '../types/triage';

export const DEFAULT_SETTINGS: TriageSettings = {
  defaultLanguage: 'English',
  voiceSensitivity: 'High',
  autoEscalateEmergency: true,
  ttsVoiceEnabled: true,
  reducedMotion: false,
  darkMode: false,
  clinicName: 'AarogyaVoice Metro Medical Hub',
};

export const SEED_CASES: TriageCase[] = [
  {
    id: 'case-101',
    token: '#ER-101',
    patient: {
      fullName: 'Rajeshwari Iyer',
      age: 64,
      gender: 'Female',
      phone: '+91 98201 44120',
      language: 'Tamil',
      knownConditions: 'Type 2 Diabetes, Hypertension',
    },
    transcript: [
      {
        id: 't-1',
        speaker: 'AarogyaVoice',
        text: 'Hello Rajeshwari. Please describe what brought you in today and when it started.',
        timestamp: '08:42',
      },
      {
        id: 't-2',
        speaker: 'Patient',
        text: 'I started feeling heavy chest tightness about 25 minutes ago, radiating to my left shoulder, with sweating and shortness of breath.',
        timestamp: '08:42',
      },
    ],
    rawTranscriptText:
      'Heavy chest tightness for 25 minutes radiating to left shoulder with sweating and shortness of breath.',
    assessment: {
      urgency: 'Emergency',
      acuityScore: 1,
      confidence: 98,
      chiefComplaint: 'Chest Tightness & Dyspnea',
      extractedSymptoms: [
        { name: 'Chest Tightness', severity: 'High', duration: '25 minutes' },
        { name: 'Left Shoulder Radiation', severity: 'High', duration: '25 minutes' },
        { name: 'Dyspnea & Diaphoresis', severity: 'High', duration: '20 minutes' },
      ],
      redFlags: [
        'Acute chest pain or pressure',
        'Cardiac radiation / diaphoresis',
        'Acute respiratory distress',
      ],
      recommendedDepartment: 'Cardiology · Emergency Bay 1',
      assignedDoctor: 'Dr. Priya Sharma',
      roomNumber: 'ER Bay 01',
      estimatedWaitMinutes: 0,
      clinicalSummary:
        '64F with T2DM/HTN reporting 25-min substernal chest tightness with shoulder radiation, diaphoresis, and dyspnea. Immediate 12-lead ECG and troponin protocol initiated.',
      patientGuidance:
        'Immediate wheelchair transfer to Emergency Bay 1. Dr. Priya Sharma has been notified.',
      followUpQuestions: [
        'Have you taken aspirin or prescribed nitrates in the past hour?',
        'Are you feeling faint or dizzy right now?',
      ],
      analysisSource: 'clinical-protocol',
    },
    status: 'In Consultation',
    createdAt: '2026-11-27T08:42:00.000Z',
    updatedAt: '2026-11-27T08:43:00.000Z',
  },
  {
    id: 'case-102',
    token: '#AV-102',
    patient: {
      fullName: 'Kabir Malhotra',
      age: 9,
      gender: 'Male',
      phone: '+91 98114 78209',
      language: 'Hindi',
      knownConditions: 'Mild childhood asthma',
    },
    transcript: [
      {
        id: 't-3',
        speaker: 'AarogyaVoice',
        text: 'Please share the main symptoms and how long they have been present.',
        timestamp: '08:55',
      },
      {
        id: 't-4',
        speaker: 'Patient',
        text: 'My son has a high fever of 103 since last night with wheezing and persistent coughing.',
        timestamp: '08:55',
      },
    ],
    rawTranscriptText:
      'High fever of 103 since last night with wheezing and persistent coughing.',
    assessment: {
      urgency: 'Urgent',
      acuityScore: 2,
      confidence: 94,
      chiefComplaint: 'High Fever & Pediatric Wheezing',
      extractedSymptoms: [
        { name: 'High Fever (103°F)', severity: 'High', duration: '12 hours' },
        { name: 'Bronchospasm / Wheezing', severity: 'Moderate', duration: '12 hours' },
      ],
      redFlags: [],
      recommendedDepartment: 'Pulmonology & Acute Care · Rapid Unit',
      assignedDoctor: 'Dr. Vikram Mehta',
      roomNumber: 'Fast-Track 02',
      estimatedWaitMinutes: 7,
      clinicalSummary:
        '9M with mild asthma history presenting with 103°F fever and audible wheezing since previous evening. Prioritized for pulse oximetry and nebulization check.',
      patientGuidance:
        'Proceed to Fast-Track Room 02. Keep rescue inhaler handy and alert nurse if breathing accelerates.',
      followUpQuestions: [
        'Has he used a bronchodilator inhaler this morning?',
        'Is he able to drink fluids comfortably?',
      ],
      analysisSource: 'clinical-protocol',
    },
    status: 'Waiting',
    createdAt: '2026-11-27T08:55:00.000Z',
    updatedAt: '2026-11-27T08:55:00.000Z',
  },
  {
    id: 'case-103',
    token: '#AV-103',
    patient: {
      fullName: 'Ananya Chatterjee',
      age: 34,
      gender: 'Female',
      phone: '+91 97480 22319',
      language: 'Bengali',
      knownConditions: 'Episodic migraines',
    },
    transcript: [
      {
        id: 't-5',
        speaker: 'Patient',
        text: 'Throbbing unilateral migraine headache for 5 hours with mild light sensitivity.',
        timestamp: '09:04',
      },
    ],
    rawTranscriptText:
      'Throbbing unilateral migraine headache for 5 hours with mild light sensitivity.',
    assessment: {
      urgency: 'Standard',
      acuityScore: 4,
      confidence: 92,
      chiefComplaint: 'Unilateral Migraine Headache',
      extractedSymptoms: [
        { name: 'Migraine / Photophobia', severity: 'Moderate', duration: '5 hours' },
      ],
      redFlags: [],
      recommendedDepartment: 'General Medicine · Outpatient Suite B',
      assignedDoctor: 'Dr. Vikram Mehta',
      roomNumber: 'Suite B-04',
      estimatedWaitMinutes: 18,
      clinicalSummary:
        '34F with known migraine history reporting typical 5-hour unilateral headache and photophobia without focal neurological deficits or sudden thunderclap onset.',
      patientGuidance:
        'Rest in the low-glare quiet lounge near Suite B. Your pass will chime when your room is ready.',
      followUpQuestions: [
        'Did you notice visual aura before the headache began?',
      ],
      analysisSource: 'clinical-protocol',
    },
    status: 'Waiting',
    createdAt: '2026-11-27T09:04:00.000Z',
    updatedAt: '2026-11-27T09:04:00.000Z',
  },
  {
    id: 'case-104',
    token: '#AV-104',
    patient: {
      fullName: 'Devendra Kulkarni',
      age: 27,
      gender: 'Male',
      phone: '+91 98223 19044',
      language: 'Marathi',
      knownConditions: 'None reported',
    },
    transcript: [
      {
        id: 't-6',
        speaker: 'Patient',
        text: 'Mild cold, sneezing, and runny nose for 2 days without fever or body ache.',
        timestamp: '08:15',
      },
    ],
    rawTranscriptText:
      'Mild cold, sneezing, and runny nose for 2 days without fever or body ache.',
    assessment: {
      urgency: 'Self-Care',
      acuityScore: 5,
      confidence: 95,
      chiefComplaint: 'Mild Upper Respiratory Symptoms',
      extractedSymptoms: [
        { name: 'Rhinorrhea & Sneezing', severity: 'Mild', duration: '2 days' },
      ],
      redFlags: [],
      recommendedDepartment: 'Tele-Nurse & Pharmacy Desk',
      assignedDoctor: 'Nurse Kavita Rao',
      roomNumber: 'Wellness Desk 02',
      estimatedWaitMinutes: 10,
      clinicalSummary:
        '27M presenting with 48-hour mild afebrile upper respiratory coryza. Cleared for nurse-led symptomatic care guidance.',
      patientGuidance:
        'Stay hydrated and visit Wellness Desk 02 for OTC saline and symptom relief guidance.',
      followUpQuestions: [
        'Have you noticed any loss of smell or shortness of breath?',
      ],
      analysisSource: 'clinical-protocol',
    },
    status: 'Discharged',
    createdAt: '2026-11-27T08:15:00.000Z',
    updatedAt: '2026-11-27T08:38:00.000Z',
  },
];

export const VOICE_SAMPLE_SCENARIOS = [
  {
    id: 'chest-pain',
    label: 'Cardiac Red Flag',
    urgencyHint: 'Emergency',
    transcript:
      'I have severe chest tightness radiating to my left arm and jaw for 20 minutes, along with cold sweats and shortness of breath.',
  },
  {
    id: 'high-fever',
    label: 'High Fever & Wheeze',
    urgencyHint: 'Urgent',
    transcript:
      'I have had a high fever of 103 degrees since last night with persistent vomiting, dizziness, and difficulty keeping water down.',
  },
  {
    id: 'migraine',
    label: 'Migraine & Nausea',
    urgencyHint: 'Standard',
    transcript:
      'I have had a throbbing migraine headache on my right side for 4 hours with sensitivity to light and mild nausea.',
  },
  {
    id: 'mild-cold',
    label: 'Mild Seasonal Cold',
    urgencyHint: 'Self-Care',
    transcript:
      'I have a mild cold with a runny nose and occasional sneezing for 2 days, no fever and my breathing feels completely normal.',
  },
];
