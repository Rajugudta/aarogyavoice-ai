import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateQueueMetrics,
  evaluateClinicalRules,
  exportCasesToCsv,
  filterAndSortQueue,
  generateQueueToken,
  selectSafeTriageAssessment,
  validatePatientRegistration,
} from './triageEngine';
import { TriageCase } from '../types/triage';

test('validatePatientRegistration catches invalid fields and accepts valid patient', () => {
  const invalid = validatePatientRegistration({
    fullName: 'A',
    age: '150',
    gender: 'Female',
    phone: '123',
    language: 'English',
    knownConditions: '',
    consentAccepted: false,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.age);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.consentAccepted);

  const valid = validatePatientRegistration({
    fullName: 'Aarav Sharma',
    age: '42',
    gender: 'Male',
    phone: '+91 98765 43210',
    language: 'English',
    knownConditions: 'Hypertension',
    consentAccepted: true,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('evaluateClinicalRules escalates cardiac chest pain to Emergency ESI 1', () => {
  const result = evaluateClinicalRules(
    'I have severe chest tightness radiating to my left arm for 20 minutes with shortness of breath.',
    54
  );
  assert.equal(result.urgency, 'Emergency');
  assert.equal(result.acuityScore, 1);
  assert.equal(result.estimatedWaitMinutes, 0);
  assert.ok(result.redFlags.length >= 2);
  assert.match(result.recommendedDepartment, /Cardiology/);
});

test('evaluateClinicalRules routes mild cold to Self-Care', () => {
  const result = evaluateClinicalRules('Mild cold and runny nose for 2 days, no fever.', 29);
  assert.equal(result.urgency, 'Self-Care');
  assert.equal(result.acuityScore, 5);
  assert.equal(result.redFlags.length, 0);
});

test('evaluateClinicalRules escalates heart attack language to cardiac emergency', () => {
  const result = evaluateClinicalRules('I think I am having a heart attack.', 54);
  assert.equal(result.urgency, 'Emergency');
  assert.match(result.recommendedDepartment, /Cardiology/);
});

test('evaluateClinicalRules distinguishes fever and cancer-related concerns', () => {
  const fever = evaluateClinicalRules('I have a fever.', 34);
  assert.equal(fever.urgency, 'Standard');
  assert.equal(fever.chiefComplaint, 'Fever');

  const highFever = evaluateClinicalRules('I have a high fever since yesterday.', 34);
  assert.equal(highFever.urgency, 'Urgent');
  assert.match(highFever.recommendedDepartment, /Pulmonology/);

  const cancerConcern = evaluateClinicalRules('I have cancer and need help with my symptoms.', 62);
  assert.equal(cancerConcern.urgency, 'Standard');
  assert.equal(cancerConcern.chiefComplaint, 'Cancer-related concern');
  assert.match(cancerConcern.recommendedDepartment, /Oncology/);
});

test('selectSafeTriageAssessment prevents backend defaults from downgrading clinical rules', () => {
  const backendDefault = {
    ...evaluateClinicalRules('Mild cold and runny nose', 34),
    urgency: 'Standard' as const,
    recommendedDepartment: 'General Medicine',
  };
  const heartAttack = evaluateClinicalRules('I am having a heart attack.', 54);
  const selectedEmergency = selectSafeTriageAssessment(backendDefault, heartAttack);
  assert.equal(selectedEmergency.urgency, 'Emergency');
  assert.match(selectedEmergency.recommendedDepartment, /Cardiology/);

  const cancerConcern = evaluateClinicalRules('I have cancer.', 62);
  const selectedOncology = selectSafeTriageAssessment(backendDefault, cancerConcern);
  assert.equal(selectedOncology.urgency, 'Standard');
  assert.match(selectedOncology.recommendedDepartment, /Oncology/);
});

test('generateQueueToken increments sequence and applies ER prefix for Emergency', () => {
  const mockCases: TriageCase[] = [
    {
      id: '1',
      token: '#AV-104',
      patient: {
        fullName: 'Meera Nair',
        age: 31,
        gender: 'Female',
        phone: '9876543210',
        language: 'English',
        knownConditions: '',
      },
      transcript: [],
      rawTranscriptText: 'Headache',
      assessment: evaluateClinicalRules('Migraine headache for 3 hours', 31),
      status: 'Waiting',
      createdAt: '2026-11-27T08:00:00.000Z',
      updatedAt: '2026-11-27T08:00:00.000Z',
    },
  ];

  assert.equal(generateQueueToken(mockCases, 'Standard'), '#AV-105');
  assert.equal(generateQueueToken(mockCases, 'Emergency'), '#ER-105');
});

test('filterAndSortQueue orders Emergency before Standard and filters by query', () => {
  const baseAssessmentStd = evaluateClinicalRules('Migraine headache for 3 hours', 30);
  const baseAssessmentEmg = evaluateClinicalRules('Chest pain and shortness of breath for 10 minutes', 58);

  const cases: TriageCase[] = [
    {
      id: 'std-1',
      token: '#AV-101',
      patient: {
        fullName: 'Rohan Verma',
        age: 30,
        gender: 'Male',
        phone: '9000011111',
        language: 'Hindi',
        knownConditions: '',
      },
      transcript: [],
      rawTranscriptText: 'Migraine',
      assessment: baseAssessmentStd,
      status: 'Waiting',
      createdAt: '2026-11-27T09:00:00.000Z',
      updatedAt: '2026-11-27T09:00:00.000Z',
    },
    {
      id: 'emg-1',
      token: '#ER-102',
      patient: {
        fullName: 'Sunita Kapoor',
        age: 58,
        gender: 'Female',
        phone: '9000022222',
        language: 'English',
        knownConditions: 'Hypertension',
      },
      transcript: [],
      rawTranscriptText: 'Chest pain',
      assessment: baseAssessmentEmg,
      status: 'Waiting',
      createdAt: '2026-11-27T09:05:00.000Z',
      updatedAt: '2026-11-27T09:05:00.000Z',
    },
  ];

  const sorted = filterAndSortQueue(cases, 'All', 'All', '');
  assert.equal(sorted[0].id, 'emg-1');
  assert.equal(sorted[1].id, 'std-1');

  const filtered = filterAndSortQueue(cases, 'All', 'All', 'Sunita');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].token, '#ER-102');

  const metrics = calculateQueueMetrics(cases);
  assert.equal(metrics.totalCases, 2);
  assert.equal(metrics.emergencyCount, 1);
  assert.equal(metrics.standardCount, 1);

  const csv = exportCasesToCsv(cases);
  assert.match(csv, /^Token,Patient Name/);
  assert.match(csv, /#ER-102,Sunita Kapoor/);
});
