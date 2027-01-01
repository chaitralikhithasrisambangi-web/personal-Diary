import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Loader2,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog, EmptyState, PageHeader } from '../components/CommonUI';
import { apiFetch, formatShortDate } from '../services/api';
import { DREAM_CATEGORIES, type Dream, type DreamCategory } from '../types';

interface DreamSummary {
  totalCount: number;
  completedCount: number;
  pendingCount: number;
  progressPercent: number;
}

export function DreamsPage() {
  const [dreams, setDreams] = useState<Dream[]>([]);
  const [summary, setSummary] = useState<DreamSummary>({
    totalCount: 0,
    completedCount: 0,
    pendingCount: 0,
    progressPercent: 0,
  });
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Dream | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DreamCategory>('Personal Growth');
  const [targetDate, setTargetDate] = useState('');
  const [year, setYear] = useState(2027);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Dream | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadDreams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ status: statusFilter });
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      const data = await apiFetch<{ dreams: Dream[]; summary: DreamSummary }>(
        `/dreams?${params.toString()}`
      );
      setDreams(data.dreams);
      setSummary(data.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dreams.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    loadDreams();
  }, [loadDreams]);

  const openNewForm = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('Personal Growth');
    setTargetDate('');
    setYear(2027);
    setFormOpen(true);
  };

  const openEditForm = (dream: Dream) => {
    setEditing(dream);
    setTitle(dream.title);
    setDescription(dream.description);
    setCategory(dream.category);
    setTargetDate(dream.targetDate || '');
    setYear(dream.year);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await apiFetch(`/dreams/${editing.id}`, {
          method: 'PATCH',
          body: { title, description, category, targetDate: targetDate || null, year },
        });
      } else {
        await apiFetch('/dreams', {
          method: 'POST',
          body: { title, description, category, targetDate: targetDate || null, year },
        });
      }
      setFormOpen(false);
      await loadDreams();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save dream.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCompleted = async (dream: Dream) => {
    if (togglingId === dream.id) return;
    setTogglingId(dream.id);
    setError(null);
    try {
      const res = await apiFetch<{ ok: boolean; dream: Dream }>(`/dreams/${dream.id}`, {
        method: 'PATCH',
        body: { completed: !dream.completed },
      });
      if (res.ok && res.dream) {
        setDreams((prev) => prev.map((d) => (d.id === dream.id ? res.dream : d)));
      }
      await loadDreams();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update dream status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/dreams/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadDreams();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete dream.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Aspirations & Goals"
        title="My 2027 Dreams"
        subtitle="Little hopes, bold milestones, and quiet promises to yourself."
        action={
          <button type="button" onClick={openNewForm} className="journal-btn-primary">
            <Plus className="h-4 w-4" />
            Add New Dream
          </button>
        }
      />

      {/* Progress Overview */}
      <section className="vintage-card mb-6 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#8d6d5c]">
              Progress Overview
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-[#5a4033]">
              {summary.progressPercent}% Achieved
            </h2>
          </div>
          <div className="flex gap-5 text-sm">
            <div className="text-center">
              <p className="font-serif text-2xl font-semibold text-[#5a4033]">{summary.totalCount}</p>
              <p className="text-xs text-[#7a6457]">Total</p>
            </div>
            <div className="text-center">
              <p className="font-serif text-2xl font-semibold text-[#765747]">{summary.pendingCount}</p>
              <p className="text-xs text-[#7a6457]">Pending</p>
            </div>
            <div className="text-center">
              <p className="font-serif text-2xl font-semibold text-[#3c623b]">{summary.completedCount}</p>
              <p className="text-xs text-[#7a6457]">Completed</p>
            </div>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-[#F2E9DC]">
          <div
            className="h-full rounded-full bg-[#765747] transition-all duration-500"
            style={{ width: `${summary.progressPercent}%` }}
          />
        </div>
      </section>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${
                statusFilter === st
                  ? 'bg-[#765747] text-[#FFFDF9]'
                  : 'border border-[#D8C8B8] bg-[#FFFDF9] text-[#5a4033] hover:bg-[#F2E9DC]'
              }`}
            >
              {st === 'all' ? 'All Dreams' : `${st} Dreams`}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="journal-input w-auto py-2 text-sm"
          aria-label="Filter by category"
        >
          <option value="ALL">All Categories</option>
          {DREAM_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-[#c9918b] bg-[#fdf3f2] px-4 py-3 text-sm text-[#8a423a]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-[#765747]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Loading your dreams...
        </div>
      ) : dreams.length === 0 ? (
        <EmptyState
          icon={<Target className="h-6 w-6" />}
          title="No dreams match this view"
          description="Write down a new dream or adjust your filters to see your 2027 goals."
          action={
            <button type="button" onClick={openNewForm} className="journal-btn-secondary">
              <Plus className="h-4 w-4" />
              Add Dream
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {dreams.map((dream) => (
            <article
              key={dream.id}
              className={`vintage-card flex flex-col justify-between p-5 transition ${
                dream.completed ? 'bg-[#f8faf7]' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    disabled={togglingId === dream.id}
                    onClick={() => toggleCompleted(dream)}
                    className="mt-0.5 shrink-0 text-[#765747] hover:text-[#5a4033] disabled:opacity-50"
                    title={dream.completed ? 'Reopen dream' : 'Mark completed'}
                  >
                    {dream.completed ? (
                      <CheckCircle2 className="h-5 w-5 text-[#3c623b]" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>
                  <div className="flex-1">
                    <h3
                      className={`font-serif text-2xl font-semibold ${
                        dream.completed ? 'text-[#5b7159] line-through' : 'text-[#5a4033]'
                      }`}
                    >
                      {dream.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-full bg-[#F2E9DC] px-2.5 py-0.5 font-medium text-[#765747]">
                        {dream.category}
                      </span>
                      <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[#8d6d5c] border border-[#D8C8B8]">
                        {dream.year}
                      </span>
                      {dream.targetDate && (
                        <span className="rounded-full bg-[#FFFDF9] px-2.5 py-0.5 text-[#7a6457] border border-[#D8C8B8]">
                          Target: {formatShortDate(dream.targetDate)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {dream.description && (
                  <p className="mt-3 pl-8 text-sm leading-relaxed text-[#7a6457]">
                    {dream.description}
                  </p>
                )}

                {dream.completed && dream.completedAt && (
                  <p className="mt-2 pl-8 text-xs font-medium text-[#3c623b]">
                    Completed on {new Date(dream.completedAt).toLocaleDateString()}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#D8C8B8]/60 pt-3">
                <button
                  type="button"
                  disabled={togglingId === dream.id}
                  onClick={() => toggleCompleted(dream)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#765747] hover:bg-[#F2E9DC] disabled:opacity-50"
                >
                  {togglingId === dream.id ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating...
                    </>
                  ) : dream.completed ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" /> Reopen
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEditForm(dream)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#765747] hover:bg-[#F2E9DC]"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(dream)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#8a423a] hover:bg-[#fdf3f2]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#38271e]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="vintage-card w-full max-w-lg p-6 sm:p-7 notebook-fade-in">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-3xl font-semibold text-[#5a4033]">
                {editing ? 'Edit Dream' : 'Add a New Dream'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-[#7a6457] hover:bg-[#F2E9DC]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Dream Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Read 12 classic novels, learn watercolor..."
                  className="journal-input"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DreamCategory)}
                    className="journal-input"
                  >
                    {DREAM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                    Year
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="journal-input"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Target Date (optional)
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="journal-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#765747]">
                  Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why does this dream matter to you?"
                  className="journal-input"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setFormOpen(false)} className="journal-btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="journal-btn-primary">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? 'Save Changes' : 'Save Dream'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Dream"
        message={`Are you sure you want to delete "${deleteTarget?.title || ''}"?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
