import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { ResponsibleSectionSpec, SecuritySettings } from '../types/qc';

interface SettingsViewProps {
  security: SecuritySettings;
  activeSection: string;
  sections: ResponsibleSectionSpec[];
  onChangeActiveSection: (name: string) => void;
  onUpdateSecurity: (next: SecuritySettings) => void;
  onNotify?: (title: string, message?: string, type?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  security,
  activeSection,
  sections,
  onChangeActiveSection,
  onUpdateSecurity,
  onNotify,
}) => {
  const [sectionDraft, setSectionDraft] = useState(activeSection);

  // Edit / Delete 4-digit PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  // Validation Tab password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Quick toggle guard when disabling PIN or Validation Lock
  const [toggleVerifyMode, setToggleVerifyMode] = useState<'pin' | 'validation' | null>(null);
  const [toggleSecretInput, setToggleSecretInput] = useState('');
  const [toggleSecretError, setToggleSecretError] = useState<string | null>(null);

  const handleSaveSection = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = sectionDraft.trim();
    onChangeActiveSection(trimmed);
    onNotify?.(
      trimmed ? 'Section Name Updated' : 'Section Name Cleared',
      trimmed
        ? `All new Defect Entries will use "${trimmed}" after Date.`
        : 'Enter a Section Name on the Defect Notes tab when ready.',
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

  const handleUpdateValidationPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (currentPassword !== security.validationPassword) {
      setPasswordError('Current Validation password is incorrect.');
      return;
    }
    if (newPassword.trim().length < 4) {
      setPasswordError('New password must be at least 4 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and Confirm password do not match.');
      return;
    }

    onUpdateSecurity({
      ...security,
      validationPassword: newPassword.trim(),
      validationLockEnabled: true,
    });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onNotify?.(
      'Validation Password Updated',
      'Models & Parts tab password saved successfully.',
      'success'
    );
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
    if (toggleVerifyMode === 'pin') {
      if (toggleSecretInput.trim() !== security.editDeletePin) {
        setToggleSecretError('Incorrect 4-digit PIN.');
        return;
      }
      onUpdateSecurity({ ...security, pinEnabled: false });
      setToggleVerifyMode(null);
      onNotify?.('PIN Security Disabled', 'Edit & Delete will still ask for confirmation.', 'success');
    } else if (toggleVerifyMode === 'validation') {
      if (toggleSecretInput !== security.validationPassword) {
        setToggleSecretError('Incorrect Validation password.');
        return;
      }
      onUpdateSecurity({ ...security, validationLockEnabled: false });
      setToggleVerifyMode(null);
      onNotify?.('Validation Lock Disabled', 'Models & Parts tab is now unlocked.', 'success');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* ONE-TIME SECTION NAME */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-4">
          <Tag className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              One-Time Active Section Name
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Enter your Section Name once. It stays active for every Defect Note and appears right
              after Date in the Excel export.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveSection} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="settings-active-section"
              className="block text-xs font-semibold text-slate-700"
            >
              Section Name
            </label>
            <input
              id="settings-active-section"
              type="text"
              list="settings-section-suggestions"
              value={sectionDraft}
              onChange={(e) => setSectionDraft(e.target.value)}
              placeholder="e.g. Winding, Buffing, Assembly, Paint Shop..."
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
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Save Section Name</span>
          </button>
        </form>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 4-DIGIT EDIT / DELETE PIN SECURITY */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-2.5">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Edit &amp; Delete 4-Digit PIN
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Requires 4-digit PIN confirmation before Edit, Delete, or Delete Old.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTogglePinClick}
              className={`min-h-[36px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                security.pinEnabled
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {security.pinEnabled ? 'PIN Active' : 'PIN Off'}
            </button>
          </div>

          <form onSubmit={handleUpdatePin} className="mt-4 space-y-3.5">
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
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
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
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-slate-900 focus:border-blue-600 focus:outline-none"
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

        {/* VALIDATION TAB SECURITY PASSWORD */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Validation Tab Password
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Protects Models, Parts, Sections, and Audit inside the Validation tab.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleValidationLockClick}
              className={`min-h-[36px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                security.validationLockEnabled
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {security.validationLockEnabled ? 'Lock On' : 'Lock Off'}
            </button>
          </div>

          <form onSubmit={handleUpdateValidationPassword} className="mt-4 space-y-3.5">
            {passwordError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {passwordError}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="current-val-pass"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Current Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {showPasswords ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                  <span>{showPasswords ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                id="current-val-pass"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-val-pass"
                  className="block text-xs font-semibold text-slate-700"
                >
                  New Password
                </label>
                <input
                  id="new-val-pass"
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 4 chars"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-val-pass"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Confirm Password
                </label>
                <input
                  id="confirm-val-pass"
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Update Validation Password</span>
            </button>
          </form>
        </section>
      </div>

      {/* APP VERSION INFO */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Application Version</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Royal Fan Industry QC v2.0.0 · In-place APK updates enabled
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-slate-700">v2.0.0</span>
        </div>
      </section>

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
              {toggleVerifyMode === 'pin'
                ? 'Disable 4-Digit PIN Security?'
                : 'Disable Validation Tab Lock?'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {toggleVerifyMode === 'pin'
                ? 'Enter your current 4-digit PIN to disable PIN checks.'
                : 'Enter your current Validation password to unlock the Validation tab.'}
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
              placeholder={toggleVerifyMode === 'pin' ? '4-digit PIN' : 'Validation password'}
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
