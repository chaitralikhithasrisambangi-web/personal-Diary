import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Loader2,
  Lock,
  LogOut,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { PageHeader } from '../components/CommonUI';
import { useAuth } from '../context/AuthContext';
import { apiFetch, apiUrl, formatBytes } from '../services/api';
import type { AppSettings, BackupEntry, Owner } from '../types';

interface IntegrityReport {
  ok: boolean;
  sqliteIntegrity: string;
  diaryCount: number;
  dreamCount: number;
  albumCount: number;
  memoryCount: number;
  photoCount: number;
  missingPhotoFiles: string[];
}

export function SettingsPage() {
  const { owner, settings, updateSettingsState, updateOwnerState, logout } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(owner?.displayName || 'Lytra');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [changingPw, setChangingPw] = useState(false);

  const [themeVariant, setThemeVariant] = useState<AppSettings['themeVariant']>(
    settings?.themeVariant || 'vintage-mocha'
  );
  const [fontScale, setFontScale] = useState<AppSettings['fontScale']>(
    settings?.fontScale || 'comfortable'
  );
  const [autosaveEnabled, setAutosaveEnabled] = useState(settings?.autosaveEnabled ?? true);
  const [autosaveIntervalSec, setAutosaveIntervalSec] = useState(settings?.autosaveIntervalSec ?? 3);
  const [journalTitle, setJournalTitle] = useState(settings?.journalTitle || "Lytra's Diary");
  const [journalTagline, setJournalTagline] = useState(
    settings?.journalTagline || 'My days, my dreams, my memories.'
  );
  const [showFloralAccents, setShowFloralAccents] = useState(settings?.showFloralAccents ?? true);
  const [prefMsg, setPrefMsg] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const [checkingIntegrity, setCheckingIntegrity] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    apiFetch<{ backups: BackupEntry[]; settings: AppSettings }>('/settings')
      .then((res) => {
        setBackups(res.backups || []);
        if (res.settings) {
          setThemeVariant(res.settings.themeVariant);
          setFontScale(res.settings.fontScale);
          setAutosaveEnabled(res.settings.autosaveEnabled);
          setAutosaveIntervalSec(res.settings.autosaveIntervalSec);
          setJournalTitle(res.settings.journalTitle);
          setJournalTagline(res.settings.journalTagline);
          setShowFloralAccents(res.settings.showFloralAccents);
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const res = await apiFetch<{ owner: Owner }>('/account', {
      method: 'PATCH',
      body: { displayName },
    });
    updateOwnerState(res.owner);
    setProfileMsg('Owner name updated.');
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    if (newPasscode !== confirmPasscode) {
      setPwMsg({ type: 'err', text: 'New passcode and confirmation do not match.' });
      return;
    }
    setChangingPw(true);
    try {
      const res = await apiFetch<{ owner: Owner; message: string }>('/auth/change-passcode', {
        method: 'POST',
        body: { currentPasscode, newPasscode },
      });
      updateOwnerState(res.owner);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmPasscode('');
      setPwMsg({ type: 'ok', text: res.message });
    } catch (err) {
      setPwMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to change passcode.' });
    } finally {
      setChangingPw(false);
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    setPrefMsg(null);
    try {
      const res = await apiFetch<{ settings: AppSettings }>('/settings', {
        method: 'PATCH',
        body: {
          themeVariant,
          fontScale,
          autosaveEnabled,
          autosaveIntervalSec: Number(autosaveIntervalSec),
          journalTitle,
          journalTagline,
          showFloralAccents,
        },
      });
      updateSettingsState(res.settings);
      setPrefMsg('Journal preferences saved.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBackupMsg(null);
    try {
      const res = await apiFetch<{ backup: BackupEntry }>('/backup/create', { method: 'POST' });
      setBackups((prev) => [res.backup, ...prev]);
      setBackupMsg(`Snapshot created: ${res.backup.name} (${res.backup.photoCount} photos included).`);
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleCheckIntegrity = async () => {
    setCheckingIntegrity(true);
    try {
      const report = await apiFetch<IntegrityReport>('/backup/integrity');
      setIntegrity(report);
    } finally {
      setCheckingIntegrity(false);
    }
  };

  const handleRestoreUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    setBackupMsg(null);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await apiFetch<{
        entriesRestored: number;
        dreamsRestored: number;
        albumsRestored: number;
      }>('/backup/restore', {
        method: 'POST',
        body: json,
      });
      setBackupMsg(
        `Restore complete: ${res.entriesRestored} diary entries, ${res.dreamsRestored} dreams, ${res.albumsRestored} albums.`
      );
    } catch (err) {
      setBackupMsg(err instanceof Error ? err.message : 'Invalid backup JSON file.');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Preferences"
        title="Settings"
        subtitle="Manage your owner name, private passcode, journal aesthetics, exports, and local backups."
      />

      {/* Owner Profile */}
      <section className="vintage-card p-6">
        <h2 className="mb-4 flex items-center gap-2 font-serif text-2xl font-semibold text-[#5a4033]">
          <ShieldCheck className="h-5 w-5 text-[#765747]" />
          Owner Profile
        </h2>
        <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="journal-input"
            />
          </div>
          <div className="flex items-end gap-3">
            <button type="submit" className="journal-btn-primary">
              Save Name
            </button>
            {profileMsg && <span className="text-sm text-[#3c623b]">{profileMsg}</span>}
          </div>
        </form>
      </section>

      {/* Change Passcode */}
      <section className="vintage-card p-6">
        <h2 className="mb-4 flex items-center gap-2 font-serif text-2xl font-semibold text-[#5a4033]">
          <Lock className="h-5 w-5 text-[#765747]" />
          Change Private Passcode
        </h2>
        <form onSubmit={handleChangePasscode} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Current Passcode
            </label>
            <input
              type="password"
              required
              value={currentPasscode}
              onChange={(e) => setCurrentPasscode(e.target.value)}
              className="journal-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              New Passcode (min 4 characters)
            </label>
            <input
              type="password"
              required
              minLength={4}
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              className="journal-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Confirm New Passcode
            </label>
            <input
              type="password"
              required
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              className="journal-input"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <button type="submit" disabled={changingPw} className="journal-btn-primary">
              {changingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Passcode
            </button>
            {pwMsg && (
              <span className={`text-sm ${pwMsg.type === 'ok' ? 'text-[#3c623b]' : 'text-[#8a423a]'}`}>
                {pwMsg.text}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Theme & Journal Preferences */}
      <section className="vintage-card p-6">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-[#5a4033]">
          Theme &amp; Journal Preferences
        </h2>
        <form onSubmit={handleSavePrefs} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Journal Title
            </label>
            <input
              type="text"
              value={journalTitle}
              onChange={(e) => setJournalTitle(e.target.value)}
              className="journal-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Tagline
            </label>
            <input
              type="text"
              value={journalTagline}
              onChange={(e) => setJournalTagline(e.target.value)}
              className="journal-input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Paper Palette
            </label>
            <select
              value={themeVariant}
              onChange={(e) => setThemeVariant(e.target.value as AppSettings['themeVariant'])}
              className="journal-input"
            >
              <option value="vintage-mocha">Vintage Mocha (Default)</option>
              <option value="warm-parchment">Warm Parchment</option>
              <option value="espresso-evening">Espresso Evening</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
              Reading Comfort
            </label>
            <select
              value={fontScale}
              onChange={(e) => setFontScale(e.target.value as AppSettings['fontScale'])}
              className="journal-input"
            >
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="spacious">Spacious</option>
            </select>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-[#5a4033]">
            <input
              type="checkbox"
              checked={autosaveEnabled}
              onChange={(e) => setAutosaveEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#765747]"
            />
            Enable automatic saving while writing (every {autosaveIntervalSec}s)
          </label>
          <label className="flex items-center gap-2.5 text-sm text-[#5a4033]">
            <input
              type="checkbox"
              checked={showFloralAccents}
              onChange={(e) => setShowFloralAccents(e.target.checked)}
              className="h-4 w-4 accent-[#765747]"
            />
            Show delicate botanical illustrations
          </label>
          <div className="flex items-center gap-3 sm:col-span-2">
            <button type="submit" disabled={savingPrefs} className="journal-btn-primary">
              {savingPrefs && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Preferences
            </button>
            {prefMsg && <span className="text-sm text-[#3c623b]">{prefMsg}</span>}
          </div>
        </form>
      </section>

      {/* Export, Backup & Restore */}
      <section className="vintage-card p-6">
        <h2 className="mb-2 flex items-center gap-2 font-serif text-2xl font-semibold text-[#5a4033]">
          <Database className="h-5 w-5 text-[#765747]" />
          Data Export, Backup &amp; Restore
        </h2>
        <p className="mb-5 text-sm text-[#7a6457]">
          All diary records live in your local SQLite database and uploaded photos are saved in private server-side storage.
        </p>

        <div className="flex flex-wrap gap-3">
          <a href={apiUrl('/backup/export')} className="journal-btn-secondary">
            <Download className="h-4 w-4" />
            Export JSON Archive
          </a>
          <button type="button" onClick={handleCreateBackup} disabled={creatingBackup} className="journal-btn-primary">
            {creatingBackup ? <Loader2 className="h-4 w-4 animate-spin" /> : <HardDrive className="h-4 w-4" />}
            Create Full DB + Photo Backup
          </button>
          <label className="journal-btn-secondary cursor-pointer">
            {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Restore from JSON Export
            <input type="file" accept="application/json" onChange={handleRestoreUpload} className="hidden" />
          </label>
          <button type="button" onClick={handleCheckIntegrity} disabled={checkingIntegrity} className="journal-btn-secondary">
            {checkingIntegrity ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Check Integrity
          </button>
        </div>

        {backupMsg && (
          <p className="mt-4 rounded-xl bg-[#F2E9DC] px-4 py-2.5 text-sm text-[#5a4033]">{backupMsg}</p>
        )}

        {integrity && (
          <div className="mt-4 rounded-xl border border-[#C7AE98] bg-[#FFFDF9] p-4 text-sm text-[#5a4033]">
            <p className="font-semibold">
              Integrity Status: {integrity.ok ? 'Healthy ✓' : 'Attention Needed'} (SQLite: {integrity.sqliteIntegrity})
            </p>
            <p className="mt-1 text-xs text-[#7a6457]">
              {integrity.diaryCount} diary entries · {integrity.dreamCount} dreams · {integrity.albumCount} albums · {integrity.memoryCount} memories · {integrity.photoCount} photos
              {integrity.missingPhotoFiles.length > 0 && ` · Missing files: ${integrity.missingPhotoFiles.join(', ')}`}
            </p>
          </div>
        )}

        {backups.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#8d6d5c]">
              Local Backup Snapshots
            </h3>
            <ul className="space-y-2">
              {backups.map((b) => (
                <li
                  key={b.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D8C8B8]/70 bg-[#FFFDF9] px-4 py-2.5 text-xs text-[#5a4033]"
                >
                  <span className="font-medium">{b.name}</span>
                  <span className="text-[#7a6457]">
                    {formatBytes(b.sizeBytes)} · {b.photoCount} photos
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Privacy Notice & Logout */}
      <section className="vintage-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-[#5a4033]">Privacy &amp; Session</h2>
          <p className="mt-1 text-sm text-[#7a6457]">
            Protected with bcrypt hashing, HTTP-only session cookies, CSRF tokens, and private photo delivery.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/login');
          }}
          className="journal-btn-danger"
        >
          <LogOut className="h-4 w-4" />
          Lock Diary
        </button>
      </section>
    </div>
  );
}
