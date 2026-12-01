import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  DefectNote,
  DispositionType,
  PartSpec,
  ProductModel,
  ResponsibleSectionSpec,
  SavedSummarySnapshot,
  StageType,
  SummaryFilter,
} from '../types/qc';
import {
  exportCsvFile,
  exportSummaryToExcel,
  generateQCSummary,
} from '../utils/summary';

interface SummaryViewProps {
  models: ProductModel[];
  parts: PartSpec[];
  sections: ResponsibleSectionSpec[];
  notes: DefectNote[];
  activeSection?: string;
  savedSnapshots: SavedSummarySnapshot[];
  onSaveSnapshot: (snapshot: SavedSummarySnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onNotify?: (title: string, message?: string, type?: 'success' | 'error') => void;
}

const DEFAULT_FILTER: SummaryFilter = {
  datePreset: 'all',
  startDate: '2026-11-01',
  endDate: '2026-11-29',
  modelId: 'ALL',
  partId: 'ALL',
  stage: 'ALL',
  disposition: 'ALL',
  responsibleSection: 'ALL',
};

export const SummaryView: React.FC<SummaryViewProps> = ({
  models,
  parts,
  sections,
  notes,
  activeSection = '',
  savedSnapshots,
  onSaveSnapshot,
  onDeleteSnapshot,
  onNotify,
}) => {
  const [filter, setFilter] = useState<SummaryFilter>(DEFAULT_FILTER);
  const [snapshotTitle, setSnapshotTitle] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeReportModal, setActiveReportModal] =
    useState<SavedSummarySnapshot | null>(null);

  const summary = useMemo(
    () => generateQCSummary(notes, filter, models, parts, activeSection),
    [notes, filter, models, parts, activeSection]
  );

  const availablePartsForFilter = useMemo(() => {
    if (filter.modelId === 'ALL') return parts;
    return parts.filter((p) => p.compatibleModelIds.includes(filter.modelId));
  }, [parts, filter.modelId]);

  const allSections = useMemo(() => {
    const s = new Set<string>(sections.map((sec) => sec.name));
    for (const n of notes) {
      if (n.responsibleSection) s.add(n.responsibleSection);
    }
    return Array.from(s);
  }, [sections, notes]);

  const handleCopyReport = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleExportExcel = async () => {
    const res = await exportSummaryToExcel(
      summary,
      models,
      parts,
      'royal-fan-qc-summary',
      activeSection
    );
    onNotify?.(res.ok ? 'Excel Exported' : 'Excel Export Failed', res.message, res.ok ? 'success' : 'error');
  };

  const handleExportCsv = async () => {
    const res = await exportCsvFile(
      summary.filteredNotes,
      models,
      parts,
      'qc-summary',
      activeSection
    );
    onNotify?.(res.ok ? 'CSV Exported' : 'CSV Export Failed', res.message, res.ok ? 'success' : 'error');
  };

  const handleSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const title =
      snapshotTitle.trim() ||
      `QC Summary · ${
        filter.modelId === 'ALL'
          ? 'All Models'
          : models.find((m) => m.id === filter.modelId)?.name ?? 'Filtered'
      } (${new Date().toLocaleDateString()})`;

    const snap: SavedSummarySnapshot = {
      id: `sum-${Date.now().toString().slice(-6)}`,
      title,
      generatedAt: new Date().toISOString(),
      filter: { ...filter },
      totalNotes: summary.totalNotes,
      totalUnits: summary.totalAffectedUnits,
      rejectedUnits: summary.totalRejectedUnits,
      reworkUnits: summary.totalReworkUnits,
      reportText: summary.executiveText,
    };

