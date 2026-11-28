import { motion } from 'motion/react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { DoctorSummary, PatientRegistrationData, TriageAssessment } from '../types/triage';
import { TriageStepper } from './TriageStepper';
import { UrgencyIndicator } from './UrgencyIndicator';

interface TriageResultProps {
  patient: PatientRegistrationData;
  assessment: TriageAssessment;
  doctorSummary: DoctorSummary | null;
  onGenerateTicket: () => void;
  onReassess: () => void;
}

export function TriageResult({
  patient,
  assessment,
  doctorSummary,
  onGenerateTicket,
  onReassess,
}: TriageResultProps) {
  const isEmergency = assessment.urgency === 'Emergency';

  return (
    <section className="max-w-[1080px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <TriageStepper
        currentStep="result"
        canAccessVoice={true}
        canAccessResult={true}
        onStepClick={(step) => {
          if (step === 'voice') onReassess();
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-6"
      >
        {/* Primary Urgency Outcome Card */}
        <div
          className={`rounded-[28px] p-6 sm:p-9 border soft-card-shadow ${
            isEmergency
              ? 'bg-red-50/90 dark:bg-red-950/35 border-red-300 dark:border-red-500/40'
              : 'glass-panel border-black/[0.08] dark:border-white/[0.1]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-black/[0.07] dark:border-white/[0.08]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#6E6E6E] dark:text-neutral-400 mb-2">
                <UrgencyIndicator urgency={assessment.urgency} />
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular whitespace-nowrap">
                  ESI Level {assessment.acuityScore}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular whitespace-nowrap">
                  {assessment.confidence === undefined
                    ? 'Confidence unavailable'
                    : `${assessment.confidence}% Confidence`}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="whitespace-nowrap">
                  {assessment.analysisSource === 'fastapi'
                    ? 'FastAPI Clinical Triage'
                    : 'Clinical ESI Protocol'}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white">
                {assessment.chiefComplaint}
              </h1>
              <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 mt-1.5">
                Patient: {patient.fullName} · {patient.age}y · {patient.gender} ·{' '}
                {patient.language}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onReassess}
                className="px-5 py-3 rounded-full border border-black/[0.12] dark:border-white/[0.16] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] cursor-pointer"
              >
                Re-Record Voice
              </button>
              <button
                type="button"
                onClick={onGenerateTicket}
                className={`inline-flex items-center gap-2 px-7 py-3.5 rounded-full font-semibold text-sm sm:text-base transition-all cursor-pointer whitespace-nowrap ${
                  isEmergency
                    ? 'bg-red-600 hover:bg-red-700 text-white shadow-[0_10px_28px_-8px_rgba(220,38,38,0.65)]'
                    : 'bg-[#BAFF39] hover:bg-[#aee832] text-[#0D1107] shadow-[0_10px_28px_-8px_rgba(186,255,57,0.85)]'
                }`}
              >
                <span>
                  {isEmergency
                    ? 'Issue Immediate ER Priority Pass'
                    : 'Generate Queue Ticket'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Emergency Red Flag Alert Block */}
          {assessment.redFlags.length > 0 && (
            <div className="mt-6 rounded-2xl bg-white/90 dark:bg-black/30 border border-red-200 dark:border-red-500/30 p-5">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-semibold text-sm mb-2">
                <AlertOctagon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Critical Red Flags Detected</span>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#111111] dark:text-neutral-200">
                {assessment.redFlags.map((flag, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Routing Metrics Row */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]">
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
                Recommended Department
              </p>
              <p className="text-sm sm:text-base font-semibold text-[#111111] dark:text-white mt-1">
                {assessment.recommendedDepartment}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]">
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
                Assigned Clinician & Bay
              </p>
              <p className="text-sm sm:text-base font-semibold text-[#111111] dark:text-white mt-1">
                {assessment.assignedDoctor} · {assessment.roomNumber}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08]">
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
                Estimated Wait Time
              </p>
              <p className="text-sm sm:text-base font-semibold font-mono-tabular text-[#111111] dark:text-white mt-1 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#6E6E6E]" aria-hidden="true" />
                <span>
                  {assessment.estimatedWaitMinutes === undefined
                    ? 'Not available'
                    : assessment.estimatedWaitMinutes === 0
                      ? 'Immediate (0 min)'
                      : `${assessment.estimatedWaitMinutes} minutes`}
                </span>
              </p>
            </div>
          </div>
        </div>

        {doctorSummary && (
          <section className="rounded-[24px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-7">
            <h2 className="font-display text-lg font-semibold text-[#111111] dark:text-white mb-4">
              Doctor Summary
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Patient Name</dt>
                <dd className="text-sm font-medium text-[#111111] dark:text-white mt-1">
                  {doctorSummary.patientName}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Age</dt>
                <dd className="text-sm font-medium text-[#111111] dark:text-white mt-1">
                  {doctorSummary.age}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Symptoms</dt>
                <dd className="text-sm text-[#111111] dark:text-white mt-1">
                  {doctorSummary.symptoms}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Duration</dt>
                <dd className="text-sm text-[#111111] dark:text-white mt-1">
                  {doctorSummary.duration}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Severity</dt>
                <dd className="text-sm text-[#111111] dark:text-white mt-1">
                  {doctorSummary.severity}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Extracted Symptoms</dt>
                <dd className="text-sm text-[#111111] dark:text-white mt-1">
                  {doctorSummary.extractedSymptoms.length > 0
                    ? doctorSummary.extractedSymptoms
                        .map((symptom) => `${symptom.name} (${symptom.severity}, ${symptom.duration})`)
                        .join('; ')
                    : 'None recorded'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Triage Level</dt>
                <dd className="text-sm text-[#111111] dark:text-white mt-1">
                  {doctorSummary.triageLevel} · ESI {assessment.acuityScore}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Recommended Department</dt>
                <dd className="text-sm text-[#111111] dark:text-white mt-1">
                  {doctorSummary.recommendedDepartment}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Queue Token</dt>
                <dd className="text-sm font-semibold font-mono-tabular text-[#111111] dark:text-white mt-1">
                  {doctorSummary.queueToken}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* Clinical Summary + Extracted Symptoms Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-[24px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-7 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111111] dark:text-white flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-[#6E6E6E]" aria-hidden="true" />
                <span>Clinical Assessment Summary</span>
              </h2>
              <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 leading-relaxed mt-2">
                {assessment.clinicalSummary}
              </p>
            </div>

            <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08]">
              <h3 className="text-sm font-semibold text-[#111111] dark:text-white">
                Patient Care Guidance
              </h3>
              <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 leading-relaxed mt-1.5">
                {assessment.patientGuidance}
              </p>
            </div>

            {assessment.followUpQuestions.length > 0 && (
              <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08]">
                <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-2">
                  Clinician Follow-Up Prompts
                </h3>
                <ul className="space-y-1.5 text-sm text-[#6E6E6E] dark:text-neutral-300">
                  {assessment.followUpQuestions.map((q, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#4D7C0F] dark:text-[#BAFF39] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-[24px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-7">
            <h2 className="font-display text-lg font-semibold text-[#111111] dark:text-white mb-4">
              Extracted Symptoms
            </h2>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {assessment.extractedSymptoms.map((sym, idx) => (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#111111] dark:text-white">
                      {sym.name}
                    </p>
                    <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-0.5">
                      Duration: {sym.duration}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      sym.severity === 'High'
                        ? 'text-red-700 dark:text-red-400'
                        : sym.severity === 'Moderate'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-[#6E6E6E] dark:text-neutral-400'
                    }`}
                  >
                    {sym.severity} Severity
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
