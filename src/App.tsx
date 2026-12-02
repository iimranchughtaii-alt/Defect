import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  Info,
  Mail,
  RotateCcw,
  Settings,
  ShieldCheck,
  User,
  X,
  XCircle,
} from 'lucide-react';
import {
  INITIAL_DEFECT_NOTES,
  INITIAL_LINES,
  INITIAL_MODELS,
  INITIAL_PARTS,
  INITIAL_SECTIONS,
} from './data/seedData';
import {
  DefectNote,
  PartSpec,
  ProductModel,
  ProductionLineSpec,
  ResponsibleSectionSpec,
  SavedSummarySnapshot,
  SecuritySettings,
} from './types/qc';
import { DefectNotesView } from './components/DefectNotesView';
import { SummaryView } from './components/SummaryView';
import { ValidationCatalogView } from './components/ValidationCatalogView';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { GitHubView } from './components/GitHubView';
import { useIsAIStudio } from './hooks/useIsAIStudio';

type WorkspaceTab = 'defects' | 'summary' | 'validation' | 'settings' | 'github';

const STORAGE_KEYS = {
  models: 'linespec_qc_models_v7',
  parts: 'linespec_qc_parts_v7',
  sections: 'linespec_qc_sections_v7',
  lines: 'royal_fan_qc_lines_v1',
  notes: 'linespec_qc_notes_v7',
  snapshots: 'linespec_qc_snapshots_v7',
  activeSection: 'royal_fan_qc_active_section_v1',
  security: 'royal_fan_qc_security_v1',
  nextSerial: 'royal_fan_qc_next_serial_v1',
};

const DEFAULT_SECURITY: SecuritySettings = {
  pinEnabled: true,
  editDeletePin: '1234',
  validationLockEnabled: true,
  validationPassword: '1234',
  sectionLockEnabled: false,
  sectionPassword: '1234',
  settingsLockEnabled: true,
  settingsPassword: '1234',
  lineEnabled: true,
};

const DEMO_SEED_NOTE_IDS = new Set([
  'qcn-1001',
  'qcn-1002',
  'qcn-1003',
  'qcn-1004',
  'qcn-1005',
]);

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatDefectCode(num: number): string {
  const safe = Number.isFinite(num) && num >= 1 ? Math.floor(num) : 1;
  return String(safe).padStart(4, '0');
}

function loadInitialNotes(): DefectNote[] {
  return loadStored<DefectNote[]>(STORAGE_KEYS.notes, INITIAL_DEFECT_NOTES);
}

function loadInitialNextSerial(existingNotes: DefectNote[]): number {
  let maxExisting = 0;
  for (const n of existingNotes) {
    if (n.defectCode && /^\d+$/.test(n.defectCode)) {
      maxExisting = Math.max(maxExisting, parseInt(n.defectCode, 10));
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.nextSerial);
    const parsed = raw ? parseInt(raw, 10) : 1;
    const base = Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
    return Math.max(base, maxExisting + 1);
  } catch {
    return Math.max(1, maxExisting + 1);
  }
}

const ROYAL_LOGO_SRC = '/assets/aistudio/images_c0a7cd1d.png';

export interface AppToast {
  id: number;
  type: 'success' | 'error';
  title: string;
  message?: string;
}

