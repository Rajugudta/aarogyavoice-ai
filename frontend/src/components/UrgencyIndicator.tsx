import { AlertOctagon, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { QueueStatus, UrgencyLevel } from '../types/triage';

export function UrgencyIndicator({ urgency }: { urgency: UrgencyLevel }) {
  switch (urgency) {
    case 'Emergency':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
          <AlertOctagon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Emergency</span>
        </span>
      );
    case 'Urgent':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Urgent</span>
        </span>
      );
    case 'Standard':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap">
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Standard</span>
        </span>
      );
    case 'Self-Care':
      return (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-lime-800 dark:text-lime-400 whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Self-Care</span>
        </span>
      );
  }
}

export function StatusIndicator({ status }: { status: QueueStatus }) {
  if (status === 'In Consultation') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] dark:text-white whitespace-nowrap">
        <span className="w-2 h-2 rounded-full bg-[#BAFF39] ring-2 ring-[#111111]/20 dark:ring-white/20" aria-hidden="true" />
        <span>In Consultation</span>
      </span>
    );
  }
  if (status === 'Discharged') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6E6E] dark:text-neutral-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Discharged</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Waiting</span>
    </span>
  );
}
