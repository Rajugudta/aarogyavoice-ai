import { createPatient } from "../services/api";
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, UserPlus } from 'lucide-react';
import { PatientRegistrationData, PreferredLanguage } from '../types/triage';
import { RegistrationErrors, validatePatientRegistration } from '../utils/triageEngine';
import { TriageStepper } from './TriageStepper';

interface PatientRegistrationProps {
  initialData: PatientRegistrationData;
  onSubmit: (data: PatientRegistrationData, patientId: string | number) => void;
  onBack: () => void;
}

const LANGUAGES: PreferredLanguage[] = [
  'English',
  'Kannada',
];

const GENDERS: PatientRegistrationData['gender'][] = [
  'Female',
  'Male',
  'Non-Binary',
  'Prefer not to say',
];

export function PatientRegistration({
  initialData,
  onSubmit,
  onBack,
}: PatientRegistrationProps) {
  const [form, setForm] = useState<PatientRegistrationData>(initialData);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState('');

  const handleChange = <K extends keyof PatientRegistrationData>(
    key: K,
    value: PatientRegistrationData[K]
  ) => {
    const updated = { ...form, [key]: value };
    setForm(updated);
    if (submittedOnce) {
      setErrors(validatePatientRegistration(updated).errors);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  setSubmittedOnce(true);

  const validation = validatePatientRegistration(form);

  if (!validation.valid) {
    setErrors(validation.errors);
    return;
  }

  setErrors({});
  setApiError('');
  setIsSubmitting(true);

  try {
    const patient = await createPatient(form);
    onSubmit(form, patient.patientId);
  } catch (error) {
    setApiError(
      error instanceof Error
        ? error.message
        : 'Unable to register patient. Please try again.'
    );
  } finally {
    setIsSubmitting(false);
  }
};

  const fillSamplePatient = () => {
    const sample: PatientRegistrationData = {
      fullName: 'Aarav Sharma',
      age: '48',
      gender: 'Male',
      phone: '+91 98765 43210',
      language: form.language || 'English',
      knownConditions: 'Mild hypertension, penicillin allergy',
      consentAccepted: true,
    };
    setForm(sample);
    setErrors({});
  };

  return (
    <section className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <TriageStepper currentStep="register" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-[28px] glass-panel border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-10 soft-card-shadow"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-8 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white">
              Patient Registration
            </h1>
            <p className="text-sm text-[#6E6E6E] dark:text-neutral-400 mt-1">
              Basic clinical context helps AarogyaVoice personalize risk screening.
            </p>
          </div>
          <button
            type="button"
            onClick={fillSamplePatient}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-black/[0.1] dark:border-white/[0.15] text-xs font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer self-start whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fill Sample Patient</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="patient-name"
                className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
              >
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                id="patient-name"
                type="text"
                value={form.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                placeholder="e.g., Aarav Sharma"
                aria-invalid={Boolean(errors.fullName)}
                className={`w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.04] border text-sm text-[#111111] dark:text-white placeholder:text-[#6E6E6E]/60 focus:outline-none focus:ring-2 focus:ring-[#BAFF39] transition-colors ${
                  errors.fullName
                    ? 'border-red-500'
                    : 'border-black/[0.08] dark:border-white/[0.12]'
                }`}
              />
              {errors.fullName && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="patient-age"
                  className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
                >
                  Age (Years) <span className="text-red-600">*</span>
                </label>
                <input
                  id="patient-age"
                  type="number"
                  min={0}
                  max={120}
                  value={form.age}
                  onChange={(e) => handleChange('age', e.target.value)}
                  placeholder="42"
                  aria-invalid={Boolean(errors.age)}
                  className={`w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.04] border text-sm font-mono-tabular text-[#111111] dark:text-white placeholder:text-[#6E6E6E]/60 focus:outline-none focus:ring-2 focus:ring-[#BAFF39] ${
                    errors.age
                      ? 'border-red-500'
                      : 'border-black/[0.08] dark:border-white/[0.12]'
                  }`}
                />
                {errors.age && (
                  <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                    {errors.age}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="patient-gender"
                  className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
                >
                  Gender
                </label>
                <select
                  id="patient-gender"
                  value={form.gender}
                  onChange={(e) =>
                    handleChange(
                      'gender',
                      e.target.value as PatientRegistrationData['gender']
                    )
                  }
                  className="w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-[#191C19] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
                >
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="patient-phone"
                className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
              >
                Mobile Number <span className="text-red-600">*</span>
              </label>
              <input
                id="patient-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="+91 98765 43210"
                aria-invalid={Boolean(errors.phone)}
                className={`w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.04] border text-sm font-mono-tabular text-[#111111] dark:text-white placeholder:text-[#6E6E6E]/60 focus:outline-none focus:ring-2 focus:ring-[#BAFF39] ${
                  errors.phone
                    ? 'border-red-500'
                    : 'border-black/[0.08] dark:border-white/[0.12]'
                }`}
              />
              {errors.phone && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                  {errors.phone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="patient-language"
                className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
              >
                Preferred Voice Language
              </label>
              <select
                id="patient-language"
                value={form.language}
                onChange={(e) =>
                  handleChange('language', e.target.value as PreferredLanguage)
                }
                className="w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-[#191C19] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="patient-conditions"
              className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
            >
              Existing Conditions or Allergies (Optional)
            </label>
            <input
              id="patient-conditions"
              type="text"
              value={form.knownConditions}
              onChange={(e) => handleChange('knownConditions', e.target.value)}
              placeholder="e.g., Asthma, Type 2 Diabetes, Sulfa allergy"
              className="w-full px-4 py-3 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white placeholder:text-[#6E6E6E]/60 focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
            />
          </div>

          <div className="pt-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                id="patient-consent"
                type="checkbox"
                checked={form.consentAccepted}
                onChange={(e) => handleChange('consentAccepted', e.target.checked)}
                className="mt-0.5 w-5 h-5 rounded accent-[#111111] dark:accent-[#BAFF39] cursor-pointer"
              />
              <span className="text-sm text-[#6E6E6E] dark:text-neutral-300 leading-snug">
                I consent to voice symptom screening and clinical queue prioritization by AarogyaVoice AI.
              </span>
            </label>
            {errors.consentAccepted && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                {errors.consentAccepted}
              </p>
            )}
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.06] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-3 rounded-full text-sm font-medium text-[#6E6E6E] dark:text-neutral-400 hover:text-[#111111] dark:hover:text-white cursor-pointer"
            >
              Back to Overview
            </button>

            {apiError && (
              <p role="alert" className="w-full text-sm text-red-600 dark:text-red-400">
                {apiError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#BAFF39] hover:bg-[#aee832] active:scale-[0.98] text-[#0D1107] font-semibold text-sm sm:text-base transition-all duration-150 shadow-[0_8px_24px_-6px_rgba(186,255,57,0.8)] cursor-pointer whitespace-nowrap"
            >
              <span>{isSubmitting ? 'Registering...' : 'Continue to Voice Assessment'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </motion.div>
    </section>
  );
}
