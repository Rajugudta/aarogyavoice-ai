import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  ChevronRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { QueueStatus, TriageCase, UrgencyLevel } from '../types/triage';
import { calculateQueueMetrics, filterAndSortQueue } from '../utils/triageEngine';
import { AnimatedCounter } from './AnimatedCounter';
import { StatusIndicator, UrgencyIndicator } from './UrgencyIndicator';

interface DoctorDashboardProps {
  cases: TriageCase[];
  onUpdateStatus: (caseId: string, status: QueueStatus) => void;
  onStartNewTriage: () => void;
}

const URGENCY_TABS: (UrgencyLevel | 'All')[] = [
  'All',
  'Emergency',
  'Urgent',
  'Standard',
  'Self-Care',
];

const STATUS_FILTERS: (QueueStatus | 'All')[] = [
  'All',
  'Waiting',
  'In Consultation',
  'Discharged',
];

export function DoctorDashboard({
  cases,
  onUpdateStatus,
  onStartNewTriage,
}: DoctorDashboardProps) {
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyLevel | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<QueueStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [hoveredHourIdx, setHoveredHourIdx] = useState<number | null>(null);

  const metrics = useMemo(() => calculateQueueMetrics(cases), [cases]);

  const hourlyFlow = useMemo(() => {
    const currentHour = new Date();
    currentHour.setMinutes(0, 0, 0);
    return Array.from({ length: 6 }, (_, index) => {
      const start = new Date(currentHour.getTime() - (5 - index) * 60 * 60 * 1000);
      const end = new Date(start.getTime() + 60 * 60 * 1000);
      return {
        hour: start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        patients: cases.filter((item) => {
          const createdAt = new Date(item.createdAt).getTime();
          return createdAt >= start.getTime() && createdAt < end.getTime();
        }).length,
      };
    });
  }, [cases]);

  const visibleCases = useMemo(
    () => filterAndSortQueue(cases, urgencyFilter, statusFilter, searchQuery),
    [cases, urgencyFilter, statusFilter, searchQuery]
  );

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  const acuityBars: { label: UrgencyLevel; count: number; color: string }[] = [
    { label: 'Emergency', count: metrics.emergencyCount, color: '#DC2626' },
    { label: 'Urgent', count: metrics.urgentCount, color: '#D97706' },
    { label: 'Standard', count: metrics.standardCount, color: '#0F766E' },
    { label: 'Self-Care', count: metrics.selfCareCount, color: '#65A30D' },
  ];

  const maxBar = Math.max(1, ...acuityBars.map((b) => b.count));

  // Build SVG path for hourly intake chart
  const chartWidth = 420;
  const chartHeight = 140;
  const maxFlow = Math.max(...hourlyFlow.map((d) => d.patients), 1);
  const points = hourlyFlow.map((d, idx) => {
    const x = 24 + (idx / (hourlyFlow.length - 1)) * (chartWidth - 48);
    const y = chartHeight - 24 - (d.patients / maxFlow) * (chartHeight - 44);
    return { ...d, x, y };
  });
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${chartHeight - 24} L ${points[0].x} ${chartHeight - 24} Z`;

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
            Clinical Operations · Live Triage Queue
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white mt-1">
            Doctor Triage Console
          </h1>
        </div>

        <button
          type="button"
          onClick={onStartNewTriage}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#BAFF39] hover:bg-[#aee832] text-[#0D1107] text-sm font-semibold transition-all cursor-pointer self-start whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Patient Intake</span>
        </button>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-[22px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08] p-5">
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Active Queue</p>
          <p className="font-display text-3xl font-bold text-[#111111] dark:text-white mt-2">
            <AnimatedCounter target={metrics.activeWaiting} />
          </p>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-1 tabular-nums">
            {metrics.inConsultation} in consultation
          </p>
        </div>

        <div className="rounded-[22px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08] p-5">
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Emergency Cases</p>
          <p className="font-display text-3xl font-bold text-red-600 dark:text-red-400 mt-2">
            <AnimatedCounter target={metrics.emergencyCount} />
          </p>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-1">
            Immediate bay routing
          </p>
        </div>

        <div className="rounded-[22px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08] p-5">
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Avg. Waiting Time</p>
          <p className="font-display text-3xl font-bold text-[#111111] dark:text-white mt-2">
            <AnimatedCounter target={metrics.avgQueuePosition} />
          </p>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-1">
            Average live queue position
          </p>
        </div>

        <div className="rounded-[22px] bg-[#F7F8F7] dark:bg-[#151815] border border-black/[0.06] dark:border-white/[0.08] p-5">
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Mean ESI Acuity</p>
          <p className="font-display text-3xl font-bold text-[#111111] dark:text-white mt-2">
            <AnimatedCounter target={metrics.avgAcuityScore} decimals={1} />
          </p>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-1 tabular-nums">
            {metrics.dischargedCount} completed today
          </p>
        </div>
      </div>

      {/* Analytics Visuals Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Acuity Breakdown */}
        <div className="lg:col-span-6 rounded-[24px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-base font-semibold text-[#111111] dark:text-white">
              Acuity Distribution
            </h2>
            <span className="text-xs font-mono-tabular text-[#6E6E6E] dark:text-neutral-400">
              {metrics.totalCases} total cases
            </span>
          </div>

          <div className="space-y-4">
            {acuityBars.map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-medium text-[#111111] dark:text-white">
                    {bar.label}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#111111] dark:text-white">
                    {bar.count}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07] overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: bar.count / maxBar }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    style={{ backgroundColor: bar.color, transformOrigin: 'left' }}
                    className="h-full w-full rounded-full"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Hourly Voice Intake Flow */}
        <div className="lg:col-span-6 rounded-[24px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-base font-semibold text-[#111111] dark:text-white">
              Hourly Intake Throughput
            </h2>
            <span className="text-xs font-mono-tabular text-[#6E6E6E] dark:text-neutral-400">
              {hoveredHourIdx !== null
                ? `${hourlyFlow[hoveredHourIdx].hour} · ${hourlyFlow[hoveredHourIdx].patients} patients`
                : 'Hover points for volume'}
            </span>
          </div>

          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-40 overflow-visible"
            role="img"
            aria-label="Hourly patient intake throughput line chart"
          >
            <defs>
              <linearGradient id="limeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#BAFF39" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#BAFF39" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            <path d={areaPath} fill="url(#limeAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="currentColor"
              className="text-[#111111] dark:text-[#BAFF39]"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((pt, idx) => (
              <g key={pt.hour}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredHourIdx === idx ? 6 : 4}
                  className="fill-[#BAFF39] stroke-[#111111] stroke-2 cursor-pointer"
                  onMouseEnter={() => setHoveredHourIdx(idx)}
                  onMouseLeave={() => setHoveredHourIdx(null)}
                />
                <text
                  x={pt.x}
                  y={chartHeight - 4}
                  textAnchor="middle"
                  className="fill-[#6E6E6E] text-[10px] font-mono"
                >
                  {pt.hour}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* Live Queue Filter & Search Toolbar */}
      <div className="rounded-[26px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] overflow-hidden soft-card-shadow">
        <div className="p-5 sm:p-6 border-b border-black/[0.06] dark:border-white/[0.08] space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Urgency Segmented Tabs */}
            <div
              role="tablist"
              aria-label="Filter queue by urgency"
              className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-[#F4F6F3] dark:bg-white/[0.05]"
            >
              {URGENCY_TABS.map((tab) => {
                const active = urgencyFilter === tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setUrgencyFilter(tab)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#232823] text-[#111111] dark:text-white shadow-sm'
                        : 'text-[#6E6E6E] dark:text-neutral-400 hover:text-[#111111] dark:hover:text-white'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            {/* Search & Status Select */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="w-4 h-4 text-[#6E6E6E] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search queue by patient name, token, or symptom"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search token or patient..."
                  className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#F8F9F8] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white placeholder:text-[#6E6E6E]/60 focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
                />
              </div>

              <select
                aria-label="Filter queue by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as QueueStatus | 'All')}
                className="px-3.5 py-2 rounded-xl bg-[#F8F9F8] dark:bg-[#191C19] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
              >
                {STATUS_FILTERS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'All' ? 'All Statuses' : s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Queue Data Table */}
        {visibleCases.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="font-display text-base font-semibold text-[#111111] dark:text-white">
              No matching patients in queue
            </p>
            <p className="text-sm text-[#6E6E6E] dark:text-neutral-400">
              Try clearing your search or urgency filter, or initiate a new voice intake.
            </p>
            <button
              type="button"
              onClick={() => {
                setUrgencyFilter('All');
                setStatusFilter('All');
                setSearchQuery('');
              }}
              className="px-5 py-2.5 rounded-full bg-[#BAFF39] text-[#0D1107] text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-black/[0.06] dark:border-white/[0.08] text-xs text-[#6E6E6E] dark:text-neutral-400">
                  <th className="py-3.5 px-5 font-medium">Token</th>
                  <th className="py-3.5 px-4 font-medium">Patient</th>
                  <th className="py-3.5 px-4 font-medium">Chief Complaint</th>
                  <th className="py-3.5 px-4 font-medium">Urgency</th>
                  <th className="py-3.5 px-4 font-medium">Department</th>
                  <th className="py-3.5 px-4 font-medium text-right">Position</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06] text-sm">
                {visibleCases.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#FAFBF9] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="py-4 px-5 font-mono-tabular font-semibold text-[#111111] dark:text-white whitespace-nowrap">
                      {item.token}
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold text-[#111111] dark:text-white whitespace-nowrap">
                        {item.patient.fullName}
                      </p>
                      <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
                        {item.patient.age}y · {item.patient.language}
                      </p>
                    </td>
                    <td className="py-4 px-4 max-w-[240px]">
                      <p className="text-[#111111] dark:text-neutral-200 truncate">
                        {item.assessment.chiefComplaint}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <UrgencyIndicator urgency={item.assessment.urgency} />
                    </td>
                    <td className="py-4 px-4 text-xs text-[#6E6E6E] dark:text-neutral-300">
                      {item.assessment.roomNumber}
                    </td>
                    <td className="py-4 px-4 text-right font-mono-tabular text-[#111111] dark:text-white whitespace-nowrap">
                      #{item.queuePosition ?? '—'}
                    </td>
                    <td className="py-4 px-4">
                      <StatusIndicator status={item.status} />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCaseId(item.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-black/[0.1] dark:border-white/[0.14] text-xs font-medium text-[#111111] dark:text-white hover:bg-[#BAFF39] hover:text-[#0D1107] hover:border-[#BAFF39] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Inspect</span>
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Patient Case Clinical Slide-Over Drawer */}
      <AnimatePresence>
        {selectedCase && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs">
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              aria-label={`Clinical details for ${selectedCase.patient.fullName}`}
              className="w-full max-w-lg bg-white dark:bg-[#131613] h-full overflow-y-auto p-6 sm:p-8 shadow-2xl border-l border-black/[0.08] dark:border-white/[0.1] flex flex-col justify-between"
            >
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-black/[0.06] dark:border-white/[0.08]">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-sm font-bold text-[#111111] dark:text-[#BAFF39]">
                        {selectedCase.token}
                      </span>
                      <UrgencyIndicator urgency={selectedCase.assessment.urgency} />
                    </div>
                    <h2 className="font-display text-2xl font-bold text-[#111111] dark:text-white mt-1">
                      {selectedCase.patient.fullName}
                    </h2>
                    <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 mt-0.5">
                      {selectedCase.patient.age}y · {selectedCase.patient.gender} ·{' '}
                      {selectedCase.patient.phone}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Close patient case drawer"
                    onClick={() => setSelectedCaseId(null)}
                    className="w-10 h-10 rounded-full border border-black/[0.08] dark:border-white/[0.14] flex items-center justify-center text-[#111111] dark:text-white hover:bg-black/[0.05] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Status Control */}
                <div>
                  <p className="text-xs font-medium text-[#6E6E6E] dark:text-neutral-400 mb-2">
                    Consultation Status
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Waiting', 'In Consultation', 'Discharged'] as QueueStatus[]).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateStatus(selectedCase.id, st)}
                          className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                            selectedCase.status === st
                              ? 'bg-[#BAFF39] border-[#BAFF39] text-[#0D1107]'
                              : 'bg-transparent border-black/[0.1] dark:border-white/[0.14] text-[#111111] dark:text-white hover:bg-black/[0.04]'
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {selectedCase.assessment.redFlags.length > 0 && (
                  <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 p-4">
                    <p className="text-xs font-semibold text-red-700 dark:text-red-400 flex items-center gap-1.5 mb-2">
                      <AlertOctagon className="w-4 h-4" aria-hidden="true" />
                      <span>Red Flags</span>
                    </p>
                    <ul className="text-sm text-[#111111] dark:text-neutral-200 space-y-1">
                      {selectedCase.assessment.redFlags.map((rf, i) => (
                        <li key={i}>• {rf}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-1.5">
                    AI Clinical Summary
                  </h3>
                  <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 leading-relaxed">
                    {selectedCase.assessment.clinicalSummary}
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-1.5">
                    Patient Voice Transcript
                  </h3>
                  <div className="rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] p-4 text-sm text-[#111111] dark:text-neutral-200 leading-relaxed">
                    “{selectedCase.rawTranscriptText}”
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-2">
                    Known Conditions / Allergies
                  </h3>
                  <p className="text-sm text-[#6E6E6E] dark:text-neutral-300">
                    {selectedCase.patient.knownConditions || 'None reported'}
                  </p>
                </div>

                {selectedCase.doctorSummary && (
                  <div className="rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] p-4">
                    <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-3">
                      Doctor Summary
                    </h3>
                    <dl className="space-y-2.5 text-sm">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Patient Name</dt>
                          <dd className="text-[#111111] dark:text-white">
                            {selectedCase.doctorSummary.patientName}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Age</dt>
                          <dd className="text-[#111111] dark:text-white">
                            {selectedCase.doctorSummary.age}
                          </dd>
                        </div>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Symptoms</dt>
                        <dd className="text-[#111111] dark:text-white">{selectedCase.doctorSummary.symptoms}</dd>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Duration</dt>
                          <dd className="text-[#111111] dark:text-white">{selectedCase.doctorSummary.duration}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Severity</dt>
                          <dd className="text-[#111111] dark:text-white">{selectedCase.doctorSummary.severity}</dd>
                        </div>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Extracted Symptoms</dt>
                        <dd className="text-[#111111] dark:text-white">
                          {selectedCase.doctorSummary.extractedSymptoms.length > 0
                            ? selectedCase.doctorSummary.extractedSymptoms
                                .map((symptom) => `${symptom.name} (${symptom.severity})`)
                                .join('; ')
                            : 'None recorded'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Triage Level</dt>
                        <dd className="text-[#111111] dark:text-white">
                          {selectedCase.doctorSummary.triageLevel}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Recommended Department</dt>
                        <dd className="text-[#111111] dark:text-white">
                          {selectedCase.doctorSummary.recommendedDepartment}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6E6E6E] dark:text-neutral-400">Queue Token</dt>
                        <dd className="font-mono-tabular font-semibold text-[#111111] dark:text-white">
                          {selectedCase.doctorSummary.queueToken}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>

              <div className="pt-6 mt-6 border-t border-black/[0.06] dark:border-white/[0.08] flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedCaseId(null)}
                  className="px-6 py-2.5 rounded-full bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-sm font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
