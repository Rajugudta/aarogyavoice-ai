import { motion } from 'motion/react';
import { Calendar, Printer, Stethoscope, ArrowRight } from 'lucide-react';
import { TriageCase } from '../types/triage';
import { TriageStepper } from './TriageStepper';
import { StatusIndicator, UrgencyIndicator } from './UrgencyIndicator';

interface QueueTicketProps {
  triageCase: TriageCase;
  clinicName: string;
  onViewDoctorConsole: () => void;
  onStartNewTriage: () => void;
}

function DeterministicQrMatrix({ seed }: { seed: string }) {
  const size = 9;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  const cells: boolean[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCorner =
        (r < 3 && c < 3) ||
        (r < 3 && c >= size - 3) ||
        (r >= size - 3 && c < 3);
      if (isCorner) {
        const localR = r >= size - 3 ? r - (size - 3) : r;
        const localC = c >= size - 3 ? c - (size - 3) : c;
        cells.push(!(localR === 1 && localC === 1));
      } else {
        hash = (hash * 1664525 + 1013904223) >>> 0;
        cells.push((hash & 1) === 1);
      }
    }
  }

  return (
    <svg
      viewBox="0 0 90 90"
      className="w-24 h-24 rounded-xl bg-white p-2 border border-black/[0.08]"
      role="img"
      aria-label={`Verification QR code for ${seed}`}
    >
      {cells.map((filled, idx) => {
        if (!filled) return null;
        const x = (idx % size) * 10;
        const y = Math.floor(idx / size) * 10;
        return <rect key={idx} x={x} y={y} width={8.5} height={8.5} rx={1.5} fill="#111111" />;
      })}
    </svg>
  );
}

export function QueueTicket({
  triageCase,
  clinicName,
  onViewDoctorConsole,
  onStartNewTriage,
}: QueueTicketProps) {
  const { token, patient, assessment, status, createdAt } = triageCase;
  const isEmergency = assessment.urgency === 'Emergency';

  const formattedTime = new Date(createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <section className="max-w-[780px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="no-print">
        <TriageStepper
          currentStep="ticket"
          canAccessVoice={true}
          canAccessResult={true}
          canAccessTicket={true}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-[30px] overflow-hidden border border-black/[0.09] dark:border-white/[0.12] bg-white dark:bg-[#151815] soft-card-shadow"
      >
        {/* Top Pass Header */}
        <div
          className={`px-6 sm:px-9 py-7 ${
            isEmergency
              ? 'bg-red-600 text-white'
              : 'bg-[#111111] dark:bg-[#1E221D] text-white'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs opacity-75">{clinicName}</p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-1">
                Priority Clinical Pass
              </h1>
            </div>
            <div className="text-right">
              <p className="text-xs opacity-80">Queue Token</p>
              <p
                className={`font-mono-tabular text-3xl sm:text-4xl font-bold tracking-tight ${
                  isEmergency ? 'text-white' : 'text-[#BAFF39]'
                }`}
                data-testid="queue-ticket-token"
              >
                {token}
              </p>
            </div>
          </div>
        </div>

        {/* Perforated Pass Divider */}
        <div className="relative flex items-center justify-between px-4 py-1 bg-[#FAFBF9] dark:bg-[#121412]">
          <span className="w-5 h-5 -ml-6 rounded-full bg-white dark:bg-[#0D0F0D] border border-black/[0.08] dark:border-white/[0.1]" />
          <div className="flex-1 border-t border-dashed border-black/[0.15] dark:border-white/[0.18] mx-3" />
          <span className="w-5 h-5 -mr-6 rounded-full bg-white dark:bg-[#0D0F0D] border border-black/[0.08] dark:border-white/[0.1]" />
        </div>

        {/* Ticket Body */}
        <div className="p-6 sm:p-9 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Patient</p>
              <p className="font-display text-xl font-bold text-[#111111] dark:text-white">
                {patient.fullName}
              </p>
              <p className="text-sm text-[#6E6E6E] dark:text-neutral-400">
                {patient.age}y · {patient.gender} · {patient.language}
              </p>
            </div>

            <div className="flex items-center gap-5">
              <div className="text-left sm:text-right space-y-1.5">
                <UrgencyIndicator urgency={assessment.urgency} />
                <div>
                  <StatusIndicator status={status} />
                </div>
              </div>
              <DeterministicQrMatrix seed={`${token}-${patient.fullName}`} />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-black/[0.07] dark:border-white/[0.08]">
            <div>
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Room / Bay</p>
              <p className="text-sm font-semibold text-[#111111] dark:text-white mt-1">
                {assessment.roomNumber}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Clinician</p>
              <p className="text-sm font-semibold text-[#111111] dark:text-white mt-1">
                {assessment.assignedDoctor}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Est. Wait</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#111111] dark:text-white mt-1">
                {assessment.estimatedWaitMinutes === undefined
                  ? 'Not available'
                  : assessment.estimatedWaitMinutes === 0
                    ? 'Immediate'
                    : `${assessment.estimatedWaitMinutes} mins`}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Issued At</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#111111] dark:text-white mt-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#6E6E6E]" aria-hidden="true" />
                <span>{formattedTime}</span>
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] p-4">
            <p className="text-xs font-semibold text-[#111111] dark:text-white mb-1">
              Check-In Instructions
            </p>
            <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 leading-relaxed">
              {assessment.patientGuidance}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-black/[0.12] dark:border-white/[0.16] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print Pass</span>
              </button>
              <button
                type="button"
                onClick={onStartNewTriage}
                className="px-5 py-3 rounded-full text-sm font-medium text-[#6E6E6E] dark:text-neutral-400 hover:text-[#111111] dark:hover:text-white cursor-pointer"
              >
                New Patient
              </button>
            </div>

            <button
              type="button"
              onClick={onViewDoctorConsole}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#BAFF39] hover:bg-[#aee832] text-[#0D1107] font-semibold text-sm transition-all cursor-pointer whitespace-nowrap"
            >
              <Stethoscope className="w-4 h-4" aria-hidden="true" />
              <span>View in Doctor Console</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
