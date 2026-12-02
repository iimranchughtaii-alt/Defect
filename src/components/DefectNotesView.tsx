import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Filter,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  DefectNote,
  DispositionType,
  PartSpec,
  ProductModel,
  ProductionLineSpec,
  ResponsibleSectionSpec,
  SecuritySettings,
  StageType,
} from '../types/qc';
import { DefectEntryDraft, validateDefectEntry } from '../utils/validation';
import { exportSummaryToExcel, generateQCSummary } from '../utils/summary';

interface DefectNotesViewProps {
  models: ProductModel[];
  parts: PartSpec[];
  sections: ResponsibleSectionSpec[];
  lines: ProductionLineSpec[];
  notes: DefectNote[];
  nextDefectCode: string;
  activeSection: string;
  security: SecuritySettings;
  onAddNote: (note: DefectNote) => void;
  onUpdateNote: (id: string, patch: Partial<DefectNote>) => void;
  onDeleteNote: (id: string) => void;
  onDeleteNotes: (ids: string[]) => void;
  onNotify?: (title: string, message?: string, type?: 'success' | 'error') => void;
}

function getDispositionTextColor(disposition: DispositionType): string {
  return disposition === 'Rejected'
    ? 'text-red-700 font-semibold'
    : 'text-amber-700 font-semibold';
}

