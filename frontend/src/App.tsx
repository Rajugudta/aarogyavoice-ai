import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AppView,
  PatientRegistrationData,
  QueueStatus,
  TranscriptEntry,
  TriageAssessment,
  TriageCase,
  TriageSettings,
} from './types/triage';
import { DEFAULT_SETTINGS, SEED_CASES } from './data/seedCases';
import { Navbar } from './components/Navbar';
import { HeroLanding } from './components/HeroLanding';
import { PatientRegistration } from './components/PatientRegistration';
import { VoiceAssessment } from './components/VoiceAssessment';
import { TriageResult } from './components/TriageResult';
import { QueueTicket } from './components/QueueTicket';
import { DoctorDashboard } from './components/DoctorDashboard';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { createQueueEntry, getDoctorQueueCases } from './services/api';
import { createDoctorSummary } from './utils/triageEngine';

const CASES_STORAGE_KEY = 'aarogyavoice_cases_v1';
const SETTINGS_STORAGE_KEY = 'aarogyavoice_settings_v1';

function loadSavedCases(): TriageCase[] {
  try {
    const raw = localStorage.getItem(CASES_STORAGE_KEY);
    if (!raw) return SEED_CASES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_CASES;
  } catch {
    return SEED_CASES;
  }
}

function loadSavedSettings(): TriageSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function createEmptyRegistration(
  defaultLang: TriageSettings['defaultLanguage']
): PatientRegistrationData {
  return {
    fullName: '',
    age: '',
    gender: 'Female',
    phone: '',
    language: defaultLang,
    knownConditions: '',
    consentAccepted: false,
  };
}

