import { useState } from 'react';
import { RotateCcw, Check } from 'lucide-react';
import { PreferredLanguage, TriageSettings } from '../types/triage';

interface SettingsViewProps {
  settings: TriageSettings;
  onUpdateSettings: (updated: TriageSettings) => void;
  onResetDemoData: () => void;
}

const LANGUAGES: PreferredLanguage[] = [
  'English',
  'Kannada',
];

export function SettingsView({
  settings,
  onUpdateSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [savedNotice, setSavedNotice] = useState(false);

  const update = <K extends keyof TriageSettings>(key: K, value: TriageSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <section className="max-w-[840px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
            Platform Configuration · Acoustic & Accessibility Preferences
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white mt-1">
            Settings
          </h1>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4D7C0F] dark:text-[#BAFF39]">
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Preferences saved</span>
          </span>
        )}
      </div>

      <div className="rounded-[28px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] divide-y divide-black/[0.06] dark:divide-white/[0.08] soft-card-shadow">
        {/* Clinic Name & Language */}
        <div className="p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#111111] dark:text-white">
            Clinic & Voice Intake
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="settings-clinic-name"
                className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
              >
                Facility Name
              </label>
              <input
                id="settings-clinic-name"
                type="text"
                value={settings.clinicName}
                onChange={(e) => update('clinicName', e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F9F8] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-default-lang"
                className="block text-sm font-medium text-[#111111] dark:text-white mb-2"
              >
                Default Patient Language
              </label>
              <select
                id="settings-default-lang"
                value={settings.defaultLanguage}
                onChange={(e) =>
                  update('defaultLanguage', e.target.value as PreferredLanguage)
                }
                className="w-full px-4 py-2.5 rounded-2xl bg-[#F8F9F8] dark:bg-[#191C19] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-[#111111] dark:text-white mb-2">
              Microphone Acoustic Sensitivity
            </p>
            <div className="grid grid-cols-3 gap-2 max-w-md">
              {(['Standard', 'High', 'Clinical Quiet'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => update('voiceSensitivity', mode)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.voiceSensitivity === mode
                      ? 'bg-[#BAFF39] border-[#BAFF39] text-[#0D1107]'
                      : 'border-black/[0.1] dark:border-white/[0.14] text-[#111111] dark:text-white hover:bg-black/[0.04]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Toggles */}
        <div className="p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#111111] dark:text-white">
            Routing & Accessibility
          </h2>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#111111] dark:text-white">
                Auto-Escalate Cardiac & Respiratory Red Flags
              </span>
              <span className="block text-xs text-[#6E6E6E] dark:text-neutral-400">
                Immediately prioritize ESI Level 1–2 cases to Emergency Bay 1
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.autoEscalateEmergency}
              onChange={(e) => update('autoEscalateEmergency', e.target.checked)}
              className="w-5 h-5 accent-[#111111] dark:accent-[#BAFF39] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#111111] dark:text-white">
                Spoken Confirmation Prompts
              </span>
              <span className="block text-xs text-[#6E6E6E] dark:text-neutral-400">
                Read calm voice confirmation when recording completes
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.ttsVoiceEnabled}
              onChange={(e) => update('ttsVoiceEnabled', e.target.checked)}
              className="w-5 h-5 accent-[#111111] dark:accent-[#BAFF39] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#111111] dark:text-white">
                Reduced Motion Mode
              </span>
              <span className="block text-xs text-[#6E6E6E] dark:text-neutral-400">
                Disable floating hero particles and orb pulse animations
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => update('reducedMotion', e.target.checked)}
              className="w-5 h-5 accent-[#111111] dark:accent-[#BAFF39] cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#111111] dark:text-white">
                Dark Clinical Display Mode
              </span>
              <span className="block text-xs text-[#6E6E6E] dark:text-neutral-400">
                Low-glare dark workspace for night-shift triage stations
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.darkMode}
              onChange={(e) => update('darkMode', e.target.checked)}
              className="w-5 h-5 accent-[#111111] dark:accent-[#BAFF39] cursor-pointer"
            />
          </label>
        </div>

        {/* Data Reset */}
        <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#111111] dark:text-white">
              Reset Demo Queue Data
            </h2>
            <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-0.5">
              Restore the initial 4 baseline clinical queue cases and default settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              setSavedNotice(true);
              setTimeout(() => setSavedNotice(false), 1800);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-black/[0.12] dark:border-white/[0.16] text-xs font-semibold text-[#111111] dark:text-white hover:bg-black/[0.04] cursor-pointer self-start sm:self-auto whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Queue</span>
          </button>
        </div>
      </div>
    </section>
  );
}