export const DefectNotesView: React.FC<DefectNotesViewProps> = ({
  models,
  parts,
  sections,
  lines,
  notes,
  nextDefectCode,
  activeSection,
  security,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onDeleteNotes,
  onNotify,
}) => {
  const [defectCode, setDefectCode] = useState<string>(nextDefectCode);
  const [inspectionDate, setInspectionDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [line, setLine] = useState<string>('');
  const [modelId, setModelId] = useState<string>('');
  const [partId, setPartId] = useState<string>('');
  const [stage, setStage] = useState<StageType>('Before');
  const [disposition, setDisposition] = useState<DispositionType>('Rejected');
  const [affectedQty, setAffectedQty] = useState<string>('');
  const [dispositionReason, setDispositionReason] = useState<string>('');
  const [responsibleSection, setResponsibleSection] = useState<string>('');

  useEffect(() => {
    setDefectCode(nextDefectCode);
  }, [nextDefectCode]);

  const [showAllPartsForTest, setShowAllPartsForTest] = useState(false);
  const [showInactiveLinesForTest, setShowInactiveLinesForTest] = useState(false);
  const [showInactiveSectionsForTest, setShowInactiveSectionsForTest] = useState(false);
  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // Mobile switcher
  const [mobileMode, setMobileMode] = useState<'entry' | 'log'>('entry');

  // Filter state for Defect Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLine, setFilterLine] = useState<string>('ALL');
  const [filterModel, setFilterModel] = useState<string>('ALL');
  const [filterStage, setFilterStage] = useState<StageType | 'ALL'>('ALL');
  const [filterDisposition, setFilterDisposition] = useState<DispositionType | 'ALL'>('ALL');
  const [filterSection, setFilterSection] = useState<string>('ALL');

  // Detail modal state
  const [selectedNote, setSelectedNote] = useState<DefectNote | null>(null);
  const [editDefectCode, setEditDefectCode] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editSectionName, setEditSectionName] = useState('');
  const [editLine, setEditLine] = useState('');
  const [editModelId, setEditModelId] = useState('');
  const [editPartId, setEditPartId] = useState('');
  const [editStage, setEditStage] = useState<StageType>('Before');
  const [editDisposition, setEditDisposition] = useState<DispositionType>('Rejected');
  const [editQty, setEditQty] = useState<string>('1');
  const [editReason, setEditReason] = useState('');
  const [editSection, setEditSection] = useState<string>('');
  const [editValidationError, setEditValidationError] = useState<string | null>(null);

  // Delete Old Entries modal state
  const [showDeleteOldModal, setShowDeleteOldModal] = useState(false);
  const [deleteBeforeDate, setDeleteBeforeDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );

  // Confirmation & 4-Digit PIN Security Modal state
  const [pendingAction, setPendingAction] = useState<{
    type: 'edit' | 'delete' | 'deleteOld';
    note?: DefectNote;
  } | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  // Validation-aware Search Window for Line, Model, Part & Responsible Section
  const [searchPickerMode, setSearchPickerMode] = useState<
    'model' | 'part' | 'line' | 'section' | null
  >(null);
  const [pickerSearchQuery, setPickerSearchQuery] = useState('');

  const selectedModel = useMemo(
    () => models.find((m) => m.id === modelId),
    [models, modelId]
  );

  const visibleParts = useMemo(() => {
    if (showAllPartsForTest) return parts;
    return parts.filter((p) => p.active && (!modelId || p.compatibleModelIds.includes(modelId)));
  }, [parts, modelId, showAllPartsForTest]);

  const visibleLines = useMemo(() => {
    if (showInactiveLinesForTest) return lines;
    return lines.filter((l) => l.active);
  }, [lines, showInactiveLinesForTest]);

  const visibleSections = useMemo(() => {
    if (showInactiveSectionsForTest) return sections;
    return sections.filter((s) => s.active);
  }, [sections, showInactiveSectionsForTest]);

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === partId),
    [parts, partId]
  );

  const isLineEnabled = security.lineEnabled !== false;

  const draft: DefectEntryDraft = {
    defectCode,
    inspectionDate,
    ...(isLineEnabled ? { line } : {}),
    modelId,
    partId,
    stage,
    disposition,
    affectedQty,
    dispositionReason,
    responsibleSection,
  };

  const validation = useMemo(
    () => validateDefectEntry(draft, models, parts, sections, lines, isLineEnabled),
    [draft, models, parts, sections, lines, isLineEnabled]
  );

  const fieldIssueMap = useMemo(() => {
    const map = new Map<string, (typeof validation.issues)[0]>();
    for (const issue of validation.issues) {
      if (!map.has(issue.field)) {
        map.set(issue.field, issue);
      }
    }
    return map;
  }, [validation.issues]);

  const handleModelChange = (newModelId: string) => {
    setModelId(newModelId);
    if (!newModelId) {
      if (!showAllPartsForTest) setPartId('');
      return;
    }
    const matchingParts = parts.filter(
      (p) => p.active && p.compatibleModelIds.includes(newModelId)
    );
    if (!showAllPartsForTest && partId && !matchingParts.some((p) => p.id === partId)) {
      setPartId('');
    }
  };

  const handlePartChange = (newPartId: string) => {
    setPartId(newPartId);
  };

  const handleFillSample = () => {
    const m = selectedModel ?? models.find((x) => x.status === 'Active') ?? models[0];
    if (!m) {
      onNotify?.('Add Model & Part First', 'Open the Validation tab to add Models and Parts.', 'error');
      return;
    }
    const compatible = parts.filter((p) => p.active && p.compatibleModelIds.includes(m.id));
    const p = compatible.find((x) => x.id === partId) ?? compatible[0] ?? parts.find((x) => x.active);
    const sec = sections.find((s) => s.active) ?? sections[0];
    const ln = lines.find((l) => l.active) ?? lines[0];

    setInspectionDate(new Date().toISOString().slice(0, 10));
    if (ln) setLine(ln.name);
    setModelId(m.id);
    if (p) setPartId(p.id);
    setStage('Before');
    setDisposition('Rejected');
    setAffectedQty('3');
    setDispositionReason('Dimension out of tolerance — rejected');
    if (sec) setResponsibleSection(sec.name);
    setSubmittedAttempt(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    if (!validation.isValid) {
      onNotify?.(
        'Check Required Fields',
        validation.issues[0]?.message ?? 'Please complete all required fields.',
        'error'
      );
      return;
    }

    const savedModelName = selectedModel?.name ?? '';
    const savedPartName = selectedPart?.name ?? '';
    const normalizedCode = defectCode.trim();
    const newNote: DefectNote = {
      id: `qcn-${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toISOString(),
      ...(normalizedCode ? { defectCode: normalizedCode } : {}),
      inspectionDate,
      sectionName: activeSection.trim(),
      ...(isLineEnabled && line.trim() ? { line: line.trim() } : {}),
      modelId,
      partId,
      stage,
      disposition,
      affectedQty: Number(affectedQty),
      dispositionReason: dispositionReason.trim(),
      responsibleSection: responsibleSection.trim(),
    };

    onAddNote(newNote);
    setLine('');
    setModelId('');
    setPartId('');
    setAffectedQty('');
    setDispositionReason('');
    setResponsibleSection('');
    setSubmittedAttempt(false);
    const codePrefix = normalizedCode ? `#${normalizedCode} · ` : '';
    const lineSegment = newNote.line ? `${newNote.line} · ` : '';
    const summaryText = `${codePrefix}${lineSegment}${newNote.stage} · ${newNote.disposition} (${newNote.affectedQty} qty) · ${savedModelName}${savedPartName ? ` · ${savedPartName}` : ''} · ${newNote.responsibleSection}`;
    setSaveBanner(`Saved ${summaryText}`);
    onNotify?.('Entry Saved!', summaryText, 'success');
    window.setTimeout(() => setSaveBanner(null), 4000);
  };

  const modelMap = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const partMap = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);

  const allLinesInUse = useMemo(() => {
    const set = new Set<string>(lines.map((l) => l.name));
    for (const n of notes) {
      if (n.line) set.add(n.line);
    }
    return Array.from(set);
  }, [lines, notes]);

  const allSectionsInUse = useMemo(() => {
    const set = new Set<string>(sections.map((s) => s.name));
    for (const n of notes) {
      if (n.responsibleSection) set.add(n.responsibleSection);
    }
    return Array.from(set);
  }, [sections, notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (isLineEnabled && filterLine !== 'ALL' && (n.line ?? '') !== filterLine) return false;
        if (filterModel !== 'ALL' && n.modelId !== filterModel) return false;
        if (filterStage !== 'ALL' && (n.stage ?? 'Before') !== filterStage) return false;
        if (filterDisposition !== 'ALL' && n.disposition !== filterDisposition) return false;
        if (filterSection !== 'ALL' && n.responsibleSection !== filterSection) return false;
        if (q) {
          const m = modelMap.get(n.modelId);
          const p = partMap.get(n.partId);
          const haystack = [
            n.defectCode ?? '',
            n.inspectionDate,
            n.sectionName ?? '',
            n.line ?? '',
            n.responsibleSection,
            n.stage ?? 'Before',
            n.disposition,
            n.dispositionReason,
            m?.name ?? '',
            p?.name ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.inspectionDate.localeCompare(a.inspectionDate) ||
          b.createdAt.localeCompare(a.createdAt)
      );
  }, [notes, filterLine, filterModel, filterStage, filterDisposition, filterSection, searchQuery, modelMap, partMap]);

  const handleExportFilteredExcel = async () => {
    const computed = generateQCSummary(
      filteredNotes,
      {
        datePreset: 'all',
        startDate: '',
        endDate: '',
        line: 'ALL',
        modelId: 'ALL',
        partId: 'ALL',
        stage: 'ALL',
        disposition: 'ALL',
        responsibleSection: 'ALL',
      },
      models,
      parts,
      activeSection
    );
    const res = await exportSummaryToExcel(
      computed,
      models,
      parts,
      'royal-fan-qc-records',
      activeSection
    );
    onNotify?.(
      res.ok ? 'Excel Exported' : 'Excel Export Failed',
      res.message,
      res.ok ? 'success' : 'error'
    );
  };

  const openNoteDetail = (note: DefectNote) => {
    setSelectedNote(note);
    setEditDefectCode(note.defectCode ?? '');
    setEditDate(note.inspectionDate);
    setEditSectionName(note.sectionName ?? activeSection);
    setEditLine(note.line ?? '');
    setEditModelId(note.modelId);
    setEditPartId(note.partId);
    setEditStage(note.stage ?? 'Before');
    setEditDisposition(note.disposition);
    setEditQty(String(note.affectedQty));
    setEditReason(note.dispositionReason);
    setEditSection(note.responsibleSection);
    setEditValidationError(null);
  };

  const requestProtectedAction = (
    type: 'edit' | 'delete' | 'deleteOld',
    note?: DefectNote
  ) => {
    setPinInput('');
    setPinError(null);
    setPendingAction({ type, note });
  };

  const handleConfirmProtectedAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;

    if (security.pinEnabled && pinInput.trim() !== security.editDeletePin) {
      setPinError('Incorrect 4-digit PIN.');
      return;
    }

    const action = pendingAction;
    setPendingAction(null);
    setPinInput('');
    setPinError(null);

    if (action.type === 'edit' && action.note) {
      openNoteDetail(action.note);
    } else if (action.type === 'delete' && action.note) {
      onDeleteNote(action.note.id);
      if (selectedNote?.id === action.note.id) {
        setSelectedNote(null);
      }
      onNotify?.('Entry Deleted', 'QC defect note removed.', 'success');
    } else if (action.type === 'deleteOld') {
      setShowDeleteOldModal(true);
    }
  };

  const editCompatibleParts = useMemo(
    () =>
      parts.filter(
        (p) =>
          p.active && (!editModelId || p.compatibleModelIds.includes(editModelId))
      ),
    [parts, editModelId]
  );

  const handleEditModelChange = (newModelId: string) => {
    setEditModelId(newModelId);
    setEditValidationError(null);
    const matchingParts = parts.filter(
      (p) => p.active && p.compatibleModelIds.includes(newModelId)
    );
    if (matchingParts.length > 0 && !matchingParts.some((p) => p.id === editPartId)) {
      const nextPart = matchingParts[0];
      setEditPartId(nextPart.id);
      if (
        nextPart.allowedDispositions.length > 0 &&
        !nextPart.allowedDispositions.includes(editDisposition)
      ) {
        setEditDisposition(nextPart.allowedDispositions[0]);
      }
    }
  };

  const handleSaveDetail = () => {
    if (!selectedNote) return;
    const normalizedEditCode = editDefectCode.trim();
    const result = validateDefectEntry(
      {
        defectCode: normalizedEditCode,
        inspectionDate: editDate,
        ...(isLineEnabled ? { line: editLine } : {}),
        modelId: editModelId,
        partId: editPartId,
        stage: editStage,
        disposition: editDisposition,
        affectedQty: editQty,
        dispositionReason: editReason,
        responsibleSection: editSection,
      },
      models,
      parts,
      sections,
      lines,
      isLineEnabled
    );
    if (!result.isValid) {
      setEditValidationError(result.issues[0]?.message ?? 'Please fix validation errors.');
      return;
    }
    onUpdateNote(selectedNote.id, {
      defectCode: normalizedEditCode || undefined,
      inspectionDate: editDate,
      sectionName: editSectionName.trim(),
      ...(isLineEnabled ? { line: editLine.trim() } : {}),
      modelId: editModelId,
      partId: editPartId,
      stage: editStage,
      disposition: editDisposition,
      affectedQty: Number(editQty),
      dispositionReason: editReason.trim(),
      responsibleSection: editSection.trim(),
    });
    const updatedModelName = modelMap.get(editModelId)?.name ?? '';
    const editCodePrefix = normalizedEditCode ? `#${normalizedEditCode} · ` : '';
    onNotify?.(
      'Entry Updated!',
      `${editCodePrefix}${isLineEnabled && editLine.trim() ? `${editLine.trim()} · ` : ''}${editStage} · ${editDisposition} (${editQty} qty) · ${updatedModelName} · ${editSection.trim()}`,
      'success'
    );
    setSelectedNote(null);
    setEditValidationError(null);
  };

  const oldEntriesMatchingDate = useMemo(
    () => notes.filter((n) => deleteBeforeDate && n.inspectionDate < deleteBeforeDate),
    [notes, deleteBeforeDate]
  );

  const handleConfirmDeleteOld = () => {
    if (oldEntriesMatchingDate.length === 0) return;
    const count = oldEntriesMatchingDate.length;
    onDeleteNotes(oldEntriesMatchingDate.map((n) => n.id));
    setShowDeleteOldModal(false);
    const msg = `Deleted ${count} old ${count === 1 ? 'entry' : 'entries'} before ${deleteBeforeDate}.`;
    setSaveBanner(msg);
    onNotify?.('Old Entries Deleted', msg, 'success');
    window.setTimeout(() => setSaveBanner(null), 4000);
  };

  const renderFieldError = (
    field: Parameters<typeof fieldIssueMap.get>[0],
    alwaysShow = false
  ) => {
    const issue = fieldIssueMap.get(field);
    if (!issue) return null;
    const isEmptyUnentered =
      (field === 'defectCode' && !defectCode.trim()) ||
      (field === 'line' && !line.trim()) ||
      (field === 'modelId' && !modelId) ||
      (field === 'partId' && !partId) ||
      (field === 'affectedQty' && !String(affectedQty).trim()) ||
      (field === 'responsibleSection' && !responsibleSection.trim()) ||
      (field === 'dispositionReason' && !dispositionReason.trim());
    if (!submittedAttempt && (!alwaysShow || isEmptyUnentered)) return null;
    return (
      <p className="mt-1 flex items-start gap-1.5 text-xs text-red-700">
        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{issue.message}</span>
      </p>
    );
  };

  return (
    <div className="space-y-6">
      {/* Mobile switcher */}
      <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 xl:hidden">
        <button
          type="button"
          onClick={() => setMobileMode('entry')}
          className={`flex-1 min-h-[44px] rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mobileMode === 'entry'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          New Entry
        </button>
        <button
          type="button"
          onClick={() => setMobileMode('log')}
          className={`flex-1 min-h-[44px] rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mobileMode === 'log'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          QC Ledger ({filteredNotes.length})
        </button>
      </div>

      {saveBanner && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{saveBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveBanner(null)}
            className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[420px_1fr] xl:items-start">
        {/* LEFT: DATE, LINE, MODEL, PART, LOCATION, STATUS, QTY, DEFECT, RESPONSIBLE SECTION */}
        <section
          className={`${
            mobileMode === 'entry' ? 'block' : 'hidden xl:block'
          } rounded-xl border border-slate-200 bg-white p-5 sm:p-6`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Enter QC Defect Note
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isLineEnabled
                  ? 'Defect Note · Date · Line · Model · Part · Location · Status · Defect'
                  : 'Defect Note · Date · Model · Part · Location · Status · Defect'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleFillSample}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-700" />
              <span>Sample</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* 1. Defect Note (Optional Serial) + Date */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[165px_1fr]">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor="qc-defect-code"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Defect Note <span className="font-normal text-slate-400">(Opt)</span>
                  </label>
                  {defectCode ? (
                    <button
                      type="button"
                      onClick={() => setDefectCode('')}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDefectCode(nextDefectCode)}
                      className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                    >
                      Auto
                    </button>
                  )}
                </div>
                <input
                  id="qc-defect-code"
                  type="text"
                  inputMode="numeric"
                  value={defectCode}
                  onChange={(e) => setDefectCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Optional"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                {renderFieldError('defectCode', true)}
              </div>

              <div>
                <label
                  htmlFor="qc-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Date
                </label>
                <input
                  id="qc-date"
                  type="date"
                  value={inspectionDate}
                  onChange={(e) => setInspectionDate(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                {renderFieldError('inspectionDate', true)}
              </div>
            </div>

            {/* 1b. Line (Data Validated from Settings: AC Line, DC Line, or Custom; Hidden when Disabled) */}
            {isLineEnabled && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="qc-line"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Line
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showInactiveLinesForTest}
                      onChange={(e) => setShowInactiveLinesForTest(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                    />
                    <span>Show inactive</span>
                  </label>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <select
                    id="qc-line"
                    value={line}
                    onChange={(e) => setLine(e.target.value)}
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">
                      {visibleLines.length === 0
                        ? 'No active lines in Settings'
                        : 'Select Line...'}
                    </option>
                    {visibleLines.map((ln) => (
                      <option key={ln.id} value={ln.name}>
                        {ln.name}
                        {!ln.active ? ' — Inactive' : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerSearchQuery('');
                      setSearchPickerMode('line');
                    }}
                    aria-label="Search Line"
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                  >
                    <Search className="h-4 w-4 text-blue-700" />
                    <span>Search</span>
                  </button>
                </div>
                {renderFieldError('line', true)}
              </div>
            )}

            {/* 2. Model (Data Validated + Search Window) */}
            <div>
              <label
                htmlFor="qc-model"
                className="block text-xs font-semibold text-slate-700"
              >
                Model
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  id="qc-model"
                  value={modelId}
                  onChange={(e) => handleModelChange(e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select Model...</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.status === 'Discontinued' ? ' (Discontinued)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setPickerSearchQuery('');
                    setSearchPickerMode('model');
                  }}
                  aria-label="Search Model"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  <Search className="h-4 w-4 text-blue-700" />
                  <span>Search</span>
                </button>
              </div>
              {renderFieldError('modelId', true)}
            </div>

            {/* 3. Part (Data Validated against Model BOM + Search Window) */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="qc-part"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Part
                </label>
                <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllPartsForTest}
                    onChange={(e) => setShowAllPartsForTest(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span>Show unmapped</span>
                </label>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  id="qc-part"
                  value={partId}
                  onChange={(e) => handlePartChange(e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">
                    {visibleParts.length === 0 ? 'No compatible active parts' : 'Select Part...'}
                  </option>
                  {visibleParts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {!p.active ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setPickerSearchQuery('');
                    setSearchPickerMode('part');
                  }}
                  aria-label="Search Part"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  <Search className="h-4 w-4 text-blue-700" />
                  <span>Search</span>
                </button>
              </div>
              {renderFieldError('partId', true)}
            </div>

            {/* 4. Location (Before / After Toggle) */}
            <div>
              <span className="block text-xs font-semibold text-slate-700">
                Location
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setStage('Before')}
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    stage === 'Before'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  Before
                </button>
                <button
                  type="button"
                  onClick={() => setStage('After')}
                  className={`inline-flex min-h-[40px] items-center justify-center rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    stage === 'After'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  After
                </button>
              </div>
              {renderFieldError('stage', true)}
            </div>

            {/* 5. Status (Rejected / Rework) + Quantity */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_130px]">
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Status
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setDisposition('Rejected')}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      disposition === 'Rejected'
                        ? 'bg-red-700 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Rejected</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisposition('Rework')}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      disposition === 'Rework'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span>Rework</span>
                  </button>
                </div>
                {renderFieldError('disposition', true)}
              </div>

              <div>
                <label
                  htmlFor="qc-qty"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Quantity
                </label>
                <input
                  id="qc-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={affectedQty}
                  onChange={(e) => setAffectedQty(e.target.value)}
                  placeholder="Qty"
                  className="mt-1.5 min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                {renderFieldError('affectedQty', true)}
              </div>
            </div>

            {/* 6. Defect (Manual) */}
            <div>
              <label
                htmlFor="qc-reason"
                className="block text-xs font-semibold text-slate-700"
              >
                Defect
              </label>
              <textarea
                id="qc-reason"
                rows={3}
                value={dispositionReason}
                onChange={(e) => setDispositionReason(e.target.value)}
                placeholder={`Enter defect for ${disposition.toLowerCase()}...`}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              {renderFieldError('dispositionReason')}
            </div>

            {/* 7. Responsible Section Name (Data Validated) */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="qc-responsible-section"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Responsible Section Name
                </label>
                <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showInactiveSectionsForTest}
                    onChange={(e) => setShowInactiveSectionsForTest(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
                  />
                  <span>Show inactive</span>
                </label>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <select
                  id="qc-responsible-section"
                  value={responsibleSection}
                  onChange={(e) => setResponsibleSection(e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">
                    {visibleSections.length === 0
                      ? 'No active responsible sections'
                      : 'Select Responsible Section...'}
                  </option>
                  {visibleSections.map((sec) => (
                    <option key={sec.id} value={sec.name}>
                      {sec.name}
                      {!sec.active ? ' — Inactive' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setPickerSearchQuery('');
                    setSearchPickerMode('section');
                  }}
                  aria-label="Search Responsible Section"
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  <Search className="h-4 w-4 text-blue-700" />
                  <span>Search</span>
                </button>
              </div>
              {renderFieldError('responsibleSection', true)}
            </div>

            {/* Validation Summary */}
            <div
              className={`rounded-lg border p-3 text-xs ${
                validation.isValid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : submittedAttempt
                    ? 'border-red-200 bg-red-50 text-red-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span className="flex items-center gap-1.5">
                  {validation.isValid ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      <span>
                        {isLineEnabled
                          ? 'Line, Model, Part & Section Validated'
                          : 'Model, Part & Section Validated'}
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 shrink-0 text-red-700" />
                      <span>
                        {validation.issues.length} Validation{' '}
                        {validation.issues.length === 1 ? 'Check' : 'Checks'} Pending
                      </span>
                    </>
                  )}
                </span>
                <span className="font-mono uppercase">{disposition}</span>
              </div>
              {!validation.isValid && (
                <ul
                  className={`mt-1.5 list-disc space-y-0.5 pl-5 text-[11px] font-normal ${
                    submittedAttempt ? 'text-red-800' : 'text-slate-600'
                  }`}
                >
                  {validation.issues.map((issue, idx) => (
                    <li key={`${issue.field}-${idx}`}>{issue.message}</li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Save Entry</span>
            </button>
          </form>
        </section>

        {/* RIGHT: QC DEFECT NOTES LEDGER (STRICTLY THE 7 COLUMNS) */}
        <section
          className={`${
            mobileMode === 'log' ? 'block' : 'hidden xl:block'
          } rounded-xl border border-slate-200 bg-white`}
        >
          <div className="border-b border-slate-200 p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  QC Defect Notes Ledger
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {filteredNotes.length} records · Rejected{' '}
                  {filteredNotes
                    .filter((n) => n.disposition === 'Rejected')
                    .reduce((s, n) => s + n.affectedQty, 0)}{' '}
                  · Rework{' '}
                  {filteredNotes
                    .filter((n) => n.disposition === 'Rework')
                    .reduce((s, n) => s + n.affectedQty, 0)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-56 sm:flex-none">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search serial, model, part, reason..."
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportFilteredExcel()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestProtectedAction('deleteOld')}
                  disabled={notes.length === 0}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4 text-red-600" />
                  <span>Delete Old</span>
                </button>
              </div>
            </div>

            {/* Filter Row */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Filter className="h-3.5 w-3.5" />
                <span>Filters:</span>
              </div>

              {isLineEnabled && (
                <select
                  aria-label="Filter by Line"
                  value={filterLine}
                  onChange={(e) => setFilterLine(e.target.value)}
                  className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
                >
                  <option value="ALL">All Lines</option>
                  {allLinesInUse.map((ln) => (
                    <option key={ln} value={ln}>
                      {ln}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Filter by Model"
                value={filterModel}
                onChange={(e) => setFilterModel(e.target.value)}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Models</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Location"
                value={filterStage}
                onChange={(e) =>
                  setFilterStage(e.target.value as StageType | 'ALL')
                }
                className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Locations</option>
                <option value="Before">Before</option>
                <option value="After">After</option>
              </select>

              <select
                aria-label="Filter by Status"
                value={filterDisposition}
                onChange={(e) =>
                  setFilterDisposition(e.target.value as DispositionType | 'ALL')
                }
                className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="Rejected">Rejected</option>
                <option value="Rework">Rework</option>
              </select>

              <select
                aria-label="Filter by Responsible Section"
                value={filterSection}
                onChange={(e) => setFilterSection(e.target.value)}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Sections</option>
                {allSectionsInUse.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>

              {(searchQuery ||
                filterLine !== 'ALL' ||
                filterModel !== 'ALL' ||
                filterStage !== 'ALL' ||
                filterDisposition !== 'ALL' ||
                filterSection !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterLine('ALL');
                    setFilterModel('ALL');
                    setFilterStage('ALL');
                    setFilterDisposition('ALL');
                    setFilterSection('ALL');
                  }}
                  className="min-h-[40px] px-2.5 text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {filteredNotes.length === 0 ? (
            <div className="p-10 text-center">
              <ClipboardCheck className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                No records match your current filter
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add a new entry or clear the active filters.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-3">Defect Note</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Department Name</th>
                      {isLineEnabled && <th className="px-4 py-3">Line</th>}
                      <th className="px-4 py-3">Model Name</th>
                      <th className="px-4 py-3">Part</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3">Defect</th>
                      <th className="px-4 py-3">Responsible Section</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredNotes.map((n) => {
                      const m = modelMap.get(n.modelId);
                      const p = partMap.get(n.partId);
                      const displaySectionName = n.sectionName || activeSection || '—';
                      return (
                        <tr
                          key={n.id}
                          onClick={() => requestProtectedAction('edit', n)}
                          className="cursor-pointer transition-colors hover:bg-slate-50"
                        >
                          <td className="px-4 py-3 align-top font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                            {n.defectCode ? `#${n.defectCode}` : '—'}
                          </td>
                          <td className="px-4 py-3 align-top font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                            {n.inspectionDate}
                          </td>
                          <td className="px-4 py-3 align-top text-xs font-medium text-blue-800">
                            {displaySectionName}
                          </td>
                          {isLineEnabled && (
                            <td className="px-4 py-3 align-top text-xs font-semibold text-slate-900 whitespace-nowrap">
                              {n.line || '—'}
                            </td>
                          )}
                          <td className="px-4 py-3 align-top text-xs font-semibold text-slate-900">
                            {m?.name ?? n.modelId}
                          </td>
                          <td className="px-4 py-3 align-top text-xs font-medium text-slate-800">
                            {p?.name ?? n.partId}
                          </td>
                          <td className="px-4 py-3 align-top text-xs font-semibold text-blue-700 whitespace-nowrap">
                            {n.stage ?? 'Before'}
                          </td>
                          <td className="px-4 py-3 align-top whitespace-nowrap">
                            <span className={`text-xs ${getDispositionTextColor(n.disposition)}`}>
                              {n.disposition}
                            </span>
                          </td>
                          <td className="px-4 py-3 align-top text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
                            {n.affectedQty}
                          </td>
                          <td className="px-4 py-3 align-top max-w-xs text-xs text-slate-800">
                            {n.dispositionReason}
                          </td>
                          <td className="px-4 py-3 align-top text-xs font-medium text-slate-900">
                            {n.responsibleSection}
                          </td>
                          <td className="px-4 py-2 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestProtectedAction('edit', n);
                                }}
                                aria-label="Edit entry"
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  requestProtectedAction('delete', n);
                                }}
                                aria-label="Delete entry"
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Android Touch List */}
              <div className="divide-y divide-slate-200 md:hidden">
                {filteredNotes.map((n) => {
                  const m = modelMap.get(n.modelId);
                  const p = partMap.get(n.partId);
                  const displaySectionName = n.sectionName || activeSection;
                  return (
                    <div
                      key={n.id}
                      className="px-4 py-4 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <div>
                          {n.defectCode ? (
                            <>
                              <span className="font-mono font-semibold text-slate-900">
                                #{n.defectCode}
                              </span>
                              <span aria-hidden="true"> · </span>
                            </>
                          ) : null}
                          <span className="font-mono">{n.inspectionDate}</span>
                          {displaySectionName ? (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-semibold text-blue-700">
                                {displaySectionName}
                              </span>
                            </>
                          ) : null}
                          {isLineEnabled && n.line ? (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-semibold text-slate-800">
                                {n.line}
                              </span>
                            </>
                          ) : null}
                        </div>
                        <span className="font-semibold text-blue-700">
                          {n.stage ?? 'Before'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {m?.name ?? n.modelId} · {p?.name ?? n.partId}
                        </span>
                        <span className={getDispositionTextColor(n.disposition)}>
                          {n.disposition} · Qty {n.affectedQty}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-900">
                        {n.dispositionReason}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-600">
                          {n.responsibleSection}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => requestProtectedAction('edit', n)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => requestProtectedAction('delete', n)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {/* NOTE EDIT / DELETE MODAL (ONLY THE CORE FIELDS) */}
      {selectedNote && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {selectedNote.defectCode ? `#${selectedNote.defectCode} · ` : ''}
                  {selectedNote.inspectionDate}
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  {modelMap.get(selectedNote.modelId)?.name} ·{' '}
                  {partMap.get(selectedNote.partId)?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNote(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editValidationError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>{editValidationError}</span>
              </div>
            )}

            <div className="mt-4 space-y-3.5 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[150px_1fr]">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Defect Note <span className="font-normal text-slate-400">(Opt)</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editDefectCode}
                    onChange={(e) => {
                      setEditDefectCode(e.target.value.replace(/\D/g, ''));
                      setEditValidationError(null);
                    }}
                    placeholder="Optional"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Date
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => {
                      setEditDate(e.target.value);
                      setEditValidationError(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              {isLineEnabled && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Line
                  </label>
                  <select
                    value={editLine}
                    onChange={(e) => {
                      setEditLine(e.target.value);
                      setEditValidationError(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="">Select Line...</option>
                    {lines
                      .filter((l) => l.active || l.name === editLine)
                      .map((ln) => (
                        <option key={ln.id} value={ln.name}>
                          {ln.name}
                          {!ln.active ? ' (Inactive)' : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Model
                </label>
                <select
                  value={editModelId}
                  onChange={(e) => handleEditModelChange(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                      {m.status === 'Discontinued' ? ' (Discontinued)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Part
                </label>
                <select
                  value={editPartId}
                  onChange={(e) => {
                    setEditPartId(e.target.value);
                    setEditValidationError(null);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {editCompatibleParts.length === 0 ? (
                    <option value="">No compatible active parts</option>
                  ) : (
                    editCompatibleParts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Location
                  </label>
                  <select
                    value={editStage}
                    onChange={(e) => {
                      setEditStage(e.target.value as StageType);
                      setEditValidationError(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="Before">Before</option>
                    <option value="After">After</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={editDisposition}
                    onChange={(e) => {
                      setEditDisposition(e.target.value as DispositionType);
                      setEditValidationError(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="Rejected">Rejected</option>
                    <option value="Rework">Rework</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editQty}
                    onChange={(e) => {
                      setEditQty(e.target.value);
                      setEditValidationError(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Defect
                </label>
                <textarea
                  rows={2}
                  value={editReason}
                  onChange={(e) => {
                    setEditReason(e.target.value);
                    setEditValidationError(null);
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Department Name
                </label>
                <input
                  type="text"
                  value={editSectionName}
                  onChange={(e) => {
                    setEditSectionName(e.target.value);
                    setEditValidationError(null);
                  }}
                  placeholder="Department Name from Settings"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Responsible Section Name
                </label>
                <select
                  value={editSection}
                  onChange={(e) => {
                    setEditSection(e.target.value);
                    setEditValidationError(null);
                  }}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {sections
                    .filter((s) => s.active || s.name === editSection)
                    .map((sec) => (
                      <option key={sec.id} value={sec.name}>
                        {sec.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => {
                  const target = selectedNote;
                  setSelectedNote(null);
                  requestProtectedAction('delete', target);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedNote(null)}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveDetail}
                  className="min-h-[44px] rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  Update
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE OLD ENTRIES MODAL */}
      {showDeleteOldModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Delete Old Entries
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Remove entries with a date older than the selected cutoff date.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteOldModal(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="delete-before-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Delete entries before date
                </label>
                <input
                  id="delete-before-date"
                  type="date"
                  value={deleteBeforeDate}
                  onChange={(e) => setDeleteBeforeDate(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                {oldEntriesMatchingDate.length === 0 ? (
                  <span>No entries found older than {deleteBeforeDate}.</span>
                ) : (
                  <span>
                    <strong className="font-mono text-red-700">
                      {oldEntriesMatchingDate.length}
                    </strong>{' '}
                    {oldEntriesMatchingDate.length === 1 ? 'entry' : 'entries'} before{' '}
                    <span className="font-mono font-semibold">{deleteBeforeDate}</span>{' '}
                    will be permanently deleted.
                  </span>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowDeleteOldModal(false)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={oldEntriesMatchingDate.length === 0}
                onClick={handleConfirmDeleteOld}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>
                  Delete Old ({oldEntriesMatchingDate.length})
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VALIDATION-AWARE MODEL / PART / SECTION SEARCH WINDOW */}
      {searchPickerMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            searchPickerMode === 'model'
              ? 'Search Model'
              : searchPickerMode === 'part'
                ? 'Search Part'
                : searchPickerMode === 'line'
                  ? 'Search Line'
                  : 'Search Responsible Section'
          }
        >
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3.5">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {searchPickerMode === 'model'
                    ? 'Search Model'
                    : searchPickerMode === 'part'
                      ? 'Search Part'
                      : searchPickerMode === 'line'
                        ? 'Search Line'
                        : 'Search Responsible Section'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {searchPickerMode === 'model'
                    ? 'Active validated models are selectable'
                    : searchPickerMode === 'part'
                      ? selectedModel
                        ? `Showing validated parts for ${selectedModel.name}`
                        : 'Showing active validated parts'
                      : searchPickerMode === 'line'
                        ? 'Active lines configured in Settings are selectable'
                        : 'Active validated responsible sections are selectable'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSearchPickerMode(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Close Search"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={pickerSearchQuery}
                onChange={(e) => setPickerSearchQuery(e.target.value)}
                placeholder={
                  searchPickerMode === 'model'
                    ? 'Search model name...'
                    : searchPickerMode === 'part'
                      ? 'Search part name...'
                      : searchPickerMode === 'line'
                        ? 'Search line (AC Line, DC Line...)'
                        : 'Search responsible section...'
                }
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
              {pickerSearchQuery && (
                <button
                  type="button"
                  onClick={() => setPickerSearchQuery('')}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
              {searchPickerMode === 'model' ? (
                (() => {
                  const q = pickerSearchQuery.trim().toLowerCase();
                  const filtered = models
                    .filter((m) => !q || m.name.toLowerCase().includes(q))
                    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'Active' ? -1 : 1));
                  if (filtered.length === 0) {
                    return (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                        No matching model found in validation catalog.
                      </div>
                    );
                  }
                  return filtered.map((m) => {
                    const isBlocked = m.status === 'Discontinued';
                    const isSelected = modelId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isBlocked}
                        onClick={() => {
                          handleModelChange(m.id);
                          setSearchPickerMode(null);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                          isBlocked
                            ? 'border-red-100 bg-red-50/50 text-slate-400 cursor-not-allowed'
                            : isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-950 cursor-pointer'
                              : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{m.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {parts.filter((p) => p.active && p.compatibleModelIds.includes(m.id)).length}{' '}
                            validated parts
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isBlocked ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {isBlocked ? 'Discontinued' : 'Active'}
                        </span>
                      </button>
                    );
                  });
                })()
              ) : searchPickerMode === 'part' ? (
                (() => {
                  const q = pickerSearchQuery.trim().toLowerCase();
                  const activeValidatedParts = parts.filter(
                    (p) =>
                      p.active &&
                      (!modelId || p.compatibleModelIds.includes(modelId)) &&
                      (!q || p.name.toLowerCase().includes(q))
                  );
                  const blockedParts = showAllPartsForTest
                    ? parts.filter(
                        (p) =>
                          (!p.active || (modelId && !p.compatibleModelIds.includes(modelId))) &&
                          (!q || p.name.toLowerCase().includes(q))
                      )
                    : [];
                  const combined = [...activeValidatedParts, ...blockedParts];

                  if (combined.length === 0) {
                    return (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                        {selectedModel
                          ? `No validated parts matching "${pickerSearchQuery}" for ${selectedModel.name}.`
                          : 'No active parts found in validation catalog.'}
                      </div>
                    );
                  }

                  return combined.map((p) => {
                    const isCompatible = !modelId || p.compatibleModelIds.includes(modelId);
                    const isBlocked = !p.active || !isCompatible;
                    const isSelected = partId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={isBlocked && !showAllPartsForTest}
                        onClick={() => {
                          handlePartChange(p.id);
                          setSearchPickerMode(null);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                          isBlocked
                            ? 'border-red-200 bg-red-50/50 text-slate-600 cursor-pointer'
                            : isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-950 cursor-pointer'
                              : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{p.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.active ? 'Active part' : 'Inactive part'}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isBlocked ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {!p.active
                            ? 'Inactive'
                            : !isCompatible
                              ? 'Unmapped'
                              : 'Validated'}
                        </span>
                      </button>
                    );
                  });
                })()
              ) : searchPickerMode === 'line' ? (
                (() => {
                  const q = pickerSearchQuery.trim().toLowerCase();
                  const filtered = lines
                    .filter(
                      (ln) =>
                        (showInactiveLinesForTest || ln.active) &&
                        (!q || ln.name.toLowerCase().includes(q))
                    )
                    .sort((a, b) => (a.active === b.active ? 0 : a.active ? -1 : 1));

                  if (filtered.length === 0) {
                    return (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                        No matching line found in Settings.
                      </div>
                    );
                  }

                  return filtered.map((ln) => {
                    const isBlocked = !ln.active;
                    const isSelected = line.trim().toLowerCase() === ln.name.toLowerCase();
                    const entryCount = notes.filter(
                      (n) => (n.line ?? '').toLowerCase() === ln.name.toLowerCase()
                    ).length;
                    return (
                      <button
                        key={ln.id}
                        type="button"
                        disabled={isBlocked && !showInactiveLinesForTest}
                        onClick={() => {
                          setLine(ln.name);
                          setSearchPickerMode(null);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                          isBlocked
                            ? 'border-red-200 bg-red-50/50 text-slate-600 cursor-pointer'
                            : isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-950 cursor-pointer'
                              : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{ln.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {entryCount} logged {entryCount === 1 ? 'entry' : 'entries'}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isBlocked ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {ln.active ? 'Active' : 'Inactive'}
                        </span>
                      </button>
                    );
                  });
                })()
              ) : (
                (() => {
                  const q = pickerSearchQuery.trim().toLowerCase();
                  const filtered = sections
                    .filter(
                      (sec) =>
                        (showInactiveSectionsForTest || sec.active) &&
                        (!q || sec.name.toLowerCase().includes(q))
                    )
                    .sort((a, b) => (a.active === b.active ? 0 : a.active ? -1 : 1));

                  if (filtered.length === 0) {
                    return (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                        No matching responsible section found in validation registry.
                      </div>
                    );
                  }

                  return filtered.map((sec) => {
                    const isBlocked = !sec.active;
                    const isSelected =
                      responsibleSection.trim().toLowerCase() === sec.name.toLowerCase();
                    const entryCount = notes.filter(
                      (n) => n.responsibleSection.toLowerCase() === sec.name.toLowerCase()
                    ).length;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        disabled={isBlocked && !showInactiveSectionsForTest}
                        onClick={() => {
                          setResponsibleSection(sec.name);
                          setSearchPickerMode(null);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                          isBlocked
                            ? 'border-red-200 bg-red-50/50 text-slate-600 cursor-pointer'
                            : isSelected
                              ? 'border-blue-600 bg-blue-50 text-blue-950 cursor-pointer'
                              : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{sec.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {entryCount} logged {entryCount === 1 ? 'entry' : 'entries'}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                            isBlocked ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {sec.active ? 'Active' : 'Inactive'}
                        </span>
                      </button>
                    );
                  });
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION + 4-DIGIT PIN SECURITY MODAL */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmProtectedAction}
            className="w-full max-w-sm rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {pendingAction.type === 'edit'
                    ? 'Confirm Edit Entry'
                    : pendingAction.type === 'deleteOld'
                      ? 'Confirm Delete Old Entries'
                      : 'Confirm Delete Entry'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {pendingAction.note
                    ? `${pendingAction.note.defectCode ? `#${pendingAction.note.defectCode} · ` : ''}${pendingAction.note.inspectionDate} · ${pendingAction.note.responsibleSection} · ${
                        modelMap.get(pendingAction.note.modelId)?.name ?? ''
                      }`
                    : 'Remove entries older than a cutoff date.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {security.pinEnabled ? (
                <div>
                  <label
                    htmlFor="action-pin-input"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Enter 4-Digit Security PIN
                  </label>
                  <input
                    id="action-pin-input"
                    type="password"
                    autoFocus
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    value={pinInput}
                    onChange={(e) => {
                      setPinError(null);
                      setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    }}
                    placeholder="••••"
                    className="mt-1.5 min-h-[48px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-center font-mono text-lg tracking-[0.5em] text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  {pinError && (
                    <p className="mt-1.5 text-xs font-medium text-red-700">{pinError}</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-600">
                  Are you sure you want to continue with this{' '}
                  {pendingAction.type === 'edit' ? 'edit' : 'delete'} action?
                </p>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold text-white cursor-pointer ${
                  pendingAction.type === 'edit'
                    ? 'bg-blue-700 hover:bg-blue-800'
                    : 'bg-red-700 hover:bg-red-800'
                }`}
              >
                {pendingAction.type === 'edit' ? 'Confirm Edit' : 'Confirm Delete'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