export function App() {
  const isAIStudio = useIsAIStudio();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('defects');
  const [showDevInfo, setShowDevInfo] = useState(false);
  const [toast, setToast] = useState<AppToast | null>(null);

  const notify = (title: string, message?: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, type, title, message });
    if (type === 'success' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(35);
      } catch {
        // Ignore vibrate restrictions
      }
    }
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4500);
  };
  const [models, setModels] = useState<ProductModel[]>(() =>
    loadStored(STORAGE_KEYS.models, INITIAL_MODELS)
  );
  const [parts, setParts] = useState<PartSpec[]>(() =>
    loadStored(STORAGE_KEYS.parts, INITIAL_PARTS)
  );
  const [sections, setSections] = useState<ResponsibleSectionSpec[]>(() =>
    loadStored(STORAGE_KEYS.sections, INITIAL_SECTIONS)
  );
  const [lines, setLines] = useState<ProductionLineSpec[]>(() =>
    loadStored(STORAGE_KEYS.lines, INITIAL_LINES)
  );
  const [notes, setNotes] = useState<DefectNote[]>(() => loadInitialNotes());
  const [nextSerial, setNextSerial] = useState<number>(() =>
    loadInitialNextSerial(loadInitialNotes())
  );
  const [snapshots, setSnapshots] = useState<SavedSummarySnapshot[]>(() =>
    loadStored(STORAGE_KEYS.snapshots, [])
  );
  const [activeSection, setActiveSection] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.activeSection) ?? '';
    } catch {
      return '';
    }
  });
  const [security, setSecurity] = useState<SecuritySettings>(() => {
    const stored = loadStored<Partial<SecuritySettings>>(
      STORAGE_KEYS.security,
      DEFAULT_SECURITY
    );
    const unifiedPass =
      stored.settingsPassword ||
      stored.validationPassword ||
      stored.sectionPassword ||
      DEFAULT_SECURITY.settingsPassword;
    return {
      ...DEFAULT_SECURITY,
      ...stored,
      lineEnabled: stored.lineEnabled ?? true,
      settingsPassword: unifiedPass,
      validationPassword: unifiedPass,
      sectionPassword: unifiedPass,
    };
  });
  const [validationUnlocked, setValidationUnlocked] = useState(false);
  const [settingsUnlocked, setSettingsUnlocked] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.models, JSON.stringify(models));
  }, [models]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.parts, JSON.stringify(parts));
  }, [parts]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.sections, JSON.stringify(sections));
  }, [sections]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.lines, JSON.stringify(lines));
  }, [lines]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
  }, [notes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.snapshots, JSON.stringify(snapshots));
  }, [snapshots]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.activeSection, activeSection);
    } catch {
      // Ignore storage errors
    }
  }, [activeSection]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.security, JSON.stringify(security));
  }, [security]);

  const handleUpdateSecurity = (next: SecuritySettings) => {
    const unifiedPass =
      next.settingsPassword ||
      next.validationPassword ||
      next.sectionPassword ||
      security.settingsPassword;
    setSecurity({
      ...next,
      settingsPassword: unifiedPass,
      validationPassword: unifiedPass,
      sectionPassword: unifiedPass,
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.nextSerial, String(nextSerial));
    } catch {
      // Ignore storage errors
    }
  }, [nextSerial]);

  const handleAddNote = (newNote: DefectNote) => {
    const assignedCode = newNote.defectCode?.trim() || undefined;
    const noteWithCode: DefectNote = assignedCode
      ? { ...newNote, defectCode: assignedCode }
      : { ...newNote, defectCode: undefined };
    setNotes((prev) => [noteWithCode, ...prev]);
    if (assignedCode) {
      const numericCode = parseInt(assignedCode, 10);
      if (Number.isFinite(numericCode)) {
        setNextSerial((prev) => Math.max(prev + 1, numericCode + 1));
      }
    }
  };

  const handleUpdateNote = (id: string, patch: Partial<DefectNote>) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleDeleteNotes = (ids: string[]) => {
    const idSet = new Set(ids);
    setNotes((prev) => prev.filter((n) => !idSet.has(n.id)));
  };

  const handleSaveModel = (model: ProductModel) => {
    setModels((prev) => {
      const exists = prev.some((m) => m.id === model.id);
      if (exists) return prev.map((m) => (m.id === model.id ? model : m));
      return [model, ...prev];
    });
    // Automatically link every Part with the newly added/updated Model
    setParts((prev) =>
      prev.map((p) =>
        p.compatibleModelIds.includes(model.id)
          ? p
          : {
              ...p,
              compatibleModelIds: [...p.compatibleModelIds, model.id],
              allowedDispositions: ['Rejected', 'Rework'],
              updatedAt: new Date().toISOString(),
            }
      )
    );
  };

  const handleSavePart = (part: PartSpec) => {
    const linkedPart: PartSpec = {
      ...part,
      compatibleModelIds: models.map((m) => m.id),
      allowedDispositions: ['Rejected', 'Rework'],
    };
    setParts((prev) => {
      const exists = prev.some((p) => p.id === linkedPart.id);
      if (exists) return prev.map((p) => (p.id === linkedPart.id ? linkedPart : p));
      return [linkedPart, ...prev];
    });
  };

  const handleSaveSection = (section: ResponsibleSectionSpec) => {
    setSections((prev) => {
      const exists = prev.some((s) => s.id === section.id);
      if (exists) return prev.map((s) => (s.id === section.id ? section : s));
      return [section, ...prev];
    });
  };

  const handleSaveLine = (line: ProductionLineSpec, previousName?: string) => {
    setLines((prev) => {
      const exists = prev.some((l) => l.id === line.id);
      if (exists) return prev.map((l) => (l.id === line.id ? line : l));
      return [...prev, line];
    });
    if (previousName && previousName !== line.name) {
      setNotes((prev) =>
        prev.map((n) => (n.line === previousName ? { ...n, line: line.name } : n))
      );
    }
  };

  const handleDeleteLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSaveSnapshot = (snap: SavedSummarySnapshot) => {
    setSnapshots((prev) => [snap, ...prev]);
    notify('Summary Snapshot Saved', snap.title);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
    notify('Snapshot Deleted');
  };

  const handleResetDemoData = () => {
    setModels(INITIAL_MODELS);
    setParts(INITIAL_PARTS);
    setSections(INITIAL_SECTIONS);
    setLines(INITIAL_LINES);
    setNotes(INITIAL_DEFECT_NOTES);
    setNextSerial(1);
    setSnapshots([]);
  };

  const totalRejectedQty = useMemo(
    () =>
      notes
        .filter((n) => n.disposition === 'Rejected')
        .reduce((s, n) => s + n.affectedQty, 0),
    [notes]
  );

  const totalReworkQty = useMemo(
    () =>
      notes
        .filter((n) => n.disposition === 'Rework')
        .reduce((s, n) => s + n.affectedQty, 0),
    [notes]
  );

  useEffect(() => {
    if (!isAIStudio && activeTab === 'github') {
      setActiveTab('defects');
    }
    if (activeTab !== 'validation') {
      setValidationUnlocked(false);
    }
    if (activeTab !== 'settings') {
      setSettingsUnlocked(false);
    }
  }, [isAIStudio, activeTab]);

  const pageTitle =
    activeTab === 'defects'
      ? 'Defect Notes'
      : activeTab === 'summary'
        ? 'Summary Builder'
        : activeTab === 'validation'
          ? 'Models & Parts'
          : activeTab === 'settings'
            ? 'Settings & Security'
            : 'GitHub & Workflow';

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 md:flex">
      {/* ROYAL NAVY DESKTOP SIDEBAR (264px) */}
      <aside className="no-print hidden md:flex md:w-66 md:shrink-0 md:flex-col md:bg-[#0b1f3b] md:text-slate-100">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-4">
          <div className="flex h-10 shrink-0 items-center rounded-lg bg-white px-2.5 py-1 shadow-xs">
            <img
              src={ROYAL_LOGO_SRC}
              alt="Royal Fan"
              referrerPolicy="no-referrer"
              className="h-6 w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-bold tracking-tight text-white">
              Defect Note
            </div>
            <div className="truncate text-[11px] font-medium text-red-200/90">
              Royal Fan Industry
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-4" aria-label="Workspace sections">
          <button
            type="button"
            onClick={() => setActiveTab('defects')}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'defects'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <ClipboardList className="h-4 w-4 shrink-0" />
              <span>Defect Notes</span>
            </span>
            <span
              className={`font-mono text-xs tabular-nums ${
                activeTab === 'defects' ? 'text-blue-100' : 'text-slate-400'
              }`}
            >
              {notes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'summary'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <BarChart3 className="h-4 w-4 shrink-0" />
              <span>Summary Builder</span>
            </span>
            <span
              className={`font-mono text-xs tabular-nums ${
                activeTab === 'summary' ? 'text-blue-100' : 'text-slate-400'
              }`}
            >
              {snapshots.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('validation')}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'validation'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Models &amp; Parts</span>
            </span>
            <span
              className={`font-mono text-xs tabular-nums ${
                activeTab === 'validation' ? 'text-blue-100' : 'text-slate-400'
              }`}
            >
              {models.length}/{parts.length}/{sections.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Settings className="h-4 w-4 shrink-0" />
              <span>Settings</span>
            </span>
            <span
              className={`text-[11px] font-medium ${
                activeTab === 'settings' ? 'text-blue-100' : 'text-slate-400'
              }`}
            >
              PIN/Lock
            </span>
          </button>

          {isAIStudio && (
            <button
              type="button"
              onClick={() => setActiveTab('github')}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                activeTab === 'github'
                  ? 'bg-blue-700 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <GitBranch className="h-4 w-4 shrink-0" />
                <span>GitHub</span>
              </span>
              <span
                className={`text-[11px] font-medium ${
                  activeTab === 'github' ? 'text-blue-100' : 'text-slate-400'
                }`}
              >
                Preview
              </span>
            </button>
          )}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs space-y-2">
            <div className="font-medium text-slate-300">Floor Totals</div>
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-400">Rejected Qty</span>
              <span className="font-mono font-semibold text-red-300">
                {totalRejectedQty}
              </span>
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-400">Rework Qty</span>
              <span className="font-mono font-semibold text-amber-300">
                {totalReworkQty}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetDemoData}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDevInfo(true)}
            className="flex min-h-[40px] w-full items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Info className="h-3.5 w-3.5 shrink-0 text-red-300" />
              <span className="truncate font-medium">Developer Info</span>
            </span>
            <span className="text-[11px] text-slate-400">v2.0</span>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT VIEWPORT */}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineIndicator />

        {/* TOP HEADER (Mobile compact 56px + Desktop 64px) */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm md:h-16 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5 text-sm">
            <img
              src={ROYAL_LOGO_SRC}
              alt="Royal Fan"
              referrerPolicy="no-referrer"
              className="h-6 w-auto shrink-0 object-contain md:hidden"
            />
            <span className="text-slate-300 md:hidden">/</span>
            <span className="hidden font-semibold text-[#E9222A] md:inline whitespace-nowrap">
              Defect Note
            </span>
            <span className="hidden text-slate-300 md:inline">/</span>
            <h1 className="truncate font-display text-sm font-semibold text-slate-900 md:text-base">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowDevInfo(true)}
              aria-label="Developer Information"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Info className="h-4 w-4 text-slate-600 shrink-0" />
              <span className="hidden sm:inline">Developer</span>
            </button>
            {activeTab !== 'summary' && (
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BarChart3 className="h-4 w-4" />
                <span>Generate Summary</span>
              </button>
            )}
          </div>
        </header>

        {/* PRINT BRAND HEADER */}
        <div className="hidden print:flex items-center gap-3 border-b border-slate-300 px-6 py-4">
          <img
            src={ROYAL_LOGO_SRC}
            alt="Royal Fan"
            referrerPolicy="no-referrer"
            className="h-8 w-auto shrink-0 object-contain"
          />
          <div>
            <div className="font-display text-lg font-bold text-slate-900">
              Defect Note — Royal Fan Industry
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-600">
              Generated {new Date().toISOString().slice(0, 10)}
            </div>
          </div>
        </div>

        {/* WORKSPACE BODY */}
        <main className="print-full flex-1 px-4 py-5 pb-24 sm:px-6 md:px-8 md:py-6 md:pb-10">
          <div className="mx-auto max-w-7xl">
            {activeTab === 'defects' && (
              <DefectNotesView
                models={models}
                parts={parts}
                sections={sections}
                lines={lines}
                notes={notes}
                nextDefectCode={formatDefectCode(nextSerial)}
                activeSection={activeSection}
                security={security}
                onAddNote={handleAddNote}
                onUpdateNote={handleUpdateNote}
                onDeleteNote={handleDeleteNote}
                onDeleteNotes={handleDeleteNotes}
                onNotify={notify}
              />
            )}

            {activeTab === 'summary' && (
              <SummaryView
                models={models}
                parts={parts}
                sections={sections}
                lines={lines}
                notes={notes}
                activeSection={activeSection}
                savedSnapshots={snapshots}
                onSaveSnapshot={handleSaveSnapshot}
                onDeleteSnapshot={handleDeleteSnapshot}
                onNotify={notify}
              />
            )}

            {activeTab === 'validation' && (
              <ValidationCatalogView
                models={models}
                parts={parts}
                sections={sections}
                lines={lines}
                lineEnabled={security.lineEnabled}
                notes={notes}
                validationLockEnabled={security.validationLockEnabled}
                validationPassword={security.settingsPassword}
                isUnlocked={validationUnlocked}
                onUnlock={() => setValidationUnlocked(true)}
                onLock={() => setValidationUnlocked(false)}
                onSaveModel={handleSaveModel}
                onSavePart={handleSavePart}
                onSaveSection={handleSaveSection}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                security={security}
                activeSection={activeSection}
                sections={sections}
                lines={lines}
                isSettingsUnlocked={settingsUnlocked}
                onUnlockSettings={() => setSettingsUnlocked(true)}
                onLockSettings={() => setSettingsUnlocked(false)}
                onChangeActiveSection={setActiveSection}
                onSaveLine={handleSaveLine}
                onDeleteLine={handleDeleteLine}
                onUpdateSecurity={handleUpdateSecurity}
                onNotify={notify}
              />
            )}

            {isAIStudio && activeTab === 'github' && <GitHubView />}

            <footer className="no-print mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500">
              <div>
                <span className="font-semibold text-slate-700">Developer:</span> Imran Chughtai ·{' '}
                <a
                  href="mailto:iimranchughtaii@gmail.com"
                  className="font-mono text-slate-600 hover:text-[#E9222A] hover:underline"
                >
                  iimranchughtaii@gmail.com
                </a>
              </div>
              <button
                type="button"
                onClick={() => setShowDevInfo(true)}
                className="font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                Developer Information
              </button>
            </footer>
          </div>
        </main>
      </div>

      {/* MOBILE / ANDROID BOTTOM THUMB NAVIGATION BAR */}
      <nav
        aria-label="Mobile navigation"
        className={`no-print fixed bottom-0 left-0 right-0 z-40 grid h-16 ${
          isAIStudio ? 'grid-cols-5' : 'grid-cols-4'
        } border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden`}
      >
        <button
          type="button"
          onClick={() => setActiveTab('defects')}
          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'defects'
              ? 'bg-blue-50/70 text-blue-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {activeTab === 'defects' && (
            <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-blue-700" />
          )}
          <ClipboardList className="h-5 w-5" />
          <span className="whitespace-nowrap">Defects</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'summary'
              ? 'bg-blue-50/70 text-blue-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {activeTab === 'summary' && (
            <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-blue-700" />
          )}
          <BarChart3 className="h-5 w-5" />
          <span className="whitespace-nowrap">Summary</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('validation')}
          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'validation'
              ? 'bg-blue-50/70 text-blue-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {activeTab === 'validation' && (
            <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-blue-700" />
          )}
          <ShieldCheck className="h-5 w-5" />
          <span className="whitespace-nowrap">Validation</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-blue-50/70 text-blue-700'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          {activeTab === 'settings' && (
            <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-blue-700" />
          )}
          <Settings className="h-5 w-5" />
          <span className="whitespace-nowrap">Settings</span>
        </button>

        {isAIStudio && (
          <button
            type="button"
            onClick={() => setActiveTab('github')}
            className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'github'
                ? 'bg-blue-50/70 text-blue-700'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            {activeTab === 'github' && (
              <span className="absolute top-0 left-3 right-3 h-0.5 rounded-full bg-blue-700" />
            )}
            <GitBranch className="h-5 w-5" />
            <span className="whitespace-nowrap">GitHub</span>
          </button>
        )}
      </nav>

      {/* DEVELOPER INFORMATION MODAL */}
      {showDevInfo && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dev-info-title"
        >
          <div className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white p-6 sm:rounded-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={ROYAL_LOGO_SRC}
                  alt="Royal Fan"
                  referrerPolicy="no-referrer"
                  className="h-7 w-auto shrink-0 object-contain"
                />
                <div>
                  <h2 id="dev-info-title" className="text-base font-bold text-slate-900">
                    Developer Information
                  </h2>
                  <p className="text-xs text-slate-500">Defect Note · Royal Fan Industry</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDevInfo(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                aria-label="Close Developer Information"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-[#E9222A]" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Developer Name</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">Imran Chughtai</dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#E9222A]" />
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-slate-500">Contact Email</dt>
                  <dd className="mt-0.5 truncate">
                    <a
                      href="mailto:iimranchughtaii@gmail.com"
                      className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                    >
                      iimranchughtaii@gmail.com
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#E9222A]" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Application &amp; Version</dt>
                  <dd className="mt-0.5 text-xs font-semibold text-slate-900">
                    Defect Note v2.0.0
                  </dd>
                  <dd className="mt-0.5 text-xs text-slate-500">
                    Defect Entry · Model &amp; Part Validation · Excel Summary Export
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowDevInfo(false)}
                className="min-h-[44px] rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATION */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed top-16 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border p-3.5 shadow-lg sm:left-auto sm:right-6 sm:w-96 ${
            toast.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-950'
              : 'border-emerald-300 bg-emerald-50 text-emerald-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {toast.type === 'error' ? (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">{toast.title}</div>
              {toast.message && (
                <div className="mt-0.5 text-xs leading-snug opacity-90">{toast.message}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Close notification"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