    onSaveSnapshot(snap);
    setSnapshotTitle('');
  };

  return (
    <div className="space-y-6">
      {/* SUMMARY SCOPE & EXPORT TOOLBAR */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              QC Summary Builder
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Filter by Date, Model, Part, Before/After, Rejected/Rework, or Section Name
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <span>Export Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportCsv()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyReport(summary.executiveText)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy Text</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div>
            <label
              htmlFor="sum-date"
              className="block text-xs font-semibold text-slate-700"
            >
              Date Window
            </label>
            <select
              id="sum-date"
              value={filter.datePreset}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  datePreset: e.target.value as SummaryFilter['datePreset'],
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sum-model"
              className="block text-xs font-semibold text-slate-700"
            >
              Model
            </label>
            <select
              id="sum-model"
              value={filter.modelId}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  modelId: e.target.value,
                  partId: 'ALL',
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Models</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sum-part"
              className="block text-xs font-semibold text-slate-700"
            >
              Part
            </label>
            <select
              id="sum-part"
              value={filter.partId}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, partId: e.target.value }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Parts</option>
              {availablePartsForFilter.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="sum-stage"
              className="block text-xs font-semibold text-slate-700"
            >
              Before / After
            </label>
            <select
              id="sum-stage"
              value={filter.stage}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  stage: e.target.value as StageType | 'ALL',
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All (Before &amp; After)</option>
              <option value="Before">Before</option>
              <option value="After">After</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sum-disposition"
              className="block text-xs font-semibold text-slate-700"
            >
              Rejected / Rework
            </label>
            <select
              id="sum-disposition"
              value={filter.disposition}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  disposition: e.target.value as DispositionType | 'ALL',
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All (Rejected &amp; Rework)</option>
              <option value="Rejected">Rejected Only</option>
              <option value="Rework">Rework Only</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="sum-section"
              className="block text-xs font-semibold text-slate-700"
            >
              Responsible Section
            </label>
            <select
              id="sum-section"
              value={filter.responsibleSection}
              onChange={(e) =>
                setFilter((prev) => ({
                  ...prev,
                  responsibleSection: e.target.value,
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Sections</option>
              {allSections.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filter.datePreset === 'custom' && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-md">
            <div>
              <label
                htmlFor="sum-start"
                className="block text-xs font-semibold text-slate-700"
              >
                Start Date
              </label>
              <input
                id="sum-start"
                type="date"
                value={filter.startDate}
                onChange={(e) =>
                  setFilter((prev) => ({ ...prev, startDate: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="sum-end"
                className="block text-xs font-semibold text-slate-700"
              >
                End Date
              </label>
              <input
                id="sum-end"
                type="date"
                value={filter.endDate}
                onChange={(e) =>
                  setFilter((prev) => ({ ...prev, endDate: e.target.value }))
                }
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
              />
            </div>
          </div>
        )}

        {/* Save Snapshot Form */}
        <form
          onSubmit={handleSaveSnapshot}
          className="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            value={snapshotTitle}
            onChange={(e) => setSnapshotTitle(e.target.value)}
            placeholder="Snapshot title (optional)"
            className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
          >
            <BookmarkPlus className="h-4 w-4" />
            <span>Save Summary</span>
          </button>
        </form>
      </section>

      {/* KPI STRIP */}
      <section className="grid grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-4 lg:divide-y-0">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Rejected Qty</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-red-700">
            {summary.totalRejectedUnits}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.byDisposition.Rejected} entries
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Rework Qty</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-700">
            {summary.totalReworkUnits}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.byDisposition.Rework} entries
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Qty</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.totalAffectedUnits}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.totalNotes} total entries
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Models / Parts</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {summary.modelPareto.length} / {summary.partPareto.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.sectionPareto.length} responsible sections
          </div>
        </div>
      </section>

      {/* BREAKDOWNS */}
      {summary.totalNotes === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <FileText className="mx-auto h-9 w-9 text-slate-300" />
          <p className="mt-3 text-sm font-medium text-slate-900">
            No records in this summary scope
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Adjust Date, Model, Part, Disposition, or Responsible Section filters above.
          </p>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* By Responsible Section */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  By Responsible Section
                </h3>
                <span className="text-[11px] font-medium text-slate-500">
                  <span className="text-red-700">Rej</span> ·{' '}
                  <span className="text-amber-700">Rew</span>
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {summary.sectionPareto.map((item) => {
                  const maxUnits = summary.sectionPareto[0]?.unitCount || 1;
                  const totalPct = Math.max(6, Math.round((item.unitCount / maxUnits) * 100));
                  const rejShare =
                    item.unitCount > 0 ? Math.round((item.rejectedUnits / item.unitCount) * 100) : 0;
                  const rewShare = 100 - rejShare;
                  return (
                    <div key={item.key}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 truncate">
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          <span className="text-red-700">Rej {item.rejectedUnits}</span> ·{' '}
                          <span className="text-amber-700">Rew {item.reworkUnits}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="flex h-full overflow-hidden rounded-full"
                          style={{ width: `${totalPct}%` }}
                        >
                          {item.rejectedUnits > 0 && (
                            <div
                              className="h-full bg-red-600"
                              style={{ width: `${rejShare}%` }}
                            />
                          )}
                          {item.reworkUnits > 0 && (
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${rewShare}%` }}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* By Model */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">By Model</h3>
                <span className="text-[11px] font-medium text-slate-500">
                  <span className="text-red-700">Rej</span> ·{' '}
                  <span className="text-amber-700">Rew</span>
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {summary.modelPareto.map((item) => {
                  const maxUnits = summary.modelPareto[0]?.unitCount || 1;
                  const totalPct = Math.max(6, Math.round((item.unitCount / maxUnits) * 100));
                  const rejShare =
                    item.unitCount > 0 ? Math.round((item.rejectedUnits / item.unitCount) * 100) : 0;
                  const rewShare = 100 - rejShare;
                  return (
                    <div key={item.key}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 truncate">
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          <span className="text-red-700">Rej {item.rejectedUnits}</span> ·{' '}
                          <span className="text-amber-700">Rew {item.reworkUnits}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="flex h-full overflow-hidden rounded-full"
                          style={{ width: `${totalPct}%` }}
                        >
                          {item.rejectedUnits > 0 && (
                            <div
                              className="h-full bg-red-600"
                              style={{ width: `${rejShare}%` }}
                            />
                          )}
                          {item.reworkUnits > 0 && (
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${rewShare}%` }}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* By Part */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">By Part</h3>
                <span className="text-[11px] font-medium text-slate-500">
                  <span className="text-red-700">Rej</span> ·{' '}
                  <span className="text-amber-700">Rew</span>
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {summary.partPareto.map((item) => {
                  const maxUnits = summary.partPareto[0]?.unitCount || 1;
                  const totalPct = Math.max(6, Math.round((item.unitCount / maxUnits) * 100));
                  const rejShare =
                    item.unitCount > 0 ? Math.round((item.rejectedUnits / item.unitCount) * 100) : 0;
                  const rewShare = 100 - rejShare;
                  return (
                    <div key={item.key}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 truncate">
                          {item.label}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          <span className="text-red-700">Rej {item.rejectedUnits}</span> ·{' '}
                          <span className="text-amber-700">Rew {item.reworkUnits}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="flex h-full overflow-hidden rounded-full"
                          style={{ width: `${totalPct}%` }}
                        >
                          {item.rejectedUnits > 0 && (
                            <div
                              className="h-full bg-red-600"
                              style={{ width: `${rejShare}%` }}
                            />
                          )}
                          {item.reworkUnits > 0 && (
                            <div
                              className="h-full bg-amber-500"
                              style={{ width: `${rewShare}%` }}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* MODEL -> PART SUMMARY DIGEST */}
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
              <h3 className="text-base font-semibold text-slate-900">
                Model &amp; Part Summary Digest
              </h3>
            </div>

            <div className="divide-y divide-slate-200">
              {summary.groupedByModel.map((group) => (
                <div key={group.modelId} className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900">
                      {group.modelName}
                    </div>
                    <div className="font-mono text-xs tabular-nums text-slate-600">
                      <span className="font-semibold text-red-700">
                        Rejected {group.rejectedUnits}
                      </span>{' '}
                      ·{' '}
                      <span className="font-semibold text-amber-700">
                        Rework {group.reworkUnits}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 space-y-4">
                    {group.parts.map((partGrp) => (
                      <div
                        key={partGrp.partId}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2.5">
                          <div className="text-xs font-semibold text-slate-900">
                            {partGrp.partName}
                          </div>
                          <div className="font-mono text-xs text-slate-600 tabular-nums">
                            Rej {partGrp.rejectedUnits} / Rew {partGrp.reworkUnits}
                          </div>
                        </div>

                        <ul className="mt-3 divide-y divide-slate-200/80">
                          {partGrp.notes.map((n) => {
                            const displaySectionName = n.sectionName || activeSection;
                            return (
                              <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-mono text-slate-600">
                                    {n.defectCode ? (
                                      <span className="mr-1.5 font-semibold text-slate-900">
                                        #{n.defectCode}
                                      </span>
                                    ) : null}
                                    {n.inspectionDate}
                                    {displaySectionName ? (
                                      <>
                                        {' · '}
                                        <span className="font-sans font-semibold text-blue-700">
                                          {displaySectionName}
                                        </span>
                                      </>
                                    ) : null}
                                  </span>
                                  <div className="tabular-nums text-slate-700">
                                    <span className="font-semibold text-blue-700">
                                      {n.stage ?? 'Before'}
                                    </span>{' '}
                                    ·{' '}
                                    <span
                                      className={
                                        n.disposition === 'Rejected'
                                          ? 'font-semibold text-red-700'
                                          : 'font-semibold text-amber-700'
                                      }
                                    >
                                      {n.disposition} Qty {n.affectedQty}
                                    </span>{' '}
                                    · {n.responsibleSection}
                                  </div>
                                </div>
                                <p className="mt-1 text-sm text-slate-900">
                                  {n.dispositionReason}
                                </p>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* SAVED SNAPSHOTS */}
      <section className="no-print rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h3 className="text-base font-semibold text-slate-900">
            Saved Summary Snapshots ({savedSnapshots.length})
          </h3>
        </div>

        {savedSnapshots.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No snapshots saved yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {savedSnapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {snap.title}
                  </div>
                  <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
                    {snap.generatedAt.slice(0, 10)} · Rejected {snap.rejectedUnits} · Rework{' '}
                    {snap.reworkUnits} · {snap.totalNotes} entries
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveReportModal(snap)}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyReport(snap.reportText)}
                    className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSnapshot(snap.id)}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    aria-label="Delete snapshot"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {activeReportModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                {activeReportModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setActiveReportModal(null)}
                className="min-h-[40px] rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
            </div>
            <pre className="mt-4 flex-1 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
              {activeReportModal.reportText}
            </pre>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => handleCopyReport(activeReportModal.reportText)}
                className="min-h-[44px] rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                Copy Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
