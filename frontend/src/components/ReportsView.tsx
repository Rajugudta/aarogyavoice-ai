import { useMemo, useState } from 'react';
import { Download, FileText, Printer, Search } from 'lucide-react';
import { TriageCase } from '../types/triage';
import { exportCasesToCsv } from '../utils/triageEngine';
import { StatusIndicator, UrgencyIndicator } from './UrgencyIndicator';

interface ReportsViewProps {
  cases: TriageCase[];
}

export function ReportsView({ cases }: ReportsViewProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(cases[0]?.id ?? '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cases;
    return cases.filter((c) =>
      [c.token, c.patient.fullName, c.assessment.chiefComplaint, c.assessment.recommendedDepartment]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [cases, query]);

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedId) ?? filtered[0] ?? null,
    [cases, filtered, selectedId]
  );

  const downloadCsv = () => {
    const csv = exportCasesToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aarogyavoice-triage-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">
            Clinical Documentation · Exportable Triage Records
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] dark:text-white mt-1">
            Triage Reports & Archive
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-black/[0.12] dark:border-white/[0.16] text-sm font-medium text-[#111111] dark:text-white hover:bg-black/[0.04] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print Report</span>
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#BAFF39] hover:bg-[#aee832] text-[#0D1107] text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 rounded-[24px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-5 space-y-4 no-print">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#6E6E6E] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search triage reports"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient, token, or symptom..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#F8F9F8] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.12] text-sm text-[#111111] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#BAFF39]"
            />
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] max-h-[520px] overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6E6E6E] dark:text-neutral-400">
                No reports match your search.
              </p>
            ) : (
              filtered.map((item) => {
                const isSelected = activeCase?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left py-3.5 px-3 rounded-xl transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F4F8EC] dark:bg-[#BAFF39]/10'
                        : 'hover:bg-[#FAFBF9] dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular font-semibold text-[#111111] dark:text-white">
                        {item.token}
                      </span>
                      <UrgencyIndicator urgency={item.assessment.urgency} />
                    </div>
                    <p className="text-sm font-semibold text-[#111111] dark:text-white mt-1">
                      {item.patient.fullName}
                    </p>
                    <p className="text-xs text-[#6E6E6E] dark:text-neutral-400 truncate mt-0.5">
                      {item.assessment.chiefComplaint}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detailed Clinical Report Preview */}
        <div className="lg:col-span-7 rounded-[26px] bg-white dark:bg-[#151815] border border-black/[0.08] dark:border-white/[0.1] p-6 sm:p-8 soft-card-shadow">
          {activeCase ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-black/[0.06] dark:border-white/[0.08]">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#6E6E6E] dark:text-neutral-400">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono-tabular">{activeCase.token}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(activeCase.createdAt).toLocaleString()}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#111111] dark:text-white mt-1">
                    {activeCase.patient.fullName}
                  </h2>
                  <p className="text-sm text-[#6E6E6E] dark:text-neutral-400">
                    {activeCase.patient.age}y · {activeCase.patient.gender} ·{' '}
                    {activeCase.patient.language} · {activeCase.patient.phone}
                  </p>
                </div>

                <div className="text-right space-y-1">
                  <UrgencyIndicator urgency={activeCase.assessment.urgency} />
                  <div>
                    <StatusIndicator status={activeCase.status} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="p-3.5 rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04]">
                  <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Department</p>
                  <p className="font-semibold text-[#111111] dark:text-white mt-1">
                    {activeCase.assessment.recommendedDepartment}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04]">
                  <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">Clinician</p>
                  <p className="font-semibold text-[#111111] dark:text-white mt-1">
                    {activeCase.assessment.assignedDoctor}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04]">
                  <p className="text-xs text-[#6E6E6E] dark:text-neutral-400">ESI Acuity</p>
                  <p className="font-semibold font-mono-tabular text-[#111111] dark:text-white mt-1">
                    Level {activeCase.assessment.acuityScore} (
                    {activeCase.assessment.confidence === undefined
                      ? 'confidence unavailable'
                      : `${activeCase.assessment.confidence}%`})
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-1.5">
                  Clinical Intake Summary
                </h3>
                <p className="text-sm text-[#6E6E6E] dark:text-neutral-300 leading-relaxed">
                  {activeCase.assessment.clinicalSummary}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-1.5">
                  Verbatim Voice Statement
                </h3>
                <blockquote className="p-4 rounded-2xl bg-[#F7F8F7] dark:bg-white/[0.04] text-sm text-[#111111] dark:text-neutral-200 leading-relaxed">
                  “{activeCase.rawTranscriptText}”
                </blockquote>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#111111] dark:text-white mb-2">
                  Extracted Clinical Findings
                </h3>
                <ul className="space-y-1.5 text-sm text-[#6E6E6E] dark:text-neutral-300">
                  {activeCase.assessment.extractedSymptoms.map((s, idx) => (
                    <li key={idx}>
                      • <strong className="text-[#111111] dark:text-white">{s.name}</strong> —{' '}
                      {s.severity} severity ({s.duration})
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="py-12 text-center text-sm text-[#6E6E6E]">
              Select a clinical report to inspect details.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
