import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { ProductionLineSpec, ResponsibleSectionSpec, SecuritySettings } from '../types/qc';

type SettingsSectionTab = 'lines' | 'department' | 'pin' | 'passwords' | 'system';

interface SettingsViewProps {
  security: SecuritySettings;
  activeSection: string;
  sections: ResponsibleSectionSpec[];
  lines: ProductionLineSpec[];
  isSettingsUnlocked: boolean;
  onUnlockSettings: () => void;
  onLockSettings: () => void;
  onChangeActiveSection: (name: string) => void;
  onSaveLine: (line: ProductionLineSpec, previousName?: string) => void;
  onDeleteLine: (id: string) => void;
  onUpdateSecurity: (next: SecuritySettings) => void;
  onNotify?: (title: string, message?: string, type?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  security,
  activeSection,
  sections,
  lines,
  isSettingsUnlocked,
  onUnlockSettings,
  onLockSettings,
  onChangeActiveSection,
  onSaveLine,
  onDeleteLine,
  onUpdateSecurity,
  onNotify,
}) => {
  const [settingsTab, setSettingsTab] = useState<SettingsSectionTab>('lines');
  const [sectionDraft, setSectionDraft] = useState(activeSection);

  // Line Settings state
  const [newLineName, setNewLineName] = useState('');
  const [lineFormError, setLineFormError] = useState<string | null>(null);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [editingLineName, setEditingLineName] = useState('');

  // Master Settings Tab Lock Gate state
  const [settingsUnlockInput, setSettingsUnlockInput] = useState('');
  const [settingsUnlockError, setSettingsUnlockError] = useState<string | null>(null);
  const [showSettingsUnlockPass, setShowSettingsUnlockPass] = useState(false);

  // Unified Security Password change state (applies to Settings Tab & Validation Tab)
  const [currentMasterPass, setCurrentMasterPass] = useState('');
  const [newMasterPass, setNewMasterPass] = useState('');
  const [confirmMasterPass, setConfirmMasterPass] = useState('');
  const [showMasterPassFields, setShowMasterPassFields] = useState(false);
  const [masterPassError, setMasterPassError] = useState<string | null>(null);

  // Edit / Delete 4-digit PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  // Quick toggle guard when disabling any security lock
  const [toggleVerifyMode, setToggleVerifyMode] = useState<
    'settings' | 'pin' | 'validation' | null
  >(null);
  const [toggleSecretInput, setToggleSecretInput] = useState('');
  const [toggleSecretError, setToggleSecretError] = useState<string | null>(null);

  const unifiedPassword = security.settingsPassword;
  const settingsAccessOpen = !security.settingsLockEnabled || isSettingsUnlocked;

  const handleUnlockSettingsTab = (e: React.FormEvent) => {
    e.preventDefault();
    if (settingsUnlockInput !== unifiedPassword) {
      setSettingsUnlockError('Incorrect Settings password.');
      return;
    }
    setSettingsUnlockError(null);
    setSettingsUnlockInput('');
    setSectionDraft(activeSection);
    onUnlockSettings();
    onNotify?.('Settings Unlocked', 'Line, Department, PIN & Password controls are open.', 'success');
  };

  const handleAddLine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLineName.trim();
    if (!trimmed) {
      setLineFormError('Enter a Line name (e.g. AC Line, DC Line).');
      return;
    }
    if (lines.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      setLineFormError(`Line "${trimmed}" already exists.`);
      return;
    }
    setLineFormError(null);
    onSaveLine({
      id: `line-${Date.now().toString().slice(-6)}`,
      name: trimmed,
      active: true,
      updatedAt: new Date().toISOString(),
    });
    setNewLineName('');
    onNotify?.('Line Added', `"${trimmed}" is now available for Entry validation.`, 'success');
  };

  const handleSaveEditedLine = (line: ProductionLineSpec) => {
    const trimmed = editingLineName.trim();
    if (!trimmed) {
      setLineFormError('Line name cannot be empty.');
      return;
    }
    if (
      lines.some(
        (l) => l.id !== line.id && l.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setLineFormError(`Line "${trimmed}" already exists.`);
      return;
    }
    setLineFormError(null);
    onSaveLine(
      {
        ...line,
        name: trimmed,
        updatedAt: new Date().toISOString(),
      },
      line.name
    );
    setEditingLineId(null);
    setEditingLineName('');
    onNotify?.('Line Updated', `Updated to "${trimmed}".`, 'success');
  };

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sectionDraft.trim();
    onChangeActiveSection(trimmed);
    onNotify?.(
      trimmed ? 'Department Name Updated' : 'Department Name Cleared',
      trimmed
        ? `Excel Entry Sheet will use "${trimmed}" under Department Name.`
        : 'Department Name cleared.',
      'success'
    );
  };

  const handleUpdateUnifiedPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setMasterPassError(null);

    if (currentMasterPass !== unifiedPassword) {
      setMasterPassError('Current Security password is incorrect.');
      return;
    }
    if (newMasterPass.trim().length < 4) {
      setMasterPassError('New password must be at least 4 characters.');
      return;
    }
    if (newMasterPass !== confirmMasterPass) {
      setMasterPassError('New password and Confirm password do not match.');
      return;
    }

    const updated = newMasterPass.trim();
    onUpdateSecurity({
      ...security,
      settingsPassword: updated,
      validationPassword: updated,
      sectionPassword: updated,
    });
    setCurrentMasterPass('');
    setNewMasterPass('');
    setConfirmMasterPass('');
    onNotify?.(
      'Unified Security Password Updated',
      'Same password updated for Settings Tab and Validation Tab.',
      'success'
    );
  };

  const handleUpdatePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);

    if (currentPin.trim() !== security.editDeletePin) {
      setPinError('Current 4-digit PIN is incorrect.');
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setPinError('New PIN must be exactly 4 numeric digits (0-9).');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('New PIN and Confirm PIN do not match.');
      return;
    }

    onUpdateSecurity({
      ...security,
      editDeletePin: newPin,
      pinEnabled: true,
    });
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    onNotify?.('Edit & Delete PIN Updated', '4-digit PIN saved successfully.', 'success');
  };

  const handleToggleSettingsLockClick = () => {
    if (!security.settingsLockEnabled) {
      onUpdateSecurity({ ...security, settingsLockEnabled: true });
      onLockSettings();
      onNotify?.(
        'Settings Tab Lock Enabled',
        'Password is required to open Settings.',
        'success'
      );
      return;
    }
    setToggleSecretInput('');
    setToggleSecretError(null);
    setToggleVerifyMode('settings');
  };

  const handleTogglePinClick = () => {
    if (!security.pinEnabled) {
      onUpdateSecurity({ ...security, pinEnabled: true });
      onNotify?.('PIN Security Enabled', '4-digit PIN is required for Edit & Delete.', 'success');
      return;
    }
    setToggleSecretInput('');
    setToggleSecretError(null);
    setToggleVerifyMode('pin');
  };

  const handleToggleValidationLockClick = () => {
    if (!security.validationLockEnabled) {
      onUpdateSecurity({ ...security, validationLockEnabled: true });
      onNotify?.(
        'Validation Lock Enabled',
        'Password is required to open Models & Parts.',
        'success'
      );
      return;
    }
    setToggleSecretInput('');
    setToggleSecretError(null);
    setToggleVerifyMode('validation');
  };

  const handleConfirmDisableToggle = (e: React.FormEvent) => {
    e.preventDefault();
    if (toggleVerifyMode === 'settings') {
      if (toggleSecretInput !== unifiedPassword) {
        setToggleSecretError('Incorrect Security password.');
        return;
      }
      onUpdateSecurity({ ...security, settingsLockEnabled: false });
      setToggleVerifyMode(null);
      onNotify?.('Settings Tab Lock Disabled', 'Settings tab opens without a password.', 'success');
    } else if (toggleVerifyMode === 'pin') {
      if (toggleSecretInput.trim() !== security.editDeletePin) {
        setToggleSecretError('Incorrect 4-digit PIN.');
        return;
      }
      onUpdateSecurity({ ...security, pinEnabled: false });
      setToggleVerifyMode(null);
      onNotify?.('PIN Security Disabled', 'Edit & Delete will still ask for confirmation.', 'success');
    } else if (toggleVerifyMode === 'validation') {
      if (toggleSecretInput !== unifiedPassword) {
        setToggleSecretError('Incorrect Security password.');
        return;
      }
      onUpdateSecurity({ ...security, validationLockEnabled: false });
      setToggleVerifyMode(null);
      onNotify?.('Validation Lock Disabled', 'Models & Parts tab is now unlocked.', 'success');
    }
  };

  if (!settingsAccessOpen) {
    return (
      <div className="mx-auto max-w-md py-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
            <Lock className="mt-0.5 h-6 w-6 shrink-0 text-[#E9222A]" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Settings Tab Locked
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Enter your Settings Password to manage Lines, Section Name, 4-Digit PIN, and
                Locks.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockSettingsTab} className="mt-5 space-y-4">
            {settingsUnlockError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                {settingsUnlockError}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="unlock-settings-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Security Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowSettingsUnlockPass((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {showSettingsUnlockPass ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  <span>{showSettingsUnlockPass ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                id="unlock-settings-password"
                type={showSettingsUnlockPass ? 'text' : 'password'}
                autoFocus
                value={settingsUnlockInput}
                onChange={(e) => {
                  setSettingsUnlockError(null);
                  setSettingsUnlockInput(e.target.value);
                }}
                placeholder="Enter security password"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Unlock className="h-4 w-4" />
              <span>Unlock Settings &amp; Security</span>
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* TOP BAR & LOCK ACTION */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Settings &amp; Security Controls
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Configure Lines (AC / DC / Custom), Department Name, 4-Digit PIN, and Tab Locks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {security.settingsLockEnabled && isSettingsUnlocked && (
            <button
              type="button"
              onClick={onLockSettings}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-slate-700" />
              <span>Lock Tab</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleSettingsLockClick}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              security.settingsLockEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{security.settingsLockEnabled ? 'Tab Lock On' : 'Tab Lock Off'}</span>
          </button>
        </div>
      </section>

      {/* 4-CELL SETTINGS SUMMARY STRIP */}
      <section className="grid grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-4 lg:divide-y-0">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Line Field</div>
          <div
            className={`mt-1.5 font-mono text-base font-semibold tabular-nums ${
              security.lineEnabled ? 'text-blue-700' : 'text-slate-500'
            }`}
          >
            {security.lineEnabled
              ? `Enabled (${lines.filter((l) => l.active).length})`
              : 'Disabled'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {security.lineEnabled ? 'Visible & validated on Entry' : 'Hidden on Defect tab'}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Section / Department</div>
          <div className="mt-1.5 truncate text-base font-semibold text-slate-900">
            {activeSection.trim() || 'Not Configured'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Direct access inside Settings</div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Settings Tab Lock</div>
          <div
            className={`mt-1.5 font-mono text-base font-semibold ${
              security.settingsLockEnabled ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {security.settingsLockEnabled ? 'Protected' : 'Unlocked'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Auto-locks when leaving tab</div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Edit &amp; Delete PIN</div>
          <div
            className={`mt-1.5 font-mono text-base font-semibold ${
              security.pinEnabled ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {security.pinEnabled ? '4-Digit Active' : 'Off'}
          </div>
          <div className="mt-1 text-xs text-slate-500">Required before Edit / Delete</div>
        </div>
      </section>

      {/* CLEANLY ORDERED SETTINGS & SECURITY SUB-TABS */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1.5 sm:grid-cols-5">
        {(
          [
            { id: 'lines', label: 'Line Settings', icon: SlidersHorizontal },
            { id: 'department', label: 'Section Name', icon: Tag },
            { id: 'pin', label: '4-Digit PIN', icon: KeyRound },
            { id: 'passwords', label: 'Password & Locks', icon: Lock },
            { id: 'system', label: 'App Info', icon: Info },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = settingsTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSettingsTab(tab.id)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: LINE SETTINGS (ENABLE / DISABLE + AC LINE, DC LINE, OR ANY CUSTOM LINE) */}
      {settingsTab === 'lines' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              <SlidersHorizontal className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Line Validation List (AC Line / DC Line / Custom)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enable or Disable Line on the Defect tab, or manage active Lines below.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">
              {lines.filter((l) => l.active).length} active · {lines.length} total
            </span>
          </div>

          {/* ENABLE / DISABLE LINE ON DEFECT TAB */}
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Line Option on Defect Tab
              </div>
              <div className="mt-0.5 text-xs text-slate-600">
                {security.lineEnabled
                  ? 'Enabled: Line field is shown on Defect tab and validated before saving.'
                  : 'Disabled: Line field is hidden on Defect tab and validation passes without Line.'}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-white p-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (!security.lineEnabled) {
                    onUpdateSecurity({ ...security, lineEnabled: true });
                    onNotify?.(
                      'Line Enabled',
                      'Line field is now visible and validated on the Defect tab.',
                      'success'
                    );
                  }
                }}
                className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  security.lineEnabled
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enable
              </button>
              <button
                type="button"
                onClick={() => {
                  if (security.lineEnabled) {
                    onUpdateSecurity({ ...security, lineEnabled: false });
                    onNotify?.(
                      'Line Disabled',
                      'Line field hidden on Defect tab and validation rule bypassed.',
                      'success'
                    );
                  }
                }}
                className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  !security.lineEnabled
                    ? 'bg-red-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Disable
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddLine}
            className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={newLineName}
              onChange={(e) => {
                setLineFormError(null);
                setNewLineName(e.target.value);
              }}
              placeholder="Enter Line name (e.g. AC Line, DC Line, Line 1...)"
              className="min-h-[44px] flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Line</span>
            </button>
          </form>

          {lineFormError && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              {lineFormError}
            </div>
          )}

          <div className="mt-5 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {lines.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No Lines added yet. Add AC Line, DC Line, or any custom Line above.
              </div>
            ) : (
              lines.map((line) => {
                const isEditing = editingLineId === line.id;
                return (
                  <div
                    key={line.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={editingLineName}
                          onChange={(e) => {
                            setLineFormError(null);
                            setEditingLineName(e.target.value);
                          }}
                          className="min-h-[40px] flex-1 rounded-lg border border-blue-500 bg-white px-3 py-1.5 text-sm text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditedLine(line)}
                          className="min-h-[40px] rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLineId(null);
                            setEditingLineName('');
                            setLineFormError(null);
                          }}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                          aria-label="Cancel edit"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">{line.name}</div>
                          <div
                            className={`mt-0.5 text-xs font-medium ${
                              line.active ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {line.active ? 'Active · Selectable on Entry' : 'Inactive · Blocked'}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onSaveLine({
                                ...line,
                                active: !line.active,
                                updatedAt: new Date().toISOString(),
                              });
                              onNotify?.(
                                line.active ? 'Line Deactivated' : 'Line Activated',
                                `"${line.name}" is now ${line.active ? 'inactive' : 'active'}.`,
                                'success'
                              );
                            }}
                            className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                              line.active
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {line.active ? 'Active' : 'Inactive'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingLineId(line.id);
                              setEditingLineName(line.name);
                              setLineFormError(null);
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onDeleteLine(line.id);
                              onNotify?.('Line Deleted', `"${line.name}" removed from Settings.`, 'success');
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* TAB 2: SECTION NAME / DEPARTMENT (NO INNER PASSWORD REQUIRED) */}
      {settingsTab === 'department' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
            <Tag className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Section / Department Name
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Applied automatically to every entry in Excel&apos;s Department Name column and
                export filenames (no separate lock needed inside Settings).
              </p>
            </div>
          </div>

          <form
            onSubmit={handleSaveSection}
            className="mx-auto mt-5 max-w-xl space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5"
          >
            <div>
              <label
                htmlFor="settings-active-section"
                className="block text-xs font-semibold text-slate-700"
              >
                Active Department / Section Name
              </label>
              <input
                id="settings-active-section"
                type="text"
                list="settings-section-suggestions"
                value={sectionDraft}
                onChange={(e) => setSectionDraft(e.target.value)}
                placeholder="e.g. Ceiling Conveyor, Winding, Assembly..."
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <datalist id="settings-section-suggestions">
                {sections
                  .filter((s) => s.active)
                  .map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
              </datalist>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Save Section Name</span>
            </button>
          </form>
        </section>
      )}

      {/* TAB 2: 4-DIGIT EDIT / DELETE PIN */}
      {settingsTab === 'pin' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-2.5">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Edit &amp; Delete 4-Digit PIN
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Requires 4-digit PIN confirmation before Edit, Delete, or Delete Old.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTogglePinClick}
              className={`min-h-[38px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                security.pinEnabled
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {security.pinEnabled ? 'PIN Active' : 'PIN Off'}
            </button>
          </div>

          <form onSubmit={handleUpdatePin} className="mx-auto mt-5 max-w-lg space-y-4">
            {pinError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {pinError}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="current-pin"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Current 4-Digit PIN
                </label>
                <button
                  type="button"
                  onClick={() => setShowPins((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showPins ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                id="current-pin"
                type={showPins ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                pattern="\d{4}"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-pin"
                  className="block text-xs font-semibold text-slate-700"
                >
                  New 4-Digit PIN
                </label>
                <input
                  id="new-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4 digits"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-pin"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Confirm New PIN
                </label>
                <input
                  id="confirm-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4 digits"
                  className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              <span>Update 4-Digit PIN</span>
            </button>
          </form>
        </section>
      )}

      {/* TAB 3: ONE UNIFIED SECURITY PASSWORD + PROTECTED AREA LOCKS */}
      {settingsTab === 'passwords' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Unified Security Password Form */}
          <section className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-start gap-2.5 border-b border-slate-200 pb-4">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Unified Security Password
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  One single password for the Main Settings Tab and Validation Tab.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleUpdateUnifiedPassword}
              className="mt-5 flex flex-1 flex-col justify-between space-y-4"
            >
              <div className="space-y-4">
                {masterPassError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                    {masterPassError}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="current-master-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current Security Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowMasterPassFields((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showMasterPassFields ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      <span>{showMasterPassFields ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                  <input
                    id="current-master-pass"
                    type={showMasterPassFields ? 'text' : 'password'}
                    value={currentMasterPass}
                    onChange={(e) => setCurrentMasterPass(e.target.value)}
                    placeholder="Enter current password"
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="new-master-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      New Password
                    </label>
                    <input
                      id="new-master-pass"
                      type={showMasterPassFields ? 'text' : 'password'}
                      value={newMasterPass}
                      onChange={(e) => setNewMasterPass(e.target.value)}
                      placeholder="Min 4 characters"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-master-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="confirm-master-pass"
                      type={showMasterPassFields ? 'text' : 'password'}
                      value={confirmMasterPass}
                      onChange={(e) => setConfirmMasterPass(e.target.value)}
                      placeholder="Repeat password"
                      className="mt-1.5 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Lock className="h-4 w-4" />
                <span>Update Unified Password</span>
              </button>
            </form>
          </section>

          {/* Protected Areas Switchboard */}
          <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <div className="flex items-start gap-2.5 border-b border-slate-200 pb-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Protected Tabs Lock Control
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Turn protection On or Off for Settings and Validation. Section Name inside
                    Settings opens without an extra lock.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-200">
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Main Settings Tab</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Locks the entire Settings tab (Lines, Section Name, PIN, Passwords)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleSettingsLockClick}
                    className={`min-h-[38px] shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      security.settingsLockEnabled
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {security.settingsLockEnabled ? 'Locked (On)' : 'Open (Off)'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Validation Tab</div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Locks Models, Parts &amp; Responsible Sections catalog
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleValidationLockClick}
                    className={`min-h-[38px] shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      security.validationLockEnabled
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {security.validationLockEnabled ? 'Locked (On)' : 'Open (Off)'}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-2 border-t border-slate-200 pt-3 text-xs text-slate-500">
              Edit &amp; Delete actions on Defect Notes use the separate 4-Digit PIN tab.
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: APP & VERSION INFO */}
      {settingsTab === 'system' && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Application &amp; Version</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Defect Note v2.0.0 · Royal Fan Industry · In-place APK updates enabled
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-900">v2.0.0</span>
          </div>

          <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Developer</dt>
              <dd className="mt-1 font-semibold text-slate-900">Imran Chughtai</dd>
              <dd className="mt-0.5 font-mono text-xs text-slate-600">
                iimranchughtaii@gmail.com
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">Excel Export Format</dt>
              <dd className="mt-1 font-semibold text-slate-900">
                Entry Sheet + Pivot + Model &amp; Part
              </dd>
              <dd className="mt-0.5 text-xs text-slate-600">
                Times New Roman 11pt · Steel Blue Table Styling
              </dd>
            </div>
          </dl>
        </section>
      )}

      {/* VERIFY SECRET BEFORE DISABLING SECURITY */}
      {toggleVerifyMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmDisableToggle}
            className="w-full max-w-sm rounded-t-2xl border border-slate-200 bg-white p-5 sm:rounded-xl sm:p-6"
          >
            <h3 className="text-base font-semibold text-slate-900">
              {toggleVerifyMode === 'settings'
                ? 'Disable Settings Tab Lock?'
                : toggleVerifyMode === 'pin'
                  ? 'Disable 4-Digit PIN Security?'
                  : 'Disable Validation Tab Lock?'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {toggleVerifyMode === 'pin'
                ? 'Enter your current 4-digit PIN to disable PIN checks.'
                : 'Enter your Unified Security Password to disable this lock.'}
            </p>

            {toggleSecretError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                {toggleSecretError}
              </div>
            )}

            <input
              type="password"
              autoFocus
              inputMode={toggleVerifyMode === 'pin' ? 'numeric' : 'text'}
              maxLength={toggleVerifyMode === 'pin' ? 4 : 64}
              value={toggleSecretInput}
              onChange={(e) => {
                setToggleSecretError(null);
                setToggleSecretInput(
                  toggleVerifyMode === 'pin'
                    ? e.target.value.replace(/\D/g, '').slice(0, 4)
                    : e.target.value
                );
              }}
              placeholder={toggleVerifyMode === 'pin' ? '4-digit PIN' : 'Unified security password'}
              className="mt-4 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToggleVerifyMode(null)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
              >
                Confirm Disable
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
