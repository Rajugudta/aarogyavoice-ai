import { Check } from 'lucide-react';
import { AppView } from '../types/triage';

interface TriageStepperProps {
  currentStep: Extract<AppView, 'register' | 'voice' | 'result' | 'ticket'>;
  onStepClick?: (step: Extract<AppView, 'register' | 'voice' | 'result' | 'ticket'>) => void;
  canAccessVoice?: boolean;
  canAccessResult?: boolean;
  canAccessTicket?: boolean;
}

const STEPS: {
  id: Extract<AppView, 'register' | 'voice' | 'result' | 'ticket'>;
  number: string;
  label: string;
}[] = [
  { id: 'register', number: '01', label: 'Registration' },
  { id: 'voice', number: '02', label: 'Voice Check' },
  { id: 'result', number: '03', label: 'Analysis' },
  { id: 'ticket', number: '04', label: 'Queue Pass' },
];

export function TriageStepper({
  currentStep,
  onStepClick,
  canAccessVoice = false,
  canAccessResult = false,
  canAccessTicket = false,
}: TriageStepperProps) {
  const activeIdx = STEPS.findIndex((s) => s.id === currentStep);

  const isStepReachable = (id: (typeof STEPS)[number]['id']) => {
    if (id === 'register') return true;
    if (id === 'voice') return canAccessVoice;
    if (id === 'result') return canAccessResult;
    if (id === 'ticket') return canAccessTicket;
    return false;
  };

  return (
    <nav aria-label="Triage flow steps" className="mb-8">
      <ol className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STEPS.map((step, idx) => {
          const isCurrent = step.id === currentStep;
          const isDone = idx < activeIdx;
          const reachable = isStepReachable(step.id);

          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!reachable || !onStepClick}
                onClick={() => reachable && onStepClick?.(step.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl border text-left transition-all duration-150 ${
                  isCurrent
                    ? 'bg-white dark:bg-[#161916] border-[#111111] dark:border-[#BAFF39] soft-card-shadow'
                    : isDone
                      ? 'bg-[#F7F9F5] dark:bg-white/[0.04] border-black/[0.08] dark:border-white/[0.08] hover:border-black/20 cursor-pointer'
                      : 'bg-transparent border-black/[0.06] dark:border-white/[0.06] opacity-55 cursor-not-allowed'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono-tabular font-semibold shrink-0 ${
                    isCurrent
                      ? 'bg-[#BAFF39] text-[#0D1107]'
                      : isDone
                        ? 'bg-[#111111] dark:bg-white text-white dark:text-[#111111]'
                        : 'bg-black/[0.06] dark:bg-white/[0.08] text-[#6E6E6E] dark:text-neutral-400'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : step.number}
                </span>
                <span
                  className={`text-xs sm:text-sm font-medium truncate ${
                    isCurrent
                      ? 'text-[#111111] dark:text-white font-semibold'
                      : 'text-[#6E6E6E] dark:text-neutral-400'
                  }`}
                >
                  {step.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
