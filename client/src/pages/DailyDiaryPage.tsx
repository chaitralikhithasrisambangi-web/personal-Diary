import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Camera,
  Compass,
  Feather,
  HeartPulse,
  Lightbulb,
  Loader2,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog, PageHeader, PhotoLightbox, SaveStatusBadge } from '../components/CommonUI';
import { useAuth } from '../context/AuthContext';
import { apiFetch, formatReadableDate, getTodayDateStr } from '../services/api';
import {
  LEARNING_CATEGORIES,
  type AdventureRecord,
  type DailyEntry,
  type LearningRecord,
  type LifeJournalRecord,
  type ScrapbookMemory,
  type ScrapbookPhoto,
  type WellnessRecord,
} from '../types';

const EMOTION_OPTIONS = [
  'Happy',
  'Calm',
  'Grateful',
  'Excited',
  'Loved',
  'Inspired',
  'Cozy',
  'Tired',
  'Thoughtful',
  'Anxious',
  'Sad',
  'Overwhelmed',
];

const emptyWellness = (): WellnessRecord => ({
  exercised: false,
  exerciseHours: 0,
  exerciseMinutes: 0,
  exerciseType: '',
  otherActivities: '',
  howWasMyDay: '',
  notes: '',
});

const emptyAdventure = (): AdventureRecord => ({
  wentOutside: false,
  destination: '',
  reason: '',
  activities: '',
  companions: '',
  experience: '',
  memorableMoments: '',
  notes: '',
});

const emptyLife = (): LifeJournalRecord => ({
  collegeAttendance: '',
  classesAttended: '',
  collegeActivities: '',
  peopleMet: '',
  placesVisited: '',
  whatIAte: '',
  whatIDid: '',
  feelings: '',
  feelingsNotes: '',
  favouriteMoment: '',
  littleThings: '',
  conversations: '',
  interestingIncidents: '',
  homeActivities: '',
  happyMoments: '',
  challenges: '',
  otherActivities: '',
  dearDiary: '',
});

const emptyLearning = (): LearningRecord => ({
  learnedNew: false,
  title: '',
  category: '',
  whatLearned: '',
  howLearned: '',
  notes: '',
});

type TabKey = 'life' | 'wellness' | 'adventure' | 'learning';

function AutoExpandTextarea({
  value,
  onChange,
  minHeight = 96,
  className = '',
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  minHeight?: number;
  className?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(minHeight, el.scrollHeight)}px`;
  }, [value, minHeight]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      style={{ minHeight: `${minHeight}px` }}
      className={`w-full resize-none overflow-hidden rounded-2xl border border-[#d6e1e6] bg-[#FFFDF9]/90 px-4 py-3 text-[15px] leading-relaxed text-[#3e2d24] outline-none backdrop-blur-sm transition focus:border-[#8daab8] focus:ring-2 focus:ring-[#cfe0e8]/60 ${className}`}
    />
  );
}