export default function App() {
  const [settings, setSettings] = useState<TriageSettings>(loadSavedSettings);
  const [cases, setCases] = useState<TriageCase[]>(loadSavedCases);

  const [currentView, setCurrentView] = useState<AppView>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'register';
    }
    return 'landing';
  });

  const [registration, setRegistration] = useState<PatientRegistrationData>(() =>
    createEmptyRegistration(loadSavedSettings().defaultLanguage)
  );
  const [currentPatientId, setCurrentPatientId] = useState<string | number | null>(null);
  const [hasRegistered, setHasRegistered] = useState(false);

  const [currentTranscriptEntries, setCurrentTranscriptEntries] = useState<TranscriptEntry[]>([]);
  const [currentRawTranscript, setCurrentRawTranscript] = useState('');
  const [currentAssessment, setCurrentAssessment] = useState<TriageAssessment | null>(null);
  const [activeTicketCase, setActiveTicketCase] = useState<TriageCase | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases));
    } catch {
      // ignore quota errors
    }
  }, [cases]);

  useEffect(() => {
    if (currentView !== 'doctor') return;

    let active = true;
    setCases([]);

    const refreshQueue = async () => {
      try {
        const liveCases = await getDoctorQueueCases();
        if (active) setCases(liveCases);
      } catch (error) {
        if (active) {
          console.error('Unable to refresh the live doctor queue:', error);
        }
      }
    };

    void refreshQueue();
    const refreshTimer = window.setInterval(() => void refreshQueue(), 15_000);

    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [currentView]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings]);

  const activeQueueCount = useMemo(
    () => cases.filter((c) => c.status !== 'Discharged').length,
    [cases]
  );

  const handleStartNewTriage = () => {
    setRegistration(createEmptyRegistration(settings.defaultLanguage));
    setCurrentPatientId(null);
    setHasRegistered(false);
    setCurrentTranscriptEntries([]);
    setCurrentRawTranscript('');
    setCurrentAssessment(null);
    setActiveTicketCase(null);
    setCurrentView('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'voice' && !hasRegistered) {
      setCurrentView('register');
    } else {
      setCurrentView(view);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRegistrationSubmit = (
    data: PatientRegistrationData,
    patientId: string | number
  ) => {
    setRegistration(data);
    setCurrentPatientId(patientId);
    setHasRegistered(true);
    setCurrentView('voice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAnalysisComplete = async (
    entries: TranscriptEntry[],
    rawText: string,
    assessment: TriageAssessment
  ): Promise<void> => {
    if (currentPatientId === null) {
      throw new Error('Patient registration is missing. Please register again.');
    }

    const queueEntry = await createQueueEntry(
      currentPatientId,
      assessment.urgency,
      assessment.recommendedDepartment
    );
    const now = new Date().toISOString();
    const patient = {
      fullName: registration.fullName.trim(),
      age: Number(registration.age),
      gender: registration.gender,
      phone: registration.phone.trim(),
      language: registration.language,
      knownConditions: registration.knownConditions.trim(),
    };
    const newCase: TriageCase = {
      id: `${currentPatientId}:${queueEntry.token}`,
      token: queueEntry.token,
      queuePosition: queueEntry.queue_position,
      patient,
      transcript: entries,
      rawTranscriptText: rawText,
      assessment,
      status:
        queueEntry.status === 'IN_PROGRESS'
          ? 'In Consultation'
          : queueEntry.status === 'COMPLETED'
            ? 'Discharged'
            : 'Waiting',
      createdAt: now,
      updatedAt: now,
      doctorSummary: createDoctorSummary(patient, rawText, assessment, queueEntry.token),
    };

    setCurrentTranscriptEntries(entries);
    setCurrentRawTranscript(rawText);
    setCurrentAssessment(assessment);
    setActiveTicketCase(newCase);
    setCases((previous) => [newCase, ...previous.filter((item) => item.id !== newCase.id)]);
    void getDoctorQueueCases()
      .then(setCases)
      .catch((error) => console.error('Unable to refresh queue after triage:', error));
    setCurrentView('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGenerateTicket = () => {
    if (!activeTicketCase) return;
    setCurrentView('ticket');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateCaseStatus = (caseId: string, status: QueueStatus) => {
    const now = new Date().toISOString();
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, status, updatedAt: now } : c))
    );
    if (activeTicketCase?.id === caseId) {
      setActiveTicketCase((prev) => (prev ? { ...prev, status, updatedAt: now } : null));
    }
  };

  const handleResetDemoData = () => {
    setCases(SEED_CASES);
    setSettings(DEFAULT_SETTINGS);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0D0F0D] text-[#111111] dark:text-white transition-colors duration-200">
      <Navbar
        currentView={currentView}
        onNavigate={handleNavigate}
        onStartTriage={handleStartNewTriage}
      />

      <main>
        <AnimatePresence mode="wait">
          <motion.div
            key={currentView}
            initial={settings.reducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={settings.reducedMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {currentView === 'landing' && (
              <HeroLanding
                onStartTriage={handleStartNewTriage}
                onNavigate={handleNavigate}
                activeQueueCount={activeQueueCount}
                reducedMotion={settings.reducedMotion}
              />
            )}

            {currentView === 'register' && (
              <PatientRegistration
                initialData={registration}
                onSubmit={handleRegistrationSubmit}
                onBack={() => handleNavigate('landing')}
              />
            )}

            {currentView === 'voice' && (
              <VoiceAssessment
                patient={registration}
                patientId={currentPatientId}
                settings={settings}
                onBackToRegister={() => setCurrentView('register')}
                onAnalysisComplete={handleAnalysisComplete}
              />
            )}

            {currentView === 'result' && currentAssessment && (
              <TriageResult
                patient={registration}
                assessment={currentAssessment}
                doctorSummary={activeTicketCase?.doctorSummary ?? null}
                onGenerateTicket={handleGenerateTicket}
                onReassess={() => setCurrentView('voice')}
              />
            )}

            {currentView === 'ticket' && activeTicketCase && (
              <QueueTicket
                triageCase={activeTicketCase}
                clinicName={settings.clinicName}
                onViewDoctorConsole={() => handleNavigate('doctor')}
                onStartNewTriage={handleStartNewTriage}
              />
            )}

            {currentView === 'doctor' && (
              <DoctorDashboard
                cases={cases}
                onUpdateStatus={handleUpdateCaseStatus}
                onStartNewTriage={handleStartNewTriage}
              />
            )}

            {currentView === 'reports' && <ReportsView cases={cases} />}

            {currentView === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={setSettings}
                onResetDemoData={handleResetDemoData}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