export function DailyDiaryPage() {
  const { settings } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDate = searchParams.get('date') || getTodayDateStr();

  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [activeTab, setActiveTab] = useState<TabKey>('life');
  const [entryId, setEntryId] = useState<string | null>(null);
  const [wellness, setWellness] = useState<WellnessRecord>(emptyWellness());
  const [adventure, setAdventure] = useState<AdventureRecord>(emptyAdventure());
  const [lifeJournal, setLifeJournal] = useState<LifeJournalRecord>(emptyLife());
  const [learning, setLearning] = useState<LearningRecord>(emptyLearning());

  // Persistent daily photos (backed by existing ScrapbookMemory / ScrapbookPhoto tables)
  const [dayMemories, setDayMemories] = useState<ScrapbookMemory[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [deletePhotoTarget, setDeletePhotoTarget] = useState<ScrapbookPhoto | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'dirty' | 'saving' | 'saved' | 'error'>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const autosaveTimerRef = useRef<number | null>(null);
  const loadedRef = useRef(false);

  const loadDayPhotos = useCallback(async (dateStr: string) => {
    try {
      const res = await apiFetch<{ memories: ScrapbookMemory[] }>(`/calendar/day/${dateStr}`);
      setDayMemories(res.memories || []);
    } catch {
      setDayMemories([]);
    }
  }, []);

  const loadEntry = useCallback(
    async (dateStr: string) => {
      setLoading(true);
      loadedRef.current = false;
      setSaveError(null);
      setPhotoError(null);
      setSaveStatus('idle');
      try {
        const [entryRes, dayRes] = await Promise.all([
          apiFetch<{ entry: DailyEntry | null }>(`/diary/${dateStr}`),
          apiFetch<{ memories: ScrapbookMemory[] }>(`/calendar/day/${dateStr}`),
        ]);
        if (entryRes.entry) {
          setEntryId(entryRes.entry.id);
          setWellness(entryRes.entry.wellness ? { ...emptyWellness(), ...entryRes.entry.wellness } : emptyWellness());
          setAdventure(entryRes.entry.adventure ? { ...emptyAdventure(), ...entryRes.entry.adventure } : emptyAdventure());
          setLifeJournal(entryRes.entry.lifeJournal ? { ...emptyLife(), ...entryRes.entry.lifeJournal } : emptyLife());
          setLearning(entryRes.entry.learning ? { ...emptyLearning(), ...entryRes.entry.learning } : emptyLearning());
          setSavedAt(entryRes.entry.updatedAt);
          setSaveStatus('saved');
        } else {
          setEntryId(null);
          setWellness(emptyWellness());
          setAdventure(emptyAdventure());
          setLifeJournal(emptyLife());
          setLearning(emptyLearning());
          setSavedAt(null);
          setSaveStatus('idle');
        }
        setDayMemories(dayRes.memories || []);
      } catch (err) {
        setSaveStatus('error');
        setSaveError(err instanceof Error ? err.message : 'Failed to load diary entry.');
      } finally {
        setLoading(false);
        setTimeout(() => {
          loadedRef.current = true;
        }, 50);
      }
    },
    []
  );

  useEffect(() => {
    loadEntry(selectedDate);
  }, [selectedDate, loadEntry]);

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    setSelectedDate(nextDate);
    setSearchParams({ date: nextDate }, { replace: true });
  };

  const saveEntry = useCallback(async () => {
    setSaveStatus('saving');
    setSaveError(null);
    try {
      const res = await apiFetch<{ ok: boolean; savedAt: string; entry: DailyEntry }>('/diary', {
        method: 'PUT',
        body: {
          entryDate: selectedDate,
          wellness: {
            exercised: wellness.exercised,
            exerciseHours: Number(wellness.exerciseHours) || 0,
            exerciseMinutes: Number(wellness.exerciseMinutes) || 0,
            exerciseType: wellness.exerciseType,
            otherActivities: wellness.otherActivities,
            howWasMyDay: wellness.howWasMyDay,
            notes: wellness.notes,
          },
          adventure: {
            wentOutside: adventure.wentOutside,
            destination: adventure.destination,
            reason: adventure.reason,
            activities: adventure.activities,
            companions: adventure.companions,
            experience: adventure.experience,
            memorableMoments: adventure.memorableMoments,
            notes: adventure.notes,
          },
          lifeJournal: {
            collegeAttendance: lifeJournal.collegeAttendance,
            classesAttended: lifeJournal.classesAttended,
            collegeActivities: lifeJournal.collegeActivities,
            peopleMet: lifeJournal.peopleMet,
            placesVisited: lifeJournal.placesVisited,
            whatIAte: lifeJournal.whatIAte,
            whatIDid: lifeJournal.whatIDid,
            feelings: lifeJournal.feelings,
            feelingsNotes: lifeJournal.feelingsNotes,
            favouriteMoment: lifeJournal.favouriteMoment,
            littleThings: lifeJournal.littleThings,
            conversations: lifeJournal.conversations,
            interestingIncidents: lifeJournal.interestingIncidents,
            homeActivities: lifeJournal.homeActivities,
            happyMoments: lifeJournal.happyMoments,
            challenges: lifeJournal.challenges,
            otherActivities: lifeJournal.otherActivities,
            dearDiary: lifeJournal.dearDiary,
          },
          learning: {
            learnedNew: learning.learnedNew,
            title: learning.title,
            category: learning.category,
            whatLearned: learning.whatLearned,
            howLearned: learning.howLearned,
            notes: learning.notes,
          },
        },
      });
      if (res.ok && res.entry) {
        setEntryId(res.entry.id);
        setSavedAt(res.savedAt);
        setSaveStatus('saved');
      } else {
        setSaveStatus('error');
        setSaveError('Database did not confirm save.');
      }
    } catch (err) {
      setSaveStatus('error');
      setSaveError(err instanceof Error ? err.message : 'Unable to save entry.');
    }
  }, [selectedDate, wellness, adventure, lifeJournal, learning]);

  const scheduleAutosave = useCallback(() => {
    if (!loadedRef.current) return;
    setSaveStatus('dirty');
    if (settings?.autosaveEnabled === false) return;
    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    const delayMs = Math.max(2, settings?.autosaveIntervalSec || 3) * 1000;
    autosaveTimerRef.current = window.setTimeout(() => {
      saveEntry();
    }, delayMs);
  }, [saveEntry, settings?.autosaveEnabled, settings?.autosaveIntervalSec]);

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  const updateWellness = <K extends keyof WellnessRecord>(k: K, v: WellnessRecord[K]) => {
    setWellness((prev) => ({ ...prev, [k]: v }));
    scheduleAutosave();
  };
  const updateAdventure = <K extends keyof AdventureRecord>(k: K, v: AdventureRecord[K]) => {
    setAdventure((prev) => ({ ...prev, [k]: v }));
    scheduleAutosave();
  };
  const updateLife = <K extends keyof LifeJournalRecord>(k: K, v: LifeJournalRecord[K]) => {
    setLifeJournal((prev) => ({ ...prev, [k]: v }));
    scheduleAutosave();
  };
  const updateLearning = <K extends keyof LearningRecord>(k: K, v: LearningRecord[K]) => {
    setLearning((prev) => ({ ...prev, [k]: v }));
    scheduleAutosave();
  };

  const selectedEmotions = lifeJournal.feelings
    ? lifeJournal.feelings
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const toggleEmotion = (emotion: string) => {
    const next = selectedEmotions.includes(emotion)
      ? selectedEmotions.filter((e) => e !== emotion)
      : [...selectedEmotions, emotion];
    updateLife('feelings', next.join(','));
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhotos(true);
    setPhotoError(null);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('photos', f));
      const existing = dayMemories.find((m) => m.title === `Little Things — ${selectedDate}`) || dayMemories[0];
      if (existing) {
        await apiFetch(`/memories/${existing.id}/photos`, {
          method: 'POST',
          body: fd,
          isFormData: true,
        });
      } else {
        fd.append('title', `Little Things — ${selectedDate}`);
        fd.append('caption', '');
        fd.append('description', '');
        fd.append('memoryDate', selectedDate);
        await apiFetch('/memories', {
          method: 'POST',
          body: fd,
          isFormData: true,
        });
      }
      await loadDayPhotos(selectedDate);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to upload photos.');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleDeletePhoto = async () => {
    if (!deletePhotoTarget) return;
    setDeletingPhoto(true);
    try {
      await apiFetch(`/photos/${deletePhotoTarget.id}`, { method: 'DELETE' });
      setDeletePhotoTarget(null);
      await loadDayPhotos(selectedDate);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Failed to delete photo.');
    } finally {
      setDeletingPhoto(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiFetch(`/diary/${entryId || selectedDate}`, { method: 'DELETE' });
      setConfirmDeleteOpen(false);
      await loadEntry(selectedDate);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to delete entry.');
      setSaveStatus('error');
    } finally {
      setDeleting(false);
    }
  };

  const allDayPhotos = dayMemories.flatMap((m) => m.photos);

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'life', label: 'A Day in My Life', icon: <Feather className="h-4 w-4" /> },
    { key: 'wellness', label: 'My Wellness', icon: <HeartPulse className="h-4 w-4" /> },
    { key: 'adventure', label: 'Little Adventures', icon: <Compass className="h-4 w-4" /> },
    { key: 'learning', label: 'Little Discoveries', icon: <Lightbulb className="h-4 w-4" /> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Personal Journal"
        title="Daily Diary"
        subtitle={formatReadableDate(selectedDate)}
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <SaveStatusBadge status={saveStatus} savedAt={savedAt} error={saveError} />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="journal-input w-auto py-2 text-sm"
              aria-label="Select diary date"
            />
            <button type="button" onClick={saveEntry} disabled={saveStatus === 'saving'} className="journal-btn-primary">
              {saveStatus === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Entry
            </button>
            {entryId && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="journal-btn-secondary text-[#8a423a]"
                title="Delete entry"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        }
      />

      {saveError && (
        <div className="mb-5 rounded-xl border border-[#c9918b] bg-[#fdf3f2] px-4 py-3 text-sm text-[#8a423a]">
          {saveError}
        </div>
      )}

      {/* Subsection Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === tab.key
                ? 'bg-[#765747] text-[#FFFDF9] shadow-sm'
                : 'border border-[#D8C8B8] bg-[#FFFDF9]/85 text-[#5a4033] backdrop-blur-sm hover:bg-[#e8f1f5]/70'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="vintage-card flex items-center justify-center py-20 text-[#765747]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading page for {selectedDate}...
        </div>
      ) : (
        <div className="rounded-3xl border border-[#d4e0e5] bg-[#FFFDF9]/85 p-6 shadow-[0_10px_34px_-14px_rgba(70,51,41,0.16)] backdrop-blur-md sm:p-9">
          {/* A DAY IN MY LIFE — Minimal Personal Diary Notebook */}
          {activeTab === 'life' && (
            <div className="space-y-8">
              {/* Main Heading + Large Expandable Notebook Area */}
              <section>
                <h2 className="mb-4 font-serif text-3xl font-semibold tracking-tight text-[#5a4033] sm:text-4xl">
                  A Day in My Life <span aria-hidden="true">☀️</span>
                </h2>
                <AutoExpandTextarea
                  value={lifeJournal.dearDiary}
                  onChange={(v) => updateLife('dearDiary', v)}
                  minHeight={360}
                  ariaLabel="A Day in My Life"
                  className="paper-lines border-[#cfe0e8] bg-[#FFFDF9]/95 p-5 font-serif text-[19px] leading-[32px] text-[#3e2d24]"
                />
              </section>

              <div className="h-px bg-gradient-to-r from-transparent via-[#c7d9e2] to-transparent" />

              {/* 1. Did You Go to College? */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  Did You Go to College? <span aria-hidden="true">🎓</span>
                </h3>
                <div className="flex max-w-xs gap-3">
                  {[
                    { value: 'YES' as const, label: 'Yes' },
                    { value: 'NO' as const, label: 'No' },
                  ].map((opt) => {
                    const active = lifeJournal.collegeAttendance === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => updateLife('collegeAttendance', active ? '' : opt.value)}
                        className={`flex-1 rounded-2xl border px-5 py-2.5 text-sm font-medium transition ${
                          active
                            ? 'border-[#765747] bg-[#765747] text-[#FFFDF9] shadow-sm'
                            : 'border-[#cfe0e8] bg-[#f4f8fa]/80 text-[#5a4033] hover:bg-[#e7f0f5]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. People I Met */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  People I Met <span aria-hidden="true">🫂</span>
                </h3>
                <AutoExpandTextarea
                  value={lifeJournal.peopleMet}
                  onChange={(v) => updateLife('peopleMet', v)}
                  minHeight={96}
                  ariaLabel="People I Met"
                />
              </section>

              {/* 3. Places I Visited */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  Places I Visited <span aria-hidden="true">📍</span>
                </h3>
                <AutoExpandTextarea
                  value={lifeJournal.placesVisited}
                  onChange={(v) => updateLife('placesVisited', v)}
                  minHeight={96}
                  ariaLabel="Places I Visited"
                />
              </section>

              {/* 4. What Did I Eat? */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  What Did I Eat? <span aria-hidden="true">🍓</span>
                </h3>
                <AutoExpandTextarea
                  value={lifeJournal.whatIAte}
                  onChange={(v) => updateLife('whatIAte', v)}
                  minHeight={96}
                  ariaLabel="What Did I Eat?"
                />
              </section>

              {/* 5. What Did I Do Today? */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  What Did I Do Today? <span aria-hidden="true">🌸</span>
                </h3>
                <AutoExpandTextarea
                  value={lifeJournal.whatIDid}
                  onChange={(v) => updateLife('whatIDid', v)}
                  minHeight={120}
                  ariaLabel="What Did I Do Today?"
                />
              </section>

              {/* 6. How Was I Feeling? */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  How Was I Feeling? <span aria-hidden="true">💗</span>
                </h3>
                <div className="mb-3 flex flex-wrap gap-2">
                  {EMOTION_OPTIONS.map((emotion) => {
                    const active = selectedEmotions.includes(emotion);
                    return (
                      <button
                        key={emotion}
                        type="button"
                        onClick={() => toggleEmotion(emotion)}
                        className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
                          active
                            ? 'border-[#765747] bg-[#765747] text-[#FFFDF9] shadow-sm'
                            : 'border-[#cfe0e8] bg-[#f4f8fa]/85 text-[#5a4033] hover:bg-[#e5eff4]'
                        }`}
                      >
                        {emotion}
                      </button>
                    );
                  })}
                </div>
                <AutoExpandTextarea
                  value={lifeJournal.feelingsNotes}
                  onChange={(v) => updateLife('feelingsNotes', v)}
                  minHeight={90}
                  ariaLabel="How Was I Feeling notes"
                />
              </section>

              {/* 7. My Favourite Moment */}
              <section>
                <h3 className="mb-3 font-serif text-2xl font-semibold text-[#5a4033]">
                  My Favourite Moment <span aria-hidden="true">✨</span>
                </h3>
                <AutoExpandTextarea
                  value={lifeJournal.favouriteMoment}
                  onChange={(v) => updateLife('favouriteMoment', v)}
                  minHeight={110}
                  ariaLabel="My Favourite Moment"
                />
              </section>

              {/* 8. Little Things Worth Remembering */}
              <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-serif text-2xl font-semibold text-[#5a4033]">
                    Little Things Worth Remembering <span aria-hidden="true">📸</span>
                  </h3>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#b9d0db] bg-[#eef5f8] px-4 py-2 text-xs font-medium text-[#5a4033] transition hover:bg-[#e1edf2]">
                    {uploadingPhotos ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Add Photos
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      multiple
                      disabled={uploadingPhotos}
                      onChange={handleUploadPhotos}
                      className="hidden"
                    />
                  </label>
                </div>

                <AutoExpandTextarea
                  value={lifeJournal.littleThings}
                  onChange={(v) => updateLife('littleThings', v)}
                  minHeight={110}
                  ariaLabel="Little Things Worth Remembering"
                />

                {photoError && (
                  <p className="mt-2 rounded-xl border border-[#c9918b] bg-[#fdf3f2] px-3 py-2 text-xs text-[#8a423a]">
                    {photoError}
                  </p>
                )}

                {allDayPhotos.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                    {allDayPhotos.map((photo, idx) => (
                      <div
                        key={photo.id}
                        className="polaroid-frame group relative p-2 pb-5"
                        style={{ transform: `rotate(${idx % 2 === 0 ? '-0.8deg' : '0.8deg'})` }}
                      >
                        <div className="aspect-square overflow-hidden rounded-sm bg-[#F2E9DC]">
                          <img
                            src={`/api/photos/${photo.id}`}
                            alt={photo.originalName}
                            className="h-full w-full cursor-pointer object-cover transition duration-300 group-hover:scale-105"
                            onClick={() => setLightboxUrl(`/api/photos/${photo.id}`)}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeletePhotoTarget(photo)}
                          className="absolute right-3 top-3 rounded-full bg-[#38271e]/75 p-1.5 text-[#FFFDF9] opacity-0 transition group-hover:opacity-100"
                          aria-label="Delete photo"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {allDayPhotos.length === 0 && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#8a9ea8]">
                    <Camera className="h-3.5 w-3.5" />
                    <span></span>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* MY WELLNESS */}
          {activeTab === 'wellness' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#D8C8B8]/70 pb-3">
                <HeartPulse className="h-5 w-5 text-[#765747]" />
                <h2 className="font-serif text-3xl font-semibold text-[#5a4033]">My Wellness</h2>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Did I exercise today?
                  </label>
                  <div className="flex gap-3">
                    {[
                      { label: 'Yes', value: true },
                      { label: 'No', value: false },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => updateWellness('exercised', opt.value)}
                        className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                          wellness.exercised === opt.value
                            ? 'border-[#765747] bg-[#765747] text-[#FFFDF9]'
                            : 'border-[#D8C8B8] bg-[#FFFDF9] text-[#5a4033] hover:bg-[#F2E9DC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                      Hours
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={wellness.exerciseHours}
                      onChange={(e) => updateWellness('exerciseHours', Number(e.target.value))}
                      className="journal-input"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                      Minutes
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={wellness.exerciseMinutes}
                      onChange={(e) => updateWellness('exerciseMinutes', Number(e.target.value))}
                      className="journal-input"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Type of exercise
                  </label>
                  <input
                    type="text"
                    value={wellness.exerciseType}
                    onChange={(e) => updateWellness('exerciseType', e.target.value)}
                    className="journal-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    How was my day?
                  </label>
                  <input
                    type="text"
                    value={wellness.howWasMyDay}
                    onChange={(e) => updateWellness('howWasMyDay', e.target.value)}
                    className="journal-input"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Other wellness activities
                </label>
                <AutoExpandTextarea
                  value={wellness.otherActivities}
                  onChange={(v) => updateWellness('otherActivities', v)}
                  minHeight={96}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Additional notes
                </label>
                <AutoExpandTextarea
                  value={wellness.notes}
                  onChange={(v) => updateWellness('notes', v)}
                  minHeight={96}
                />
              </div>
            </div>
          )}

          {/* LITTLE ADVENTURES */}
          {activeTab === 'adventure' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#D8C8B8]/70 pb-3">
                <Compass className="h-5 w-5 text-[#765747]" />
                <h2 className="font-serif text-3xl font-semibold text-[#5a4033]">Little Adventures</h2>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Did I go outside today?
                </label>
                <div className="flex max-w-xs gap-3">
                  {[
                    { label: 'Yes', value: true },
                    { label: 'No', value: false },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => updateAdventure('wentOutside', opt.value)}
                      className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                        adventure.wentOutside === opt.value
                          ? 'border-[#765747] bg-[#765747] text-[#FFFDF9]'
                          : 'border-[#D8C8B8] bg-[#FFFDF9] text-[#5a4033] hover:bg-[#F2E9DC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Destination
                  </label>
                  <input
                    type="text"
                    value={adventure.destination}
                    onChange={(e) => updateAdventure('destination', e.target.value)}
                    className="journal-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Reason for going
                  </label>
                  <input
                    type="text"
                    value={adventure.reason}
                    onChange={(e) => updateAdventure('reason', e.target.value)}
                    className="journal-input"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    People who accompanied me
                  </label>
                  <input
                    type="text"
                    value={adventure.companions}
                    onChange={(e) => updateAdventure('companions', e.target.value)}
                    className="journal-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Activities
                  </label>
                  <input
                    type="text"
                    value={adventure.activities}
                    onChange={(e) => updateAdventure('activities', e.target.value)}
                    className="journal-input"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Experience
                </label>
                <AutoExpandTextarea
                  value={adventure.experience}
                  onChange={(v) => updateAdventure('experience', v)}
                  minHeight={96}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Memorable moments
                </label>
                <AutoExpandTextarea
                  value={adventure.memorableMoments}
                  onChange={(v) => updateAdventure('memorableMoments', v)}
                  minHeight={96}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Additional notes
                </label>
                <AutoExpandTextarea
                  value={adventure.notes}
                  onChange={(v) => updateAdventure('notes', v)}
                  minHeight={80}
                />
              </div>
            </div>
          )}

          {/* LITTLE DISCOVERIES */}
          {activeTab === 'learning' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#D8C8B8]/70 pb-3">
                <Lightbulb className="h-5 w-5 text-[#765747]" />
                <h2 className="font-serif text-3xl font-semibold text-[#5a4033]">Little Discoveries</h2>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Did I learn something new today?
                </label>
                <div className="flex max-w-xs gap-3">
                  {[
                    { label: 'Yes', value: true },
                    { label: 'No', value: false },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => updateLearning('learnedNew', opt.value)}
                      className={`flex-1 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                        learning.learnedNew === opt.value
                          ? 'border-[#765747] bg-[#765747] text-[#FFFDF9]'
                          : 'border-[#D8C8B8] bg-[#FFFDF9] text-[#5a4033] hover:bg-[#F2E9DC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Title
                  </label>
                  <input
                    type="text"
                    value={learning.title}
                    onChange={(e) => updateLearning('title', e.target.value)}
                    className="journal-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Category
                  </label>
                  <select
                    value={learning.category}
                    onChange={(e) => updateLearning('category', e.target.value as LearningRecord['category'])}
                    className="journal-input"
                  >
                    <option value="">Select category...</option>
                    {LEARNING_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  What I learned
                </label>
                <AutoExpandTextarea
                  value={learning.whatLearned}
                  onChange={(v) => updateLearning('whatLearned', v)}
                  minHeight={110}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  How I learned it
                </label>
                <input
                  type="text"
                  value={learning.howLearned}
                  onChange={(e) => updateLearning('howLearned', e.target.value)}
                  className="journal-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Additional notes
                </label>
                <AutoExpandTextarea
                  value={learning.notes}
                  onChange={(v) => updateLearning('notes', v)}
                  minHeight={90}
                />
              </div>
            </div>
          )}

          {/* Footer Save Bar */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#d6e1e6] pt-5">
            <SaveStatusBadge status={saveStatus} savedAt={savedAt} error={saveError} />
            <button type="button" onClick={saveEntry} disabled={saveStatus === 'saving'} className="journal-btn-primary">
              {saveStatus === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Entry
            </button>
          </div>
        </div>
      )}

      <PhotoLightbox photoUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Diary Entry"
        message={`Are you sure you want to permanently delete this diary entry for ${formatReadableDate(selectedDate)}?`}
        confirmLabel="Delete Entry"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
        loading={deleting}
      />

      <ConfirmDialog
        open={Boolean(deletePhotoTarget)}
        title="Delete Photograph"
        message={`Permanently delete "${deletePhotoTarget?.originalName || ''}"?`}
        confirmLabel="Delete Photo"
        onConfirm={handleDeletePhoto}
        onCancel={() => setDeletePhotoTarget(null)}
        loading={deletingPhoto}
      />
    </div>
  );
}
